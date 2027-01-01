# Operations: Startup, Restart, and Recovery

Applies to the Docker distribution in `Auth-Security-Starter/`. Run commands from `Auth-Security-Starter/`.

## Compose configurations

| Mode | Command files | Purpose |
|---|---|---|
| Production | `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml` | Hardened defaults: no published Postgres/Redis ports, required customer secrets, startup validation, healthchecks, resource/log limits |
| Development | `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.dev.yml` | Local host ports for Postgres/Redis, console email, insecure dev cookies/secrets |

`docker/docker-compose.yml` is the shared production-safe base. All modes require a `.env` file in `Auth-Security-Starter/` and `--env-file .env` for direct `docker compose` commands (customer supplies credentials; no application source edits).

## First startup

1. `cp .env.production.example .env` (or `cp .env.example .env` for development).
2. Fill `POSTGRES_PASSWORD`, `SECRET_KEY`, `TOTP_ENCRYPTION_KEY` (64 hex chars), `SMTP_*`, `CORS_ORIGINS`, `FRONTEND_BASE_URL`, `TRUSTED_HOSTS`, and `NEXT_PUBLIC_API_BASE_URL`. Never commit `.env`.
3. `./scripts/start.sh` (production) or `./scripts/start.sh --dev` (development).
4. Backend startup runs `python -m app.scripts.validate_startup`, then `alembic upgrade head`, then `uvicorn`.
5. Verify:
   ```bash
   curl -fsS http://localhost:8000/health
   curl -fsS http://localhost:8000/health/ready
   curl -fsS http://localhost:3000
   ```
6. Provision the first administrator without putting the password in the command line:
   ```bash
   ./scripts/provision_admin.sh admin@yourdomain.com --superadmin
   ```
   Set `ATHE_ADMIN_PASSWORD` in the environment to avoid the interactive prompt. Admin provisioning requires migrated tables (step 4) and enforces the password policy.

## Startup validation

`python -m app.scripts.validate_startup` (inside the `backend` container) checks:
- Production config strength and rejection of template/example values, insecure cookies, SQLite, console/disabled email, and default database passwords.
- `TOTP_ENCRYPTION_KEY` is 64 hexadecimal characters.
- Alembic migration files are present.
- PostgreSQL `SELECT 1` connectivity (with retries).
- Redis `PING` connectivity (required in production; rate limiting and MFA replay state fail closed without Redis).
- SMTP connect / STARTTLS / authentication when `EMAIL_MODE=smtp` (no email is sent).

No secret values are printed. Fix the reported setting in `.env` and restart; no source edits are needed.

## Health and readiness

- `GET /health`: process liveness.
- `GET /health/ready`: PostgreSQL check in all environments; additionally Redis check in production (503 when Redis is unavailable).
- Frontend container healthcheck fetches `/`; backend healthcheck uses `/health/ready` and gates frontend startup.

## Restart and rollback

- Graceful restart: `./scripts/stop.sh && ./scripts/start.sh` (add `--dev` for development). Volumes are preserved.
- Restart one service: `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml restart backend`.
- View logs: `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml logs -f --tail=200 backend`.
- Stop and delete data (destructive): `./scripts/stop.sh --volumes`.
- Schema rollback one revision (destructive, only with a verified backup):
  `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml exec backend alembic downgrade -1`.

## Backup and restore

- Backup: `./scripts/backup_db.sh` writes a PostgreSQL custom-format dump to `backups/` with mode `0600` and prints its SHA-256 checksum. Store the dump off-host.
- Restore (destructive): `ATHE_CONFIRM_RESTORE=yes ./scripts/restore_db.sh backups/<file>.dump` runs `pg_restore --clean --if-exists --no-owner`, then `alembic upgrade head`.
- Redis holds rate-limit counters and one-time MFA challenge state; flushing Redis invalidates in-flight MFA challenges but does not affect accounts or sessions stored in PostgreSQL.

## Recovery from common failures

| Symptom | Action |
|---|---|
| Compose reports `variable is required` | Populate the named variable in `.env` (see `.env.production.example`), then rerun `./scripts/start.sh`. |
| Startup validation fails on secrets/domains | Replace placeholder/example values with customer-owned strong secrets and real hostnames; never use development defaults in production. |
| Database connectivity check failed | Confirm Postgres container is healthy (`docker compose ... ps`), check `POSTGRES_*` values in `.env`, and check host firewall/port conflicts. |
| Redis connectivity check failed | Confirm Redis container is healthy; production intentionally fails closed until Redis is reachable. |
| SMTP connectivity check failed | Verify `SMTP_HOST`, `SMTP_PORT`, `SMTP_USE_TLS`, and credentials; use `--skip-smtp` with `python -m app.scripts.validate_startup` only for local debugging, never as a production fix. |
| Migration failure | Restore from backup if the database was partially modified; confirm `DATABASE_URL` and rerun `alembic upgrade head`. |
| Lost admin access | Run `./scripts/provision_admin.sh another-admin@yourdomain.com --superadmin` with a strong new password. |

## Security notes

- Terminate TLS at a reverse proxy and set `CORS_ORIGINS`, `FRONTEND_BASE_URL`, `TRUSTED_HOSTS`, and `NEXT_PUBLIC_API_BASE_URL` to the exact public origins.
- Do not publish Postgres or Redis ports in production; the production Compose files keep them internal.
- Rotating `SECRET_KEY` invalidates existing access/MFA challenge tokens; rotating `TOTP_ENCRYPTION_KEY` renders existing encrypted TOTP secrets unreadable and requires users to re-enroll MFA.
