# PLAN.md — Esports Viewer

> **Como usar este arquivo na Antigravity IDE:** abra a pasta `F:\Projetos\Esports Viewer` na IDE e, no chat do agente, referencie `@PLAN.md` (ex.: `@PLAN.md Vamos começar pela Etapa 1`).

---

## 1. Visão Geral do Projeto

O **Esports Viewer** é uma aplicação web em **React + Vite** estilo *"SofaScore / Flashscore dos Esports"*, permitindo acompanhar em um único lugar partidas **ao vivo**, **próximas** e **encerradas** de múltiplos jogos competitivos (**CS2, League of Legends, Valorant, Dota 2, Rocket League**).

### Funcionalidades Alvo
1. **Feed de Partidas em 3 Abas:**
   - **Ao Vivo:** badge indicador + placar atual dos mapas.
   - **Próximas:** data/hora convertida para o fuso local do usuário e contagem regressiva.
   - **Encerradas:** placar final e destaque para o vencedor.
2. **Filtro por Jogo e Torneio:** alternar entre Todos, CS2, LoL, Valorant, Dota 2, etc.
3. **Detalhes da Partida + Transmissões:** exibir informações do torneio, formato (Bo1/Bo3/Bo5), placar por mapa e links/player de stream (Twitch/YouTube) a partir do campo `streams_list`.
4. **Visualização de Time & Elenco:** ao clicar em um time, exibir logo, elenco atual (*roster*) e partidas recentes/futuras.
5. **Times Favoritos:** salvar times favoritos em `localStorage` com filtro rápido "Meus Times".

---

## 2. API Escolhida: PandaScore API

- **Plano:** *Fixtures Only* (Gratuito, sem necessidade de cartão de crédito).
- **Cadastro / Token:** https://pandascore.co/
- **Limites Gratuitos:**
  - **1.000 requisições/hora**
  - **60 requisições/minuto**
  - Cabeçalho útil para monitoramento: `X-Rate-Limit-Remaining`
- **O que está incluído no plano gratuito:** partidas (`running`, `upcoming`, `past`), placares básicos, jogos/mapas, ligas, séries, torneios, times, jogadores e `streams_list` (`raw_url`, `embed_url`, `language`).
- **O que NÃO está incluído no plano gratuito:** estatísticas detalhadas pós-jogo (KDA, economia) e WebSockets em tempo real. *(O projeto foi desenhado para entregar ótima experiência usando apenas o plano gratuito.)*

### Endpoints Principais
| Recurso | Endpoint | Observação |
| :--- | :--- | :--- |
| Partidas ao vivo | `GET /matches/running` | Pode prefixar com jogo |
| Próximas partidas | `GET /matches/upcoming` | Ordenável por `begin_at` |
| Partidas encerradas | `GET /matches/past` | Resultados recentes |
| Torneios / Ligas | `GET /tournaments`, `GET /leagues` | Fases e campeonatos |
| Times / Jogadores | `GET /teams`, `GET /players` | Logos e elencos |

> **Atenção ao prefixo dos jogos:** Exemplos de prefixo na URL: `/lol/matches/upcoming`, `/valorant/matches/upcoming`, `/dota2/matches/upcoming`, `/rl/matches/upcoming`. Para **Counter-Strike 2 (CS2)**, a PandaScore ainda usa o prefixo legado `/csgo/` (ex.: `/csgo/matches/running`).

---

## 3. Arquitetura do Proxy & Hospedagem (CORS e Segurança)

A PandaScore **bloqueia requisições diretas do navegador (CORS)** para proteger a API Key. Por isso, o front-end **nunca** deve chamar `api.pandascore.co` diretamente nem expor o token no código React.

### Estratégia Escolhida: Vercel Serverless Functions (`api/`)
- Criar funções serverless dentro da pasta `api/` na raiz do projeto (ex.: `api/matches.js`, `api/teams.js`).
- **Vantagem:** Front-end e Proxy ficam no **mesmo domínio** na Vercel (sem dor de cabeça com CORS).
- **Segurança:** O token fica salvo apenas em variável de ambiente (`PANDASCORE_TOKEN`) no `.env.local` (localmente) e nas *Environment Variables* do painel da Vercel (produção).
- **Cache grátis na CDN:** retornar `Cache-Control: s-maxage=60, stale-while-revalidate=120` nas respostas da função protege o limite de 1.000 req/hora.

