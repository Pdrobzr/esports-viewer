import { useEffect, useState } from 'react';

const PALETTE = [
  '#38bdf8',
  '#f59e0b',
  '#22c55e',
  '#ff4655',
  '#a78bfa',
  '#ec4899',
  '#14b8a6',
  '#fb923c',
];

function getColorForTeam(team) {
  if (team?.color) return team.color;
  const seed = String(team?.name || team?.acronym || 'T');
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export default function TeamLogo({ team, size = 42, highlight = false }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [team?.image_url]);

  const acronym = (team?.acronym || team?.name || 'TBD')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase();

  const accent = getColorForTeam(team);
  const showImage = Boolean(team?.image_url) && !imgError;

  return (
    <span
      className={`team-logo ${showImage ? 'has-image' : 'is-emblem'} ${highlight ? 'is-highlight' : ''}`}
      style={{
        width: size,
        height: size,
        '--team-accent': accent,
      }}
    >
      {showImage ? (
        <img
          src={team.image_url}
          alt={team.name || 'Logo do time'}
          loading="lazy"
          onError={() => setImgError(true)}
        />
      ) : (
        <span
          className="team-logo-fallback"
          style={{
            fontSize: Math.max(11, Math.round(size * 0.33)),
          }}
        >
          <span className="team-logo-sheen" aria-hidden="true" />
          <span className="team-logo-text">{acronym || 'TBD'}</span>
        </span>
      )}
    </span>
  );
}
