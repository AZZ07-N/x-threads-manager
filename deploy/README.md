# Server deployment reference

Host: Oracle Always Free Ubuntu VM. Dir: `/home/ubuntu/x-threads`.
Front: Caddy (HTTPS + basic-auth gate) -> `127.0.0.1:3000` (Next.js).
Process: systemd unit `x-threads` (see `deploy/x-threads.service`).

## Server env file: `/home/ubuntu/x-threads/.env` (NOT in git)

Unquoted `KEY=value` (read by both Node and systemd):

    DATABASE_URL=file:/home/ubuntu/x-threads/prisma/prod.db
    AUTH_SECRET=<generate with: openssl rand -hex 32>
    AUTH_URL=https://<SUBDOMAIN>.duckdns.org
    USE_MOCK_X=1
    USE_MOCK_TRANSLATE=1
    X_CLIENT_ID=
    X_CLIENT_SECRET=
    X_BEARER_TOKEN=
    TRANSLATE_API_KEY=
    DISCOVER_USER_ID=

## Common commands

- Update & restart: `bash scripts/deploy.sh`
- Live logs:        `sudo journalctl -u x-threads -f`
- Restart app:      `sudo systemctl restart x-threads`
- Caddy config:     `/etc/caddy/Caddyfile` then `sudo systemctl reload caddy`

## Go public (phase 2)

1. Edit `.env`: set real `X_CLIENT_ID`/`X_CLIENT_SECRET`, set `USE_MOCK_X=0`.
2. X developer app: add callback `https://<SUBDOMAIN>.duckdns.org/api/auth/callback/twitter`.
3. Remove the `basic_auth { ... }` block from `/etc/caddy/Caddyfile`; `sudo systemctl reload caddy`.
4. `sudo systemctl restart x-threads`.