#### Exemplo Base de `api/matches.js`
```js
export default async function handler(req, res) {
  const { status = 'upcoming', game = '', per_page = '20' } = req.query;
  const allowedStatuses = new Set(['running', 'upcoming', 'past']);
  const allowedGames = new Set(['', 'csgo', 'lol', 'valorant', 'dota2', 'rl']);

  if (!allowedStatuses.has(status) || !allowedGames.has(game)) {
    return res.status(400).json({ error: 'Parâmetros inválidos.' });
  }

  const prefix = game ? `/${game}` : '';
  const url = `https://api.pandascore.co${prefix}/matches/${status}?per_page=${encodeURIComponent(per_page)}`;

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${process.env.PANDASCORE_TOKEN}`,
      },
    });
    const data = await response.json();

    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao consultar a PandaScore API.' });
  }
}
```

#### Desenvolvimento Local
- **Opção A (recomendada para testar `api/`):** rodar o projeto com `npx vercel dev` (com `PANDASCORE_TOKEN` no `.env.local`).
- **Opção B (somente Vite):** configurar um `server.proxy` temporário no `vite.config.js` para desenvolvimento local enquanto o front-end chama `/api/...`.

*(Alternativa de deploy caso no futuro queira front no GitHub Pages: hospedar apenas o proxy em um **Cloudflare Worker** gratuito com `Access-Control-Allow-Origin` apontando para o domínio do front.)*

---

## 4. Estrutura Atual do Projeto

```text
F:\Projetos\Esports Viewer\
├── index.html
├── package.json         # React 19 + Vite 6
├── vite.config.js
├── .env.example         # Modelo com PANDASCORE_TOKEN
├── .gitignore
├── PLAN.md              # Este documento
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── App.css
    └── index.css
```

---

## 5. Roteiro de Desenvolvimento (Passo a Passo)

### Etapa 1 — Proxy Serverless e Camada de Serviço
- [ ] Criar conta gratuita na PandaScore, gerar o token e criar `.env.local` a partir de `.env.example`.
- [ ] Criar `api/matches.js` (e depois `api/teams.js`) com validação de query params e cache `s-maxage=60`.
- [ ] Criar camada `src/services/esportsApi.js` no front-end consumindo `/api/matches` (com fallback opcional de dados mockados para desenvolvimento offline).

### Etapa 2 — Layout e Feed de Partidas
- [ ] Definir design system dark voltado a Esports (cores, tipografia, cards de partida com logos dos times, placar, badge de jogo e torneio).
- [ ] Implementar navegação em 3 abas (**Ao Vivo**, **Próximas**, **Encerradas**).
- [ ] Implementar filtro por jogo (Todos, CS2, LoL, Valorant, Dota 2, Rocket League).
- [ ] Adicionar formatação de data/hora no fuso local (`Intl.DateTimeFormat`) e estados de *loading* (skeletons), erro e lista vazia.

### Etapa 3 — Detalhes da Partida e Streams
- [ ] Criar modal ou rota de detalhes da partida (ex.: usando `react-router-dom` ou drawer/modal).
- [ ] Exibir placar por mapa/jogo (`games`), fase do torneio e botão/embed das transmissões em `streams_list` (priorizando idioma `pt` quando disponível).

### Etapa 4 — Perfil de Times e Favoritos
- [ ] Criar visualização de time com elenco atual (`players`) e partidas do time.
- [ ] Implementar sistema de favoritos persistido em `localStorage` + toggle "Apenas meus favoritos".

### Etapa 5 — Polimento e Deploy
- [ ] Revisar responsividade (mobile e desktop) e acessibilidade básica.
- [ ] Subir o repositório no GitHub e conectar na **Vercel**.
- [ ] Configurar `PANDASCORE_TOKEN` nas *Environment Variables* da Vercel e validar o projeto em produção.
