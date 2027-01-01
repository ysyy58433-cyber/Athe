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
- **Ops**: Production and development Docker Compose configurations, startup validation, health/readiness endpoints, Alembic migrations, env-based config, backup/restore scripts.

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

Quick Docker (production):
```bash
cp .env.production.example .env
# fill POSTGRES_PASSWORD, SECRET_KEY, TOTP_ENCRYPTION_KEY, SMTP_*, CORS_ORIGINS, FRONTEND_BASE_URL, TRUSTED_HOSTS, NEXT_PUBLIC_API_BASE_URL
./scripts/start.sh
curl -fsS http://localhost:8000/health/ready
```

## Configuration
See `CONFIGURATION.md`, `.env.production.example`, and `.env.example`. Key vars: `SECRET_KEY`, `TOTP_ENCRYPTION_KEY`, `POSTGRES_*`, `REDIS_URL`, `CORS_ORIGINS`, `FRONTEND_BASE_URL`, cookie/email/tenant settings. Startup validation rejects insecure defaults and verifies DB/Redis/SMTP connectivity without printing secrets.

## Running instructions
- Docker production: `./scripts/start.sh`
- Docker development: `./scripts/start.sh --dev`
- Backend local: `cd backend && pip install -r requirements.txt && alembic upgrade head && uvicorn app.main:app --reload`
- Frontend local: `cd frontend && npm ci && npm run dev`
- Create admin: `ATHE_ADMIN_PASSWORD='StrongUniquePass123!' ./scripts/provision_admin.sh admin@yourdomain.com --superadmin` (or `python -m app.scripts.create_admin --email ... --password-stdin` inside `backend/`).
- Operations, restart, backup/restore: `docs/OPERATIONS.md`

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
