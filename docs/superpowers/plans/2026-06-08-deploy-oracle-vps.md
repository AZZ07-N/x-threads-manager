# Deploy X Threads Manager to Oracle Always Free VPS — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the app on the internet on a free, always-on Oracle Cloud VM — private (password-gated) first, ready to flip public + real-X later — with the SQLite DB, uploads, and background scheduler all running reliably on a persistent server.

**Architecture:** A single Ubuntu VM runs the Next.js production server (`next start`) as a systemd service; the in-process scheduler boots with it via `instrumentation.ts`. Caddy sits in front on ports 80/443, terminates HTTPS (free Let's Encrypt cert for a DuckDNS subdomain), enforces an HTTP basic-auth gate, and reverse-proxies to `localhost:3000`. SQLite and uploads live on the VM's persistent boot disk. The app stays in mock mode until real X keys arrive.

**Tech Stack:** Oracle Cloud Always Free (Ubuntu), Node 22 LTS, Next.js 16, Prisma 7 + better-sqlite3, systemd, Caddy v2, DuckDNS.

**Spec:** `docs/superpowers/specs/2026-06-08-deploy-oracle-vps-design.md`

---

## Legend

- 🧑 **USER ACTION** — only you can do this (web console, signup, choosing a secret). I'll wait.
- 💻 **RUN (local)** — a command on this Windows dev machine.
- 🌐 **RUN (server)** — a command on the Oracle VM over SSH. Shown as the bare command; run it after `ssh ubuntu@<SERVER_IP>`.
- ✅ **VERIFY** — check the expected output before moving on.

## Values you will fill in (write them down as you go)

| Placeholder | Meaning | Set in task |
|-------------|---------|-------------|
| `<SUBDOMAIN>` | Your DuckDNS name, e.g. `galaxy-threads` → `galaxy-threads.duckdns.org` | Task 6 |
| `<DUCKDNS_TOKEN>` | DuckDNS account token | Task 6 |
| `<SERVER_IP>` | The VM's reserved public IP | Task 5 |
| `<GITHUB_REPO_URL>` | e.g. `git@github.com:you/x-threads-manager.git` | Task 3 |
| `<GATE_USER>` / `<GATE_PASSWORD>` | Username + password for the privacy gate | Task 11 |
| `<AUTH_SECRET>` | Generated session secret | Task 9 |
| `<BCRYPT_HASH>` | Caddy hash of `<GATE_PASSWORD>` | Task 11 |

SSH user for the Oracle Ubuntu image is **`ubuntu`**. Deploy directory is **`/home/ubuntu/x-threads`**.

---

## PHASE A — Local prep (this Windows machine)

### Task 1: Put the project under version control

**Files:**
- Use existing: `.gitignore` (already excludes `.env*`, `*.db`, `/prisma/dev.db*`, `/public/uploads/`, `/node_modules`, `/.next`)

- [ ] **Step 1: Initialize the repo**

💻 RUN (local):
```bash
cd "D:/Projects/X_Threeds_Mg"
git init
git add -A
```

- [ ] **Step 2: VERIFY secrets and the risky DB are NOT staged**

💻 RUN (local):
```bash
git status --short | grep -E '\.env$|\.env\.|\.db$|prisma/dev\.db|public/uploads/' || echo "CLEAN: no secrets/db/uploads staged"
```
✅ Expected: prints `CLEAN: no secrets/db/uploads staged`. If it prints any `.env`, `*.db`, or uploads path, STOP — fix `.gitignore` and re-run `git rm --cached <file>` before continuing. (`.env.example` is allowed and expected.)

- [ ] **Step 3: VERIFY the things we DO need are staged**

💻 RUN (local):
```bash
git status --short | grep -E 'prisma/schema.prisma|prisma/migrations/|package.json|src/' | head
```
✅ Expected: shows `prisma/schema.prisma`, files under `prisma/migrations/`, `package.json`, and `src/...`. (Migrations must be committed — `prisma migrate deploy` needs them on the server.)

- [ ] **Step 4: First commit (includes the spec)**

💻 RUN (local):
```bash
git commit -m "chore: initialize repository and deployment spec"
```
✅ Expected: commit succeeds, lists the spec file under `docs/superpowers/specs/`.

---

### Task 2: Add server config files to the repo

These are version-controlled templates the server will use. They contain **no secrets** (the password becomes a hash generated on the server; the env file is created by hand on the server and stays gitignored).

**Files:**
- Create: `deploy/x-threads.service`
- Create: `deploy/Caddyfile`
- Create: `deploy/README.md`
- Create: `scripts/deploy.sh`

- [ ] **Step 1: Create the systemd unit**

Create `deploy/x-threads.service`:
```ini
[Unit]
Description=X Threads Manager (Next.js production server + scheduler)
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/x-threads
EnvironmentFile=/home/ubuntu/x-threads/.env
Environment=NODE_ENV=production
Environment=PORT=3000
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
Note: `next start` binds `0.0.0.0:3000`, but port 3000 is never opened in the firewall, so it is only reachable from Caddy on localhost.

- [ ] **Step 2: Create the Caddy config template**

Create `deploy/Caddyfile` (placeholders get filled in on the server in Task 11):
```
# Replace <SUBDOMAIN>, <GATE_USER>, and <BCRYPT_HASH> on the server.
# The basic_auth block is the privacy gate — delete it to go public (Phase 2).
<SUBDOMAIN>.duckdns.org {
    encode gzip

    basic_auth {
        <GATE_USER> <BCRYPT_HASH>
    }

    reverse_proxy 127.0.0.1:3000
}
```

- [ ] **Step 3: Create the update script**

Create `scripts/deploy.sh`:
```bash
#!/usr/bin/env bash
# Pull latest code and restart the service. Run on the server from anywhere.
set -euo pipefail
cd /home/ubuntu/x-threads
git pull
npm install
npx prisma migrate deploy
npm run build
sudo systemctl restart x-threads
echo "--- deployed; service status ---"
sudo systemctl --no-pager status x-threads | head -n 6
```

- [ ] **Step 4: Create the server runbook / env reference**

Create `deploy/README.md`:
```markdown
# Server deployment reference

Host: Oracle Always Free Ubuntu VM. Dir: /home/ubuntu/x-threads.
Front: Caddy (HTTPS + basic-auth gate) -> 127.0.0.1:3000 (Next.js).
Process: systemd unit `x-threads` (see deploy/x-threads.service).

## Server env file: /home/ubuntu/x-threads/.env (NOT in git)
Unquoted KEY=value (read by both Node and systemd):

    DATABASE_URL=file:/home/ubuntu/x-threads/prisma/prod.db
    AUTH_SECRET=<generated with: openssl rand -hex 32>
    AUTH_URL=https://<SUBDOMAIN>.duckdns.org
    USE_MOCK_X=1
    USE_MOCK_TRANSLATE=1
    X_CLIENT_ID=
    X_CLIENT_SECRET=
    X_BEARER_TOKEN=
    TRANSLATE_API_KEY=
    DISCOVER_USER_ID=

## Update: bash scripts/deploy.sh
## Logs:   sudo journalctl -u x-threads -f
## Caddy:  /etc/caddy/Caddyfile  (sudo systemctl reload caddy)
```

- [ ] **Step 5: Commit**

💻 RUN (local):
```bash
cd "D:/Projects/X_Threeds_Mg"
git add deploy/ scripts/
git commit -m "chore: add server config (systemd, Caddy, deploy script, runbook)"
```
✅ Expected: commit lists the four new files.

---

### Task 3: Create a private GitHub repo and push

- [ ] **Step 1: Create the repo**

🧑 USER ACTION: On github.com, create a **new private repository** named `x-threads-manager`. Do **not** add a README/.gitignore/license (the repo already has content). Copy the SSH URL it shows (`git@github.com:.../x-threads-manager.git`) — that's `<GITHUB_REPO_URL>`.

- [ ] **Step 2: Confirm SSH access to GitHub** (so the push and the server clone work)

💻 RUN (local):
```bash
ssh -T git@github.com
```
✅ Expected: `Hi <username>! You've successfully authenticated...`. If it fails with "Permission denied (publickey)", tell me — we'll set up an SSH key for GitHub first.

- [ ] **Step 3: Push**

💻 RUN (local):
```bash
cd "D:/Projects/X_Threeds_Mg"
git branch -M main
git remote add origin <GITHUB_REPO_URL>
git push -u origin main
```
✅ Expected: push completes; GitHub shows your files. **Re-check the repo's file list in the browser: there must be NO `.env` and NO `.db` files.**

---

## PHASE B — Accounts, VM, and DNS (web console)

### Task 4: Create the Oracle Cloud Always Free account

- [ ] **Step 1: Sign up**

🧑 USER ACTION: Go to oracle.com/cloud/free, sign up for the **Always Free** account. It requires a credit card for identity verification but is **not charged** for Always Free resources. Choose a **home region** geographically close to you (region cannot be changed later). Finish until you reach the Oracle Cloud Console.

✅ Expected: you can see the OCI Console dashboard.

---

### Task 5: Create the VM, add your SSH key, reserve the IP, open 80/443 in the cloud firewall

- [ ] **Step 1: Generate an SSH key for the server** (skip if you already have one you want to use)

💻 RUN (local):
```bash
ssh-keygen -t ed25519 -C "x-threads-oracle" -f ~/.ssh/x_threads_oracle
cat ~/.ssh/x_threads_oracle.pub
```
✅ Expected: prints a line starting `ssh-ed25519 ...`. Copy that whole line.

- [ ] **Step 2: Create the instance**

🧑 USER ACTION: Console → **Compute → Instances → Create instance**.
- Image: **Canonical Ubuntu** (22.04 or 24.04).
- Shape: click **Change shape → Ampere (ARM) → VM.Standard.A1.Flex**, set **1 OCPU / 6 GB** (within Always Free). If you get an "out of host capacity" error, switch to **VM.Standard.E2.1.Micro** (AMD, 1 GB) — Task 7 adds swap for it.
- Networking: create a new VCN + public subnet (defaults are fine), **Assign a public IPv4 address = Yes**.
- SSH keys: **Paste public keys** → paste the line from Step 1.
- Create, and wait until **Running**.

- [ ] **Step 3: Reserve the public IP** (so it never changes)

🧑 USER ACTION: Open the instance → **Attached VNICs** → the primary VNIC → **IPv4 Addresses** → edit the public IP → change from **Ephemeral** to **Reserved** (create/assign a reserved public IP). Note the IP — that's `<SERVER_IP>`.

- [ ] **Step 4: Open ports 80 and 443 in the VCN Security List**

🧑 USER ACTION: Console → **Networking → Virtual Cloud Networks →** your VCN **→ Security Lists →** the default list **→ Add Ingress Rules**. Add two stateless=No (stateful) rules:
- Source `0.0.0.0/0`, IP Protocol **TCP**, Destination port **80**.
- Source `0.0.0.0/0`, IP Protocol **TCP**, Destination port **443**.
(Port 22 is already allowed by default.)

- [ ] **Step 5: VERIFY you can SSH in**

💻 RUN (local):
```bash
ssh -i ~/.ssh/x_threads_oracle ubuntu@<SERVER_IP> "echo connected && lsb_release -ds && nproc && free -m | head -2"
```
✅ Expected: prints `connected`, the Ubuntu version, CPU count, and memory. If it hangs/refuses, the Security List rule for 22 or the IP is wrong.

> Tip: add this to `~/.ssh/config` so later commands are just `ssh xthreads`:
> ```
> Host xthreads
>     HostName <SERVER_IP>
>     User ubuntu
>     IdentityFile ~/.ssh/x_threads_oracle
> ```

---

### Task 6: Create the DuckDNS subdomain

- [ ] **Step 1: Create the record**

🧑 USER ACTION: Go to duckdns.org, sign in (Google/GitHub). Pick a subdomain `<SUBDOMAIN>` (e.g. `galaxy-threads`) and **add domain**. Copy your account **token** = `<DUCKDNS_TOKEN>`.

- [ ] **Step 2: Point it at the server**

💻 RUN (local) (or paste the URL into a browser):
```bash
curl "https://www.duckdns.org/update?domains=<SUBDOMAIN>&token=<DUCKDNS_TOKEN>&ip=<SERVER_IP>"
```
✅ Expected: response body is `OK`.

- [ ] **Step 3: VERIFY DNS resolves to the server**

💻 RUN (local):
```bash
nslookup <SUBDOMAIN>.duckdns.org
```
✅ Expected: the resolved address is `<SERVER_IP>`. (If not, wait ~1 minute and retry.)

---

## PHASE C — Server setup (over SSH)

> From here, run commands on the VM. Either `ssh xthreads` first and run them there, or prefix each with `ssh xthreads "<command>"`.

### Task 7: Base system — updates, OS firewall, swap (if 1 GB)

- [ ] **Step 1: Update packages**

🌐 RUN (server):
```bash
sudo apt-get update && sudo apt-get -y upgrade
```
✅ Expected: completes without errors.

- [ ] **Step 2: Open 80/443 in the OS firewall (Oracle Ubuntu uses iptables that DROP by default)**

🌐 RUN (server):
```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```
✅ Expected: no errors; `sudo iptables -L INPUT -n --line-numbers | grep -E 'dpt:80|dpt:443'` shows two ACCEPT rules.

- [ ] **Step 3: Add swap ONLY if you chose the 1 GB AMD micro shape** (skip on the 6 GB ARM)

🌐 RUN (server):
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -m
```
✅ Expected: `free -m` now shows a Swap line with ~2048 total.

---

### Task 8: Install Node 22 and native-build tools

- [ ] **Step 1: Install Node 22 (NodeSource) + build tools for better-sqlite3**

🌐 RUN (server):
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs build-essential python3 git
```

- [ ] **Step 2: VERIFY versions**

🌐 RUN (server):
```bash
node -v && npm -v && which npm
```
✅ Expected: `node -v` ≥ `v22`, npm prints a version, `which npm` is `/usr/bin/npm` (matches the systemd `ExecStart`).

---

### Task 9: Clone, configure env, install, migrate, build

- [ ] **Step 1: Authorize the server to read the private GitHub repo**

🌐 RUN (server):
```bash
ssh-keygen -t ed25519 -C "x-threads-server" -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```
🧑 USER ACTION: Copy that public key → GitHub repo → **Settings → Deploy keys → Add deploy key** (read-only is fine). Then verify:

🌐 RUN (server):
```bash
ssh -T git@github.com
```
✅ Expected: `Hi ...! You've successfully authenticated`.

- [ ] **Step 2: Clone**

🌐 RUN (server):
```bash
cd ~ && git clone <GITHUB_REPO_URL> x-threads && cd x-threads
```
✅ Expected: repo clones into `/home/ubuntu/x-threads`.

- [ ] **Step 3: Generate the session secret**

🌐 RUN (server):
```bash
openssl rand -hex 32
```
✅ Expected: a 64-char hex string. That's `<AUTH_SECRET>` — copy it for the next step.

- [ ] **Step 4: Create the server env file** (unquoted values; read by both Node and systemd)

🌐 RUN (server) — paste with your real `<SUBDOMAIN>` and `<AUTH_SECRET>`:
```bash
cat > /home/ubuntu/x-threads/.env <<'EOF'
DATABASE_URL=file:/home/ubuntu/x-threads/prisma/prod.db
AUTH_SECRET=<AUTH_SECRET>
AUTH_URL=https://<SUBDOMAIN>.duckdns.org
USE_MOCK_X=1
USE_MOCK_TRANSLATE=1
X_CLIENT_ID=
X_CLIENT_SECRET=
X_BEARER_TOKEN=
TRANSLATE_API_KEY=
DISCOVER_USER_ID=
EOF
chmod 600 /home/ubuntu/x-threads/.env
```
✅ Expected: `cat /home/ubuntu/x-threads/.env` shows your values, no `<...>` placeholders left.

- [ ] **Step 5: Make sure the uploads dir exists** (it is gitignored, so absent after clone)

🌐 RUN (server):
```bash
mkdir -p /home/ubuntu/x-threads/public/uploads
```

- [ ] **Step 6: Install dependencies (compiles better-sqlite3)**

🌐 RUN (server):
```bash
cd /home/ubuntu/x-threads && npm install
```
✅ Expected: completes; no native-build errors for `better-sqlite3`. (The Windows-only `NODE_OPTIONS=--use-system-ca` workaround is NOT needed here.)

- [ ] **Step 7: Create the database schema on the fresh DB**

🌐 RUN (server):
```bash
cd /home/ubuntu/x-threads && npx prisma generate && npx prisma migrate deploy
```
✅ Expected: "All migrations have been applied"; the file `prisma/prod.db` now exists (`ls -la prisma/prod.db`). This is a clean DB — no test threads, no auto-DM rules.

- [ ] **Step 8: Build for production**

🌐 RUN (server):
```bash
cd /home/ubuntu/x-threads && npm run build
```
✅ Expected: "Compiled successfully" / build output, exit 0. (If killed on the 1 GB shape, confirm swap from Task 7 Step 3 is on.)

---

### Task 10: Run it as a systemd service

- [ ] **Step 1: Install the unit file from the repo**

🌐 RUN (server):
```bash
sudo cp /home/ubuntu/x-threads/deploy/x-threads.service /etc/systemd/system/x-threads.service
sudo systemctl daemon-reload
sudo systemctl enable --now x-threads
```

- [ ] **Step 2: VERIFY the service is up and listening on 3000**

🌐 RUN (server):
```bash
sudo systemctl --no-pager status x-threads | head -n 8
curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/signin
```
✅ Expected: status `active (running)`; curl prints `200` (the sign-in page). Check the scheduler started:
```bash
sudo journalctl -u x-threads --no-pager | grep "\[scheduler\] started" | tail -1
```
✅ Expected: a line `[scheduler] started (post every 30s, ...)`.

---

### Task 11: Put Caddy in front (HTTPS + privacy gate)

- [ ] **Step 1: Install Caddy (official apt repo)**

🌐 RUN (server):
```bash
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update && sudo apt-get install -y caddy
```
✅ Expected: `caddy version` prints v2.x.

- [ ] **Step 2: Generate the gate password hash**

🧑 USER ACTION: choose `<GATE_USER>` and `<GATE_PASSWORD>`.

🌐 RUN (server):
```bash
caddy hash-password --plaintext '<GATE_PASSWORD>'
```
✅ Expected: prints a `$2a$...` bcrypt hash = `<BCRYPT_HASH>`. Copy it.

- [ ] **Step 3: Write the Caddyfile** (start from the repo template, fill placeholders)

🌐 RUN (server) — substitute `<SUBDOMAIN>`, `<GATE_USER>`, `<BCRYPT_HASH>`:
```bash
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
<SUBDOMAIN>.duckdns.org {
    encode gzip
    basic_auth {
        <GATE_USER> <BCRYPT_HASH>
    }
    reverse_proxy 127.0.0.1:3000
}
EOF
```
Note: the directive is `basic_auth` in Caddy v2.8+. If `caddy version` is older and reload complains, change it to `basicauth`.

- [ ] **Step 4: Reload Caddy (it fetches the HTTPS cert automatically)**

🌐 RUN (server):
```bash
sudo systemctl reload caddy && sleep 8 && sudo journalctl -u caddy --no-pager | tail -n 15
```
✅ Expected: logs show a certificate obtained for `<SUBDOMAIN>.duckdns.org` (no ACME errors). First issuance can take a few seconds.

---

## PHASE D — End-to-end verification

### Task 12: Prove it works from the public internet

- [ ] **Step 1: HTTPS + gate from your local machine**

💻 RUN (local):
```bash
curl -sS -o /dev/null -w "no-auth -> %{http_code}\n" https://<SUBDOMAIN>.duckdns.org/signin
curl -sS -u '<GATE_USER>:<GATE_PASSWORD>' -o /dev/null -w "with-auth -> %{http_code}\n" https://<SUBDOMAIN>.duckdns.org/signin
```
✅ Expected: `no-auth -> 401` (gate works) and `with-auth -> 200` (app reachable over valid HTTPS — no `curl -k` needed).

- [ ] **Step 2: Mock sign-in works** (cookie-jar flow, gate creds on every call)

💻 RUN (local):
```bash
B="https://<SUBDOMAIN>.duckdns.org"; A='-u <GATE_USER>:<GATE_PASSWORD>'
CSRF=$(curl -sS $A -c cj.txt "$B/api/auth/csrf" | sed -E 's/.*"csrfToken":"([^"]+)".*/\1/')
curl -sS $A -b cj.txt -c cj.txt -o /dev/null -w "callback -> %{http_code}\n" \
  -d "csrfToken=$CSRF" -d "json=true" "$B/api/auth/callback/mock"
curl -sS $A -b cj.txt "$B/api/auth/session"
```
✅ Expected: callback returns `200`/`302`, and the session response is JSON containing a `user` (the mock account). (This mirrors the verified local mock flow.)

- [ ] **Step 3: THE key test — the scheduler posts on the server.** Open `https://<SUBDOMAIN>.duckdns.org` in a browser, log in through the gate then the mock sign-in, create a thread, and **schedule it ~1 minute in the future**. Wait ~90 seconds.

✅ Expected: the thread flips from `scheduled` → `posted` on its own. Confirm in the logs:

🌐 RUN (server):
```bash
sudo journalctl -u x-threads --no-pager | grep "\[scheduler\] posted thread" | tail -3
```
✅ Expected: a `posted thread <id>` line. This proves the always-on background worker runs on the server (the whole reason we picked a non-sleeping host).

- [ ] **Step 4: Survives reboot**

🌐 RUN (server):
```bash
sudo reboot
```
Wait ~60s, then 💻 RUN (local):
```bash
curl -sS -u '<GATE_USER>:<GATE_PASSWORD>' -o /dev/null -w "after-reboot -> %{http_code}\n" https://<SUBDOMAIN>.duckdns.org/signin
```
✅ Expected: `after-reboot -> 200` — systemd restarted the app and Caddy automatically.

- [ ] **Step 5: Done — record what's live**

The app is live and **private** at `https://<SUBDOMAIN>.duckdns.org`, in mock mode, posting on schedule, auto-restarting. Update later with `bash scripts/deploy.sh` on the server. I'll save a memory noting the live URL, the deploy dir, and the update command.

---

## PHASE 2 (LATER — documented, not executed now): go public + real X

Do these only when you have real X keys and want it open:

1. Add keys to the server env: edit `/home/ubuntu/x-threads/.env`, set `X_CLIENT_ID=`/`X_CLIENT_SECRET=` to the real values and `USE_MOCK_X=0`.
2. In the X developer app: add callback URL `https://<SUBDOMAIN>.duckdns.org/api/auth/callback/twitter`, set the website URL to `https://<SUBDOMAIN>.duckdns.org`, and ensure app permissions are **Read and write and Direct message**, type **Web App (confidential client)**.
3. Remove the privacy gate: delete the `basic_auth { ... }` block from `/etc/caddy/Caddyfile`, then `sudo systemctl reload caddy`.
4. Safety: confirm there are NO enabled auto-DM rules carried over (the fresh DB already covers this) before real posting.
5. `sudo systemctl restart x-threads`.

---

## Self-review notes (author)

- **Spec coverage:** Oracle ARM-or-AMD shape (T5/T7), reserved IP (T5), DuckDNS + HTTPS via Caddy (T6/T11), systemd always-on (T10), fresh DB no dev.db (T9), mock mode env (T9), basic-auth gate (T11), Oracle two-firewall gotcha (T5 cloud + T7 OS), native better-sqlite3 build + swap (T7/T8/T9), GitHub deploy path + update script (T2/T3), scheduler-posts verification (T12), reboot survival (T12), Phase-2 switch (documented). All spec sections map to a task.
- **Placeholders:** remaining `<...>` are user-specific runtime values (domain, IP, tokens, password, generated secret), defined in the "Values you will fill in" table — not undefined design.
- **Consistency:** deploy dir `/home/ubuntu/x-threads`, `DATABASE_URL=file:/home/ubuntu/x-threads/prisma/prod.db`, npm at `/usr/bin/npm`, port 3000, and Caddy `basic_auth` directive are used identically across the service file, env, and tasks.
