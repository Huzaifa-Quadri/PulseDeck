# PulseDeck — Uptime Monitor & Keep-Alive

Keeps your free-tier deployments (Render, etc.) warm by pinging their health endpoint on
a schedule, records every call + response, shows uptime/latency, and **emails you when an
app goes down** (and when it recovers).

> A browser tab alone can't do this — it only pings while open, hits CORS on cross-origin
> health checks, and can't send email. So PulseDeck is a **React frontend** (display +
> control) plus a small **Node backend** (scheduler + storage + email) that runs 24/7.

## How it works

```
┌──────────────┐   REST + SSE   ┌─────────────────────┐   server-side fetch   ┌──────────────┐
│  Frontend    │ ─────────────▶ │  Backend (Express)  │ ───────────────────▶ │ Your apps    │
│  React/Vite  │ ◀───heartbeat──│  Mongo · Nodemailer │   (no CORS, real     │ /health      │
│  → Vercel    │                │  → Render free      │    status codes)     │ on Render…   │
└──────────────┘                └─────────▲───────────┘                       └──────────────┘
                                          │ POST /api/tick every ~5 min
                                   ┌──────┴───────┐
                                   │ cron-job.org │  ← wakes Render + drives the schedule
                                   └──────────────┘
```

The external cron hitting `/api/tick` both **wakes** the (otherwise-sleeping) free Render
service and **triggers** a round of checks. `/api/tick` only checks apps whose interval has
elapsed, so per-app intervals (1–30 min, default 5) work on a fixed 5-min cron.

## Features

- Add apps with **name, live URL, optional health route** (defaults to `/health`), and a
  per-app **check interval (1–30 min)**.
- **Dashboard** — animated stat cards (total / alive / down / avg uptime / latency / checks
  today), 24h uptime + latency chart, recent activity.
- **All Apps** — card grid with **Alive / Down / Paused** filters, search, live **heartbeat
  pulse** on each card when a check lands (via SSE), **pause/resume**, check-now, edit, delete.
- **App detail** — response-time + up/down charts over **24h / 7d / 30d** and a full check log.
- **Email alerts** via Nodemailer on down→ and recovery, only on state change (no spam).

## Project layout

```
/            React + Vite frontend  → Vercel
/server      Express + Mongoose + Nodemailer  → Render free
```

## Local development

### 1. Backend
```bash
cd server
cp .env.example .env        # fill MONGODB_URI (+ SMTP for email)
npm install
npm run dev                 # http://localhost:4000
```
Get a free `MONGODB_URI` from [MongoDB Atlas](https://www.mongodb.com/atlas) (M0 tier).
For email testing without a real inbox, use [Mailtrap](https://mailtrap.io) SMTP creds.

### 2. Frontend
```bash
# in repo root
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:5173
```

### 3. Drive checks locally
The scheduler is triggered by hitting `/api/tick` (no internal timer, matching prod):
```bash
curl -X POST http://localhost:4000/api/tick -H "x-cron-secret: <CRON_SECRET>"
```
Add an app in the UI (it runs one check immediately), then fire `/api/tick` and watch the
card heartbeat pulse in real time.

## Deployment

### Backend → Render (free)
1. Push this repo to GitHub.
2. Render → **New → Blueprint**, pick the repo (`server/render.yaml` is detected), or create
   a Web Service with root `server/`, build `npm install && npm run build`, start `npm start`.
3. Set env vars: `MONGODB_URI`, `CORS_ORIGIN` (your Vercel URL), `CRON_SECRET`, `ALERT_EMAIL`,
   and `SMTP_*`. Health check path `/api/health`.

### Frontend → Vercel
1. Import the repo, framework **Vite**, root = repo root.
2. Env var `VITE_API_URL` = your Render URL (e.g. `https://pulsedeck-server.onrender.com`).
3. Deploy.

### Keep-alive cron → cron-job.org (free)
- Create a job: **POST** `https://<your-render-url>/api/tick`
- Header `X-Cron-Secret: <same value as CRON_SECRET>`
- Schedule **every 5 minutes**. This keeps the backend awake and runs due checks 24/7.

## Environment variables

**Backend (`server/.env`)** — see `server/.env.example`
`PORT`, `CORS_ORIGIN`, `MONGODB_URI`, `CRON_SECRET`, `ALERT_EMAIL`, `FAILURE_THRESHOLD`,
`CHECK_TIMEOUT_MS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

**Frontend (`.env`)** — see `.env.example`
`VITE_API_URL`.

## Notes
- An app is marked **down** after `FAILURE_THRESHOLD` consecutive failures (default 2); a 2xx/3xx
  response counts as up.
- Check history auto-expires after 30 days (Mongo TTL index) to stay within the free tier.
- Future AWS move: the Express server is platform-agnostic — swap Render for ECS/Lambda and
  the cron for EventBridge; the frontend just needs the new `VITE_API_URL`.
