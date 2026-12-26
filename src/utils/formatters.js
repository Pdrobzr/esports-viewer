const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const fullDateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatLocalTime(isoString) {
  if (!isoString) return 'A definir';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'A definir';
  return timeFormatter.format(date);
}

export function formatLocalDateTime(isoString) {
  if (!isoString) return 'Horário a definir';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Horário a definir';
  return dateTimeFormatter.format(date);
}

export function formatFullDateTime(isoString) {
  if (!isoString) return 'Horário a definir';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Horário a definir';
  return fullDateTimeFormatter.format(date);
}

export function formatDayLabel(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfTarget - startOfToday) / 86400000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Amanhã';
  if (diffDays === -1) return 'Ontem';

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatCountdown(isoString, nowMs = Date.now()) {
  if (!isoString) return 'A definir';
  const targetMs = new Date(isoString).getTime();
  if (Number.isNaN(targetMs)) return 'A definir';

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return 'Começando agora';

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return `em ${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `em ${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `em ${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `em ${seconds}s`;
}

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return null;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function formatMatchFormat(match) {
  const num = match?.number_of_games;
  if (num && Number.isFinite(num)) {
    return `Bo${num}`;
  }
  if (match?.match_type === 'best_of') return 'Bo3';
  if (match?.match_type === 'first_to') return 'FT';
  return 'Série';
}

export function getMatchTeams(match) {
  const opponents = match?.opponents || [];
  const results = match?.results || [];

  const getScore = (teamId) => {
    if (!teamId) return 0;
    const found = results.find((r) => r.team_id === teamId);
    return typeof found?.score === 'number' ? found.score : 0;
  };

  const teamA = opponents[0]?.opponent || {
    id: null,
    name: 'A definir',
    acronym: 'TBD',
    image_url: null,
  };

  const teamB = opponents[1]?.opponent || {
    id: null,
    name: 'A definir',
    acronym: 'TBD',
    image_url: null,
  };

  return {
    teamA: {
      ...teamA,
      score: getScore(teamA.id),
      isWinner: Boolean(match?.winner_id && match.winner_id === teamA.id),
    },
    teamB: {
      ...teamB,
      score: getScore(teamB.id),
      isWinner: Boolean(match?.winner_id && match.winner_id === teamB.id),
    },
  };
}

export function sortStreamsByLanguage(streams = []) {
  const priority = (stream) => {
    const lang = String(stream?.language || '').toLowerCase();
    let score = 0;
    if (lang.startsWith('pt')) score += 100;
    else if (lang.startsWith('en')) score += 50;
    else if (lang.startsWith('es')) score += 30;
    if (stream?.official) score += 20;
    if (stream?.main) score += 10;
    return score;
  };

  return [...streams]
    .filter((s) => s?.raw_url || s?.embed_url)
    .sort((a, b) => priority(b) - priority(a));
}

export function buildSafeEmbedUrl(stream) {
  if (!stream?.embed_url) return null;

  try {
    const url = new URL(stream.embed_url);
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

    if (url.hostname.includes('twitch.tv')) {
      url.searchParams.delete('parent');
      url.searchParams.append('parent', hostname || 'localhost');
      if (hostname !== 'localhost') {
        url.searchParams.append('parent', 'localhost');
      }
      url.searchParams.set('autoplay', 'false');
    }

    return url.toString();
  } catch {
    return stream.embed_url;
  }
}

export function getStreamProvider(stream) {
  const raw = String(stream?.raw_url || stream?.embed_url || '').toLowerCase();
  if (raw.includes('twitch.tv')) return 'Twitch';
  if (raw.includes('youtube.com') || raw.includes('youtu.be')) return 'YouTube';
  if (raw.includes('kick.com')) return 'Kick';
  return 'Stream';
}

export function getLanguageLabel(langCode) {
  const code = String(langCode || '').toLowerCase();
  const labels = {
    pt: 'PT-BR',
    'pt-br': 'PT-BR',
    en: 'EN',
    es: 'ES',
    fr: 'FR',
    de: 'DE',
    ru: 'RU',
    ko: 'KO',
    zh: 'ZH',
    ja: 'JA',
  };
  return labels[code] || (code ? code.toUpperCase() : 'INTL');
}
