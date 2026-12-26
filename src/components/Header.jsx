import { BrandMarkIcon, RefreshIcon, SearchIcon, StarIcon, UserIcon } from './Icons.jsx';
import NotificationsPopover from './NotificationsPopover.jsx';
import UserAvatar from './UserAvatar.jsx';

export default function Header({
  searchQuery,
  onSearchChange,
  onlyFavorites,
  onToggleOnlyFavorites,
  favoritesCount,
  onRefresh,
  isRefreshing,
  onResetFilters,
  user,
  profile,
  onOpenAuth,
  onOpenProfile,
  notificationsProps,
}) {
  const displayName =
    profile?.display_name || (user?.email ? user.email.split('@')[0] : null);
  const accent = profile?.banner_accent || '#e5ff00';

  return (
    <header className="app-header">
      <div className="container header-inner">
        <button
          type="button"
          className="brand"
          onClick={onResetFilters}
          title="Voltar para visão geral"
        >
          <span className="brand-mark">
            <BrandMarkIcon size={40} />
          </span>
          <span className="brand-wordmark">
            <span className="brand-title">
              ESPORTS <span className="brand-title-accent">VIEWER</span>
            </span>
            <span className="brand-subtitle">Live Matches · Rosters · Streams</span>
          </span>
        </button>

        <div className="header-actions">
          <div className="search-box">
            <SearchIcon size={15} />
            <input
              type="search"
              className="search-input"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar time, liga ou torneio..."
              aria-label="Buscar time, liga ou torneio"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => onSearchChange('')}
                aria-label="Limpar busca"
              >
                ×
              </button>
            )}
          </div>

          <button
            type="button"
            className={`btn-pill ${onlyFavorites ? 'active-gold' : ''}`}
            onClick={onToggleOnlyFavorites}
            aria-pressed={onlyFavorites}
            title="Filtrar apenas partidas dos seus times favoritos"
          >
            <StarIcon size={15} filled={onlyFavorites || favoritesCount > 0} />
            <span>Meus Times</span>
            <span className="pill-count">{favoritesCount}</span>
          </button>

          <NotificationsPopover {...notificationsProps} />

          <button
            type="button"
            className={`btn-icon ${isRefreshing ? 'spinning' : ''}`}
            onClick={onRefresh}
            aria-label="Atualizar partidas"
            title="Atualizar partidas agora"
          >
            <RefreshIcon size={16} />
          </button>

          {user ? (
            <button
              type="button"
              className="btn-user-pill"
              style={{
                borderColor: `${accent}66`,
                background: `${accent}18`,
              }}
              onClick={() => onOpenProfile('teams')}
              title="Gerenciar perfil, foto, times vinculados e notificações"
            >
              <UserAvatar
                avatarUrl={profile?.avatar_url}
                displayName={displayName}
                email={user.email}
                accent={accent}
                size={30}
              />
              <span className="user-pill-name">{displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary header-login-btn"
              onClick={() => onOpenAuth('login')}
            >
              <UserIcon size={15} />
              <span>Entrar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
