# Phase 1 — Repository and Architecture Inventory (Athe)

Baseline: `main` @ `d7bd8e415b4c9efbde71d888a7854a1bfa5cbebb` (equals `origin/main`, clean working tree).
Backup branch: `backup/pre-commercialization-20270101`; baseline tag: `baseline/pre-commercialization-1.0.0`.
Scope: `/workspaces/Athe` — 149 tracked files; product root `Auth-Security-Starter/`.

## 1. Repository layout

| Path | Contents |
|---|---|
| `final.md`, `Des.md`, `time.md`, `ANALYSIS_PHASE1.md`, `AUDIT_REPORT.md` | Mission, design/time notes, and historical audit reports at repo root |
| `Auth-Security-Starter/backend/` | FastAPI application, Alembic migrations, pytest suite, Dockerfile, `.env.example` |
| `Auth-Security-Starter/frontend/` | Next.js 16 / React 19 application, Vitest + Playwright tests, Dockerfile, `.env.example`, lockfile |
| `Auth-Security-Starter/docker/docker-compose.yml` | Only Compose file in the repo (Postgres, Redis, backend, frontend) |
| `Auth-Security-Starter/docs/` | 12 customer/integration docs |
| `Auth-Security-Starter/examples/` | `python/example.py`, `typescript/example.ts` |
| `Auth-Security-Starter/scripts/` | `run_integration_e2e.py`, `smtp_capture.py` |
| `Auth-Security-Starter/*.md`, `LICENSE`, `LICENSE_NOTICE.md`, `.env.example`, `.gitignore` | Top-level product docs, licensing notice, env template |

Historical Bayan directories were deleted in prior commits (`90d075d`, `91e7f87`) and remain in git history and the Step 2 backup. No Bayan files were modified in this audit.

## 2. Backend architecture

