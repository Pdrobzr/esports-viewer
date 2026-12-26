import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import matchesHandler from './api/matches.js';
import teamsHandler from './api/teams.js';

function createApiAdapter(handler) {
  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    req.query = Object.fromEntries(url.searchParams.entries());

    res.status = (statusCode) => {
      res.statusCode = statusCode;
      return res;
    };

    res.json = (payload) => {
      if (!res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify(payload));
      return res;
    };

    try {
      await handler(req, res);
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: err?.message || 'Erro interno no proxy local.' }));
    }
  };
}

function localApiMiddlewarePlugin() {
  return {
    name: 'esports-local-api-proxy',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      if (env.PANDASCORE_TOKEN && !process.env.PANDASCORE_TOKEN) {
        process.env.PANDASCORE_TOKEN = env.PANDASCORE_TOKEN;
      }

      server.middlewares.use('/api/matches', createApiAdapter(matchesHandler));
      server.middlewares.use('/api/teams', createApiAdapter(teamsHandler));
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiMiddlewarePlugin()],
});
