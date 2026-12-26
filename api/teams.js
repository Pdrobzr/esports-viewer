const ALLOWED_GAMES = new Set(['', 'csgo', 'lol', 'valorant', 'dota2', 'rl']);

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const token = process.env.PANDASCORE_TOKEN;
  if (!token || token === 'seu_token_pandascore_aqui') {
    return res.status(503).json({
      error: 'Serviço de times temporariamente indisponível.',
      code: 'SERVICE_UNAVAILABLE',
    });
  }

  const query = req.query || {};
  const id = query.id ? String(query.id).trim() : '';
  const game = String(query.game || '');
  const search = query.search ? String(query.search).trim() : '';

  if (!ALLOWED_GAMES.has(game)) {
    return res.status(400).json({ error: 'Jogo inválido.' });
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };

  try {
    if (id) {
      if (!/^\d+$/.test(id)) {
        return res.status(400).json({ error: 'ID do time inválido.' });
      }

      const [teamRes, matchesRes] = await Promise.all([
        fetch(`https://api.pandascore.co/teams/${id}`, { headers }),
        fetch(
          `https://api.pandascore.co/teams/${id}/matches?per_page=15&sort=-begin_at`,
          { headers }
        ),
      ]);

      if (!teamRes.ok) {
        return res.status(teamRes.status).json({
          error: 'Time não encontrado.',
        });
      }

      const team = await teamRes.json();
      const matches = matchesRes.ok ? await matchesRes.json() : [];

      res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
      return res.status(200).json({ team, matches });
    }

    const prefix = game ? `/${game}` : '';
    const params = new URLSearchParams({ per_page: '20' });
    if (search) {
      params.set('search[name]', search);
    }

    const response = await fetch(
      `https://api.pandascore.co${prefix}/teams?${params.toString()}`,
      { headers }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: 'Não foi possível buscar times no momento.',
      });
    }

    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({
      error: 'Não foi possível conectar ao serviço de times.',
    });
  }
}
