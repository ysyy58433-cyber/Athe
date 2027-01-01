# Installation

## Prerequisites
- Docker Engine + Docker Compose v2 (`docker compose version`) — recommended path.
- Or for local dev without Docker: Python 3.11+, Node.js 20+, PostgreSQL 16+ (or SQLite for dev), Redis 7+.

## Option A — Docker production installation
1. `cd Auth-Security-Starter`
2. `cp .env.production.example .env`
3. Fill every required value in `.env`: strong `POSTGRES_PASSWORD`, unique `SECRET_KEY`, unique 64-hex `TOTP_ENCRYPTION_KEY`, real `SMTP_*`, real `CORS_ORIGINS`, `FRONTEND_BASE_URL`, `TRUSTED_HOSTS`, and `NEXT_PUBLIC_API_BASE_URL`. Do not commit `.env`.
4. Start: `./scripts/start.sh` (equivalent to `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml up --build -d`).
5. Backend startup validates configuration, PostgreSQL, Redis, and SMTP, runs `alembic upgrade head`, then starts uvicorn.
6. Verify:
   ```bash
   curl -fsS http://localhost:8000/health
   curl -fsS http://localhost:8000/health/ready
   curl -fsS http://localhost:3000
   ```
7. Create the first administrator (password read from `ATHE_ADMIN_PASSWORD` or an interactive prompt, never from the command line):
   ```bash
   ATHE_ADMIN_PASSWORD='StrongUniquePass123!' ./scripts/provision_admin.sh admin@yourdomain.com --superadmin
   ```
8. Serve both services behind a TLS reverse proxy using the exact origins configured in `.env`.

## Option B — Docker development
1. `cd Auth-Security-Starter && cp .env.example .env`
2. `./scripts/start.sh --dev` (equivalent to `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.dev.yml up --build -d`).
3. Development Compose publishes Postgres/Redis on `${DEV_POSTGRES_PORT:-5432}` / `${DEV_REDIS_PORT:-6379}`, uses `EMAIL_MODE=console`, and skips the SMTP connectivity check.
4. Create an admin with `./scripts/provision_admin.sh --dev admin@example.com --superadmin` (uses `ATHE_ADMIN_PASSWORD` or interactive prompt).
5. Open `http://localhost:3000`; API docs (non-production only): `http://localhost:8000/docs`.

Stop: `./scripts/stop.sh` (add `--dev`, or `--volumes` to delete persistent data). See `docs/OPERATIONS.md` for restart, backup, restore, and recovery procedures.

## Option C — Local development (no Docker)
### Backend
```bash
cd Auth-Security-Starter/backend
python -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
SQLite dev default works out of the box; for PostgreSQL set `DATABASE_URL=postgresql+psycopg://...` and run migrations.

### Frontend
```bash
cd Auth-Security-Starter/frontend
npm ci
cp .env.example .env.local
npm run dev
```

## Database migrations
- Apply: `cd backend && alembic upgrade head`
- Roll back one: `alembic downgrade -1`
- In Docker: `docker compose --env-file .env -f docker/docker-compose.yml -f docker/docker-compose.prod.yml exec backend alembic upgrade head`

## Run tests
```bash
cd Auth-Security-Starter/backend
pip install -r requirements.txt
python -m pytest -q
```
Frontend:
```bash
cd Auth-Security-Starter/frontend
npm ci
npm test
```

## Common issues
- **Compose reports a required variable is missing**: fill the named value in `.env` (start from `.env.production.example` for production, `.env.example` for development).
- **Startup validation fails**: fix the reported config or connectivity issue in `.env`/infrastructure; no application source edits are required.
- **CORS/CSRF errors**: ensure `CORS_ORIGINS` includes the exact frontend origin and frontend uses `credentials: include` / `X-CSRF-Token` for refresh/logout.
- **Migrations fail**: confirm `DATABASE_URL` and DB reachability; run `alembic upgrade head`.
