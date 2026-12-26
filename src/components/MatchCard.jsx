import { resolveGameMeta } from '../constants/games.js';
import {
  formatCountdown,
  formatDayLabel,
  formatLocalTime,
  formatMatchFormat,
  getMatchTeams,
  sortStreamsByLanguage,
} from '../utils/formatters.js';
import GameIcon from './GameIcon.jsx';
import { StarIcon, TvIcon } from './Icons.jsx';
import TeamLogo from './TeamLogo.jsx';

export default function MatchCard({
  match,
  nowMs,
  isFavorite,
  onToggleFavorite,
  onSelectMatch,
  onSelectTeam,
}) {
  const gameMeta = resolveGameMeta(match.videogame);
  const { teamA, teamB } = getMatchTeams(match);
  const isLive = match.status === 'running';
  const isFinished = match.status === 'finished';
  const isUpcoming = !isLive && !isFinished;

  const streams = sortStreamsByLanguage(match.streams_list);
  const hasPtStream = streams.some((s) => String(s.language || '').toLowerCase().startsWith('pt'));
  const games = Array.isArray(match.games) ? match.games : [];
  const activeMap = games.find((g) => g.status === 'running');
  const matchTime = match.begin_at || match.scheduled_at;

  const teamAFav = isFavorite(teamA.id);
  const teamBFav = isFavorite(teamB.id);

  const handleTeamClick = (event, team) => {
    event.stopPropagation();
    if (team?.id) {
      onSelectTeam(team);
    }
  };

  const handleFavoriteClick = (event, team) => {
    event.stopPropagation();
    if (team?.id) {
      onToggleFavorite(team);
    }
  };

  const handleCardKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectMatch(match);
    }
  };

  return (
    <article
      className={`match-card ${isLive ? 'is-live' : ''}`}
      style={{
        '--card-accent': gameMeta.accent,
        '--card-tint': gameMeta.bgTint,
      }}
      onClick={() => onSelectMatch(match)}
      onKeyDown={handleCardKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`Ver detalhes de ${teamA.name} contra ${teamB.name} (${gameMeta.label})`}
    >
      {/* Status / Time + Modality Tag Column */}
      <div className="match-status-col">
        <div className="match-status-top">
          {isLive && (
            <span className="live-badge">
              <span className="live-dot" />
              AO VIVO
            </span>
          )}
          {isFinished && <span className="finished-badge">FINAL</span>}
          {isUpcoming && (
            <span className="upcoming-time">
              {formatDayLabel(matchTime)} · {formatLocalTime(matchTime)}
            </span>
          )}
        </div>

        {isLive && (
          <span className="status-subtext">
            {activeMap ? `Mapa ${activeMap.position}` : 'Em andamento'}
          </span>
        )}
        {isUpcoming && (
          <span className="upcoming-countdown">{formatCountdown(matchTime, nowMs)}</span>
        )}
        {isFinished && (
          <span className="status-subtext">
            {formatDayLabel(match.end_at || matchTime)} · {formatLocalTime(match.end_at || matchTime)}
          </span>
        )}

        <span
          className="card-game-tag"
          style={{
            background: gameMeta.bgTint,
            color: gameMeta.accent,
            borderColor: `${gameMeta.accent}44`,
          }}
        >
          <GameIcon gameId={gameMeta.id} size={13} />
          <span>{gameMeta.fullName || gameMeta.label}</span>
        </span>
      </div>

      {/* Teams & Score Column */}
      <div className="match-teams-col">
        {/* Team A (Left) */}
        <div
          className={`team-side team-left ${
            isFinished && teamA.isWinner ? 'is-winner' : isFinished && teamB.isWinner ? 'is-loser' : ''
          }`}
        >
          {teamA.id && (
            <button
              type="button"
              className={`fav-star-btn ${teamAFav ? 'is-fav' : ''}`}
              onClick={(e) => handleFavoriteClick(e, teamA)}
              aria-label={teamAFav ? `Remover ${teamA.name} dos favoritos` : `Favoritar ${teamA.name}`}
              title={teamAFav ? 'Remover dos favoritos' : 'Favoritar time'}
            >
              <StarIcon size={15} filled={teamAFav} />
            </button>
          )}
          <button
            type="button"
            className="team-trigger"
            onClick={(e) => handleTeamClick(e, teamA)}
            title={teamA.id ? `Ver elenco e partidas de ${teamA.name}` : undefined}
          >
            <span className="team-text-block team-text-right">
              <span className="team-name">{teamA.name}</span>
              {teamA.acronym && teamA.acronym !== teamA.name && (
                <span className="team-acronym-sub">{teamA.acronym}</span>
              )}
            </span>
            <TeamLogo
              team={teamA}
              size={46}
              highlight={isFinished && teamA.isWinner}
            />
          </button>
        </div>

        {/* Center Score / VS */}
        {isUpcoming ? (
          <div className="vs-center-box">
            <span className="vs-pill">VS</span>
            <span className="vs-format">{formatMatchFormat(match)}</span>
          </div>
        ) : (
          <div className={`score-box ${isLive ? 'is-live' : ''}`}>
            <span className={`score-val ${isFinished && teamA.isWinner ? 'winner' : ''}`}>
              {teamA.score}
            </span>
            <span className="score-sep">:</span>
            <span className={`score-val ${isFinished && teamB.isWinner ? 'winner' : ''}`}>
              {teamB.score}
            </span>
          </div>
        )}

        {/* Team B (Right) */}
        <div
          className={`team-side team-right ${
            isFinished && teamB.isWinner ? 'is-winner' : isFinished && teamA.isWinner ? 'is-loser' : ''
          }`}
        >
          <button
            type="button"
            className="team-trigger"
            onClick={(e) => handleTeamClick(e, teamB)}
            title={teamB.id ? `Ver elenco e partidas de ${teamB.name}` : undefined}
          >
            <TeamLogo
              team={teamB}
              size={46}
              highlight={isFinished && teamB.isWinner}
            />
            <span className="team-text-block team-text-left">
              <span className="team-name">{teamB.name}</span>
              {teamB.acronym && teamB.acronym !== teamB.name && (
                <span className="team-acronym-sub">{teamB.acronym}</span>
              )}
            </span>
          </button>
          {teamB.id && (
            <button
              type="button"
              className={`fav-star-btn ${teamBFav ? 'is-fav' : ''}`}
              onClick={(e) => handleFavoriteClick(e, teamB)}
              aria-label={teamBFav ? `Remover ${teamB.name} dos favoritos` : `Favoritar ${teamB.name}`}
              title={teamBFav ? 'Remover dos favoritos' : 'Favoritar time'}
            >
              <StarIcon size={15} filled={teamBFav} />
            </button>
          )}
        </div>
      </div>

      {/* Format, Map Progress & Streams Column */}
      <div className="match-meta-col">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {games.length > 0 && !isUpcoming && (
            <span className="map-dots" title="Progresso dos mapas">
              {games.map((g) => (
                <span
                  key={g.id || g.position}
                  className={`map-dot ${g.status === 'finished' ? 'finished' : g.status === 'running' ? 'running' : ''}`}
                />
              ))}
            </span>
          )}
          <span className="format-badge">{formatMatchFormat(match)}</span>
        </div>

        {streams.length > 0 ? (
          <span className={`stream-indicator ${hasPtStream ? 'pt' : ''}`}>
            <TvIcon size={13} />
            <span>{hasPtStream ? 'Stream PT-BR' : `${streams.length} Stream${streams.length > 1 ? 's' : ''}`}</span>
          </span>
        ) : (
          <span className="status-subtext">Detalhes →</span>
        )}
      </div>
    </article>
  );
}
