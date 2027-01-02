# Phase 1 — Repository Discovery and Architecture Identification

## Status
COMPLETE

## Objective
Inspect the repository to identify architecture, technology stack, runtime surfaces, trust boundaries, and security-relevant components before deeper security analysis.

## Scope of Investigation
- Repository root and `Auth-Security-Starter/` product tree
- Backend FastAPI application, core config/security, API routes, services, models, DB/migrations
- Frontend Next.js application, auth client/context, admin/dashboard entry points
- Docker/deployment scripts and env templates
- Existing project documentation and prior audit artifacts

## Files and Modules Inspected (representative)
- Root: `README` absent; project docs at root (`Athe.md`, `ANALYSIS_PHASE1.md`, `AUDIT_REPORT.md`, `PHASE1_ARCHITECTURE_INVENTORY.md`, etc.)
- Product docs: `Auth-Security-Starter/README.md`, `ARCHITECTURE.md`, `SECURITY_AUDIT.md`, `CONFIGURATION.md`, `DEPLOYMENT.md`, `.env.example`, `.env.production.example`
- Backend entry/config: `backend/app/main.py`, `backend/app/core/config.py`, `backend/app/core/deps.py`, `backend/app/core/security.py`, `backend/app/core/rate_limit.py`, `backend/app/core/security_state.py`, `backend/app/core/totp.py`, `backend/app/core/startup_health.py`
- Backend API: `backend/app/api/routes_auth.py`, `routes_security.py`, `routes_admin.py`, `routes_system.py`
- Backend services: `services/auth_service.py`, `password_service.py`, `token_service.py`, `session_service.py`, `mfa_service.py`, `rbac_service.py`, `tenant_service.py`, `email_service.py`, `audit_service.py`
- Backend data: `backend/app/models/auth.py`, `backend/app/db/base.py`, `db/session.py`, `db/types.py`, `backend/alembic/env.py`, `backend/alembic/versions/0001_initial.py`, `0002_tenant_settings.py`
- Backend ops/scripts: `backend/app/scripts/validate_startup.py`, `backend/app/scripts/create_admin.py`, `backend/Dockerfile`, `backend/requirements.txt`, `backend/pyproject.toml`, `backend/pytest.ini`
- Frontend: `frontend/package.json`, `frontend/next.config.ts`, `frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`, `frontend/src/app/login/page.tsx` (structure via listing), admin/dashboard pages (listing), `frontend/src/app/admin/page.tsx`
- Infra/scripts: `docker/docker-compose.yml`, `docker/docker-compose.dev.yml`, `docker/docker-compose.prod.yml`, `scripts/start.sh`, `scripts/provision_admin.sh`

## Tools and Methods Used
- File system discovery (`ls`, `find`, `sed`) via workspace shell
- Manual static inspection of source/config/docs
- No runtime execution, no tests executed, no dependency vulnerability scan in this phase

## Architecture and Technology Stack (confirmed)

### Repository layout
- Monorepo-style workspace root containing audit/task docs and a self-contained product directory: `Auth-Security-Starter/`.
- Product contains `backend/` (FastAPI), `frontend/` (Next.js), `docker/`, `docs/`, `scripts/`, `examples/`, tests.

### Backend
- Framework: FastAPI (`backend/app/main.py`) with SQLAlchemy 2.0 ORM (`db/session.py`, `models/auth.py`) and Alembic migrations (`alembic/`).
- Python packaging: `requirements.txt` (runtime+test deps pinned as ranges), minimal `pyproject.toml` (pytest/ruff config). Python 3.11+.
- API surface (versioned prefix default `/api/v1`): auth (`/auth/*`), security (`/security/*`), admin (`/admin/*`), system (`/config`), health (`/health`, `/health/ready`) (`app/main.py:162-188`, routers).
- Auth model: email/password registration/login, email verification, password reset/change, JWT access token (Bearer) + refresh token in HttpOnly cookie + CSRF cookie/header double-submit for refresh/logout (`auth_service.py`, `deps.py`, `routes_auth.py`).
- Session model: server-side `sessions` table storing hashed refresh token + previous hash, IP/UA/device metadata, expiry/revocation (`models/auth.py:121-143`, `token_service.py`).
- MFA: TOTP secret encrypted at rest (AES-GCM key from `TOTP_ENCRYPTION_KEY`), QR setup, recovery codes hashed, MFA challenge JWT (`totp.py`, `mfa_service.py`, `security.py`).
- RBAC: tenant-scoped roles/permissions/user_roles/role_permissions; default `admin`/`user` roles and permission set; dependency `require_permissions()` enforces backend checks (`rbac_service.py`, `deps.py:65-89`, `routes_admin.py`).
- Multi-tenancy: optional (`TENANT_MODE=enabled`); tenant resolved from request/default; tenant_id carried in tokens/sessions and checked in deps (`config.py`, `tenant_service.py`, `deps.py:57-63`).
- Security controls present: Argon2 password hashing, password policy, account lockout, rate limiting (Redis-backed with in-memory fallback/fail-closed option), audit logging, security headers/CSP, request body size limit, trusted hosts/CORS middleware, startup validation checks (`security.py`, `rate_limit.py`, `password_service.py`, `audit_service.py`, `main.py`, `validate_startup.py`).
- Data stores: PostgreSQL expected in production; SQLite supported for dev/test (`config.py`, `docker-compose.yml`). Redis used for rate limiting / one-time MFA challenge state (`rate_limit.py`, `security_state.py`).

