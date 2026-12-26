import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import AuthModal from './components/AuthModal.jsx';
import GameIcon from './components/GameIcon.jsx';
import Header from './components/Header.jsx';
import { PlusIcon, StarIcon } from './components/Icons.jsx';
import MatchCard from './components/MatchCard.jsx';
import MatchDetailModal from './components/MatchDetailModal.jsx';
import TeamLogo from './components/TeamLogo.jsx';
import TeamProfileModal from './components/TeamProfileModal.jsx';
import UserProfileModal from './components/UserProfileModal.jsx';
import { GAMES, resolveGameMeta, STATUS_TABS } from './constants/games.js';
import { useAuth } from './context/AuthContext.jsx';
import { useFavorites } from './hooks/useFavorites.js';
import { useNotifications } from './hooks/useNotifications.js';
import { useNow } from './hooks/useNow.js';
import { fetchMatches } from './services/esportsApi.js';
import { formatLocalTime } from './utils/formatters.js';

export default function App() {
  const { user, profile } = useAuth();

  const [activeStatus, setActiveStatus] = useState('running');
  const [selectedGame, setSelectedGame] = useState('');
  const [selectedTournament, setSelectedTournament] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [matches, setMatches] = useState([]);
  const [watchedMap, setWatchedMap] = useState(() => new Map());
  const [liveCount, setLiveCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [isDemo, setIsDemo] = useState(false);
  const [demoReason, setDemoReason] = useState(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [selectedMatch, setSelectedMatch] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [authModalState, setAuthModalState] = useState({ open: false, mode: 'login' });
  const [profileModalState, setProfileModalState] = useState({ open: false, tab: 'teams' });
  const [notifOpen, setNotifOpen] = useState(false);

  const {
    favorites,
    favoriteIds,
    isFavorite,
    toggleFavorite,
    toggleTeamNotification,
  } = useFavorites(user);

  const nowMs = useNow(1000, activeStatus === 'upcoming' || Boolean(selectedMatch));

  const mergeWatchedMatches = useCallback((list) => {
    if (!Array.isArray(list) || list.length === 0) return;
    setWatchedMap((prev) => {
      const next = new Map(prev);
      for (const m of list) {
        if (m?.id) next.set(m.id, m);
      }
      return next;
    });
  }, []);

  const watchedMatches = useMemo(() => Array.from(watchedMap.values()), [watchedMap]);

  const {
    notifications,
    unreadCount,
    browserPermission,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    requestBrowserPermission,
    sendTestNotification,
  } = useNotifications({
    user,
    profile,
    favorites,
    watchedMatches,
  });

  const loadMatches = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchMatches({
          status: activeStatus,
          game: selectedGame,
          perPage: 35,
        });

        setMatches(result.matches);
        mergeWatchedMatches(result.matches);
        setIsDemo(result.isDemo);
        setDemoReason(result.demoReason);
        setLastUpdated(new Date().toISOString());

        if (activeStatus === 'running') {
          setLiveCount(result.matches.length);
        }
      } catch (err) {
        setError(err.message || 'Erro ao carregar partidas.');
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [activeStatus, selectedGame, mergeWatchedMatches]
  );

  useEffect(() => {
    setSelectedTournament('all');
    loadMatches();
  }, [loadMatches]);

  // Mantém contagem de Ao Vivo e alimenta o monitor de notificações com próximas partidas
  useEffect(() => {
    let cancelled = false;

    const tasks = [];
    if (activeStatus !== 'running') {
      tasks.push(
        fetchMatches({ status: 'running', game: selectedGame, perPage: 30 }).then((res) => {
          if (!cancelled) {
            setLiveCount(res.matches.length);
            mergeWatchedMatches(res.matches);
          }
        })
      );
    }

    if (favorites.length > 0 && activeStatus !== 'upcoming') {
      tasks.push(
        fetchMatches({ status: 'upcoming', game: '', perPage: 30 }).then((res) => {
          if (!cancelled) mergeWatchedMatches(res.matches);
        })
      );
    }

    Promise.allSettled(tasks);
    return () => {
      cancelled = true;
    };
  }, [activeStatus, selectedGame, favorites.length, mergeWatchedMatches]);

  // Auto-refresh a cada 60s quando estiver na aba "Ao Vivo"
  useEffect(() => {
    if (activeStatus !== 'running') return undefined;
    const timer = window.setInterval(() => {
      loadMatches({ silent: true });
    }, 60000);
    return () => window.clearInterval(timer);
  }, [activeStatus, loadMatches]);

  // Lista única de torneios/ligas presentes no feed atual
  const tournamentOptions = useMemo(() => {
    const map = new Map();
    for (const match of matches) {
      const key = `${match.league?.name || 'Outros'}`;
      if (!map.has(key)) {
        map.set(key, key);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [matches]);

  // Aplica filtros locais (Torneio, Busca textual, Meus Times)
  const filteredMatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return matches.filter((match) => {
      if (selectedTournament !== 'all') {
        const leagueName = match.league?.name || 'Outros';
        if (leagueName !== selectedTournament) return false;
      }

      if (onlyFavorites) {
        const hasFavTeam = (match.opponents || []).some((opp) =>
          favoriteIds.has(Number(opp?.opponent?.id))
        );
        if (!hasFavTeam) return false;
      }

      if (query) {
        const haystack = [
          match.name,
          match.league?.name,
          match.serie?.full_name,
          match.tournament?.name,
          match.videogame?.name,
          ...(match.opponents || []).map((o) => o?.opponent?.name),
          ...(match.opponents || []).map((o) => o?.opponent?.acronym),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [matches, selectedTournament, onlyFavorites, favoriteIds, searchQuery]);

  // Agrupa partidas por Liga + Torneio (estilo SofaScore / Flashscore)
  const groupedMatches = useMemo(() => {
    const groups = new Map();

    for (const match of filteredMatches) {
      const gameMeta = resolveGameMeta(match.videogame);
      const leagueName = match.league?.name || 'Torneio Internacional';
      const serieName = match.serie?.full_name || '';
      const tournamentName = match.tournament?.name || '';
      const groupKey = `${gameMeta.id}::${leagueName}::${tournamentName}`;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          key: groupKey,
          gameMeta,
          leagueName,
          serieName,
          tournamentName,
          items: [],
        });
      }
      groups.get(groupKey).items.push(match);
    }

    return Array.from(groups.values());
  }, [filteredMatches]);

  const handleResetFilters = () => {
    setSelectedGame('');
    setSelectedTournament('all');
    setSearchQuery('');
    setOnlyFavorites(false);
    setActiveStatus('running');
  };

  const handleOpenTeam = (team) => {
    setSelectedMatch(null);
    setSelectedTeam(team);
  };

  const handleOpenMatchFromTeam = (match) => {
    setSelectedTeam(null);
    setSelectedMatch(match);
  };

  const handleSelectNotificationMatch = (matchId) => {
    const found = watchedMap.get(Number(matchId)) || matches.find((m) => Number(m.id) === Number(matchId));
    if (found) {
      setSelectedMatch(found);
    }
  };

  const handleOpenProfileOrAuth = (tab = 'teams') => {
    if (user) {
      setProfileModalState({ open: true, tab });
    } else {
      setAuthModalState({ open: true, mode: 'login' });
    }
  };

  return (
    <div className="app-shell">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onlyFavorites={onlyFavorites}
        onToggleOnlyFavorites={() => setOnlyFavorites((prev) => !prev)}
        favoritesCount={favorites.length}
        onRefresh={() => loadMatches({ silent: true })}
        isRefreshing={isRefreshing}
        onResetFilters={handleResetFilters}
        user={user}
        profile={profile}
        onOpenAuth={(mode) => setAuthModalState({ open: true, mode })}
        onOpenProfile={(tab) => setProfileModalState({ open: true, tab })}
        notificationsProps={{
          isOpen: notifOpen,
          onToggle: () => setNotifOpen((prev) => !prev),
          onClose: () => setNotifOpen(false),
          notifications,
          unreadCount,
          browserPermission,
          onRequestBrowserPermission: requestBrowserPermission,
          onMarkAsRead: markAsRead,
          onMarkAllAsRead: markAllAsRead,
          onDelete: deleteNotification,
          onSelectNotificationMatch: handleSelectNotificationMatch,
          onOpenProfileSettings: () => handleOpenProfileOrAuth('settings'),
        }}
      />

      <main className="main-content">
        <div className="container">
          {/* Demo Mode Notice Banner */}
          {isDemo && !bannerDismissed && (
            <div className="status-banner" role="status">
              <div className="status-banner-left">
                <span className="status-badge">Prévia</span>
                <span>
                  {demoReason || 'Exibindo partidas de demonstração no momento.'}
                </span>
              </div>
              <button
                type="button"
                className="status-banner-dismiss"
                onClick={() => setBannerDismissed(true)}
              >
                Ocultar
              </button>
            </div>
          )}

          {/* Game Filter Pills (Modalidades) */}
          <nav className="game-filter-bar" aria-label="Filtrar por modalidade">
            {GAMES.map((game) => {
              const active = selectedGame === game.id;
              return (
                <button
                  key={game.slug}
                  type="button"
                  className={`game-pill ${active ? 'active' : ''}`}
                  style={{
                    '--game-accent': game.accent,
                    '--game-tint': game.bgTint,
                  }}
                  onClick={() => setSelectedGame(game.id)}
                  aria-pressed={active}
                >
                  <span className="game-pill-icon">
                    <GameIcon gameId={game.id} size={18} />
                  </span>
                  <span className="game-pill-labels">
                    <span className="game-pill-title">{game.label}</span>
                    {game.fullName && game.fullName !== game.label && (
                      <span className="game-pill-sub">{game.fullName}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Quick Favorite Teams Strip */}
          {(favorites.length > 0 || user) && (
            <div className="favorites-strip" aria-label="Seus times favoritos">
              <span className="favorites-strip-label">
                <StarIcon size={14} filled />
                {user ? 'Meus times:' : 'Favoritos locais:'}
              </span>
              {favorites.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  className="favorite-chip"
                  onClick={() => handleOpenTeam(team)}
                  title={`Ver perfil e partidas de ${team.name}`}
                >
                  <TeamLogo team={team} size={20} />
                  <span>{team.name}</span>
                </button>
              ))}
              <button
                type="button"
                className="favorite-chip favorite-chip-add"
                onClick={() => handleOpenProfileOrAuth('teams')}
              >
                <PlusIcon size={13} />
                <span>{user ? 'Vincular times' : 'Salvar na conta'}</span>
              </button>
            </div>
          )}

          {/* Feed Toolbar: Status Tabs + Tournament Filter */}
          <div className="feed-toolbar">
            <div className="status-tabs" role="tablist" aria-label="Status das partidas">
              {STATUS_TABS.map((tab) => {
                const isActive = activeStatus === tab.id;
                const isLiveTab = tab.id === 'running';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`status-tab ${
                      isActive ? (isLiveTab ? 'active active-live' : 'active') : ''
                    }`}
                    onClick={() => setActiveStatus(tab.id)}
                  >
                    {isLiveTab && <span className="live-dot" />}
                    <span>{tab.label}</span>
                    {isLiveTab && liveCount !== null && (
                      <span className="tab-count">{liveCount}</span>
                    )}
                    {!isLiveTab && isActive && !loading && (
                      <span className="tab-count">{filteredMatches.length}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="toolbar-right">
              <select
                className="tournament-select"
                value={selectedTournament}
                onChange={(e) => setSelectedTournament(e.target.value)}
                aria-label="Filtrar por torneio"
              >
                <option value="all">Todos os torneios ({tournamentOptions.length})</option>
                {tournamentOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <span className="meta-info">
                {lastUpdated && <span>Atualizado às {formatLocalTime(lastUpdated)}</span>}
              </span>
            </div>
          </div>

          {/* Content States: Loading / Error / Empty / Grouped Feed */}
          {loading ? (
            <div className="skeleton-list" aria-busy="true" aria-label="Carregando partidas">
              {[1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="skeleton-card" />
              ))}
            </div>
          ) : error ? (
            <div className="state-card" role="alert">
              <h3>Não foi possível carregar as partidas</h3>
              <p>{error}</p>
              <button type="button" className="btn-primary" onClick={() => loadMatches()}>
                Tentar novamente
              </button>
            </div>
          ) : groupedMatches.length === 0 ? (
            <div className="state-card">
              <h3>Nenhuma partida encontrada</h3>
              <p>
                {onlyFavorites
                  ? favorites.length === 0
                    ? 'Você ainda não vinculou nenhum time. Clique na estrela de um time ou abra seu perfil para buscar e vincular seus times.'
                    : 'Nenhum dos seus times vinculados tem partidas nesta aba ou filtro atual.'
                  : 'Não há partidas correspondentes aos filtros selecionados no momento.'}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                {onlyFavorites && favorites.length === 0 && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => handleOpenProfileOrAuth('teams')}
                  >
                    {user ? 'Buscar e Vincular Times' : 'Entrar e Vincular Times'}
                  </button>
                )}
                {(onlyFavorites || searchQuery || selectedTournament !== 'all' || selectedGame) && (
                  <button type="button" className="btn-secondary" onClick={handleResetFilters}>
                    Limpar filtros
                  </button>
                )}
                {activeStatus === 'running' && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setActiveStatus('upcoming')}
                  >
                    Ver Próximas Partidas
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="tournament-groups">
              {groupedMatches.map((group) => (
                <section
                  key={group.key}
                  className="tournament-section"
                  style={{ '--group-accent': group.gameMeta.accent }}
                >
                  <div
                    className="tournament-header"
                    style={{
                      background: `linear-gradient(90deg, ${group.gameMeta.accent}1a 0%, rgba(255, 255, 255, 0.02) 55%)`,
                    }}
                  >
                    <div className="tournament-title-wrap">
                      <span
                        className="tournament-game-emblem"
                        style={{
                          background: group.gameMeta.bgTint,
                          color: group.gameMeta.accent,
                          borderColor: `${group.gameMeta.accent}55`,
                        }}
                        title={group.gameMeta.fullName || group.gameMeta.label}
                      >
                        <GameIcon gameId={group.gameMeta.id} size={18} />
                      </span>
                      <div className="tournament-heading-stack">
                        <div className="tournament-title-line">
                          <span
                            className="game-badge"
                            style={{
                              background: group.gameMeta.bgTint,
                              color: group.gameMeta.accent,
                              borderColor: `${group.gameMeta.accent}44`,
                            }}
                          >
                            {group.gameMeta.fullName || group.gameMeta.shortLabel}
                          </span>
                          <span className="tournament-name">
                            {group.leagueName}
                            {group.serieName ? ` · ${group.serieName}` : ''}
                          </span>
                        </div>
                        {group.tournamentName && (
                          <span className="tournament-phase">{group.tournamentName}</span>
                        )}
                      </div>
                    </div>
                    <span className="tournament-count">
                      {group.items.length} {group.items.length === 1 ? 'partida' : 'partidas'}
                    </span>
                  </div>

                  <div className="match-list">
                    {group.items.map((match) => (
                      <MatchCard
                        key={match.id}
                        match={match}
                        nowMs={nowMs}
                        isFavorite={isFavorite}
                        onToggleFavorite={toggleFavorite}
                        onSelectMatch={setSelectedMatch}
                        onSelectTeam={handleOpenTeam}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <div className="container footer-inner">
          <span>EV · Esports Viewer — CS2, League of Legends, Valorant, Dota 2 &amp; Rocket League</span>
          <span>
            Todos os horários são exibidos no seu fuso local
          </span>
        </div>
      </footer>

      {/* Match Details Modal */}
      {selectedMatch && (
        <MatchDetailModal
          match={selectedMatch}
          nowMs={nowMs}
          isFavorite={isFavorite}
          onToggleFavorite={toggleFavorite}
          onSelectTeam={handleOpenTeam}
          onClose={() => setSelectedMatch(null)}
        />
      )}

      {/* Team Profile & Roster Modal */}
      {selectedTeam && (
        <TeamProfileModal
          selectedTeam={selectedTeam}
          isDemo={isDemo}
          isFavorite={isFavorite}
          onToggleFavorite={toggleFavorite}
          onSelectMatch={handleOpenMatchFromTeam}
          onClose={() => setSelectedTeam(null)}
        />
      )}

      {/* Auth Modal (Login / Cadastro) */}
      <AuthModal
        isOpen={authModalState.open}
        initialMode={authModalState.mode}
        onClose={() => setAuthModalState((prev) => ({ ...prev, open: false }))}
      />

      {/* User Profile, Linked Teams & Notification Preferences Modal */}
      <UserProfileModal
        isOpen={profileModalState.open}
        initialTab={profileModalState.tab}
        isDemo={isDemo}
        favorites={favorites}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onToggleTeamNotification={toggleTeamNotification}
        watchedMatches={watchedMatches}
        browserPermission={browserPermission}
        onRequestBrowserPermission={requestBrowserPermission}
        onSendTestNotification={sendTestNotification}
        onOpenTeamProfile={handleOpenTeam}
        onSelectMatch={setSelectedMatch}
        onClose={() => setProfileModalState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
