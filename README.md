# PlayNova 🎮

A mobile-friendly browser arcade with six built-in mini-games and a Node.js real-time multiplayer lobby.

## Current features
- Responsive game discovery homepage, search and category filters
- Saved games stored locally in the browser
- Six playable mini-games
- WebSocket-powered room creation and joining (up to 4 connected players per room)
- Express API health endpoint and published-game catalog endpoint
- Supabase-backed creator submission and administrator review API
- Dockerfile for running the API and Socket.IO server
- Security middleware, request rate limiting, input validation and environment-based secrets

## Project structure
- `index.html`, `style.css`, `script.js` — browser arcade
- `multiplayer.js` — real-time lobby client
- `server.js` — Express API and Socket.IO server
- `supabase/schema.sql` — database tables and row-level security policies
- `Dockerfile`, `.dockerignore` — container setup
- `.env.example` — required server configuration template

## Run the server locally
Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000. The lobby connects to the Socket.IO server on the same origin.

## Docker
```bash
docker build -t playnova .
docker run --env-file .env -p 3000:3000 playnova
```

## Supabase setup
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Add the project URL, anon key and service-role key to the server's environment. The service-role key must stay server-side and must never be committed.
4. Set `ADMIN_USER_IDS` to comma-separated Supabase Auth user UUIDs for trusted administrators.
5. Set `FRONTEND_ORIGIN` to the exact deployed frontend origin(s), comma-separated.

The creator endpoint accepts a hosted HTTPS game URL and stores a pending submission. An administrator can review pending submissions using the protected API. This first backend milestone does not yet upload game files to Supabase Storage, provide a complete sign-in UI, or embed third-party games in a sandbox. Those require a separate implementation and security review.

## API
- `GET /api/health` — server and configuration status
- `GET /api/games` — published games (empty until Supabase is configured and games are published)
- `POST /api/creator/submissions` — authenticated creator submission
- `GET /api/admin/submissions` — administrator queue
- `PATCH /api/admin/submissions/:id` — approve or reject a submission

## Deployment note
GitHub Pages can host the static arcade, but it cannot run this Node.js API or WebSocket server. Deploy the Node server to a Node-compatible host or run it with Docker, then configure the frontend Socket.IO client to use that server origin when the frontend and API are hosted separately.


The Node server serves the homepage and static assets as well as the API and Socket.IO endpoint, so one deployment can host the complete first version. Set FRONTEND_ORIGIN to the exact public site origin when deploying. Keep Supabase service-role credentials only in the hosting provider's secret environment settings.

## Render deployment
The repository includes render.yaml as a deployment blueprint. In Render, create a new Blueprint from this repository, review the service settings, and add Supabase environment secrets in the service dashboard before enabling creator submissions.
