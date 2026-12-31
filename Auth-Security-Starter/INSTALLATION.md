# Installation

## Prerequisites
- Docker Engine + Docker Compose v2 (`docker compose version`) — recommended path.
- Or for local dev without Docker: Python 3.11+, Node.js 20+, PostgreSQL 16+ (or SQLite for dev), Redis 7+.

## Option A — Docker (recommended, clean environment)
1. Copy env file:
   ```bash
   cd Auth-Security-Starter
   cp .env.example .env
   ```
2. Edit `.env`: set strong `SECRET_KEY` and `TOTP_ENCRYPTION_KEY` (64 hex chars). For production set `APP_ENV=production`, `REFRESH_TOKEN_COOKIE_SECURE=true`, real `CORS_ORIGINS`/`FRONTEND_BASE_URL`/`TRUSTED_HOSTS`, `EMAIL_MODE=smtp` and SMTP values, strong Postgres password.
3. Build and start:
   ```bash
   docker compose -f docker/docker-compose.yml up --build -d
   ```
4. Verify:
   ```bash
   curl -fsS http://localhost:8000/health
   curl -fsS http://localhost:8000/health/ready
   curl -fsS http://localhost:3000
   ```
5. Create bootstrap admin (after services are up):
   ```bash
   docker compose -f docker/docker-compose.yml exec backend \
     python -m app.scripts.create_admin --email admin@example.com --password 'StrongPass123!' --full-name "Admin"
   ```
6. Open:
   - Frontend: `http://localhost:3000`
   - Backend health: `http://localhost:8000/health`
   - API docs (non-production only): `http://localhost:8000/docs`

Stop: `docker compose -f docker/docker-compose.yml down` (add `-v` to also remove volumes/data).

## Option B — Local development (no Docker)
### Backend
```bash
cd Auth-Security-Starter/backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env  # edit values
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
SQLite dev default works out of the box; for PostgreSQL set `DATABASE_URL=postgresql+psycopg://...` and run migrations.

### Frontend
```bash
cd Auth-Security-Starter/frontend
npm ci
cp .env.example .env.local  # set NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
npm run dev
```
Open `http://localhost:3000`.

## Database migrations
- Apply: `cd backend && alembic upgrade head`
- Roll back one: `alembic downgrade -1`
- In Docker: `docker compose -f docker/docker-compose.yml exec backend alembic upgrade head`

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
- **CORS/CSRF errors**: ensure `CORS_ORIGINS` includes exact frontend origin and frontend uses `credentials: include` / `X-CSRF-Token` for refresh/logout.
- **Production refuses to start**: check `config.py` validation (SECRET_KEY/TOTP_ENCRYPTION_KEY/cookie secure/DB/email settings).
- **Migrations fail**: confirm `DATABASE_URL` and DB reachability; run `alembic upgrade head`.
