import { useEffect, useMemo, useState } from 'react';
import { resolveGameMeta } from '../constants/games.js';
import {
  buildSafeEmbedUrl,
  formatCountdown,
  formatDuration,
  formatFullDateTime,
  formatMatchFormat,
  getLanguageLabel,
  getMatchTeams,
  getStreamProvider,
  sortStreamsByLanguage,
} from '../utils/formatters.js';
import GameIcon from './GameIcon.jsx';
import { CloseIcon, ExternalLinkIcon, PlayIcon, StarIcon, TrophyIcon, TvIcon } from './Icons.jsx';
import TeamLogo from './TeamLogo.jsx';

export default function MatchDetailModal({
  match,
  nowMs,
  isFavorite,
  onToggleFavorite,
  onSelectTeam,
  onClose,
}) {
  const streams = useMemo(() => sortStreamsByLanguage(match?.streams_list), [match]);
  const [selectedStreamIdx, setSelectedStreamIdx] = useState(0);
  const [showEmbed, setShowEmbed] = useState(false);

  useEffect(() => {
    setSelectedStreamIdx(0);
    setShowEmbed(false);
  }, [match?.id]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!match) return null;

  const gameMeta = resolveGameMeta(match.videogame);
  const { teamA, teamB } = getMatchTeams(match);
  const isLive = match.status === 'running';
  const isFinished = match.status === 'finished';
  const isUpcoming = !isLive && !isFinished;
  const matchTime = match.begin_at || match.scheduled_at;
  const games = Array.isArray(match.games) ? match.games : [];

  const activeStream = streams[selectedStreamIdx] || streams[0] || null;
  const embedUrl = activeStream ? buildSafeEmbedUrl(activeStream) : null;

  const getWinnerName = (winnerId) => {
    if (!winnerId) return null;
    if (winnerId === teamA.id) return teamA.name;
    if (winnerId === teamB.id) return teamB.name;
    return 'Vencedor definido';
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes da partida ${teamA.name} vs ${teamB.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" style={{ '--modal-game-accent': gameMeta.accent }}>
        <div
          className="modal-header modal-header-tinted"
          style={{
            background: `linear-gradient(120deg, ${gameMeta.accent}1f 0%, rgba(15, 20, 31, 0.96) 62%)`,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span
                className="game-badge game-badge-prominent"
                style={{
                  background: gameMeta.bgTint,
                  color: gameMeta.accent,
                  borderColor: `${gameMeta.accent}66`,
                }}
              >
                <GameIcon gameId={gameMeta.id} size={15} />
                <span>{gameMeta.fullName || gameMeta.label}</span>
              </span>
              <span className="format-badge">{formatMatchFormat(match)}</span>
              {isLive && (
                <span className="live-badge">
                  <span className="live-dot" />
                  AO VIVO
                </span>
              )}
              {isFinished && <span className="finished-badge">ENCERRADA</span>}
            </div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
              {match.league?.name || 'Torneio'} {match.serie?.full_name ? `· ${match.serie.full_name}` : ''}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {match.tournament?.name || 'Fase principal'} · {formatFullDateTime(matchTime)}
              {isUpcoming && (
                <span style={{ color: 'var(--accent-primary)', marginLeft: 8, fontFamily: 'var(--font-mono)' }}>
                  ({formatCountdown(matchTime, nowMs)})
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Fechar detalhes da partida"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Scoreboard Hero */}
          <div className="detail-scoreboard">
            <div className="detail-team-card">
              <button
                type="button"
                className="detail-team-btn"
                onClick={() => teamA.id && onSelectTeam(teamA)}
                disabled={!teamA.id}
              >
                <TeamLogo team={teamA} size={76} highlight={isFinished && teamA.isWinner} />
                <span
                  className="detail-team-name"
                  style={{ color: isFinished && teamA.isWinner ? '#4ade80' : undefined }}
                >
                  {teamA.name}
                </span>
              </button>
              {teamA.id && (
                <button
                  type="button"
                  className={`btn-pill ${isFavorite(teamA.id) ? 'active-gold' : ''}`}
                  onClick={() => onToggleFavorite(teamA)}
                  style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                >
                  <StarIcon size={13} filled={isFavorite(teamA.id)} />
                  <span>{isFavorite(teamA.id) ? 'Favorito' : 'Favoritar'}</span>
                </button>
              )}
            </div>

            <div className="detail-score-center">
              {isUpcoming ? (
                <span className="vs-pill" style={{ fontSize: '1.05rem', padding: '9px 20px' }}>
                  VS
                </span>
              ) : (
                <div className="detail-big-score">
                  <span style={{ color: isFinished && teamA.isWinner ? '#4ade80' : undefined }}>
                    {teamA.score}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '1.4rem' }}>:</span>
                  <span style={{ color: isFinished && teamB.isWinner ? '#4ade80' : undefined }}>
                    {teamB.score}
                  </span>
                </div>
              )}
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Clique no escudo para ver o elenco
              </span>
            </div>

            <div className="detail-team-card">
              <button
                type="button"
                className="detail-team-btn"
                onClick={() => teamB.id && onSelectTeam(teamB)}
                disabled={!teamB.id}
              >
                <TeamLogo team={teamB} size={76} highlight={isFinished && teamB.isWinner} />
                <span
                  className="detail-team-name"
                  style={{ color: isFinished && teamB.isWinner ? '#4ade80' : undefined }}
                >
                  {teamB.name}
                </span>
              </button>
              {teamB.id && (
                <button
                  type="button"
                  className={`btn-pill ${isFavorite(teamB.id) ? 'active-gold' : ''}`}
                  onClick={() => onToggleFavorite(teamB)}
                  style={{ padding: '5px 11px', fontSize: '0.76rem' }}
                >
                  <StarIcon size={13} filled={isFavorite(teamB.id)} />
                  <span>{isFavorite(teamB.id) ? 'Favorito' : 'Favoritar'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Placar por Mapa / Jogo */}
          <section>
            <h3 className="section-heading">
              <span>Mapas / Jogos da Série</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {games.length > 0 ? `${games.length} mapa(s)` : formatMatchFormat(match)}
              </span>
            </h3>

            {games.length > 0 ? (
              <div className="maps-grid">
                {games.map((game, idx) => {
                  const winnerName = getWinnerName(game.winner?.id);
                  const duration = formatDuration(game.length);
                  const mapLive = game.status === 'running';
                  const mapFinished = game.status === 'finished';

                  return (
                    <div key={game.id || idx} className={`map-card ${mapLive ? 'running' : ''}`}>
                      <div className="map-card-top">
                        <span>MAPA {game.position || idx + 1}</span>
                        <span>
                          {mapLive ? '● AO VIVO' : mapFinished ? duration || 'Finalizado' : 'Aguardando'}
                        </span>
                      </div>

                      <div className={`map-winner-line ${winnerName ? 'has-winner' : ''}`}>
                        {winnerName ? (
                          <>
                            <TrophyIcon size={14} />
                            <span>{winnerName}</span>
                          </>
                        ) : mapLive ? (
                          <span style={{ color: '#ff6b81' }}>Partida em andamento</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Não iniciado</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Os dados mapa a mapa ainda não foram disponibilizados pela liga.
              </p>
            )}
          </section>

          {/* Transmissões */}
          <section>
            <h3 className="section-heading">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <TvIcon size={15} />
                Transmissões ({streams.length})
              </span>
              {streams.some((s) => String(s.language || '').toLowerCase().startsWith('pt')) && (
                <span style={{ fontSize: '0.72rem', color: '#4ade80' }}>PT-BR priorizado</span>
              )}
            </h3>

            {streams.length > 0 ? (
              <>
                <div className="streams-bar">
                  {streams.map((stream, index) => {
                    const lang = getLanguageLabel(stream.language);
                    const isPt = lang.startsWith('PT');
                    return (
                      <button
                        key={`${stream.raw_url || stream.embed_url}-${index}`}
                        type="button"
                        className={`stream-chip ${index === selectedStreamIdx ? 'active' : ''}`}
                        onClick={() => setSelectedStreamIdx(index)}
                      >
                        <span className={`lang-tag ${isPt ? 'pt' : ''}`}>{lang}</span>
                        <span>{getStreamProvider(stream)}</span>
                        {stream.official && (
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Oficial</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeStream && (
                  <div className="stream-actions">
                    {embedUrl && (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => setShowEmbed((prev) => !prev)}
                      >
                        <PlayIcon size={14} />
                        <span>{showEmbed ? 'Ocultar Player' : 'Assistir Aqui (Embed)'}</span>
                      </button>
                    )}

                    {activeStream.raw_url && (
                      <a
                        href={activeStream.raw_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                      >
                        <span>Abrir no {getStreamProvider(activeStream)}</span>
                        <ExternalLinkIcon size={14} />
                      </a>
                    )}
                  </div>
                )}

                {showEmbed && embedUrl && (
                  <div className="stream-embed-wrap">
                    <iframe
                      src={embedUrl}
                      title={`Transmissão ${teamA.name} vs ${teamB.name}`}
                      allowFullScreen
                      allow="autoplay; fullscreen; encrypted-media"
                    />
                  </div>
                )}
              </>
            ) : (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Nenhuma transmissão oficial cadastrada para esta partida no momento.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
