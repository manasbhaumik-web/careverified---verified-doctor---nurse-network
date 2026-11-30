# Hosting MediCred with Cloudflare

## What Cloudflare can and cannot do for this app

MediCred is one long-running server with a **SQLite database and a folder of uploads on disk**, plus background timers. That rules out Cloudflare's own hosting for now:

- **Pages and Workers** run short requests with no local disk. The server would need a rewrite onto Cloudflare's database (D1) and storage (R2).
- **Cloudflare Containers** can run the Docker image, but per Cloudflare's docs the container's disk is ephemeral: when the instance sleeps or is redeployed it starts again from a fresh copy of the image. The database and uploads would be lost.

So the app runs on **a server you control** (a small Linux VPS, a managed container host with a volume, or your own computer for a short demo), and **Cloudflare sits in front of it**:

| Cloudflare gives you | How |
| --- | --- |
| A public HTTPS address and DNS | Tunnel public hostname, or a trycloudflare.com address for a demo |
| No open ports on your server | `cloudflared` connects out to Cloudflare; nothing listens on the internet |
| A firewall and rate limiting | WAF and rate-limiting rules |
| A login gate while you are pre-launch (good for grant reviewers) | Cloudflare Access |

Prices and free-tier limits change. Check Cloudflare's pricing page before relying on anything here being free. The server is the main cost.

## Before you start (both routes)

1. **The Docker image has never been built or run** (see [DEPLOY.md](DEPLOY.md)). Do step 1 of either route first and fix anything it shows.
2. Make the app's secrets. Each one is a separate random string:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Copy `deploy/production.env.example` to `.env.production` and fill in `SESSION_SECRET`, `FILE_ENCRYPTION_KEY`, `PAYOUT_ENCRYPTION_KEY`, `BADGE_SECRET`, `MEDCRED_WEBHOOK_SECRET`, the admin email and password, and `APP_URL`. **Keep a copy of the keys in a password manager.** The two encryption keys cannot be recovered.
3. Payments stay in test mode. Do not add a Stripe key until the legal and payment steps in [REVENUE_MODEL_SPEC.md](REVENUE_MODEL_SPEC.md) are done.

## Route A: a demo in about ten minutes, no domain

For showing the app to someone. The address changes every time you start it and has no uptime promise, so do not give it to real patients.

1. Build and start the app (Docker Desktop must be running on Windows or Mac):
   ```
   docker build -t medicred .
   docker run -d --name medicred -p 127.0.0.1:3000:3000 -v medicred-data:/data --env-file .env.production medicred
   ```
   Check `http://localhost:3000` works.
2. Install `cloudflared` (Windows: `winget install --id Cloudflare.cloudflared`; other systems: Cloudflare's downloads page) and open a quick tunnel:
   ```
   cloudflared tunnel --url http://localhost:3000
   ```
   It prints an address like `https://something.trycloudflare.com`. No Cloudflare account is needed.
3. Put that address in `APP_URL` in `.env.production`, then restart the container (`docker restart medicred`). Emails and QR codes use `APP_URL`.
4. A production-mode app has no demo accounts and no sandbox payments. For a grant demo you can add `ALLOW_DEMO=true` and `ALLOW_SANDBOX_PAYMENTS=true` to `.env.production`, **but only if the site is behind Cloudflare Access** (Route B, step 5), because demo accounts have a public password.

The app and the tunnel stop when the computer sleeps or the terminal closes.

## Route B: a proper setup with a domain

You have no domain yet, so start here:

**Get a domain and put it on Cloudflare.** Either buy it through Cloudflare Registrar (Cloudflare lists the price in its dashboard), or buy it elsewhere, add it under *Websites* in Cloudflare and change the nameservers at your registrar to the two Cloudflare gives you. Wait until Cloudflare shows the site as *Active*.

1. **Get a server** that can run Docker around the clock and has a disk, and install Docker with the Compose plugin. Clone this repository on it.
2. **Create the tunnel.** In the Cloudflare dashboard open *Zero Trust > Networks > Tunnels > Create a tunnel* (type *Cloudflared*). Copy the token from the install command (the long string after `--token`). Add a *Public hostname*, for example `app.yourdomain.com`, with the service set to `http://medicred:3000` (that is the app's name inside the Compose network).
3. **Make the two settings files** at the repo root, from the examples in `deploy/`:
   - `.env.production` from `deploy/production.env.example`, with `APP_URL=https://app.yourdomain.com`.
   - `.env.tunnel` from `deploy/tunnel.env.example`, with the token. They are separate so the app never sees the tunnel token. Neither file is committed (`.env*` is ignored).
4. **Start both containers:**
   ```
   docker compose -f deploy/docker-compose.cloudflare.yml up -d --build
   docker compose -f deploy/docker-compose.cloudflare.yml ps
   docker compose -f deploy/docker-compose.cloudflare.yml logs medicred
   ```
   The log should show the server listening, with no `[badge]` or `[auth]` warning. The tunnel should show as *Healthy* in the dashboard. The Compose file has not been run yet.
5. **Lock it behind a login while you are pre-launch.** In *Zero Trust > Access > Applications* add a self-hosted application for `app.yourdomain.com` with a policy that allows only the email addresses of your reviewers (one-time PIN by email works without extra setup). Remove or loosen this when you launch.
6. **Add a rate limit.** In the domain's *Security > WAF > Rate limiting rules*, limit `POST /api/auth/login` per IP. The app also limits itself, but the edge rule stops abuse before it reaches your server. In production the app trusts one proxy hop for the client address: after setup, check that two different networks are counted separately and not all as one address.
7. **Confirm data survives.** Follow the first-start and restart check in [DEPLOY.md](DEPLOY.md): create a test account and upload, run `docker compose ... restart medicred`, and confirm both are still there.

## Backups

The volume `medicred-data` holds the database, uploads and key files, and must be backed up together. A simple cold copy (stop the app first so the database is not being written):

```
docker compose -f deploy/docker-compose.cloudflare.yml stop medicred
docker run --rm -v medicred-data:/data -v "$PWD":/backup alpine tar czf /backup/medicred-data.tgz -C /data .
docker compose -f deploy/docker-compose.cloudflare.yml start medicred
```

Store the copy somewhere other than the server, and test a restore once. Also use your server provider's disk snapshots.

## If something goes wrong

- **Cloudflare error 502 or 1033:** the tunnel is up but cannot reach the app, or the tunnel is down. Check that the public hostname's service is exactly `http://medicred:3000` and that `docker compose ps` shows the app as healthy.
- **Signed in, then signed out at once:** `APP_URL` is not the real `https://` address, or `SESSION_SECRET` changes on restart (it must be set).
- **Uploads refused:** `FILE_ENCRYPTION_KEY` is missing.
- **Emails never arrive:** the SMTP settings are missing; see [EMAIL.md](EMAIL.md).

## Still not production ready

Single server and a single disk (an outage of that machine is an outage of the app), the registry and e-KYC checks are mocks, payments are test mode only, and several legal points are open. See [phase-1.md](phase-1.md) and [REVENUE_MODEL_SPEC.md](REVENUE_MODEL_SPEC.md). For a grant demo this setup is suitable once the first-start checks above pass; for real patients it is not.