const ALLOWED_STATUSES = new Set(['running', 'upcoming', 'past']);
const ALLOWED_GAMES = new Set(['', 'csgo', 'lol', 'valorant', 'dota2', 'rl']);

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const token = process.env.PANDASCORE_TOKEN;
  if (!token || token === 'seu_token_pandascore_aqui') {
    return res.status(503).json({
      error: 'Serviço de partidas temporariamente indisponível.',
      code: 'SERVICE_UNAVAILABLE',
    });
  }

  const query = req.query || {};
  const status = String(query.status || 'upcoming');
  const game = String(query.game || '');
  const rawPerPage = Number.parseInt(String(query.per_page || '30'), 10);
  const perPage = Number.isFinite(rawPerPage)
    ? Math.min(Math.max(rawPerPage, 1), 50)
    : 30;
  const rawPage = Number.parseInt(String(query.page || '1'), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  if (!ALLOWED_STATUSES.has(status) || !ALLOWED_GAMES.has(game)) {
    return res.status(400).json({ error: 'Parâmetros inválidos.' });
  }

  const prefix = game ? `/${game}` : '';
  const sortParam =
    status === 'upcoming'
      ? '&sort=begin_at'
      : status === 'past'
        ? '&sort=-end_at'
        : '';

  const url = `https://api.pandascore.co${prefix}/matches/${status}?per_page=${perPage}&page=${page}${sortParam}`;

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: 'Não foi possível consultar as partidas no momento.',
      });
    }

    const cacheHeader =
      status === 'running'
        ? 's-maxage=30, stale-while-revalidate=60'
        : 's-maxage=60, stale-while-revalidate=120';

    res.setHeader('Cache-Control', cacheHeader);
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({
      error: 'Não foi possível conectar ao serviço de partidas.',
    });
  }
}
