# Progress Log

## Phase 1 — Complete Repository Audit (done)
- Wrote `/AUDIT_REPORT.md` and committed as `4305e4e`.
- Audited Bayan backend/frontend auth/security paths; saved `ANALYSIS_PHASE1.md` (root and product copy).
- Verified the initial scaffold with live commands and recorded P0/P1/P2 blockers.

## Phase 2 — Independent Backend (current)
- Fixed timezone consistency: `app/db/types.py:UTCDateTime` normalizes naive/aware datetimes to UTC; all `app/models/auth.py` datetime columns use it. Verified email verification, login, refresh, reset flows no longer raise naive/aware comparison errors.
- Fixed dependencies: `backend/requirements.txt` now resolves on Python 3.11/3.14 and includes `cryptography`, `psycopg[binary]>=3.2.0`, `qrcode`, `pytest`.
- Fixed Alembic import path (`alembic/env.py` inserts backend root into `sys.path`); `alembic upgrade head` and `downgrade base` pass without `PYTHONPATH`.
- Unified API under `/api/v1/` in `app/main.py`; 36 API paths plus `/health`, `/openapi.json`, `/docs` (docs disabled in production).
- Added `TrustedHostMiddleware`, CORS allowlist, security headers, HSTS when secure cookies enabled, request size limits (Content-Length + streamed), and safe generic error handling.
- Rewrote `app/core/config.py` with production validation (rejects placeholder secrets, SQLite, insecure cookies, wildcard CORS, console email in production).
- Rewrote `app/core/security.py`: Argon2id hashing, password policy, JWT access + MFA challenge tokens with `jti`, SHA-256 token hashing, constant-time compare, recovery code generation.
- Removed insecure TOTP plaintext/base64 fallback; `app/core/totp.py` requires a 32-byte hex `TOTP_ENCRYPTION_KEY` and uses AES-GCM `v1:` payloads only; QR enrollment uses dependency-free SVG data URLs.
- Rewrote `app/services/auth_service.py`:
  - no debug verification/reset tokens in responses or logs;
  - email verification/resend, generic forgot-password response, secure reset revokes all sessions and bumps token version;
  - login lockout/progressive throttling + security notification + audit logs;
  - access/refresh cookies bound CSRF token to the refresh token, Origin validation, logout, logout-all;
  - refresh rotation with reuse detection that revokes all sessions of the user;
  - TOTP + one-time recovery code 2FA enrollment/confirm/disable/regenerate, one-time MFA challenge consumption via Redis/memory state;
  - session listing with current session flag, individual/all revocation, suspicious new-IP session detection.
- Rewrote `app/services/email_service.py` with `EMAIL_MODE=console|smtp|disabled`; console mode is rejected in production.
- Rewrote `app/api/routes_admin.py` with typed Pydantic schemas (`app/schemas/admin.py`), strict tenant scoping, admin session listing/revocation, system-role protections, last-admin protection, pagination/filtering, audit log filtering.
- Added `app/api/routes_system.py` (`GET /api/v1/config`) and `GET /api/v1/security/events` for self-scoped audit trail.
- Added `app/core/security_state.py` for temporary Redis-backed one-time state; production fails closed if Redis is unavailable. Rate limiting in `app/core/rate_limit.py` also fails closed in production and uses controlled memory fallback in development/test.
- Fixed `app/scripts/create_admin.py`: validates password policy, checks migrations exist, optional `--superadmin` break-glass flag, no hardcoded secrets.
- Fixed Docker/compose: non-root image, healthcheck, removed broken frontend service and placeholder `env_file`, explicit dev-only environment defaults.
- Added `backend/pytest.ini`, `tests/conftest.py`, and 13 passing pytest cases covering auth, verification, refresh/reuse, password reset, 2FA/recovery codes, sessions, RBAC, tenant isolation, config validation, security headers, body limits, and pagination.

## OAuth decision
- Bayan has no real Google OAuth/OIDC integration; no provider credentials or tested callback exist.
- Per Phase 2 Section F, Google/OIDC login is **not implemented and not claimed**. `GET /api/v1/config` reports `oauth_providers: []` until a real, tested integration is added.

## Verification evidence
- `python -m compileall -q app alembic tests`: PASS.
- `pip install --dry-run -r requirements.txt`: PASS on Python 3.14.
- `alembic upgrade head` / `alembic downgrade base` from clean SQLite DB without `PYTHONPATH`: PASS.
- `create_admin.py` on unmigrated DB: exits 1 with migration message; on migrated DB with strong password: PASS.
- `python -m pytest -q`: 13 passed.

## Remaining work
- Build independent Next.js frontend (Phase 3), then integrate (Phase 4).
- Add docs, scripts, changelog/license, final delivery report, and zip package (Phases 5–11).
- Run final security hardening, clean-install, and E2E verification.
