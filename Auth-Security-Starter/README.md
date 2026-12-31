# Athe Auth & Security

Standalone authentication and security platform (backend + frontend) extracted and hardened into an independent product. Version: **1.0.0**.

## Product description
Athe Auth & Security provides a reusable auth/security foundation for web applications: user auth, MFA, sessions, RBAC, admin controls, audit logging, and tenant-isolated multi-tenant mode. It runs independently (no Bayan dependency) with its own API, database schema/migrations, configuration, and UI.

## Features
- **Authentication**: register, login, logout, logout-all, email verification + resend, forgot/reset password, change password, `/me`.
- **Tokens/sessions**: JWT access tokens (short-lived), HttpOnly refresh cookie with rotation, CSRF+Origin protection for refresh/logout, reuse detection/revocation, session list/revoke/revoke-all, device/IP/user-agent metadata.
- **MFA**: TOTP setup (QR/otpauth), confirm/disable, recovery codes (hashed, one-time, regeneratable).
- **RBAC**: tenant-scoped roles/permissions, default admin/user roles, admin APIs for users/roles/permissions/assignments, backend-enforced permission checks.
- **Security**: Argon2 password hashing, password policy, rate limiting (Redis + fallback; prod fail-closed option), lockout, audit/security events, security headers, request size limits, safe error handling, token-version invalidation.
- **Multi-tenancy (optional)**: `TENANT_MODE=enabled` with tenant-scoped data and admin tenant management; backend-enforced isolation. See `docs/MULTI_TENANCY.md`.
- **Admin UI**: dashboard, users, roles, sessions, audit logs, security/MFA/profile pages.
- **Ops**: Docker Compose (Postgres/Redis/backend/frontend), health/readiness endpoints, Alembic migrations, env-based config.

## Architecture overview
- **Backend**: FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL/SQLite(dev) + Redis. Modules: `app/api` (routes), `app/core` (config/security/deps/rate-limit), `app/services` (auth/token/rbac/email/audit), `app/models`, `app/schemas`, `app/db`.
- **Frontend**: Next.js (App Router) + React + TypeScript. API client in `src/lib/api.ts` (Bearer + cookie refresh/CSRF), auth context in `src/lib/auth-context.tsx`.
- **Data**: tenants, users, roles, permissions, assignments, sessions, email/reset tokens, recovery codes, login attempts, audit logs.
See `ARCHITECTURE.md`.

## Requirements
- Docker Engine + Docker Compose v2 (recommended), OR
- Python 3.11+, Node.js 20+, PostgreSQL 16+ (prod) / SQLite (dev), Redis 7+.

## Installation
See `INSTALLATION.md` (Docker quick start + local dev).

Quick Docker:
```bash
cp .env.example .env
# set SECRET_KEY and TOTP_ENCRYPTION_KEY
docker compose -f docker/docker-compose.yml up --build -d
curl -fsS http://localhost:8000/health/ready
```

## Configuration
See `CONFIGURATION.md` and `.env.example`. Key vars: `SECRET_KEY`, `TOTP_ENCRYPTION_KEY`, `DATABASE_URL`, `REDIS_URL`, `CORS_ORIGINS`, `FRONTEND_BASE_URL`, cookie/email/tenant settings. Production validation rejects insecure defaults.

## Running instructions
- Docker: `docker compose -f docker/docker-compose.yml up --build -d`
- Backend local: `cd backend && pip install -r requirements.txt && alembic upgrade head && uvicorn app.main:app --reload`
- Frontend local: `cd frontend && npm ci && npm run dev`
- Create admin: `python -m app.scripts.create_admin --email admin@example.com --password 'StrongPass123!'` (run inside `backend/` or container).

## API documentation access
- OpenAPI/Swagger (non-production): `http://localhost:8000/docs`
- OpenAPI JSON (non-production): `http://localhost:8000/openapi.json`
- Static reference: `API_DOCUMENTATION.md` and `docs/API_REFERENCE.md`.

## Screenshots
No screenshots are bundled in this environment. Run the frontend locally (`http://localhost:3000`) and capture login/dashboard/admin screens as needed for your distribution.

## Troubleshooting
- **401 on refresh/logout**: ensure browser sends cookies (`credentials: include`) and `X-CSRF-Token` header matches `ass_csrf` cookie; check CORS/Origin.
- **CORS errors**: set `CORS_ORIGINS` to exact frontend origin.
- **Production startup fails**: config validation requires strong `SECRET_KEY`/`TOTP_ENCRYPTION_KEY`, secure cookie, PostgreSQL, SMTP (when smtp mode), no `*` CORS.
- **DB errors**: verify `DATABASE_URL` and run `alembic upgrade head`.
- **MFA setup fails**: set valid `TOTP_ENCRYPTION_KEY`.
- **Rate limit 429**: expected under abuse; tune limits/Redis for production.

## Security notes
- Do not commit real secrets. Use HTTPS in production.
- Review `SECURITY_AUDIT.md` before distribution; no penetration test is claimed.
- Access tokens are bearer JWTs; refresh tokens are HttpOnly cookies with rotation/reuse detection.
- Keep dependencies updated and run `pip-audit`/`npm audit` in CI.
- See `LICENSE_NOTICE.md` / licensing section below for third-party/IP review requirements.

## License / commercial distribution notice
**No commercial license is granted by this repository content as-is.** Ownership and redistribution rights for extracted/adapted code must be confirmed by the rights holder before commercial distribution. See `LICENSE` and `LICENSE_NOTICE.md`.
