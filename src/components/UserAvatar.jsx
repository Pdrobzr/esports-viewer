import { useEffect, useState } from 'react';

export default function UserAvatar({
  avatarUrl,
  displayName,
  email,
  accent = '#e5ff00',
  size = 32,
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const label = String(displayName || email || 'Jogador').trim();
  const initials = label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'US';

  const showImg = Boolean(avatarUrl) && !imgError;

  return (
    <span
      className={`user-avatar-frame ${className}`}
      style={{
        width: size,
        height: size,
        borderColor: `${accent}88`,
        boxShadow: `0 0 0 2px ${accent}22`,
      }}
    >
      {showImg ? (
        <img
          src={avatarUrl}
          alt={label}
          onError={() => setImgError(true)}
        />
      ) : (
        <span
          className="user-avatar-initials"
          style={{
            background: accent,
            fontSize: Math.max(11, Math.round(size * 0.38)),
          }}
        >
          {initials}
        </span>
      )}
    </span>
  );
}