- Framework: FastAPI (`backend/app/main.py`), SQLAlchemy 2.0 ORM + sync sessions (`backend/app/db/session.py`, `base.py`, `types.py`), Pydantic v2 settings/schemas, Alembic migrations.
- Startup (`main.py:27-45`): in non-production calls `Base.metadata.create_all`; always ensures `default` tenant (when `TENANT_MODE=disabled`) and default RBAC via `ensure_default_rbac`.
- Middleware (`main.py:57-128`): `TrustedHostMiddleware`, `CORSMiddleware` (credentials enabled, allowlist from `CORS_ORIGINS`), streaming request-body cap (`MAX_REQUEST_BODY_BYTES`, default 65536, returns 413), security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`, HSTS when secure cookies enabled, `Content-Security-Policy` for API responses).
- Error handling (`main.py:131-142`): 422 validation errors with field locations/messages; generic 500 without stack traces.
- Config (`backend/app/core/config.py`): Pydantic `BaseSettings` reading `.env`. Production model validator rejects placeholder `SECRET_KEY`/`TOTP_ENCRYPTION_KEY`, `REFRESH_TOKEN_COOKIE_SECURE=false`, wildcard CORS, SQLite `DATABASE_URL`, `EMAIL_MODE=console`, and missing `SMTP_HOST`/`SMTP_FROM_EMAIL`. `get_settings()` is `lru_cache`d.
- Services (`backend/app/services/`): `auth_service.py` (336 lines, orchestrates flows), `password_service.py`, `token_service.py`, `session_service.py`, `mfa_service.py`, `rbac_service.py`, `tenant_service.py`, `audit_service.py`, `email_service.py`.
- Admin bootstrap: `backend/app/scripts/create_admin.py` — CLI `--email --password [--full-name --tenant-slug --superadmin]`; validates password policy, requires migrated DB (`tenants` table), creates/promotes user with `is_email_verified=True` and `admin` role. `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` exist in `Settings` but are **not referenced anywhere in application code**.

## 3. Frontend architecture

- Next.js 16.5.3 (`output: "standalone"`), React 19.1.0, TypeScript 5.x, Tailwind CSS 4, `@base-ui/react`, `motion`, `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`.
- `frontend/src/lib/api.ts`: `API_BASE` from `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000/api/v1`); `credentials: 'include'`; Bearer header from `token` option; `X-CSRF-Token` from non-HttpOnly `ass_csrf` cookie on `csrf: true` calls; single-flight 401 access-token refresh (`/auth/refresh`) and retry; typed `AuthApi`, `SecurityApi`, `AdminApi`, `SystemApi` wrappers.
- `frontend/src/lib/auth-context.tsx`: access token stored in `sessionStorage` (`ass_access_token`); bootstraps via refresh + `/auth/me`; exposes `setSession`, `clearSession`, `refreshMe`, `logout`.
- `frontend/src/components/ui.tsx` + 15 files in `src/components/ui/` (Magic UI redesign already completed; untouched by this audit).
- 22 `page.tsx` routes: `/`, `/login`, `/register`, `/mfa`, `/forgot-password`, `/reset-password`, `/verify-email`, `/resend-verification`, `/recovery`, 7 `/dashboard/*` routes (overview, profile, security, mfa, sessions, activity, recovery), 6 `/admin/*` routes (overview, users, roles, sessions, audit-logs, system). Client-side route guards and admin permission checks exist; backend is authoritative.
- Frontend Docker image (`frontend/Dockerfile`): multi-stage `npm ci` → `next build` → `node:22-alpine` runner, non-root `appuser`, `/health` style HTTP healthcheck via `fetch('http://127.0.0.1:3000')`.

## 4. API routes and contracts

All API routes are under `/api/v1` (`settings.api_v1_prefix`). Verified from source: **40 API endpoints + 2 health endpoints (`GET /health`, `GET /health/ready`)**.

| Router | Prefix | Endpoints (method + path) | Count |
|---|---|---|---:|
| `routes_auth.py` | `/auth` | POST `/register`, `/verify-email`, `/resend-verification`, `/login`, `/2fa/verify`, `/refresh`, `/logout`, `/logout-all`, `/forgot-password`, `/reset-password`, `/change-password`; GET `/me`, `/csrf` | 13 |
| `routes_security.py` | `/security` | GET `/sessions`, `/events`; POST `/sessions/revoke-all`, `/sessions/{session_id}/revoke`, `/2fa/setup`, `/2fa/confirm`, `/2fa/disable`, `/2fa/recovery-codes/regenerate` | 8 |
| `routes_admin.py` | `/admin` | GET `/stats`, `/users`, `/users/{user_id}/sessions`, `/roles`, `/permissions`, `/audit-logs`, `/tenants`, `/tenants/{tenant_id}`; PATCH `/users/{user_id}/status`, `/tenants/{tenant_id}`; POST `/sessions/{session_id}/revoke`, `/users/{user_id}/sessions/revoke-all`, `/roles`, `/users/{user_id}/roles`, `/tenants`; PUT `/roles/{role_id}`; DELETE `/roles/{role_id}`, `/users/{user_id}/roles/{role_id}` | 18 |
| `routes_system.py` | (none) | GET `/config` (public: app name/env, password min length, tenant mode, `mfa_available: true`, `oauth_providers: []`, token and body limits) | 1 |

Schemas: `backend/app/schemas/auth.py` (18 request/response models), `backend/app/schemas/admin.py`.
Key contract facts:
- `POST /auth/login` returns `TokenOut` including `mfa_required` and `mfa_challenge_token`; when MFA is enabled, `access_token` is `""`, `expires_in` is `0`, and no session is issued until `/auth/2fa/verify`.
- `POST /auth/refresh`, `/auth/logout`, `/auth/logout-all` require `X-CSRF-Token` matching the CSRF cookie and an allowlisted `Origin` header when present; refresh cookie is HttpOnly with `path=/api/v1/auth`.
- `GET /docs` and `/openapi.json` are disabled when `APP_ENV=production`.
- Documentation already present: `docs/API_REFERENCE.md`, `docs/AUTH_FLOWS.md`, `docs/TOKEN_LIFECYCLE.md`, `docs/MFA.md`, `docs/RBAC.md`, `docs/MULTI_TENANCY.md`, `docs/ERROR_CODES.md`, `docs/INTEGRATION_EXAMPLES.md`, `API_DOCUMENTATION.md`, plus `examples/python/example.py` and `examples/typescript/example.ts`.

## 5. Database models and migrations

`backend/app/models/auth.py` defines **12 tables** (`backend/alembic/versions/0001_initial.py` creates all 12; `0002_tenant_settings.py` adds `tenants.settings_json`):

`tenants`, `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `sessions`, `email_verification_tokens`, `password_reset_tokens`, `recovery_codes`, `login_attempts`, `audit_logs`.

- All timestamps use `UTCDateTime` (`app/db/types.py`) which normalizes naive/aware values to UTC.
- All tenant-scoped tables carry `tenant_id` with FK to `tenants.id` (`ON DELETE CASCADE`), except `login_attempts.tenant_id` and `audit_logs.tenant_id` which are nullable. Unique constraints are composite with `tenant_id` (`uq_users_tenant_email`, `uq_roles_tenant_name`, `uq_permissions_tenant_code`, `uq_user_roles`, `uq_role_permissions`).
- Alembic chain: `0001_initial` → `0002_tenant_settings` (head). `alembic/env.py` inserts backend root into `sys.path`; `alembic.ini` present. Compose runs `alembic upgrade head` before `uvicorn`.

## 6. Redis integration

`redis>=5.2.0,<7.0` used in two modules:
- `app/core/rate_limit.py`: fixed-window counters (`rl:{scope}:{ip}:{bucket}`) for login, register, MFA, password reset, verification, and 2FA scopes; Redis failure in production with `RATE_LIMIT_FAIL_CLOSED_IN_PRODUCTION=true` fails closed (429); memory fallback only outside production.
- `app/core/security_state.py`: `consume_one_time` uses `SET key 1 NX EX ttl` for one-time MFA challenge `jti` consumption; fails closed on Redis error in production.

Redis is **not** used for session storage (sessions live in PostgreSQL). `REDIS_URL` defaults to `redis://localhost:6379/0`.

## 7. Authentication, MFA, RBAC, sessions, multi-tenancy

- **Authentication** (`core/security.py`, `services/password_service.py`, `services/auth_service.py`): Argon2id password hashing; policy min 12 chars (configurable, >=8), max 128, lower/upper/digit, no 4+ repeats, common-substring rejection; email verification required before login; progressive failed-login lockout (`account_lockout_threshold=10`, `account_lockout_minutes=15`) with 423 response; generic 401 for unknown user / bad password / inactive user; email verification tokens and password reset tokens are SHA-256 hashed at rest, single-use and expiring; forgot-password returns generic response; password reset and change-password revoke all sessions and bump `token_version`.
- **Tokens**: HS256 JWT access tokens (15 min default) with `sub`, `sid`, `tenant_id`, `roles`, `permissions`, `ver`, `type=access`, `iat`, `exp`. MFA challenge JWT (`type=mfa_challenge`, `jti`, 5 min default). `get_current_user` (`core/deps.py`) validates signature, type, active user, `token_version`, tenant match when `TENANT_MODE=enabled`, and session existence/revocation/expiry/tenant match.
- **MFA** (`core/totp.py`, `services/mfa_service.py`): TOTP secrets encrypted with AES-GCM using a 32-byte hex `TOTP_ENCRYPTION_KEY` (`v1:` payloads only; no plaintext/base64 fallback), QR code returned as SVG data URL, 10 single-use SHA-256-hashed recovery codes; disable requires password + TOTP or unused recovery code; regenerating codes invalidates old codes. One-time challenge consumption via Redis/memory state.
- **RBAC** (`core/deps.py`, `services/rbac_service.py`, `routes_admin.py`): 8 default permissions (`users:read`, `users:write`, `roles:read`, `roles:write`, `sessions:read`, `sessions:revoke`, `audit:read`, `security:manage`), 2 system roles (`admin` with all permissions, `user` with none). `require_permissions` bypasses checks for `is_superadmin`; otherwise checks user's role permissions within `tenant_id`; admin endpoints enforce exact permission per route (see `routes_admin.py`). System roles and the last admin are protected from deletion/demotion.
- **Session management** (`services/token_service.py`, `services/auth_service.py`, `services/session_service.py`): opaque refresh tokens (48 random bytes, base64url) stored as SHA-256 hashes in `sessions`; rotation stores `previous_refresh_token_hash`; replay of previous token revokes all sessions for that user and logs `auth.refresh_reuse_detected`; CSRF token derived as `hash_token("csrf:" + refresh_token)[:48]`; `logout`, `logout-all`, per-session and revoke-all-self endpoints; suspicious new-IP detection logged to audit trail; `/security/events` exposes self-scoped audit log.
- **Multi-tenancy** (`services/tenant_service.py`, `core/config.py`): `TENANT_MODE=disabled` (default) puts all users in a single `default` tenant; `TENANT_MODE=enabled` derives a tenant at registration from `tenant_name` or email domain and requires `tenant_id` at login when ambiguous. All admin queries are scoped by `actor.tenant_id` unless `is_superadmin`; cross-tenant admin test verifies 404/no leak. Superadmin may create/read/update tenants (`POST /admin/tenants`, `GET/PATCH /admin/tenants/{tenant_id}`).

## 8. Docker configuration

`docker/docker-compose.yml` defines 4 services:
- `postgres` (`postgres:16`, named volume `postgres_data`, `pg_isready` healthcheck, host port `${POSTGRES_PORT:-5432}`).
- `redis` (`redis:7-alpine`, named volume `redis_data`, `redis-cli ping` healthcheck, host port `${REDIS_PORT:-6379}`).
- `backend` (build `../backend`, non-root `appuser`, `depends_on` healthy postgres/redis, `alembic upgrade head && uvicorn ... --proxy-headers`, `/health/ready` healthcheck, host port `${BACKEND_PORT:-8000}`).
- `frontend` (build `../frontend` with `NEXT_PUBLIC_API_BASE_URL` build arg, non-root `appuser`, `depends_on` healthy backend, HTTP healthcheck, host port `${FRONTEND_PORT:-3000}`).

Gaps recorded (not yet addressed by Phase 1): only one Compose file exists with development defaults (`APP_ENV=development`, placeholder `SECRET_KEY`/`TOTP_ENCRYPTION_KEY`, `EMAIL_MODE=console`, `REFRESH_TOKEN_COOKIE_SECURE=false`, `POSTGRES_PASSWORD=postgres`, DB/Redis ports published to host); there is no separate production Compose or development Compose; no startup secret/configuration validation script beyond Pydantic `Settings`; no dedicated health/readiness script or backup/restore script.

## 9. Existing documentation

27 Markdown files total: 15 in `Auth-Security-Starter/` root (`README.md`, `ARCHITECTURE.md`, `INSTALLATION.md`, `CONFIGURATION.md`, `DEPLOYMENT.md`, `API_DOCUMENTATION.md`, `CHANGELOG.md`, `PROGRESS.md`, `SECURITY_AUDIT.md`, `AUDIT_REPORT.md`, `ANALYSIS_PHASE1.md`, `FINAL_DELIVERY_REPORT.md`, `POST_RELEASE_VALIDATION.md`, `RUNTIME_SECURITY_VALIDATION.md`, `LICENSE_NOTICE.md`), 12 in `Auth-Security-Starter/docs/`, plus 5 at repo root.
`LICENSE` states **NO COMMERCIAL LICENSE GRANTED**; `LICENSE_NOTICE.md` states commercial provenance/ownership **requires human legal review**. Documentation also notes OAuth is not implemented (`oauth_providers: []`) and no penetration test was performed.

## 10. Existing automated tests (verified live on baseline)

Installed a clean Python 3.14 venv from `backend/requirements.txt` in `/tmp/opencode/athe-venv` and ran `npm ci` in `frontend/` (both outside git; ignored by `.gitignore`).

| Suite | Command | Actual result |
|---|---|---|
| Backend pytest (6 files, 21 tests) | `python -m pytest -q` | **21 passed, 1 warning** (StarletteDeprecationWarning from TestClient/httpx), 21.25s |
| Frontend Vitest (`tests/api.test.ts`, 5 tests) | `npm test -- --run` | **5 passed** (1 file), 774ms |
| Frontend TypeScript | `npx tsc --noEmit` | **pass** |
| Frontend ESLint | `npm run lint` | **pass** (no output) |
| Playwright E2E (`tests/e2e/integration.spec.ts`, 6 tests / 18 workflows) | `python3 scripts/run_integration_e2e.py` | Not re-run in Phase 1; prior report records **6 passed (22.4s)** against Docker Postgres/Redis, Alembic, SMTP capture, uvicorn, production frontend |

Backend test coverage includes: full auth/verification/reset/2FA flows, password policy & generic errors, refresh/logout/logout-all, body-limit streaming (5 tests), config validation, TOTP encryption roundtrip, security headers/OpenAPI, sessions/revocation/current-session, RBAC & tenant scoping, cross-tenant isolation, admin pagination/filters, tenant-admin management, and frontend API contract mapping.

## 11. Third-party dependencies and licenses

- Backend (`backend/requirements.txt`, 18 direct pins; 50 packages resolved in clean venv): FastAPI, uvicorn[standard], SQLAlchemy, Alembic, psycopg[binary], Pydantic, pydantic-settings, email-validator, PyJWT, argon2-cffi, cryptography, pyotp, qrcode, redis, python-dotenv, httpx, pytest, pytest-asyncio. Resolved versions observed: `fastapi==0.170.9`, `sqlalchemy==2.1.10`, `cryptography==50.0.2`, `pydantic==2.14.4`, `redis==6.4.0`, `pytest==9.2.0`, etc. Most packages ship license files but omit `License` metadata/classifiers (must be resolved from dist-info `LICENSE*` files); explicit metadata licenses include MIT (h11, pydantic-settings, redis, uvloop, watchfiles, PyYAML, pluggy), BSD (httpcore, httpx, qrcode), MPL-2.0 (`certifi==2026.11.20`), Unlicense (`email-validator==2.4.0`).
- Frontend (`frontend/package.json`, 10 runtime + 12 dev dependencies; `package-lock.json` resolves 234 packages): `next==16.5.3`, `react==19.1.0`, `motion==15.1.0`, `@base-ui/react==1.10.0`, `lucide-react==1.98.0`, `vitest==3.2.7`, `@playwright/test==1.66.1`, `typescript==5.9.3`, etc. Declared licenses are predominantly MIT, Apache-2.0, ISC, BSD, 0BSD, BlueOak-1.0.0, with **non-permissive/copyleft notices requiring review**: `LGPL-3.0-or-later` (`@img/sharp-libvips-linux-x64@1.3.5`), `MPL-2.0` (`@vercel/og@1.0.1`, `lightningcss@1.33.0`, `lightningcss-linux-x64-gnu@1.33.0`), `CC-BY-4.0` (`caniuse-lite@1.0.30001835`).
- No vendored Python/Node license inventory or SBOM exists yet. Per `LICENSE_NOTICE.md`, third-party license clearance and code provenance require human legal review; no commercial clearance is claimed.

## 12. Verified gaps and non-features (do not assume implemented)

- No Google/OAuth/OIDC login (`GOOGLE_OAUTH_CLIENT_ID` is unused; `/api/v1/config` returns `oauth_providers: []`).
- `BOOTSTRAP_ADMIN_EMAIL`/`BOOTSTRAP_ADMIN_PASSWORD` settings are unused; initial admin is created via `create_admin.py` CLI (which takes `--password` as a process argument — a secret-exposure concern to address in later phases).
- No separate production/development Compose files, no customer-facing startup validation command, no production hardening defaults, no automated backup/restore scripts.
- No rate limiting on `register` body beyond generic body-size cap; rate limiting is IP-based fixed-window in Redis.
- No email templates beyond plain-text links; `EMAIL_MODE=console` logs message content in development and is rejected in production.
- No penetration test or license/legal approval; no SBOM or checksums yet.
