# Deployment

## Production checklist
- Use strong, unique customer-provided secrets: `SECRET_KEY`, `TOTP_ENCRYPTION_KEY` (64 hex chars), `POSTGRES_PASSWORD`, SMTP credentials.
- `.env` created from `.env.production.example` with all required values filled.
- `APP_ENV=production`, `DEBUG=false`.
- `REFRESH_TOKEN_COOKIE_SECURE=true` and serve over HTTPS only.
- `CORS_ORIGINS`, `FRONTEND_BASE_URL`, `TRUSTED_HOSTS`, `NEXT_PUBLIC_API_BASE_URL` set to explicit real origins/hosts (no `*`, no example domains).
- PostgreSQL (`DATABASE_URL` built by Compose from `POSTGRES_*`), not SQLite.
- Redis internal to Compose for shared rate limiting/MFA replay protection; `RATE_LIMIT_FAIL_CLOSED_IN_PRODUCTION=true`.
- `EMAIL_MODE=smtp` with real SMTP credentials/TLS.
- Terminate TLS at a reverse proxy (Nginx/Caddy/Traefik). Bind published ports to loopback (`BACKEND_BIND_HOST=127.0.0.1`, `FRONTEND_BIND_HOST=127.0.0.1`) so the API/frontend are not directly exposed without TLS.
- Configure `UVICORN_FORWARDED_ALLOW_IPS` to the exact trusted proxy IP(s) (default `127.0.0.1`). The reverse proxy must overwrite `X-Forwarded-For` with the real client IP; otherwise an attacker can spoof it to bypass IP-based rate limiting.
- Postgres/Redis are not published to the host in the production Compose files.

## Docker Compose (production)
1. `cp .env.production.example .env` and fill all required values.
2. Build/start: `./scripts/start.sh` (or `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml up --build -d`).
3. Startup runs `python -m app.scripts.validate_startup`, then `alembic upgrade head`, then `uvicorn`.
4. Verify `/health` (liveness) and `/health/ready` (DB + Redis readiness).
5. Create first admin without exposing the password in process arguments:
   ```bash
   ATHE_ADMIN_PASSWORD='StrongUniquePass123!' ./scripts/provision_admin.sh admin@yourdomain.com --superadmin
   ```

## Development Compose
`./scripts/start.sh --dev` uses `docker-compose.dev.yml` for local ports, console email, and dev cookie settings. Never use development Compose or `.env.example` values in production.

## Health checks
- Backend liveness: `GET /health` -> `{"status":"ok"}`.
- Backend readiness: `GET /health/ready` -> PostgreSQL check in all environments; Redis check in production (503 if Redis unavailable).
- Frontend: HTTP 200 on `/`.
- Compose configures healthchecks and backend dependency gating for frontend.

## Persistent data / backups
- Volumes: `postgres_data` (DB), `redis_data` (rate-limit/replay state; ephemeral-safe but preferred persistent).
- `./scripts/backup_db.sh` creates a custom-format `pg_dump` with SHA-256 checksum; `ATHE_CONFIRM_RESTORE=yes ./scripts/restore_db.sh <file>` restores and reapplies migrations.
- See `docs/OPERATIONS.md` for restart, recovery, and failure procedures.

## Secrets
- Never commit `.env` or secrets. Use platform secret managers in real deployments.
- Startup validation never prints secret values.
- Rotate `SECRET_KEY`/TOTP key with a planned session/MFA migration (rotating invalidates existing tokens/secrets).

## Scaling notes
- Backend is stateless except DB/Redis; can run multiple replicas behind a load balancer.
- Use shared Redis and PostgreSQL.
- Ensure trusted proxy/CORS settings match your domains.

## Graceful shutdown
- Uvicorn handles SIGTERM; compose sets `stop_grace_period` and `init: true`.
- In-flight requests complete within grace period; DB connections are pooled via SQLAlchemy.

## Observability / hardening
- Production Compose adds `no-new-privileges` and JSON log rotation.
- Keep logs (stdout) in your platform log aggregator.
- Monitor 401/403/429/423 spikes and audit events.
- Review `SECURITY_AUDIT.md` residual risks before go-live.
