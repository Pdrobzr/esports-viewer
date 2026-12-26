import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

const PROFILE_COLUMNS =
  'id, display_name, avatar_url, bio, favorite_game, banner_accent, notify_browser, notify_minutes_before, created_at, updated_at';

function translateAuthError(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (msg.includes('user already registered')) {
    return 'Este e-mail já está cadastrado. Tente fazer login.';
  }
  if (msg.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Confirme seu e-mail através do link enviado antes de entrar.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  return error?.message || 'Erro ao autenticar. Tente novamente.';
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);

  const loadProfile = useCallback(async (user) => {
    if (!supabase || !user?.id) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return null;
    }

    if (data) {
      setProfile(data);
      return data;
    }

    const fallbackName =
      user.user_metadata?.display_name ||
      String(user.email || 'Jogador').split('@')[0];

    const { data: created } = await supabase
      .from('profiles')
      .insert({ id: user.id, display_name: fallbackName })
      .select(PROFILE_COLUMNS)
      .single();

    if (created) {
      setProfile(created);
      return created;
    }

    return null;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const nextSession = data?.session || null;
      setSession(nextSession);
      if (nextSession?.user) {
        loadProfile(nextSession.user).finally(() => {
          if (mounted) setAuthLoading(false);
        });
      } else {
        setAuthLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession || null);
      if (nextSession?.user) {
        loadProfile(nextSession.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = useCallback(async ({ email, password, displayName }) => {
    if (!supabase) {
      throw new Error('Serviço de autenticação indisponível no momento.');
    }

    const trimmedName = String(displayName || '').trim();
    const redirectOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://esports-viewer-omega.vercel.app';

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: redirectOrigin,
        data: {
          display_name: trimmedName || email.trim().split('@')[0],
        },
      },
    });

    if (error) {
      throw new Error(translateAuthError(error));
    }

    const needsEmailConfirmation = Boolean(data?.user && !data?.session);
    return {
      user: data?.user || null,
      session: data?.session || null,
      needsEmailConfirmation,
    };
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) {
      throw new Error('Serviço de autenticação indisponível no momento.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw new Error(translateAuthError(error));
    }

    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(
    async (patch) => {
      if (!supabase || !session?.user?.id) {
        throw new Error('Faça login para salvar preferências.');
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', session.user.id)
        .select(PROFILE_COLUMNS)
        .single();

      if (error) {
        throw new Error('Não foi possível atualizar o perfil. Tente novamente.');
      }

      setProfile(data);
      return data;
    },
    [session]
  );

  const uploadAvatar = useCallback(
    async (file) => {
      if (!supabase || !session?.user?.id) {
        throw new Error('Faça login para enviar uma foto de perfil.');
      }

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedTypes.includes(file.type)) {
        throw new Error('Formato não suportado. Use PNG, JPG, WEBP ou GIF.');
      }

      if (file.size > 2 * 1024 * 1024) {
        throw new Error('A imagem deve ter no máximo 2 MB.');
      }

      const extMap = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      const ext = extMap[file.type] || 'png';
      const filePath = `${session.user.id}/avatar.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type,
          cacheControl: '3600',
        });

      if (uploadError) {
        throw new Error('Não foi possível enviar a foto de perfil. Tente novamente.');
      }

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const publicUrl = `${urlData.publicUrl}?v=${Date.now()}`;
      return updateProfile({ avatar_url: publicUrl });
    },
    [session, updateProfile]
  );

  const removeAvatar = useCallback(async () => {
    if (!supabase || !session?.user?.id) return null;

    // Remove possíveis arquivos antigos do usuário no bucket avatars
    const { data: files } = await supabase.storage
      .from('avatars')
      .list(session.user.id);

    if (Array.isArray(files) && files.length > 0) {
      const paths = files.map((f) => `${session.user.id}/${f.name}`);
      await supabase.storage.from('avatars').remove(paths);
    }

    return updateProfile({ avatar_url: null });
  }, [session, updateProfile]);

  const value = {
    isSupabaseConfigured,
    session,
    user: session?.user || null,
    profile,
    authLoading,
    signUp,
    signIn,
    signOut,
    updateProfile,
    uploadAvatar,
    removeAvatar,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
