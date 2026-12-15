# Deployment (demo server)

This document describes how the app runs on the demo server. The server exists to test the app and to demonstrate it to the thesis commission. It is not a production-grade setup.

Use `<domain>` for the registered domain and `demo.<domain>` for the public hostname.

## Goals and constraints

- The platform must be free (the domain is the only cost).
- General traffic must be blocked. Only people on an email allow-list may open the site, after a Google sign-in.
- The app needs a Bun backend with WebSockets (whiteboard), PostgreSQL, uploaded files on disk, and a static React Router SPA.

## Architecture

```
Browser
   |  HTTPS
   v
Cloudflare edge  --  Access (Google sign-in + email allow-list)
   |
   |  Cloudflare Tunnel (outbound connection from the VM)
   v
Oracle Cloud VM (Always Free, Ubuntu 24.04, arm64)
  +----------------------------------------------------------+
  |  Docker Compose                                          |
  |                                                          |
  |  cloudflared --> web (Caddy :80) --/api/*--> backend :3000 --> postgres
  |                    |                            |
  |                    +-- static SPA files         +-- uploads volume
  +----------------------------------------------------------+
```

- The VM opens no inbound web port. `cloudflared` connects outward to Cloudflare. Only SSH (port 22) is open.
- Cloudflare Access checks every request before it reaches the VM.
- Caddy serves the built SPA and proxies `/api/*` (including the whiteboard WebSocket) to the backend. The browser sees one origin, so CORS, cookies and the WebSocket origin check need no extra work.
- The app has its own Google sign-in (`better-auth`). A visitor therefore signs in twice: once at the Access gate, once in the app. The two sign-ins are independent.

## Repository files

| File | Purpose |
|---|---|
| `docker-compose.yml` | Four services: `postgres`, `backend`, `web`, `cloudflared`. Two named volumes: `pgdata`, `uploads`. No service publishes a host port. |
| `backend/Dockerfile` | Bun image. Code lives in `/app/backend` because the migration script finds migrations at `<root>/backend/src/migrations`. |
| `backend/.dockerignore` | Keeps `node_modules`, `uploads`, `.env*` and snapshots out of the image. |
| `frontend/Dockerfile` | Build stage (Bun) creates the static SPA. Final stage is Caddy with the built files in `/srv`. |
| `frontend/Caddyfile` | `/api/*` goes to `backend:3000`. `/.well-known/*` returns 404. Everything else serves the SPA with a fallback to `index.html`. Plain HTTP on `:80`; Cloudflare provides HTTPS. |
| `.env` (VM only, not in Git) | All configuration and secrets. Ignored by `/.env` in `.gitignore`. |

## Code changes made for the deployment

- `frontend/app/routes.ts`: the `.well-known/*` route is registered only outside production. Its `loader` is invalid in a production SPA build (`ssr: false`). Caddy answers 404 for that path instead.
- `frontend/vite.config.ts`: alias `react-dom/server` to `react-dom/server.node`. The SPA build prerenders the root page under Bun. Bun's own `react-dom/server` build has no `renderToPipeableStream`, so the build failed without the alias.

## Configuration (`.env`)

The file lives in the repository root on the VM, next to `docker-compose.yml`. Compose uses it for `${...}` values and passes it to the backend (`env_file`).

| Variable | Value / source |
|---|---|
| `FRONTEND_URL` | `https://demo.<domain>`. No trailing slash. The frontend build bakes this value in. |
| `BETTER_AUTH_URL` | `https://demo.<domain>` |
| `BETTER_AUTH_SECRET` | Random secret: `openssl rand -base64 32` |
| `PGUSERNAME`, `PGDATABASE` | Free choice, for example `psycho` |
| `PGPASSWORD` | `openssl rand -hex 24`. Use hex only. The backend builds the database URL without escaping, so special characters break the connection. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth client of the app (Google Cloud Console). |
| `GOOGLE_REDIRECT_URI` | `https://demo.<domain>/api/auth/callback/google` |
| `EMAIL_ENABLED` | `true` |
| `BREVO_API_KEY` | Brevo API key |
| `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | A sender on an authenticated Brevo domain, for example `noreply@<domain>` |
| `LOG_LEVEL` | `info` |
| `TUNNEL_TOKEN` | Token of the Cloudflare Tunnel |

Do not set `PGHOST`, `PGPORT` or `ENV` in `.env`. The compose file sets them (`postgres`, `5432`, `production`).

The frontend needs no env file on the VM. `docker-compose.yml` passes `FRONTEND_URL` as the build arguments `VITE_API_URL` and `VITE_FRONTEND_URL`. These are build-time values. After a change, rebuild with `docker compose up -d --build`.

For local development, `frontend/.env` holds `VITE_API_URL=http://localhost:3000` and `VITE_FRONTEND_URL=http://localhost:5173`. Never use these values in the production build.

