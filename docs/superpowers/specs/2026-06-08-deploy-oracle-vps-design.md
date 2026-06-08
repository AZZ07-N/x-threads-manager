# Deployment Design — X Threads Manager (private → public)

**Date:** 2026-06-08
**Status:** Approved (brainstorming), pending implementation plan
**Author:** brainstorming session

## Goal

Put the X Threads Manager web app on the internet so it is reachable from
anywhere. **Phase 1 is private** (only people given a password can reach it),
**Phase 2 is public** (password gate removed, real X API keys added). The app
stays in **mock mode** until real X keys arrive — it runs fully, but
posting/DMs/metrics are faked.

## Constraints that drove the design

These three pieces of the app's architecture decide the hosting model:

1. **SQLite database** (`better-sqlite3`, on-disk file via Prisma 7 +
   `@prisma/adapter-better-sqlite3`). Needs a persistent filesystem with a
   single writer.
2. **In-process background scheduler** — boots via `src/instrumentation.ts`
   `register()` → `src/lib/scheduler.ts` `startScheduler()`, running `setInterval`
   timers (post every 30s, metrics every 5m, auto-DM every 60s, discover daily).
   Requires **one always-on Node process**.
3. **Local file uploads** to `public/uploads`. Needs persistent disk.

Together these rule out serverless/sleeping hosts (Vercel, Netlify, Render free
tier) without a re-architecture (hosted Postgres + external cron + object
storage). The user also requires **free** hosting and reliable scheduled posting,
which a sleeping free tier cannot provide. Therefore: a free, always-on VM.

## Decisions (locked during brainstorming)

| Topic | Decision |
|-------|----------|
| Host | Oracle Cloud **Always Free** VM, Ubuntu |
| Shape | ARM Ampere A1 preferred; fall back to AMD E2.1.Micro (1 GB) + swap file if ARM capacity unavailable |
| Run model | `next build` + `next start` as a single always-on Node process |
| Process manager | **systemd** service (start on boot, auto-restart on crash) |
| Node | Node 22 LTS on the server |
| Hostname | Free **DuckDNS** subdomain → reserved Oracle public IP |
| HTTPS + reverse proxy | **Caddy** (auto Let's Encrypt cert + reverse proxy to `localhost:3000`) |
| Privacy (phase 1) | Caddy **HTTP basic auth** in front of the whole site |
| Database | **Fresh empty DB** on the server (`prisma migrate deploy`); do NOT copy `dev.db` |
| Mode | `USE_MOCK_X=1` until real X keys arrive |
| Code transfer | Init git → **private GitHub repo** → `git clone` on server (fallback: rsync/scp) |

## Topology

```
Internet
   │  (ports 80/443)
   ▼
 Caddy  ──  auto HTTPS (Let's Encrypt for *.duckdns.org)
   │     ──  HTTP basic auth gate (phase 1 only)
   ▼  (reverse_proxy localhost:3000)
 Next.js production server (next start)  ── boots scheduler via instrumentation.ts
   │
   ├── SQLite file  /opt/x-threads/prisma/prod.db   (persistent boot disk)
   └── uploads      /opt/x-threads/public/uploads   (persistent boot disk)
```

Data lives on the VM's boot volume, which is persistent across reboots — no
separate block volume required.

## Configuration / secrets

Server env file (loaded by systemd via `EnvironmentFile=`; **not** committed to git):

- `AUTH_SECRET` = freshly generated `openssl rand -hex 32` (not the dev placeholder)
- `AUTH_URL` = `https://<your-app>.duckdns.org`
- `DATABASE_URL` = `file:/opt/x-threads/prisma/prod.db` (absolute path)
- `USE_MOCK_X=1`, `USE_MOCK_TRANSLATE=1`
- `X_CLIENT_ID` / `X_CLIENT_SECRET` = blank for now
- `X_BEARER_TOKEN` = blank; `DISCOVER_USER_ID` = blank (daily discover scan stays off)

The Windows-only `NODE_OPTIONS=--use-system-ca` workaround does NOT carry to the
Linux server.

## Build notes

- `better-sqlite3` is a native module — it compiles during `npm install` on the
  server's architecture (cannot reuse the Windows build).
- On the 1 GB AMD micro shape, add a swap file before `npm run build` to avoid
  out-of-memory during the Next.js build.

## Networking (Oracle gotcha)

Ports 80 and 443 must be opened in **two** places:
1. The VCN **Security List / NSG** (cloud-level).
2. The VM's **OS firewall** (iptables/ufw).
Both are explicit steps in the plan.

## Verification (definition of done for phase 1)

1. `https://<your-app>.duckdns.org` loads over valid HTTPS.
2. The browser shows the basic-auth password prompt before anything else.
3. Mock sign-in works; a thread can be created and scheduled.
4. **A thread scheduled ~1 minute out flips to "posted" by the scheduler** (mock
   mode) — proving the always-on background worker actually runs on the server.
5. Service survives a reboot (`sudo reboot` → app comes back up automatically).

## Update flow (after phase 1)

`ssh` in → `git pull` → `npm install` → `npm run build` →
`sudo systemctl restart x-threads`.

## Phase 2 — go fully public + real X (documented, NOT done now)

1. Remove the basic-auth block from the Caddyfile; `caddy reload`.
2. Add `X_CLIENT_ID` / `X_CLIENT_SECRET` to the env file.
3. Set `USE_MOCK_X=0`.
4. In the X developer app, add callback:
   `https://<your-app>.duckdns.org/api/auth/callback/twitter`
   and set the website URL to the same domain.
5. Confirm there are no stale **enabled auto-DM rules** in the DB (the fresh DB
   already covers this) before restarting.
6. `sudo systemctl restart x-threads`.

## Out of scope

- Migrating SQLite → Postgres (only needed if we ever move to a sleeping/serverless host).
- Object storage for uploads (only needed for multi-instance scaling).
- CI/CD automation (manual `git pull` + restart is enough for a small team).
