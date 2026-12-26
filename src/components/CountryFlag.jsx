import { useState } from 'react';

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['pt-BR'], { type: 'region' })
    : null;

const CODE_OVERRIDES = {
  uk: 'gb',
};

const CUSTOM_LABELS = {
  eu: 'Europa',
  un: 'Internacional',
  intl: 'Internacional',
  cis: 'CEI',
  na: 'América do Norte',
  sa: 'América do Sul',
  ap: 'Ásia-Pacífico',
  sea: 'Sudeste Asiático',
};

export function getCountryName(code) {
  if (!code) return '';
  const clean = String(code).trim().toLowerCase();
  if (CUSTOM_LABELS[clean]) return CUSTOM_LABELS[clean];
  const iso = (CODE_OVERRIDES[clean] || clean).toUpperCase();
  if (/^[A-Z]{2}$/.test(iso) && regionDisplayNames) {
    try {
      return regionDisplayNames.of(iso) || iso;
    } catch {
      return iso;
    }
  }
  return iso;
}

export default function CountryFlag({ code, size = 'sm', showName = false }) {
  const [failed, setFailed] = useState(false);

  if (!code) return null;

  const raw = String(code).trim().toLowerCase();
  const normalized = CODE_OVERRIDES[raw] || raw;
  const isIso2 = /^[a-z]{2}$/.test(normalized);
  const label = getCountryName(code);

  const dims =
    size === 'md'
      ? { width: 22, height: 15 }
      : { width: 18, height: 12 };

  return (
    <span className="country-flag-wrap" title={label}>
      {isIso2 && !failed ? (
        <img
          src={`https://flagcdn.com/w40/${normalized}.png`}
          srcSet={`https://flagcdn.com/w80/${normalized}.png 2x`}
          alt={`Bandeira ${label}`}
          width={dims.width}
          height={dims.height}
          className="country-flag-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="country-flag-fallback">{normalized.toUpperCase()}</span>
      )}
      {showName && <span className="country-flag-name">{label}</span>}
    </span>
  );
}
