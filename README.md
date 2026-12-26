# Krikbuzz Live 🏏

A mobile-first, real-time cricket match centre built with Node.js, Express, PostgreSQL and native WebSockets (`ws`). It includes a persistent demo match, ball replay, fan predictions, leaderboard, moderated chat and grounded match Q&A.

## Features

- JWT signup/login, bcrypt password hashing, server-enforced `fan` and `admin` roles.
- Always-live `demo` match; simulator writes a monotonically increasing `seq` and emits a delivery about every 2.5 seconds.
- Persist-before-broadcast delivery pipeline; WebSocket replay at `/ws?matchId=demo&since=<seq>`.
- Scorecard derives runs, wickets, legal overs and run rate from stored deliveries.
- One prediction per user / innings / over; prediction endpoint rejects requests after an over starts; scoring is 10 exact / 3 adjacent bucket.
- Match chat, five messages per ten seconds per user, moderation with a deterministic safety filter and optional OpenRouter moderation.
- AI commentary runs asynchronously after the ball broadcast. If the provider is unavailable, a factual deterministic fallback is used.
- Ask the match answers only supported questions from persisted ball records; unsupported questions receive an explicit limitation rather than fabricated stats.
- Responsive UI, loading/empty/error messages, accessible labels, keyboard-operable controls.

## Run locally

1. Install Node.js 18+ and run PostgreSQL locally, or create a PostgreSQL Atlas database.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and a long random `JWT_SECRET`.
3. Optional: set `OPENROUTER_API_KEY` for generated commentary and extra moderation. The app still runs without it.
4. Install and start:

```bash
npm install
npm run dev
```

5. Open `http://localhost:3000`. Health check: `GET http://localhost:3000/api/health`.

An admin is seeded at startup only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set and that email does not already exist. Change the example password before deployment. Never commit `.env`.

## Required API contract

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | No | `{ "status": "ok" }` |
| POST | `/api/auth/signup` | No | `{email,password,name}` |
| POST | `/api/auth/login` | No | `{email,password}` |
| GET | `/api/matches` | No | Match list |
| GET | `/api/matches/:id/balls?since=0` | No | Ordered balls after sequence |
| WS | `/ws?matchId=demo&since=0` | No | `ball`, `commentary`, `chat` events |
| POST | `/api/matches/:id/predictions` | Fan | `{innings,over,bucket}` |
| GET | `/api/matches/:id/leaderboard` | No | Ranked points |
| GET | `/api/matches/:id/chat` | No | Recent chat history |
| POST | `/api/matches/:id/chat` | Fan | `{text}` |
| POST | `/api/matches/:id/ask` | No | `{question}` → `{answer}` |
| POST | `/api/matches/:id/simulate` | Admin | Trigger one simulator tick |

For protected requests, send `Authorization: Bearer <token>`.

## WebSocket reconnect design

The client stores the highest processed `seq`. On reconnect it opens `/ws?matchId=demo&since=<lastSeq>`. The server registers the socket before querying the database and buffers live events while replay is in progress. It sends persisted events with `seq > since` in ascending order, then flushes buffered events whose sequence is newer than the replay watermark. The simulator persists each ball before broadcasting it. The client ignores duplicate or old sequence numbers. This closes the race between replay and live fan-out for a single server process.

## Deployment (Render)

- Create a PostgreSQL Atlas cluster and allow the Render service network to connect (use restricted IP access where possible).
- Push this repository to GitHub.
- Create a Render **Web Service** from the repository. Build command: `npm install`; start command: `npm start`.
- Add `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLIENT_ORIGIN`, and optionally `OPENROUTER_API_KEY` as Render environment variables.
- Keep the service on an always-on plan if the demo must stay live. Verify `/api/health`, signup/login, and the WebSocket in the deployed URL.
- Do not use ephemeral local files for persistent match state; PostgreSQL is the source of truth.

## Important production notes

This is a strong single-instance competition build, not yet a 100k-fan production deployment. At that scale, add Redis Pub/Sub (or a durable stream) for cross-instance fan-out, a shared rate-limit store, horizontal WebSocket gateways, database indexes/partitioning, CDN caching for static assets, backpressure and load shedding. Move AI work to a queue (BullMQ/Redis), cap provider timeouts, and keep match data queries separate from the LLM. For multi-instance replay, use a stream offset/watermark so all gateways agree on delivery order. Run load tests with 50+ WebSocket clients and measure p50/p95/p99 fan-out latency.

## Security checklist

- Replace the JWT secret and admin password; use HTTPS in production.
- Add email verification, password reset, stricter signup/login throttling and audit logs before public launch.
- Configure a strict `CLIENT_ORIGIN` allowlist and validate all payloads.
- The included moderation filter is a baseline, not a complete trust-and-safety system. Add provider moderation, user reporting, review queues and ban/appeal workflows for a real public community.

## Project structure

```text
krikbuzz-live/
├── public/             # Mobile-first frontend
├── src/models.js       # PostgreSQL schemas and indexes
├── src/ai.js           # Optional LLM + deterministic fallbacks
├── src/simulator.js    # Persistent demo ball simulator
├── server.js           # REST API, auth and WebSocket replay hub
├── ARCHITECTURE.md
└── tests/
```

## PWA / offline note

A lightweight service worker caches the app shell so the interface can reopen offline. Live API and WebSocket data still require a network connection; the last loaded score view may remain visible from the cached page but is not represented as fresh.


## PostgreSQL / Neon setup

This version uses PostgreSQL through the `pg` driver (Neon is supported). Set `DATABASE_URL` to the pooled Neon connection string from the Neon Connect dialog. Keep `sslmode=require` in the URL. Set a fresh random `JWT_SECRET`, then run `npm install` and `npm run dev`. On first startup, the server creates the required tables and the `demo` match automatically.

Do not commit `.env`; it contains database credentials and signing secrets.
