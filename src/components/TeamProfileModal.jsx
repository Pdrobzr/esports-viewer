import { useEffect, useState } from 'react';
import { resolveGameMeta } from '../constants/games.js';
import { fetchTeamProfile } from '../services/esportsApi.js';
import {
  formatDayLabel,
  formatLocalTime,
  formatMatchFormat,
  getMatchTeams,
} from '../utils/formatters.js';
import CountryFlag from './CountryFlag.jsx';
import GameIcon from './GameIcon.jsx';
import { CloseIcon, StarIcon } from './Icons.jsx';
import TeamLogo from './TeamLogo.jsx';

export default function TeamProfileModal({
  selectedTeam,
  isDemo,
  isFavorite,
  onToggleFavorite,
  onSelectMatch,
  onClose,
}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!selectedTeam?.id) return undefined;

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchTeamProfile(selectedTeam.id, { isDemo, fallbackTeam: selectedTeam })
      .then((result) => {
        if (!cancelled) {
          setProfile(result);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Não foi possível carregar o perfil do time.');
          setProfile({ team: selectedTeam, matches: [] });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedTeam, isDemo]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!selectedTeam) return null;

  const team = profile?.team || selectedTeam;
  const players = Array.isArray(team?.players) ? team.players : [];
  const matches = Array.isArray(profile?.matches) ? profile.matches : [];
  const gameMeta = resolveGameMeta(team?.current_videogame);
  const fav = isFavorite(team.id);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil do time ${team.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div
          className="modal-header modal-header-tinted"
          style={{
            background: `linear-gradient(120deg, ${gameMeta.accent}1f 0%, rgba(15, 20, 31, 0.96) 62%)`,
          }}
        >
          <div>
            <span
              className="game-badge game-badge-prominent"
              style={{
                background: gameMeta.bgTint,
                color: gameMeta.accent,
                borderColor: `${gameMeta.accent}66`,
              }}
            >
              <GameIcon gameId={gameMeta.id} size={15} />
              <span>{gameMeta.fullName || gameMeta.label || 'Esports'}</span>
            </span>
            <h2 style={{ margin: '8px 0 0', fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>
              Perfil do Time &amp; Elenco
            </h2>
          </div>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Fechar perfil do time"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Team Hero */}
          <div className="team-hero">
            <div className="team-hero-left">
              <TeamLogo team={team} size={76} />
              <div>
                <h3 className="team-hero-name">{team.name}</h3>
                <div className="team-hero-meta">
                  {team.acronym && <span className="format-badge">{team.acronym}</span>}
                  {team.location && <CountryFlag code={team.location} size="md" showName />}
                  <span>· {players.length} jogadores listados</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className={`btn-pill ${fav ? 'active-gold' : ''}`}
              onClick={() => onToggleFavorite(team)}
            >
              <StarIcon size={15} filled={fav} />
              <span>{fav ? 'Nos Meus Times' : 'Favoritar Time'}</span>
            </button>
          </div>

          {error && (
            <p style={{ margin: 0, color: '#fda4af', fontSize: '0.84rem' }}>
              Aviso: {error}
            </p>
          )}

          {/* Roster Section */}
          <section>
            <h3 className="section-heading">
              <span>Elenco Atual (Roster)</span>
            </h3>

            {loading ? (
              <div className="roster-grid">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="skeleton-card" style={{ height: 68 }} />
                ))}
              </div>
            ) : players.length > 0 ? (
              <div className="roster-grid">
                {players.map((player) => {
                  const fullName = [player.first_name, player.last_name].filter(Boolean).join(' ');
                  const initials = String(player.name || 'P').slice(0, 2).toUpperCase();
                  return (
                    <div key={player.id || player.name} className="player-card">
                      <div className="player-avatar">
                        {player.image_url ? (
                          <img src={player.image_url} alt={player.name} loading="lazy" />
                        ) : (
                          <span>{initials}</span>
                        )}
                      </div>
                      <div className="player-info">
                        <div className="player-nick-row">
                          <CountryFlag code={player.nationality} size="sm" />
                          <span className="player-nick">{player.name}</span>
                        </div>
                        {fullName && <div className="player-realname">{fullName}</div>}
                        <div className="player-tags">
                          {player.role && <span className="player-role">{player.role}</span>}
                          {player.age && <span>{player.age} anos</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Elenco indisponível para este time no momento.
              </p>
            )}
          </section>

          {/* Team Matches Section */}
          <section>
            <h3 className="section-heading">
              <span>Partidas Recentes e Próximas</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {matches.length} partida(s)
              </span>
            </h3>

            {loading ? (
              <div className="skeleton-list">
                <div className="skeleton-card" style={{ height: 60 }} />
                <div className="skeleton-card" style={{ height: 60 }} />
              </div>
            ) : matches.length > 0 ? (
              <div className="team-matches-list">
                {matches.map((match) => {
                  const { teamA, teamB } = getMatchTeams(match);
                  const isLive = match.status === 'running';
                  const isFinished = match.status === 'finished';
                  const teamWon = isFinished && match.winner_id === team.id;
                  const matchTime = match.begin_at || match.scheduled_at;

                  return (
                    <button
                      key={match.id}
                      type="button"
                      className="team-match-row"
                      onClick={() => onSelectMatch(match)}
                    >
                      <div className="team-match-main">
                        <span className="team-match-title">
                          {teamA.name} vs {teamB.name}
                        </span>
                        <span className="team-match-sub">
                          {match.league?.name || 'Torneio'} · {formatMatchFormat(match)} ·{' '}
                          {formatDayLabel(matchTime)} {formatLocalTime(matchTime)}
                        </span>
                      </div>

                      <div className="team-match-right">
                        {isLive ? (
                          <span className="live-badge">
                            <span className="live-dot" />
                            {teamA.score} : {teamB.score}
                          </span>
                        ) : isFinished ? (
                          <span style={{ color: teamWon ? '#4ade80' : '#f87171' }}>
                            {teamWon ? 'V' : 'D'} · {teamA.score} : {teamB.score}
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
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Nenhuma partida recente ou agendada encontrada para este time.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