### Frontend
- Next.js 16 App Router + React 19 + TypeScript (`frontend/package.json`, `next.config.ts` with `output: standalone`).
- API client uses `fetch` with `credentials: include`, Bearer token, CSRF header from cookie for CSRF-marked requests, and automatic refresh-on-401 flow (`frontend/src/lib/api.ts`).
- Auth state stored in `sessionStorage` access token + in-memory user; bootstraps by attempting refresh then `/auth/me` (`frontend/src/lib/auth-context.tsx`).
- UI areas observed: login/register/reset/verify/MFA pages and dashboard/admin sections (users/roles/sessions/audit/system) per file listing.

### Infrastructure / Deployment
- Docker Compose base + dev/prod overlays; prod overlay adds hardening (`no-new-privileges`, resource limits, json-file logging) (`docker-compose*.yml`).
- Backend container runs startup validation, `alembic upgrade head`, then uvicorn with proxy headers (`docker-compose.yml:68`).
- Frontend built as standalone Node image; exposed ports bind localhost by default in compose (`BACKEND_BIND_HOST`/`FRONTEND_BIND_HOST` defaults 127.0.0.1).
- Operational scripts: `start.sh`, `provision_admin.sh`, backup/restore scripts, integration e2e/smtp capture helpers.

## Trust Boundaries / Attack Surface (initial)
- Public/browser boundary: frontend -> backend JSON APIs over CORS-controlled origins; cookies used for refresh/CSRF.
- Auth boundary: Bearer access JWT validated per request; refresh endpoint requires cookie + CSRF + Origin checks.
- Admin boundary: permission-gated admin endpoints (`/admin/*`) and role/permission management.
- Data boundary: PostgreSQL (persistent auth data), Redis (rate-limit/state), SMTP (email token delivery).
- Secret boundary: `SECRET_KEY`, `TOTP_ENCRYPTION_KEY`, DB/SMTP/Redis credentials via env.
- Tenant boundary (optional): tenant scoping in queries and token/session checks.

## Findings and Observations (Phase 1)
1. **ARCH-001 (info): Clear modular security-oriented baseline.** The codebase has a coherent separation (routes/core/services/models) and includes core controls (Argon2, JWT, hashed refresh sessions, RBAC, MFA, audit, rate limiting, startup validation). Evidence: `backend/app/*` structure, `main.py`, services/models listed above.
2. **ARCH-002 (observation): Dual-mode deployment/config complexity.** Supports dev/test/prod, SQLite/PostgreSQL, console/smtp/disabled email, tenant disabled/enabled, Redis optional in dev but fail-closed in prod. This increases misconfiguration risk and makes security properties environment-dependent. Evidence: `config.py:24-123`, `rate_limit.py:56-69`, `security_state.py:31-44`, `main.py:32-36`.
3. **ARCH-003 (observation): Existing internal audit artifacts present but are not this audit.** Root and product contain prior reports (`AUDIT_REPORT.md`, `SECURITY_AUDIT.md`, etc.). These will be treated as existing claims to verify, not as evidence. Evidence: root/product file listings.
4. **ARCH-004 (observation): Frontend stores access token in sessionStorage.** This is common for SPA token handling but creates XSS-sensitive token exposure; refresh token is cookie-based. Evidence: `frontend/src/lib/auth-context.tsx:19-56`.
5. **ARCH-005 (observation): Docs/OpenAPI exposure is environment-gated.** Docs/OpenAPI disabled in production, enabled otherwise. Evidence: `main.py:53-60`.

## Security / Architectural Weaknesses (preliminary, to validate in later phases)
- Environment-dependent fail-open/fallback behaviors (rate limit / one-time MFA state when Redis unavailable outside strict prod conditions) — validate impact (Phase 2/3).
- Token-in-sessionStorage frontend model (XSS impact) — validate frontend mitigations (Phase 2/3).
- Potential gaps to investigate: CSRF/origin coverage on all cookie-auth flows, multi-tenant isolation completeness, admin authorization consistency, account enumeration/rate-limit coverage, audit completeness, migration/schema constraints/indexes, dependency/CVE posture (Phases 2-4,10).

## Confirmed Facts vs Assumptions
- **Confirmed:** Stack, major modules, endpoints, auth/session/MFA/RBAC mechanisms, Dockerized deployment, Alembic migrations, presence of tests/docs.
- **Assumptions (unverified):** Tests currently pass; runtime behavior matches intended security claims; production deployments use TLS/secure proxy; dependency versions are free of known critical CVEs; no hidden routes outside inspected modules.

## Unverified Items / Limitations
- Did not execute application, tests, linters, or scanners.
- Did not read every frontend page/component or every test file line-by-line.
- Did not inspect git history beyond presence of repo.
- Did not verify actual deployed config/secrets.

## Recommendations (Phase 1)
- Proceed to Phase 2 focused on auth/session/token/MFA/password-reset/email-verification flows and trust-boundary enforcement.
- Verify all cookie-authenticated endpoints for CSRF/origin protections and state-changing method safety.
- Verify tenant isolation on every admin/user query path.
- Perform dependency and config hardening review in Phases 8-10.

## Risk Implications
- Current design appears intentionally security-conscious, but several controls are configuration-sensitive; misconfiguration or incomplete edge-case handling could degrade protections.
- Highest-risk areas for next phases: authentication flows, session refresh/reuse detection, MFA challenge handling, admin/RBAC enforcement, tenant isolation.

## References
- Source files listed in "Files and Modules Inspected".
- Existing project docs: `Auth-Security-Starter/README.md`, `ARCHITECTURE.md`, `SECURITY_AUDIT.md` (context only).

## Questions / Decisions Requiring Project-Owner Input
- Is production deployment always behind TLS-terminating reverse proxy with trusted forwarded headers correctly configured?
- Is `TENANT_MODE=enabled` used in production, or single-tenant only?
- Is Redis mandatory in all non-local environments?
- Is self-registration intended to be public in production?

## Phase Completion Status
COMPLETE — Repository discovery and architecture identification completed with sufficient evidence for planning deeper phases.
