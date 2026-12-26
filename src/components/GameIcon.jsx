export default function GameIcon({ gameId = '', size = 18 }) {
  const id = String(gameId || '').toLowerCase();

  // Counter-Strike 2 — Tactical Crosshair / Precision Sight
  if (id === 'csgo' || id.includes('cs')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2.1" />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }

  // League of Legends — Rune Shield & Crest Blade
  if (id === 'lol' || id.includes('league')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2.5 19.5 6v6.2c0 4.6-3.1 7.9-7.5 9.3-4.4-1.4-7.5-4.7-7.5-9.3V6L12 2.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M12 6.5v10M9 13.5h6M10 8.5l2-2 2 2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Valorant — Sharp Angular V-Blade
  if (id === 'valorant') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3.5 5.5 11.2 19h4.1L7.6 5.5H3.5Z"
          fill="currentColor"
        />
        <path
          d="M20.5 5.5h-4.1l-3.7 6.5 2.1 3.5 5.7-10Z"
          fill="currentColor"
          opacity="0.88"
        />
      </svg>
    );
  }

  // Dota 2 — Twin Ancients & Diagonal River
  if (id === 'dota2' || id.includes('dota')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="3.5"
          y="3.5"
          width="17"
          height="17"
          rx="3"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M7 7.5 16.5 17"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="16.2" cy="7.8" r="1.8" fill="currentColor" />
        <circle cx="7.8" cy="16.2" r="1.8" fill="currentColor" />
      </svg>
    );
  }

  // Rocket League — Supersonic Shield & Boost Wing
  if (id === 'rl' || id.includes('rocket')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3 19.5 6.5v5.5c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6.5L12 3Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 13.5c1.3-2.8 4.4-4.2 7.5-4.2-.6 2.8-2.3 5-5.2 6l-2.3-1.8Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  // Todos / All Esports — Arena Grid Spark
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" stroke="currentColor" strokeWidth="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M17.25 13.5v7.5M13.5 17.25h7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
