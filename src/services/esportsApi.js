import { getMockMatches, getMockTeamProfile, MOCK_TEAMS } from '../data/mockData.js';

export async function fetchMatches({ status = 'running', game = '', perPage = 30, forceDemo = false } = {}) {
  if (forceDemo) {
    return {
      matches: getMockMatches({ status, game }),
      isDemo: true,
      demoReason: 'Exibindo partidas de demonstração no momento.',
    };
  }

  const params = new URLSearchParams({
    status,
    game,
    per_page: String(perPage),
  });

  try {
    const response = await fetch(`/api/matches?${params.toString()}`);
    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      throw new Error('SERVICE_UNAVAILABLE');
    }

    const payload = await response.json();

    if (!response.ok) {
      if (response.status === 503 && payload?.code === 'SERVICE_UNAVAILABLE') {
        return {
          matches: getMockMatches({ status, game }),
          isDemo: true,
          demoReason: 'Feed ao vivo indisponível no momento — exibindo partidas de demonstração.',
        };
      }

      throw new Error(payload?.error || 'Não foi possível carregar as partidas no momento.');
    }

    const matches = Array.isArray(payload) ? payload : [];
    return {
      matches,
      isDemo: false,
      demoReason: null,
    };
  } catch (error) {
    if (error.message === 'SERVICE_UNAVAILABLE' || error.name === 'TypeError') {
      return {
        matches: getMockMatches({ status, game }),
        isDemo: true,
        demoReason: 'Não foi possível conectar ao servidor — exibindo partidas de demonstração.',
      };
    }

    throw error;
  }
}

export async function fetchTeamProfile(teamId, { isDemo = false, fallbackTeam = null } = {}) {
  if (!teamId) {
    throw new Error('Time inválido.');
  }

  if (isDemo) {
    const mock = getMockTeamProfile(teamId);
    if (mock) {
      return { ...mock, isDemo: true };
    }
    return {
      team: fallbackTeam || { id: teamId, name: 'Time', players: [] },
      matches: [],
      isDemo: true,
    };
  }

  try {
    const response = await fetch(`/api/teams?id=${encodeURIComponent(teamId)}`);
    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      throw new Error('SERVICE_UNAVAILABLE');
    }

    const payload = await response.json();

    if (!response.ok) {
      if (response.status === 503 && payload?.code === 'SERVICE_UNAVAILABLE') {
        const mock = getMockTeamProfile(teamId);
        if (mock) return { ...mock, isDemo: true };
      }
      throw new Error(payload?.error || 'Não foi possível carregar os dados do time.');
    }

    return {
      team: payload.team || fallbackTeam,
      matches: Array.isArray(payload.matches) ? payload.matches : [],
      isDemo: false,
    };
  } catch {
    const mock = getMockTeamProfile(teamId);
    if (mock) {
      return { ...mock, isDemo: true };
    }
    if (fallbackTeam) {
      return { team: fallbackTeam, matches: [], isDemo: true };
    }
    throw new Error('Não foi possível carregar os dados do time.');
  }
}

function searchMockTeams(query, game = '') {
  const q = String(query || '').trim().toLowerCase();
  return Object.values(MOCK_TEAMS).filter((team) => {
    if (game) {
      const slug = team.current_videogame?.slug || '';
      if (game === 'csgo' && slug !== 'cs-go') return false;
      if (game === 'lol' && slug !== 'league-of-legends') return false;
      if (game === 'valorant' && slug !== 'valorant') return false;
      if (game === 'dota2' && slug !== 'dota-2') return false;
      if (game === 'rl' && slug !== 'rl') return false;
    }
    if (!q) return true;
    return (
      team.name.toLowerCase().includes(q) ||
      String(team.acronym || '').toLowerCase().includes(q)
    );
  });
}

export async function searchTeams({ query = '', game = '', isDemo = false } = {}) {
  if (isDemo) {
    return { teams: searchMockTeams(query, game), isDemo: true };
  }

  const params = new URLSearchParams();
  if (query.trim()) params.set('search', query.trim());
  if (game) params.set('game', game);

  try {
    const response = await fetch(`/api/teams?${params.toString()}`);
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('SERVICE_UNAVAILABLE');
    }

    const payload = await response.json();
    if (!response.ok) {
      if (response.status === 503 && payload?.code === 'SERVICE_UNAVAILABLE') {
        return { teams: searchMockTeams(query, game), isDemo: true };
      }
      throw new Error(payload?.error || 'Não foi possível buscar times no momento.');
    }

    return {
      teams: Array.isArray(payload) ? payload : [],
      isDemo: false,
    };
  } catch {
    return { teams: searchMockTeams(query, game), isDemo: true };
  }
}