## One-time setup

### 1. Domain and Cloudflare

1. Register the domain in Cloudflare (Domain registration). The DNS zone then exists in the same account, with no nameserver change. A domain at an outside registrar also works, but its nameservers must point to Cloudflare. The first domain of this project was lost when its registrar blocked the account.
2. Wait until the zone shows **Active**.

### 2. Oracle Cloud VM

1. Create an Always Free account. The home region cannot change later.
2. Create an instance: shape `VM.Standard.A1.Flex`, 4 OCPU and 24 GB RAM (2 OCPU and 12 GB is the fallback), Ubuntu 24.04, boot volume 100 GB, public subnet with a public IPv4 address, SSH public key (ed25519). Capacity type: on-demand.
3. "Out of capacity" errors are common. Try another availability domain, a smaller size, or try again later. A shape can be resized afterwards (More actions, Edit shape).
4. Keep only SSH as an inbound rule. Do not open ports 80 or 443.
5. Create a budget alert (Billing & Cost Management, Budgets): $1 per month, alerts on actual and forecast spend. A budget only notifies. It does not stop spending. A Free Trial account that is not upgraded cannot charge the card.
6. After login, check `uname -m`. It must print `aarch64`.

### 3. Docker on the VM

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Log out and in again. The new group applies only to a new session. Check with `docker ps`.

### 4. Code on the VM

The VM deploys from the dedicated `prod` branch. If the repository is private, create a read-only deploy key on the VM (`ssh-keygen -t ed25519`) and add the public key in GitHub (Settings, Deploy keys, no write access).

```bash
git clone -b prod git@github.com:ArtemSmotritel/psycho.git
cd psycho
```

### 5. Cloudflare Tunnel

1. Main dashboard: Networking, Tunnels, Create Tunnel, type Cloudflared. Choose the Docker option.
2. Copy only the token (the text after `--token`). Do not run the shown command. Compose runs `cloudflared`. Put the token in `TUNNEL_TOKEN`.
3. Add a published application route: hostname `demo.<domain>`, type `HTTP`, URL `web:80`. Cloudflare creates the DNS record.
4. Do not use `localhost` as the URL. Inside the `cloudflared` container it means the container itself.

### 6. Cloudflare Access (the gate)

Create the gate before the tunnel connects, so the site is never public without it.

1. Zero Trust, Integrations, Identity providers: add **Google**. Use a separate OAuth client in Google Cloud Console with the redirect URI `https://<team-name>.cloudflareaccess.com/cdn-cgi/access/callback`. Do not reuse the OAuth client of the app. One-time PIN (email code) works as a simpler alternative.
2. Zero Trust, Access, Applications: add a **Self-hosted** application for `demo.<domain>`.
3. Add an **Allow** policy with the rule **Emails**. List every permitted address (developer, supervisor, commission members).
4. Select the login methods and set the session duration (24 hours).

The login method answers "how does a person prove who they are". The policy answers "who may enter".

### 7. Google Cloud Console (the app OAuth client)

- Authorized redirect URI: `https://demo.<domain>/api/auth/callback/google`
- Authorized JavaScript origin: `https://demo.<domain>`
- OAuth consent screen, Audience: keep the status **Testing**. Add every person who signs in as a **test user** (limit 100). The requested scope `calendar.events` is sensitive, so Testing mode avoids Google verification.

Consequences of Testing mode:

- Testers see "Google hasn't verified this app". They click Advanced, then continue.
- Refresh tokens expire after 7 days. Sign in again with the demo accounts the day before the commission.
- A person who is not listed gets "Access blocked" (403 `access_denied`).

The Access list and the Google test-user list are separate. A person needs to be on both.

### 8. Email (Brevo)

1. Brevo: Senders, Domains & Dedicated IPs, Domains. Add the root domain `<domain>`.
2. Add the DNS records that Brevo shows in the Cloudflare zone: the Brevo code (`TXT`), the DKIM records and the DMARC record. Set the Proxy status of every `CNAME` to **DNS only**. Keep one `_dmarc` record. Edit an existing one, and do not add a second.
3. Click Authenticate in Brevo. DNS changes can take hours.
4. Create the sender `noreply@<domain>`. The domain has no mailbox, so replies go nowhere.
5. Set `BREVO_SENDER_EMAIL` in `.env`. The free plan allows 300 emails per day.

## First start

