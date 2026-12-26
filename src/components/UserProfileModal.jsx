import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, resolveGameMeta } from '../constants/games.js';
import { useAuth } from '../context/AuthContext.jsx';
import { searchTeams } from '../services/esportsApi.js';
import {
  formatDayLabel,
  formatLocalTime,
  formatMatchFormat,
  getMatchTeams,
} from '../utils/formatters.js';
import GameIcon from './GameIcon.jsx';
import {
  BellIcon,
  CameraIcon,
  CheckIcon,
  CloseIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  TrashIcon,
} from './Icons.jsx';
import TeamLogo from './TeamLogo.jsx';
import UserAvatar from './UserAvatar.jsx';

const ACCENT_SWATCHES = [
  { color: '#e5ff00', label: 'EV Volt' },
  { color: '#e89c28', label: 'Âmbar CS2' },
  { color: '#ff4655', label: 'Carmesim' },
  { color: '#22c55e', label: 'Verde Pro' },
  { color: '#2e90fa', label: 'Azul Arena' },
  { color: '#f4f6f8', label: 'Branco Titânio' },
];

export default function UserProfileModal({
  isOpen,
  initialTab = 'teams',
  isDemo,
  favorites,
  isFavorite,
  onToggleFavorite,
  onToggleTeamNotification,
  watchedMatches,
  browserPermission,
  onRequestBrowserPermission,
  onSendTestNotification,
  onOpenTeamProfile,
  onSelectMatch,
  onClose,
}) {
  const { user, profile, updateProfile, uploadAvatar, removeAvatar, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);

  // Busca de times para vincular ao perfil
  const [teamQuery, setTeamQuery] = useState('');
  const [teamGame, setTeamGame] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Personalização & Preferências do perfil
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [favoriteGame, setFavoriteGame] = useState('');
  const [bannerAccent, setBannerAccent] = useState('#e5ff00');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [notifyBrowser, setNotifyBrowser] = useState(true);
  const [notifyMinutes, setNotifyMinutes] = useState(15);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setPrefsMsg(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || '');
      setBio(profile.bio || '');
      setFavoriteGame(profile.favorite_game || '');
      setBannerAccent(profile.banner_accent || '#e5ff00');
      setAvatarUrlInput(profile.avatar_url || '');
      setNotifyBrowser(profile.notify_browser ?? true);
      setNotifyMinutes(profile.notify_minutes_before ?? 15);
    }
  }, [profile]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'teams') return undefined;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearching(true);
      searchTeams({ query: teamQuery, game: teamGame, isDemo })
        .then((res) => {
          if (!cancelled) setSearchResults(res.teams || []);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, activeTab, teamQuery, teamGame, isDemo]);

  const myTeamMatches = useMemo(() => {
    const ids = new Set(favorites.map((t) => Number(t.id)));
    if (ids.size === 0) return [];
    return watchedMatches.filter((m) =>
      (m.opponents || []).some((o) => ids.has(Number(o?.opponent?.id)))
    );
  }, [favorites, watchedMatches]);

  if (!isOpen || !user) return null;

  const activeAccent = bannerAccent || profile?.banner_accent || '#e5ff00';
  const activeDisplayName = displayName || profile?.display_name || user.email.split('@')[0];
  const activeAvatarUrl = avatarUrlInput.trim() || profile?.avatar_url || null;
  const activeFavGameMeta = favoriteGame
    ? GAMES.find((g) => g.id === favoriteGame)
    : null;

  const handlePhotoFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingPhoto(true);
    setPrefsMsg(null);
    try {
      const updated = await uploadAvatar(file);
      setAvatarUrlInput(updated?.avatar_url || '');
      setPrefsMsg({ type: 'success', text: 'Foto de perfil atualizada com sucesso!' });
    } catch (err) {
      setPrefsMsg({ type: 'error', text: err.message || 'Erro ao enviar foto.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setPrefsMsg(null);
    try {
      await removeAvatar();
      setAvatarUrlInput('');
      setPrefsMsg({ type: 'success', text: 'Foto de perfil removida.' });
    } catch (err) {
      setPrefsMsg({ type: 'error', text: err.message || 'Erro ao remover foto.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsMsg(null);
    try {
      const cleanedUrl = avatarUrlInput.trim();
      if (cleanedUrl && !/^https?:\/\//i.test(cleanedUrl)) {
        throw new Error('A URL da foto deve começar com http:// ou https://');
      }

      await updateProfile({
        display_name: displayName.trim() || user.email.split('@')[0],
        bio: bio.trim().slice(0, 180),
        favorite_game: favoriteGame,
        banner_accent: activeAccent,
        avatar_url: cleanedUrl || null,
        notify_browser: notifyBrowser,
        notify_minutes_before: Number(notifyMinutes),
      });
      setPrefsMsg({ type: 'success', text: 'Perfil personalizado e salvo na nuvem!' });
    } catch (err) {
      setPrefsMsg({ type: 'error', text: err.message || 'Erro ao salvar preferências.' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Perfil do usuário e times vinculados"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        {/* Personalized Banner Header */}
        <div
          className="modal-header profile-banner-header"
          style={{
            background: `linear-gradient(125deg, ${activeAccent}2e 0%, rgba(15, 20, 31, 0.96) 65%)`,
            borderBottomColor: `${activeAccent}44`,
          }}
        >
          <div className="profile-banner-identity">
            <div className="profile-avatar-editable">
              <UserAvatar
                avatarUrl={activeAvatarUrl}
                displayName={activeDisplayName}
                email={user.email}
                accent={activeAccent}
                size={64}
              />
              <button
                type="button"
                className="avatar-camera-btn"
                onClick={() => {
                  setActiveTab('settings');
                  fileInputRef.current?.click();
                }}
                disabled={uploadingPhoto}
                title="Alterar foto de perfil"
                aria-label="Alterar foto de perfil"
              >
                <CameraIcon size={14} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoFileChange}
                style={{ display: 'none' }}
              />
            </div>

            <div className="profile-banner-text">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.22rem' }}>
                  {activeDisplayName}
                </h2>
                {activeFavGameMeta && (
                  <span
                    className="game-badge"
                    style={{
                      background: activeFavGameMeta.bgTint,
                      color: activeFavGameMeta.accent,
                      borderColor: `${activeFavGameMeta.accent}55`,
                    }}
                  >
                    <GameIcon gameId={activeFavGameMeta.id} size={13} />
                    <span>{activeFavGameMeta.shortLabel}</span>
                  </span>
                )}
              </div>
              <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {user.email} · {favorites.length} time(s) vinculado(s)
              </p>
              {bio.trim() && (
                <p className="profile-banner-bio">{bio.trim()}</p>
              )}
            </div>
          </div>

          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar perfil">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Abas do Perfil */}
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'teams'}
              className={`auth-tab ${activeTab === 'teams' ? 'active' : ''}`}
              onClick={() => setActiveTab('teams')}
            >
              Meus Times ({favorites.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'updates'}
              className={`auth-tab ${activeTab === 'updates' ? 'active' : ''}`}
              onClick={() => setActiveTab('updates')}
            >
              Atualizações ({myTeamMatches.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'settings'}
              className={`auth-tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              Personalizar Perfil
            </button>
          </div>

          {/* ABA 1: GERENCIAR E VINCULAR TIMES */}
          {activeTab === 'teams' && (
            <>
              <section>
                <h3 className="section-heading">
                  <span>Times Vinculados ao seu Perfil</span>
                  <span style={{ fontSize: '0.72rem', color: '#4ade80' }}>Sincronizado na nuvem</span>
                </h3>

                {favorites.length > 0 ? (
                  <div className="linked-teams-list">
                    {favorites.map((team) => {
                      const notifOn = team.notify_enabled !== false;
                      return (
                        <div key={team.id} className="linked-team-row">
                          <button
                            type="button"
                            className="linked-team-info"
                            onClick={() => {
                              onClose();
                              onOpenTeamProfile(team);
                            }}
                          >
                            <TeamLogo team={team} size={40} />
                            <div>
                              <div className="linked-team-name">{team.name}</div>
                              <div className="linked-team-sub">
                                {team.acronym || 'Esports'} ·{' '}
                                {notifOn ? 'Alertas ativados' : 'Alertas pausados'}
                              </div>
                            </div>
                          </button>

                          <div className="linked-team-actions">
                            <button
                              type="button"
                              className={`btn-pill ${notifOn ? 'active-gold' : ''}`}
                              style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                              onClick={() => onToggleTeamNotification(team.id)}
                              title={notifOn ? 'Silenciar notificações deste time' : 'Ativar notificações deste time'}
                            >
                              <BellIcon size={14} off={!notifOn} />
                              <span>{notifOn ? 'Alertas ON' : 'Silenciado'}</span>
                            </button>

                            <button
                              type="button"
                              className="btn-icon"
                              style={{ width: 32, height: 32 }}
                              onClick={() => onToggleFavorite(team)}
                              aria-label={`Desvincular ${team.name}`}
                              title="Desvincular time"
                            >
                              <TrashIcon size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Você ainda não vinculou nenhum time. Use a busca abaixo para adicionar seus times favoritos!
                  </p>
                )}
              </section>

              <section>
                <h3 className="section-heading">
                  <span>Buscar e Vincular Novos Times</span>
                </h3>

                <div className="team-search-controls">
                  <div className="search-box" style={{ maxWidth: 'none' }}>
                    <SearchIcon size={15} />
                    <input
                      type="search"
                      className="search-input"
                      value={teamQuery}
                      onChange={(e) => setTeamQuery(e.target.value)}
                      placeholder="Buscar time (ex: FURIA, LOUD, T1, Sentinels, NAVI)..."
                    />
                  </div>

                  <select
                    className="tournament-select"
                    value={teamGame}
                    onChange={(e) => setTeamGame(e.target.value)}
                    aria-label="Filtrar busca de times por jogo"
                  >
                    {GAMES.map((g) => (
                      <option key={g.slug} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>

                {searching ? (
                  <div className="skeleton-list" style={{ marginTop: 12 }}>
                    <div className="skeleton-card" style={{ height: 56 }} />
                    <div className="skeleton-card" style={{ height: 56 }} />
                  </div>
                ) : searchResults.length > 0 ? (
                  <div className="team-search-grid">
                    {searchResults.slice(0, 12).map((team) => {
                      const linked = isFavorite(team.id);
                      const gMeta = resolveGameMeta(team.current_videogame);
                      return (
                        <div key={team.id} className="search-team-card">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <TeamLogo team={team} size={38} />
                            <div style={{ minWidth: 0 }}>
                              <div className="linked-team-name">{team.name}</div>
                              <div className="linked-team-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <span style={{ color: gMeta.accent, display: 'inline-flex' }}>
                                  <GameIcon gameId={gMeta.id} size={12} />
                                </span>
                                <span>
                                  {team.acronym ? `${team.acronym} · ` : ''}
                                  {gMeta.shortLabel || 'Esports'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            className={`btn-pill ${linked ? 'active-gold' : ''}`}
                            style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                            onClick={() => onToggleFavorite(team)}
                          >
                            {linked ? <CheckIcon size={13} /> : <PlusIcon size={13} />}
                            <span>{linked ? 'Vinculado' : 'Vincular'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ margin: '12px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Nenhum time encontrado para &ldquo;{teamQuery}&rdquo;.
                  </p>
                )}
              </section>
            </>
          )}

          {/* ABA 2: ATUALIZAÇÕES DOS MEUS TIMES */}
          {activeTab === 'updates' && (
            <section>
              <h3 className="section-heading">
                <span>Agenda e Resultados dos Seus Times</span>
              </h3>

              {myTeamMatches.length > 0 ? (
                <div className="team-matches-list">
                  {myTeamMatches.map((match) => {
                    const { teamA, teamB } = getMatchTeams(match);
                    const isLive = match.status === 'running';
                    const isFinished = match.status === 'finished';
                    const matchTime = match.begin_at || match.scheduled_at;
                    const gMeta = resolveGameMeta(match.videogame);

                    return (
                      <button
                        key={match.id}
                        type="button"
                        className="team-match-row"
                        onClick={() => {
                          onClose();
                          onSelectMatch(match);
                        }}
                      >
                        <div className="team-match-main">
                          <span className="team-match-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                            <span style={{ color: gMeta.accent, display: 'inline-flex' }}>
                              <GameIcon gameId={gMeta.id} size={14} />
                            </span>
                            <span>
                              {teamA.name} vs {teamB.name}
                            </span>
                          </span>
                          <span className="team-match-sub">
                            {gMeta.fullName || gMeta.shortLabel} · {match.league?.name || 'Torneio'} ·{' '}
                            {formatMatchFormat(match)} · {formatDayLabel(matchTime)}{' '}
                            {formatLocalTime(matchTime)}
                          </span>
                        </div>

                        <div className="team-match-right">
                          {isLive ? (
                            <span className="live-badge">
                              <span className="live-dot" />
                              {teamA.score} : {teamB.score}
                            </span>
                          ) : isFinished ? (
                            <span>
                              {teamA.score} : {teamB.score}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--accent-primary)', fontSize: '0.78rem' }}>
                              Próxima
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="state-card" style={{ padding: '28px 18px' }}>
                  <StarIcon size={22} />
                  <h3>Sem atualizações recentes</h3>
                  <p style={{ marginBottom: 0 }}>
                    {favorites.length === 0
                      ? 'Vincule seus times na aba "Meus Times" para acompanhar os jogos deles aqui.'
                      : 'Nenhum dos seus times vinculados tem partidas no período carregado no momento.'}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* ABA 3: PERSONALIZAR PERFIL, FOTO E NOTIFICAÇÕES */}
          {activeTab === 'settings' && (
            <form className="auth-form" onSubmit={handleSavePreferences}>
              {prefsMsg && (
                <div
                  className={`form-alert ${
                    prefsMsg.type === 'success' ? 'form-alert-success' : 'form-alert-error'
                  }`}
                >
                  {prefsMsg.text}
                </div>
              )}

              {/* Upload / Foto de Perfil */}
              <div className="avatar-upload-card">
                <UserAvatar
                  avatarUrl={activeAvatarUrl}
                  displayName={activeDisplayName}
                  email={user.email}
                  accent={activeAccent}
                  size={68}
                />

                <div className="avatar-upload-controls">
                  <div className="avatar-upload-title">Foto de Perfil</div>
                  <div className="avatar-upload-sub">
                    Envie uma imagem do seu dispositivo (PNG, JPG, WEBP ou GIF — máx. 2 MB) ou cole uma URL abaixo.
                  </div>
                  <div className="avatar-upload-buttons">
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '8px 13px', fontSize: '0.8rem' }}
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingPhoto}
                    >
                      <CameraIcon size={14} />
                      <span>{uploadingPhoto ? 'Enviando...' : 'Escolher Foto'}</span>
                    </button>

                    {activeAvatarUrl && (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '8px 12px', fontSize: '0.8rem' }}
                        onClick={handleRemovePhoto}
                        disabled={uploadingPhoto}
                      >
                        <TrashIcon size={13} />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <label className="form-field">
                <span>Ou URL direta de imagem (opcional)</span>
                <input
                  type="url"
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder="https://exemplo.com/minha-foto.png"
                />
              </label>

              <div className="profile-two-col">
                <label className="form-field">
                  <span>Nickname / Nome de exibição</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Seu nickname"
                    maxLength={40}
                  />
                </label>

                <div className="form-field">
                  <span>Cor de destaque do perfil</span>
                  <div className="accent-swatches">
                    {ACCENT_SWATCHES.map((swatch) => {
                      const selected = activeAccent.toLowerCase() === swatch.color.toLowerCase();
                      return (
                        <button
                          key={swatch.color}
                          type="button"
                          className={`accent-swatch ${selected ? 'selected' : ''}`}
                          style={{ backgroundColor: swatch.color }}
                          onClick={() => setBannerAccent(swatch.color)}
                          title={swatch.label}
                          aria-label={`Cor ${swatch.label}`}
                          aria-pressed={selected}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              <label className="form-field">
                <span>Bio / Frase do perfil ({bio.length}/180)</span>
                <textarea
                  className="profile-textarea"
                  value={bio}
                  onChange={(e) => setBio(e.target.value.slice(0, 180))}
                  placeholder="Ex: Torcedor da FURIA no CS2 e LOUD no Valorant..."
                  rows={2}
                  maxLength={180}
                />
              </label>

              <div className="form-field">
                <span>Modalidade principal (destaque no perfil)</span>
                <div className="fav-game-picker">
                  {GAMES.filter((g) => g.id !== '').map((game) => {
                    const selected = favoriteGame === game.id;
                    return (
                      <button
                        key={game.id}
                        type="button"
                        className={`fav-game-option ${selected ? 'selected' : ''}`}
                        style={{
                          '--game-accent': game.accent,
                          '--game-tint': game.bgTint,
                        }}
                        onClick={() => setFavoriteGame(selected ? '' : game.id)}
                        aria-pressed={selected}
                      >
                        <GameIcon gameId={game.id} size={15} />
                        <span>{game.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="section-divider" />

              <label className="form-field">
                <span>Avisar antes da partida começar</span>
                <select
                  className="tournament-select"
                  style={{ maxWidth: 'none', padding: '10px 12px' }}
                  value={notifyMinutes}
                  onChange={(e) => setNotifyMinutes(Number(e.target.value))}
                >
                  <option value={5}>5 minutos antes</option>
                  <option value={15}>15 minutos antes</option>
                  <option value={30}>30 minutos antes</option>
                  <option value={60}>1 hora antes</option>
                </select>
              </label>

              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={notifyBrowser}
                  onChange={(e) => setNotifyBrowser(e.target.checked)}
                />
                <span>
                  Receber alertas nativos do navegador quando um time vinculado entrar ao vivo ou
                  estiver prestes a jogar
                </span>
              </label>

              <div className="browser-perm-box">
                <div>
                  <strong>Permissão do navegador:</strong>{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {browserPermission === 'granted'
                      ? 'Permitida (alertas ativos)'
                      : browserPermission === 'denied'
                        ? 'Bloqueada nas configurações do navegador'
                        : browserPermission === 'unsupported'
                          ? 'Não suportado neste navegador'
                          : 'Ainda não solicitada'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {browserPermission === 'default' && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={onRequestBrowserPermission}
                    >
                      Permitir Notificações
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={onSendTestNotification}
                  >
                    <BellIcon size={14} />
                    Testar Alerta
                  </button>
                </div>
              </div>

              <div className="prefs-actions">
                <button type="submit" className="btn-primary" disabled={savingPrefs || uploadingPhoto}>
                  {savingPrefs ? 'Salvando...' : 'Salvar Perfil'}
                </button>

                <button type="button" className="btn-danger-outline" onClick={handleLogout}>
                  <LogOutIcon size={15} />
                  Sair da Conta
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
