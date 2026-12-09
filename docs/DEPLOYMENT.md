# Deployment (Linux VPS, e.g. VPS-03 managed by xCloud)

Architecture: **Cloudflare** (DNS, proxy, WAF) → **NGINX** (TLS, rate limits) → **app** container (Next.js, port 3000) → **Postgres** container. Recordings and curriculum assets live in **Cloudflare R2** (private bucket).

## 1. Prerequisites
- Docker Engine + Compose plugin on the VPS.
- A Cloudflare R2 bucket (private) and an API token with Object Read & Write on that bucket.
- A DNS record (e.g. `app.bellpiano.com`) proxied through Cloudflare, SSL mode **Full (strict)**.

## 2. Configure
```bash
git clone https://github.com/kbjackson/bell-piano.git /opt/bell-piano
cd /opt/bell-piano
cp .env.example .env
openssl rand -base64 32     # paste into AUTH_SECRET
# set POSTGRES_PASSWORD, AUTH_URL, STORAGE_DRIVER=s3 and the S3_* values for R2
```
Create a Cloudflare Origin Certificate and save it as `docker/nginx/certs/origin.pem` and `origin.key`.

> **xCloud note:** if xCloud already manages NGINX/TLS on this server, remove the `nginx` service from `docker-compose.yml`, publish the app on `127.0.0.1:3000` (`ports: ["127.0.0.1:3000:3000"]`), and point the xCloud site's reverse proxy at it, with `client_max_body_size 60m`.

## 3. Launch
```bash
docker compose up -d --build
# first time only, to load demo content:
docker compose run --rm -e RUN_SEED=true app true
docker compose logs -f app
curl -fs https://app.bellpiano.com/api/health
```
Migrations run automatically on container start (`prisma migrate deploy`).

## 4. Update
```bash
git pull && docker compose up -d --build
```

## 5. Hardening checklist
- Change all demo passwords or don't seed demo accounts in production; keep `SHOW_DEMO_ACCOUNTS=false`.
- Restrict ports 80/443 to Cloudflare IP ranges (firewall) and set `set_real_ip_from` in the NGINX config.
- Enable Cloudflare WAF + bot protection on `/login` and `/api/auth/*`.
- Configure backups ([BACKUP.md](BACKUP.md)).