Run from `~/psycho` on the VM, after `.env` exists (`chmod 600 .env`).

1. **Create the auth tables once.** No migration creates the `better-auth` tables (`user`, `session`, `account`, `verification`), but the migrations reference `"user"`. The old `@better-auth/cli` package fails here. It is deprecated and tries to build `better-sqlite3`, which the container cannot do. Use the new Better Auth CLI package:

   ```bash
   docker compose run --rm backend bunx auth@latest migrate --config src/utils/auth.ts -y
   ```

   TODO: confirm the exact command that worked and replace the line above. Check the result with `docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt"'`.

   The `user` table must not have the `active_role` column at this point. The migration `20260310092256_add-active-role-to-user.sql` adds it.

2. **Start the stack.**

   ```bash
   docker compose up -d --build
   docker compose ps
   docker compose logs --tail 50 backend
   ```

   The backend runs `bun run migrate` before it starts the server. A good result: `postgres` is healthy, the other three services run, the log shows the migrations and "Hono is running", and the tunnel shows **Healthy** in Cloudflare.

3. **Test the whole path.**
   - A private window shows the Access login page.
   - An email that is not on the list is blocked.
   - A listed email passes Access, then signs in to the app with Google.
   - The whiteboard syncs in two browsers.
   - A file upload survives `docker compose restart backend`.
   - An email from the app arrives.

## Updating the demo

On the laptop, merge or cherry-pick the change into `prod` and push `prod`. Keep `prod` for releases. Do not develop on it.

On the VM:

```bash
cd ~/psycho
git pull
docker compose up -d --build
```

A change to `.env` needs `docker compose up -d`. A change to `FRONTEND_URL` needs `--build`.

## Operations

- Logs: `docker compose logs -f backend` (also `web`, `postgres`, `cloudflared`).
- Status: `docker compose ps`.
- Data lives in the named volumes `pgdata` (database) and `uploads` (files). `docker compose down` keeps them. `docker compose down -v` deletes them.
- Load demo data with a SQL script after the migrations ran. This script is a separate task.
- There is no backup. For a manual dump: `docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > backup.sql`.

## Changing the domain

The hostname appears in these places. Change all of them:

1. Cloudflare: the zone must be Active. In the tunnel, add a published application route `demo.<new>` to `http://web:80`, then delete the old route. The token does not change.
2. Cloudflare Access: change the hostname of the application. The policy and the Google login method stay as they are.
3. Google Cloud Console: replace the redirect URI and the JavaScript origin of the app OAuth client.
4. VM `.env`: `FRONTEND_URL`, `BETTER_AUTH_URL`, `GOOGLE_REDIRECT_URI`. Then run `docker compose up -d --build`.
5. Brevo: add the new domain, its DNS records and a new sender. Update `BREVO_SENDER_EMAIL`. Remove the old domain.
6. Delete the old Cloudflare zone and the old entries in Google Cloud Console.

The repository holds no reference to the hostname. No code change is needed.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `permission denied ... docker.sock` | The user is not in the `docker` group, or the session is old. Run `sudo usermod -aG docker $USER`, then log in again. |
| Frontend build: `SPA Mode: invalid route export ... loader` | A route exports a `loader`. Not allowed with `ssr: false`. See the `.well-known` change above. |
| Frontend build: `renderToPipeableStream not found in react-dom/server.bun.js` | The alias in `vite.config.ts` is missing. |
| `@better-auth/cli` fails with `gyp ERR! find Python` | The old CLI builds `better-sqlite3`. Use the new CLI package. |
| Migration fails: `column "active_role" already exists` | The auth tables came from a dump that already has the column. Create the tables without `active_role`. |
| 502 from Cloudflare | The route URL is wrong (`localhost` or the VM IP) or `web` is down. The route must be `http://web:80`. |
| Tunnel stays Inactive | Wrong `TUNNEL_TOKEN`. Check `docker compose logs cloudflared`. |
| Backend cannot connect to the database | `PGPASSWORD` holds special characters. Use a hex value. If the volume already exists, the old password stays. Recreate the volume or reset the password in Postgres. |
| Login fails after a domain change | The old URL is still baked into the frontend. Rebuild with `--build`. Check the Google redirect URI. |

## Risks and limits

- The free ARM VM can be out of capacity, and Oracle may reclaim an idle free instance. Use the VM during the weeks before the commission. The fallback is a small paid VPS. The same files work there.
- A laptop with the same compose stack and a Cloudflare Tunnel is a second fallback.
- Google refresh tokens expire after 7 days in Testing mode.
- The deployment has no monitoring, no backups and no CI/CD.
