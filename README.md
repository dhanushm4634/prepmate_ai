# PrepMate AI

Complete AI-powered English Communication and Placement Preparation Platform built with React, TypeScript, Tailwind CSS, Express, WebSockets/WebRTC, Drizzle ORM + PostgreSQL, Firebase Authentication, and the Gemini Interactions API (`@google/genai`).

## Project Structure

- `server.ts` — Express server + Vite dev middleware + `/ws/gd` WebSocket & WebRTC signaling server
- `src/db/schema.ts` — Normalized PostgreSQL schema (27 tables)
- `src/db/index.ts` — `pg.Pool` connection pool & Drizzle ORM instance
- `src/db/seed.ts` — Idempotent curriculum seed (16 technical subjects, curated interview questions, coding challenges, AI agent prompts, daily challenges)
- `src/server/ai/geminiClient.ts` — Server-side Gemini Interactions & Audio (`v1beta`) clients
- `src/server/ai/agents.ts` — Specialized AI agents (English Tutor, Mock Interviewer, GD Panel Orchestrator, Resume Analyzer, Coding Reviewer, TTS, STT)
- `src/server/utils/sandboxRunner.ts` — Isolated subprocess sandbox for JavaScript & Python coding challenges
- `src/server/routes/*` — Modular REST API routers
- `src/pages/*` — All 25 application views (Landing, Auth, Dashboard, English Tutor, Mock Interviews, Group Discussions, Technical Practice, Coding Studio, Resume Analyzer, Daily Challenges, Analytics, Achievements, Notifications, Profile, Settings, Admin Console)

## Environment Variables

- Node.js 22.x is used by `package.json`, `.nvmrc`, and the Vercel project setting. Vite 8 requires Node 22.12 or newer within that major.
- `DATABASE_URL` — Required in production; local development can omit it to use an ephemeral in-memory database. PostgreSQL migrations run during API startup.
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — Optional alternative to `DATABASE_URL`; all four are required together. `SQL_ADMIN_USER` and `SQL_ADMIN_PASSWORD` optionally override the migration credentials.
- `GEMINI_API_KEY` — Required for Gemini-powered AI features. It is server-only and requests go directly to Google Gemini; no AI Gateway endpoint is configured.
- `PORT`, `NODE_ENV`, `DISABLE_HMR` — Local/runtime settings. Hosting platforms normally provide `PORT` and `NODE_ENV`.
- `VITE_WS_BASE_URL` — Optional public build-time setting for an external WebSocket backend. The Vercel HTTP function does not include the WebSocket handlers from `server.ts`; deploy those handlers on a WebSocket-capable service and set this to that service's HTTPS origin to use live voice/group chat.
- Firebase web configuration is loaded from `firebase-applet-config.json` and is public client configuration, not a server secret.

On Vercel, configure `DATABASE_URL` and `GEMINI_API_KEY` as Production (and Preview if required) environment variables. Set the project Node.js version to 22.x in **Settings → General → Node.js Version**. Vite uses its default `/` asset base, while `vercel.json` routes `/api/*` to the Express function and other paths to the SPA entry point.

## Running Locally

```bash
npm install
npm run dev
npm run lint
npm run build
```

`npm start` serves the production frontend, API, and WebSockets from one port after `npm run build`.

## Render Deployment

- Runtime: Node.js 22; use the native Node web service (the Dockerfile is optional).
- Build command: `npm ci --legacy-peer-deps && npm run build`
- Start command: `npm start`
- Required environment variables: `DATABASE_URL`, `GEMINI_API_KEY`, and `NODE_ENV=production`. Render supplies `PORT`; do not hardcode it.
- `DATABASE_URL` must be a reachable PostgreSQL connection string. The server applies checked-in Drizzle migrations during startup. In production, a missing or unreachable database stops startup instead of silently using ephemeral memory.
- Firebase client configuration is read from the public `firebase-applet-config.json`; add the deployed Render hostname to Firebase Authentication's authorized domains.
- Render's Free web services sleep after 15 minutes without traffic, and Free Postgres databases expire after 30 days (1 GB, no backups). Use an external PostgreSQL provider if you need session history to last longer than the Free database lifetime. Gemini API usage is subject to Google's quota and pricing.

## Firebase Hosting + Cloud Run

This Vite/Express/WebSocket app uses Firebase Hosting for the static frontend and rewrites `/api/**` to a Cloud Run service. WebSockets connect directly to that service because Hosting is not used as the WebSocket origin. The `Dockerfile`, `.firebaserc`, and `firebase.json` are configured for service `prepmate-ai` in `asia-south1`.

Cloud Run requires a linked Cloud Billing account (Blaze for Firebase), the Cloud Run API, and Google Cloud CLI (`gcloud`). The project owner must enable billing and the API. Create Secret Manager secrets named `gemini-api-key` and `database-url`; use the Gemini key and a persistent PostgreSQL connection string as their values. Do not put either value in `firebase.json`, the Docker image, or a `VITE_` variable. The Firebase web-app config in `firebase-applet-config.json` is public client configuration, not a server secret.

Deploy the backend first, then build the Hosting assets against the resulting Cloud Run URL:

```powershell
gcloud config set project bionic-broker-vskhn
gcloud run deploy prepmate-ai --source . --region asia-south1 --allow-unauthenticated --port 8080 --timeout 3600 --max 1 --set-secrets=GEMINI_API_KEY=gemini-api-key:latest,DATABASE_URL=database-url:latest
$env:VITE_WS_BASE_URL = "https://<cloud-run-service-url>"
npm run build
firebase deploy --only hosting
```

The Cloud Run service is limited to one instance because live group-discussion signaling currently uses in-process state. The persistent `DATABASE_URL` is still required: the local PGlite fallback is ephemeral and is not suitable for Cloud Run. Firebase Hosting routes API calls to Cloud Run; WebSockets use `VITE_WS_BASE_URL` with `wss://`.

After deployment, the frontend URL is `https://bionic-broker-vskhn.web.app`. Add that hostname to Firebase Console > Authentication > Settings > Authorized domains if it is not already present. The Cloud Run URL is also the WebSocket origin and can be found with `gcloud run services describe prepmate-ai --region asia-south1 --format="value(status.url)"`.
