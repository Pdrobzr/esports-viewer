import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase.js';

const STORAGE_KEY = 'esports-viewer:favorites:v1';

function readStoredFavorites() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((t) => ({
          ...t,
          notify_enabled: t.notify_enabled ?? true,
        }))
      : [];
  } catch {
    return [];
  }
}

function normalizeTeam(team) {
  return {
    id: Number(team.id),
    name: team.name || 'Time',
    acronym: team.acronym || (team.name || 'TM').slice(0, 3).toUpperCase(),
    image_url: team.image_url || null,
    color: team.color || null,
    game_slug: team.game_slug || team.current_videogame?.slug || null,
    notify_enabled: team.notify_enabled ?? true,
  };
}

function mapRowToTeam(row) {
  return {
    id: Number(row.team_id),
    name: row.team_name,
    acronym: row.team_acronym || (row.team_name || 'TM').slice(0, 3).toUpperCase(),
    image_url: row.team_logo || null,
    color: row.team_color || null,
    game_slug: row.game_slug || null,
    notify_enabled: row.notify_enabled ?? true,
  };
}

export function useFavorites(user = null) {
  const [favorites, setFavorites] = useState(readStoredFavorites);
  const [syncing, setSyncing] = useState(false);

  // Persiste cópia local quando não logado (ou como cache offline)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  // Quando o usuário faz login, sincroniza com public.favorite_teams no Supabase
  useEffect(() => {
    if (!supabase || !user?.id) {
      setFavorites(readStoredFavorites());
      return undefined;
    }

    let cancelled = false;
    setSyncing(true);

    async function syncFromCloud() {
      try {
        const localTeams = readStoredFavorites();

        const { data: cloudRows, error } = await supabase
          .from('favorite_teams')
          .select('team_id, team_name, team_acronym, team_logo, team_color, game_slug, notify_enabled')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true });

        if (error) throw error;

        const existingIds = new Set((cloudRows || []).map((r) => Number(r.team_id)));
        const missingLocal = localTeams.filter((t) => t?.id && !existingIds.has(Number(t.id)));

        // Migra times favoritados localmente antes do login para a conta do usuário
        if (missingLocal.length > 0) {
          const rowsToInsert = missingLocal.map((t) => ({
            user_id: user.id,
            team_id: Number(t.id),
            team_name: t.name,
            team_acronym: t.acronym || null,
            team_logo: t.image_url || null,
            team_color: t.color || null,
            game_slug: t.game_slug || null,
            notify_enabled: t.notify_enabled ?? true,
          }));

          await supabase
            .from('favorite_teams')
            .upsert(rowsToInsert, { onConflict: 'user_id,team_id' });

          const { data: refreshed } = await supabase
            .from('favorite_teams')
            .select('team_id, team_name, team_acronym, team_logo, team_color, game_slug, notify_enabled')
            .eq('user_id', user.id)
            .order('created_at', { ascending: true });

          if (!cancelled && refreshed) {
            setFavorites(refreshed.map(mapRowToTeam));
          }
        } else if (!cancelled) {
          setFavorites((cloudRows || []).map(mapRowToTeam));
        }
      } catch {
        // Mantém estado local se houver falha transitória
      } finally {
        if (!cancelled) setSyncing(false);
      }
    }

    syncFromCloud();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((t) => Number(t.id))),
    [favorites]
  );

  const isFavorite = useCallback(
    (teamId) => {
      if (!teamId) return false;
      return favoriteIds.has(Number(teamId));
    },
    [favoriteIds]
  );

  const toggleFavorite = useCallback(
    async (rawTeam) => {
      if (!rawTeam?.id) return;
      const team = normalizeTeam(rawTeam);
      const alreadyFav = favorites.some((t) => Number(t.id) === team.id);

      // Atualização otimista
      setFavorites((prev) =>
        alreadyFav
          ? prev.filter((t) => Number(t.id) !== team.id)
          : [...prev, team]
      );

      if (supabase && user?.id) {
        if (alreadyFav) {
          await supabase
            .from('favorite_teams')
            .delete()
            .eq('user_id', user.id)
            .eq('team_id', team.id);
        } else {
          await supabase.from('favorite_teams').upsert(
            {
              user_id: user.id,
              team_id: team.id,
              team_name: team.name,
              team_acronym: team.acronym,
              team_logo: team.image_url,
              team_color: team.color,
              game_slug: team.game_slug,
              notify_enabled: true,
            },
            { onConflict: 'user_id,team_id' }
          );
        }
      }
    },
    [favorites, user?.id]
  );

  const toggleTeamNotification = useCallback(
    async (teamId) => {
      const target = favorites.find((t) => Number(t.id) === Number(teamId));
      if (!target) return;
      const nextEnabled = !target.notify_enabled;

      setFavorites((prev) =>
        prev.map((t) =>
          Number(t.id) === Number(teamId) ? { ...t, notify_enabled: nextEnabled } : t
        )
      );

      if (supabase && user?.id) {
        await supabase
          .from('favorite_teams')
          .update({ notify_enabled: nextEnabled })
          .eq('user_id', user.id)
          .eq('team_id', Number(teamId));
      }
    },
    [favorites, user?.id]
  );

  return {
    favorites,
    favoriteIds,
    syncing,
    isFavorite,
    toggleFavorite,
    toggleTeamNotification,
  };
}
