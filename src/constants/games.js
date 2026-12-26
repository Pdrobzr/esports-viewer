export const GAMES = [
  {
    id: '',
    slug: 'all',
    label: 'Todos',
    shortLabel: 'Todos',
    accent: '#e5ff00',
    bgTint: 'rgba(229, 255, 0, 0.11)',
  },
  {
    id: 'csgo',
    slug: 'cs-go',
    label: 'CS2',
    shortLabel: 'CS2',
    fullName: 'Counter-Strike 2',
    accent: '#e89c28',
    bgTint: 'rgba(232, 156, 40, 0.13)',
  },
  {
    id: 'lol',
    slug: 'league-of-legends',
    label: 'LoL',
    shortLabel: 'LoL',
    fullName: 'League of Legends',
    accent: '#c89b3c',
    bgTint: 'rgba(200, 155, 60, 0.14)',
  },
  {
    id: 'valorant',
    slug: 'valorant',
    label: 'Valorant',
    shortLabel: 'VAL',
    fullName: 'Valorant',
    accent: '#ff4655',
    bgTint: 'rgba(255, 70, 85, 0.14)',
  },
  {
    id: 'dota2',
    slug: 'dota-2',
    label: 'Dota 2',
    shortLabel: 'Dota 2',
    fullName: 'Dota 2',
    accent: '#e04235',
    bgTint: 'rgba(224, 66, 53, 0.14)',
  },
  {
    id: 'rl',
    slug: 'rl',
    label: 'Rocket League',
    shortLabel: 'RL',
    fullName: 'Rocket League',
    accent: '#2e90fa',
    bgTint: 'rgba(46, 144, 250, 0.14)',
  },
];

export const STATUS_TABS = [
  { id: 'running', label: 'Ao Vivo' },
  { id: 'upcoming', label: 'Próximas' },
  { id: 'past', label: 'Encerradas' },
];

export function resolveGameMeta(videogame) {
  if (!videogame) return GAMES[0];
  const slug = String(videogame.slug || videogame.name || '').toLowerCase();

  if (slug.includes('cs') || slug.includes('counter-strike')) {
    return GAMES.find((g) => g.id === 'csgo');
  }
  if (slug.includes('lol') || slug.includes('league-of-legends') || slug.includes('league of legends')) {
    return GAMES.find((g) => g.id === 'lol');
  }
  if (slug.includes('valorant')) {
    return GAMES.find((g) => g.id === 'valorant');
  }
  if (slug.includes('dota')) {
    return GAMES.find((g) => g.id === 'dota2');
  }
  if (slug.includes('rocket') || slug === 'rl') {
    return GAMES.find((g) => g.id === 'rl');
  }

  return {
    id: slug,
    slug,
    label: videogame.name || 'Esports',
    shortLabel: (videogame.name || 'ESP').slice(0, 4).toUpperCase(),
    accent: '#a1a1aa',
    bgTint: 'rgba(161, 161, 170, 0.14)',
  };
}
