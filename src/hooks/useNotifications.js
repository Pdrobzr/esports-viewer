import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { formatLocalTime, getMatchTeams } from '../utils/formatters.js';

const LOCAL_NOTIF_KEY = 'esports-viewer:notifications:v1';

function readLocalNotifications() {
  try {
    const raw = window.localStorage.getItem(LOCAL_NOTIF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getInitialBrowserPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function useNotifications({ user, profile, favorites, watchedMatches }) {
  const [notifications, setNotifications] = useState(readLocalNotifications);
  const [browserPermission, setBrowserPermission] = useState(getInitialBrowserPermission);
  const firedBrowserKeysRef = useRef(new Set());

  const notifyMinutesBefore = profile?.notify_minutes_before ?? 15;
  const notifyBrowserEnabled = profile?.notify_browser ?? true;

  // Carrega notificações da nuvem quando autenticado
  useEffect(() => {
    if (!supabase || !user?.id) {
      setNotifications(readLocalNotifications());
      return undefined;
    }

    let cancelled = false;

    supabase
      .from('notifications')
      .select('id, event_key, match_id, team_id, title, body, type, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(40)
      .then(({ data, error }) => {
        if (!cancelled && !error && Array.isArray(data)) {
          setNotifications(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Persiste cópia local quando deslogado
  useEffect(() => {
    if (user?.id) return;
    try {
      window.localStorage.setItem(LOCAL_NOTIF_KEY, JSON.stringify(notifications.slice(0, 40)));
    } catch {
      // Ignore
    }
  }, [notifications, user?.id]);

  const fireBrowserNotification = useCallback(
    (title, body, tag) => {
      if (
        !notifyBrowserEnabled ||
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        window.Notification.permission !== 'granted'
      ) {
        return;
      }

      if (tag && firedBrowserKeysRef.current.has(tag)) return;
      if (tag) firedBrowserKeysRef.current.add(tag);

      try {
        new window.Notification(title, {
          body,
          tag,
        });
      } catch {
        // Ignore browser restriction errors
      }
    },
    [notifyBrowserEnabled]
  );

  // Detecta partidas ao vivo, prestes a começar ou recém-encerradas dos times seguidos
  useEffect(() => {
    if (!favorites.length || !watchedMatches.length) return;

    const trackedTeamIds = new Set(
      favorites.filter((t) => t.notify_enabled !== false).map((t) => Number(t.id))
    );
    if (trackedTeamIds.size === 0) return;

    const existingEventKeys = new Set(notifications.map((n) => n.event_key));
    const nowMs = Date.now();
    const candidates = [];

    for (const match of watchedMatches) {
      const { teamA, teamB } = getMatchTeams(match);
      const followedTeam = trackedTeamIds.has(Number(teamA.id))
        ? teamA
        : trackedTeamIds.has(Number(teamB.id))
          ? teamB
          : null;

      if (!followedTeam) continue;

      const league = match.league?.name || 'Torneio';
      const matchTimeIso = match.begin_at || match.scheduled_at;
      const matchTimeMs = matchTimeIso ? new Date(matchTimeIso).getTime() : null;

      if (match.status === 'running') {
        const eventKey = `match:${match.id}:live`;
        if (!existingEventKeys.has(eventKey)) {
          candidates.push({
            event_key: eventKey,
            match_id: match.id,
            team_id: followedTeam.id,
            title: `AO VIVO: ${teamA.name} vs ${teamB.name}`,
            body: `${followedTeam.name} está jogando agora (${teamA.score} : ${teamB.score}) na ${league}.`,
            type: 'live',
          });
        }
      } else if (match.status === 'not_started' && matchTimeMs) {
        const diffMinutes = Math.round((matchTimeMs - nowMs) / 60000);
        const windowMinutes = Math.max(notifyMinutesBefore, 30);
        if (diffMinutes > 0 && diffMinutes <= windowMinutes) {
          const eventKey = `match:${match.id}:upcoming`;
          if (!existingEventKeys.has(eventKey)) {
            candidates.push({
              event_key: eventKey,
              match_id: match.id,
              team_id: followedTeam.id,
              title: `Começa em ${diffMinutes} min: ${followedTeam.name}`,
              body: `${teamA.name} vs ${teamB.name} às ${formatLocalTime(matchTimeIso)} (${league}).`,
              type: 'upcoming',
            });
          }
        }
      } else if (match.status === 'finished') {
        const endedMs = match.end_at ? new Date(match.end_at).getTime() : matchTimeMs;
        const hoursSinceEnd = endedMs ? (nowMs - endedMs) / 3600000 : 0;
        if (hoursSinceEnd <= 24) {
          const eventKey = `match:${match.id}:result`;
          if (!existingEventKeys.has(eventKey)) {
            const won = match.winner_id && Number(match.winner_id) === Number(followedTeam.id);
            candidates.push({
              event_key: eventKey,
              match_id: match.id,
              team_id: followedTeam.id,
              title: won
                ? `Vitória de ${followedTeam.name}!`
                : `Resultado: ${teamA.name} vs ${teamB.name}`,
              body: `Placar final ${teamA.name} ${teamA.score} × ${teamB.score} ${teamB.name} (${league}).`,
              type: 'result',
            });
          }
        }
      }
    }

    if (candidates.length === 0) return;

    let cancelled = false;

    async function persistCandidates() {
      if (supabase && user?.id) {
        const rows = candidates.map((c) => ({
          user_id: user.id,
          ...c,
          is_read: false,
        }));

        const { data, error } = await supabase
          .from('notifications')
          .upsert(rows, { onConflict: 'user_id,event_key', ignoreDuplicates: true })
          .select('id, event_key, match_id, team_id, title, body, type, is_read, created_at');

        if (!cancelled && !error && Array.isArray(data) && data.length > 0) {
          setNotifications((prev) => {
            const prevKeys = new Set(prev.map((n) => n.event_key));
            const trulyNew = data.filter((d) => !prevKeys.has(d.event_key));
            if (trulyNew.length > 0) {
              fireBrowserNotification(trulyNew[0].title, trulyNew[0].body, trulyNew[0].event_key);
            }
            return [...trulyNew, ...prev].slice(0, 40);
          });
        }
      } else if (!cancelled) {
        const createdLocal = candidates.map((c, idx) => ({
          id: `local-${Date.now()}-${idx}`,
          ...c,
          is_read: false,
          created_at: new Date().toISOString(),
        }));

        fireBrowserNotification(createdLocal[0].title, createdLocal[0].body, createdLocal[0].event_key);
        setNotifications((prev) => [...createdLocal, ...prev].slice(0, 40));
      }
    }

    persistCandidates();

    return () => {
      cancelled = true;
    };
  }, [favorites, watchedMatches, notifications, notifyMinutesBefore, user?.id, fireBrowserNotification]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const markAsRead = useCallback(
    async (notificationId) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n))
      );

      if (supabase && user?.id && typeof notificationId === 'number') {
        await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', user.id)
          .eq('id', notificationId);
      }
    },
    [user?.id]
  );

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));

    if (supabase && user?.id) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
    }
  }, [user?.id]);

  const deleteNotification = useCallback(
    async (notificationId) => {
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));

      if (supabase && user?.id && typeof notificationId === 'number') {
        await supabase
          .from('notifications')
          .delete()
          .eq('user_id', user.id)
          .eq('id', notificationId);
      }
    },
    [user?.id]
  );

  const requestBrowserPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      return 'unsupported';
    }
    const result = await window.Notification.requestPermission();
    setBrowserPermission(result);
    return result;
  }, []);

  const sendTestNotification = useCallback(async () => {
    let permission = browserPermission;
    if (permission === 'default') {
      permission = await requestBrowserPermission();
    }

    const title = 'Esports Viewer — Alertas Ativos';
    const body = 'Você receberá notificações quando seus times favoritos entrarem em campo!';

    if (permission === 'granted') {
      try {
        new window.Notification(title, { body });
      } catch {
        // Ignore
      }
    }

    const eventKey = `test:${Date.now()}`;
    if (supabase && user?.id) {
      const { data } = await supabase
        .from('notifications')
        .insert({
          user_id: user.id,
          event_key: eventKey,
          title,
          body,
          type: 'info',
          is_read: false,
        })
        .select('id, event_key, match_id, team_id, title, body, type, is_read, created_at')
        .single();

      if (data) {
        setNotifications((prev) => [data, ...prev].slice(0, 40));
      }
    } else {
      setNotifications((prev) => [
        {
          id: `local-${Date.now()}`,
          event_key: eventKey,
          title,
          body,
          type: 'info',
          is_read: false,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    return permission;
  }, [browserPermission, requestBrowserPermission, user?.id]);

  return {
    notifications,
    unreadCount,
    browserPermission,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    requestBrowserPermission,
    sendTestNotification,
  };
}
