# Deployment

## Production checklist
- Use strong, unique secrets: `SECRET_KEY`, `TOTP_ENCRYPTION_KEY` (64 hex chars), DB password.
- Set `APP_ENV=production`, `DEBUG=false`.
- `REFRESH_TOKEN_COOKIE_SECURE=true` and serve over HTTPS only.
- Set `CORS_ORIGINS` and `TRUSTED_HOSTS` to explicit real origins/hosts (no `*`).
- Use PostgreSQL (`DATABASE_URL=postgresql+psycopg://...`), not SQLite.
- Use Redis (`REDIS_URL`) for shared rate limiting/replay protection; keep `RATE_LIMIT_FAIL_CLOSED_IN_PRODUCTION=true`.
- Set `EMAIL_MODE=smtp` with real SMTP credentials/TLS.
- Run behind a TLS reverse proxy (Nginx/Caddy/Traefik). Forward `X-Forwarded-*` and keep `--proxy-headers` (already in compose).
- Do not expose Postgres/Redis publicly.

## Docker Compose (production-oriented)
1. `cp .env.example .env` and fill production values.
2. Build/start: `docker compose -f docker/docker-compose.yml up --build -d`
3. Migrations run automatically on backend startup (`alembic upgrade head` before uvicorn).
4. Verify: `/health` (liveness) and `/health/ready` (DB readiness).
5. Create first admin:
   ```bash
   docker compose -f docker/docker-compose.yml exec backend \
     python -m app.scripts.create_admin --email admin@yourdomain.com --password 'StrongPass123!' --superadmin
   ```

## Health checks
- Backend liveness: `GET /health` -> `{"status":"ok"}`.
- Backend readiness: `GET /health/ready` -> checks DB connectivity.
- Frontend: HTTP 200 on `/`.
- Compose configures healthchecks and backend dependency gating for frontend.

## Persistent data / backups
- Volumes: `postgres_data` (DB), `redis_data` (rate-limit/replay state; ephemeral-safe but preferred persistent).
- Back up Postgres regularly (`pg_dump`). Store backups securely.

## Secrets
- Never commit `.env` or secrets. Use platform secret managers in real deployments.
- Rotate `SECRET_KEY`/TOTP key with a planned session/MFA migration (rotating invalidates existing tokens/secrets).

## Scaling notes
- Backend is stateless except DB/Redis; can run multiple replicas behind a load balancer.
- Use shared Redis and PostgreSQL.
- Ensure trusted proxy/CORS settings match your domains.

## Graceful shutdown
- Uvicorn handles SIGTERM; compose sets `stop_grace_period` and `init: true`.
- In-flight requests complete within grace period; DB connections are pooled via SQLAlchemy.

## Observability / hardening
- Keep logs (stdout) in your platform log aggregator.
- Monitor 401/403/429/423 spikes and audit events.
- Review `SECURITY_AUDIT.md` residual risks before go-live.
