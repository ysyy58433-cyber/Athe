# Architecture

## Overview
Athe Auth & Security is a standalone auth/security platform with a FastAPI backend and Next.js frontend.

```text
[Next.js Frontend] --HTTPS/JSON--> [FastAPI Backend] --SQL--> [PostgreSQL/SQLite]
                                         |--Redis (rate limit / replay state)
                                         |--SMTP (email verification/reset)
```

## Backend (FastAPI)
- Entry: `backend/app/main.py` (CORS, trusted hosts, security headers/body limit, routers, health/readiness).
- Config: `backend/app/core/config.py` (Pydantic settings, production validation).
- Security: `core/security.py` (Argon2, JWT, tokens, CSRF helpers), `core/deps.py` (authn/authz dependencies), `core/rate_limit.py`, `core/security_state.py`, `core/totp.py`.
- API routers: `api/routes_auth.py`, `api/routes_security.py`, `api/routes_admin.py`, `api/routes_system.py`.
- Services: `services/auth_service.py` (auth flows), `token_service.py` (session/refresh/reset/verify tokens), `rbac_service.py`, `audit_service.py`, `email_service.py`.
- Data: `models/auth.py` (Tenant/User/Role/Permission/UserRole/RolePermission/Session/EmailVerificationToken/PasswordResetToken/RecoveryCode/LoginAttempt/AuditLog), Alembic migrations in `alembic/versions/`.

## Frontend (Next.js)
- `src/lib/api.ts`: typed API client, Bearer token, cookie refresh with CSRF header, 401 refresh retry.
- `src/lib/auth-context.tsx`: session bootstrap (`/auth/me`/refresh), login/logout state.
- `src/app/*`: public auth pages (login/register/forgot/reset/verify/resend/mfa) and protected dashboard/admin pages.
- Middleware/route guards: protected routes redirect unauthenticated users; admin UI checks permissions (backend remains authoritative).

## Core flows
- **Login**: password verify -> optional MFA challenge -> session + refresh cookie + CSRF cookie + access JWT.
- **Refresh**: cookie + CSRF + Origin validation -> rotate refresh hash, detect reuse -> new access JWT.
- **RBAC**: permissions resolved per tenant/user; `require_permissions` enforces on admin endpoints.
- **Tenant isolation**: tenant_id on entities/tokens/sessions; admin queries scoped by tenant; superadmin can manage cross-tenant.

## Security boundaries
- Backend is source of truth for authn/authz/tenant scope.
- Secrets only via env; no secrets in code.
- Tokens: access JWT in memory; refresh HttpOnly cookie; verification/reset tokens hashed at rest.
- MFA secrets encrypted at rest; recovery codes hashed.

## Deployment
Docker Compose provides Postgres, Redis, backend (migrations on startup), frontend. Health endpoints: `/health`, `/health/ready`. See `DEPLOYMENT.md`.
