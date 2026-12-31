# Changelog

## [1.0.0] - 2026-12-31
### Added
- Independent Auth & Security Starter backend (FastAPI) with auth, JWT access tokens, refresh rotation/reuse detection, sessions, MFA (TOTP + recovery codes), RBAC, audit logs, rate limiting, security headers.
- Independent Next.js frontend with auth flows, dashboard, MFA/sessions/profile/security pages, admin users/roles/sessions/audit UI.
- Optional tenant isolation mode (`TENANT_MODE`) with tenant-scoped RBAC/admin APIs and migration.
- Docker Compose deployment (Postgres, Redis, backend, frontend), Dockerfiles, health/readiness endpoints.
- Alembic migrations, env configuration, admin bootstrap script.
- Automated tests (backend pytest, frontend Vitest) and E2E Playwright spec.
- Documentation: README/architecture/install/deploy/config/API/security/audit/test/multi-tenancy/integration docs.

### Security
- Argon2 password hashing, encrypted TOTP secrets, hashed refresh/reset/verification/recovery tokens.
- CSRF+Origin validation for cookie refresh/logout, token version invalidation, account lockout/rate limits.
- Production config validation for insecure defaults.

### Notes
- Ownership/licensing for original Bayan-derived material must be reviewed before commercial distribution (see LICENSE / LICENSE_NOTICE.md).
