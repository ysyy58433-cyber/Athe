# Auth & Security Starter - Phase 1 Source Analysis

Date: 2026-12-31  
Scope analyzed: `Bayan-backend-fixed/`, `Bayan-frontend-fixed/`, `Writing (1).txt`

## 1. Executive Summary

The Bayan codebase contains a substantial, production-oriented auth/security implementation (JWT access/refresh rotation, session tracking, RBAC, TOTP 2FA, password reset, email verification, rate limiting, audit/logging patterns) embedded inside a much larger product (books/chat/discovery/admin etc.). The frontend includes polished auth screens and account security UX, but is tightly coupled to Bayan product routes, stores, and API contracts.

For the standalone product, the correct approach is **selective extraction + redesign**:
- Reuse proven security patterns (Argon2id hashing, refresh-token rotation with reuse detection, TOTP encryption, Redis-backed rate limiting, httpOnly refresh cookie policy, RBAC model shape, session revocation).
- Remove Bayan-specific domain concerns (books, telegram login, tenants-as-product, billing, admin rooms, discovery, etc.) except optional multi-tenant support required by spec.
- Simplify/normalize contracts into a clean Auth & Security API and a standalone frontend.

## 2. Backend Findings (Bayan-backend-fixed)

### 2.1 Architecture / Stack
- Python backend with FastAPI-style routers, use-case/service layering, SQLAlchemy models, Alembic migrations.
- Security-relevant structure is spread across:
  - `presentation/api/routers/auth_router.py` (HTTP endpoints)
  - `presentation/api/auth_schema.py`, `auth_response.py`, `auth_deps.py`, `deps_auth.py`, `rbac_deps.py`
  - `application/use_cases/auth/*` (business logic)
  - `application/ports/*` (interfaces for repos/services)
  - `infrastructure/adapters/*` (JWT, Redis token store, Redis rate limiter, TOTP encryptor, OAuth, repos)
  - `infrastructure/database/auth_models_*.py` and migrations (`0003`, `0004`, `0023`, `0024`, `0051` etc.)
  - `config/auth_settings.py`, `config/rate_limits.py`

### 2.2 Auth Features Present (Reusable)
- **Registration / email verification / resend verification** (`register_user_uc.py`, `confirm_email_uc.py`, `send_verification_email_uc.py`, auth router/schemas).
- **Password login** with email verification gate and lockout-style failure logging (`login_with_password_use_case.py`).
- **Forgot/reset password** via token store; reset revokes sessions (`forgot_password_use_case.py`, `reset_password_use_case.py`).
- **JWT access + refresh tokens**:
  - Access token short-lived (configurable, default minutes in adapter/settings).
  - Refresh token JWT carries session id (`sid`), rotated on refresh.
  - Refresh token hash stored in DB (Argon2id hash via hasher port).
  - Reuse detection: compares current/previous hash window; mismatch revokes session + audits (`refresh_session_use_case.py`).
- **Session management**:
  - Session entity/model with `issued_at`, `expires_at`, `revoked_at`, `last_seen_at`, device/user-agent/ip metadata (`auth_models_session.py`, session use cases/router).
  - List sessions, revoke one, revoke all/logout-all patterns exist.
- **Logout** use case/router and cookie clearing logic in router.
- **2FA (TOTP)**:
  - Setup generates secret + provisioning URI + recovery codes (`setup_2fa_use_case.py`).
  - Verify enables TOTP (`verify_2fa_use_case.py`).
  - Login returns 2FA challenge token when enabled; verify-2fa-login flow exists.
  - TOTP secret encrypted at rest via AES-256-GCM adapter (`totp_encryptor.py`) with legacy base64 fallback.
  - Recovery codes hashed and one-time use model/repo support exists.
- **RBAC**:
  - Roles/permissions models and join tables (`auth_models_rbac.py`).
  - Role/permission assignment/check use cases and router/deps (`rbac_router.py`, `rbac_deps.py`, `permission_service.py`).
  - Permission codes are domain-specific to Bayan (books/chat/admin etc.) and must be redesigned.
- **Rate limiting**:
  - Redis-backed sliding-window Lua limiter with in-memory fallback; production fail-closed behavior (`redis_rate_limiter.py`).
  - Auth-specific rate limit dependency (`auth_rate_limiter.py`) and configured limits (`config/rate_limits.py`).
- **Security middleware/config patterns**:
  - Origin enforcement for cookie-auth requests (CSRF mitigation) in auth router.
  - CORS/preflight tests exist; settings-driven cookie security (`SameSite`, `Secure`).
  - Security headers/middleware patterns present in codebase (metrics/tracing/tenant resolver etc.), but need consolidation into standalone product.
- **Audit/login events**:
  - Login events recorded; token reuse audit event recorded.
  - Audit repo/ports exist (used by refresh flow).

### 2.3 Security-Relevant Observations / Issues to Fix in New Product
- **Bayan coupling / scope bloat**: auth router includes Telegram login, OTP login, export-data, merge/link identity flows tied to Bayan product model. Not needed and increases attack surface.
- **Tenant model is baked in** (default tenant IDs appear in many places). Spec requires optional multi-tenancy; must be implemented cleanly and explicitly (disabled by default).
- **Auth transport complexity**: refresh token in httpOnly cookie + access token in JSON; some legacy/body-token compatibility and CSRF origin checks exist. Good basis, but must be simplified and documented clearly.
- **2FA challenge token binding** includes device fingerprint (UA hash) — good pattern to preserve.
- **TOTP encryptor** correctly fails on malformed configured key (good) and logs warning when key missing (acceptable for dev, must be documented as prod requirement).
- **Rate limiter fallback** is in-memory when Redis unavailable (fail-closed only in production mode). For standalone product, make production requirement explicit and avoid silent insecure fallback.
- **RBAC seed/permissions** are Bayan-specific and include tenant uniqueness constraints; needs generic permission set and safe bootstrap admin flow.
- **Potential schema mismatch risk** in source evolution (many migrations / patches). New product should have clean, minimal schema and migrations.
- **No single obvious "admin bootstrap" CLI path** visible in inspected auth files (there are scripts, but auth-specific bootstrap not confirmed). New product must provide documented bootstrap command.

### 2.4 Backend Components to Reuse (Pattern/Logic)
- Argon2 password hashing approach (port + adapter pattern; hashing in use cases).
- Session + refresh rotation + reuse detection design (`issue_session_use_case.py`, `refresh_session_use_case.py`, session model).
- TOTP setup/verify + recovery-code hashing patterns.
- Redis token store abstraction for reset/verification tokens.
- Rate limiting middleware/dependency concept.
- Pydantic schema validation style and FastAPI router structure.

### 2.5 Backend Components to Replace / Redesign
- Remove Telegram/OTP identity-merge/export-data/Bayan-specific endpoints.
- Replace Bayan permission catalog with generic auth-admin permissions.
- Replace tenant-default coupling with optional `TENANT_MODE`-aware scoping.
- Build clean config (`pydantic-settings` or equivalent) and env validation.
- Build standalone migration set and DB init/bootstrap scripts.
- Add explicit audit log model/service for security events required by spec.

## 3. Frontend Findings (Bayan-frontend-fixed)

### 3.1 Architecture / Stack
- Next.js App Router + TypeScript + Tailwind/CSS + componentized UI.
- Auth-related files:
  - `app/auth/page.tsx` + `page.client.tsx` (auth screen routing by query mode)
  - `components/bayan/auth/*` (login/register/forgot/reset/verify/2fa screens)
  - `lib/api/auth.ts` (auth API client)
  - `lib/hooks/use-auth.ts` (auth hook)
  - `lib/stores/auth-store.ts` (zustand store, token persistence/refresh)
  - `middleware.ts` (route protection / redirects)
  - profile/security screens under `components/profile/*` and `app/profile/*`
  - admin screens under `components/admin/*` and `app/admin/*`

### 3.2 Frontend Features Present (Reusable)
- Login screen with email/password + Google button + Telegram login (Telegram must be removed/optionalized).
- Registration, forgot password, reset password, verify-email, 2FA challenge screens exist.
- Auth store handles access token persistence and refresh flow.
- Middleware performs auth gating and admin-route checks.
- Profile/settings include 2FA modal, sessions screen, login history, account/security UI pieces.
- Admin area contains rich tabs/components (users/roles/system etc.), but many are Bayan-specific (books, ingest, cache, reports, backups).

### 3.3 Frontend Issues / Coupling to Fix
- **Strong Bayan branding/copy** and product navigation assumptions.
- **API client and store are coupled** to Bayan endpoints/response shapes (`/users/*`, mixed auth flows, Telegram/OTP paths).
- **Token handling complexity/risk**: store persists access token in localStorage and also uses cookie marker behavior; refresh contract includes legacy handling. Needs a clear, secure, documented strategy aligned with backend.
- **Route/middleware logic** includes product-specific routes and role assumptions (`super_admin`, `reviewer`, etc.).
- **Admin dashboard** is over-scoped for Bayan and under-scoped for required standalone RBAC/user/session/security management in one coherent product.
- **Tests** exist but are Bayan-specific and numerous; not directly portable.

### 3.4 Frontend Components to Reuse (Pattern/UX)
- Visual structure of auth screens (layout, form validation patterns, password strength meter, OTP input).
- Profile/security screen patterns (sessions list/revoke, 2FA setup modal UX).
- Next.js middleware pattern for protected routes.
- API client abstraction and Zustand store pattern (after refactor).

### 3.5 Frontend Components to Rebuild
- Standalone app shell/navigation for Auth & Security Starter.
- Auth pages wired to new backend contracts.
- User-facing account security pages (profile, password change, sessions, 2FA).
- Admin dashboard pages (overview/users/roles-permissions/security events) mapped to new API.
- Permission-aware UI guards based on new permission codes.

## 4. Security / Dependency / Architecture Risks Identified

1. **Bayan-specific permission and role names** would leak domain coupling; must be replaced with generic auth/security permissions.
2. **Token transport and CSRF rules** need to be coherent end-to-end (cookie mode, SameSite/Secure, Origin checks, frontend credentials).
3. **In-memory rate-limit fallback** is unsafe for production scale; must document Redis requirement and fail closed in production.
4. **2FA secret handling** must require encryption key in production config.
5. **Bootstrap admin problem**: source has no obvious clean public bootstrap flow; product must include secure CLI/script and docs.
6. **Multi-tenant claims** can become misleading; implementation must be explicit and tested for isolation boundaries.
7. **Email delivery** depends on configured SMTP/provider; must be modular and honestly documented/tested.
8. **Legacy/unused code risk** from copying Bayan modules; standalone repo must contain only relevant code.

## 5. Target Standalone Product Design (Phase 2 Plan)

### 5.1 Backend (FastAPI + SQLAlchemy + Alembic + PostgreSQL + Redis)
Modules:
- `core/` config, security, logging, errors, dependencies
- `db/` session, base, migrations
- `models/` User, Session, Role, Permission, RolePermission, UserRole, EmailVerificationToken/OTP state, PasswordResetToken, TOTPDevice/RecoveryCode, AuditEvent, Tenant (optional)
- `schemas/` Pydantic request/response models
- `services/` auth, tokens, sessions, email, totp, rbac, audit, tenant
- `api/` routers: auth, users/me, sessions, admin/users, admin/roles, admin/permissions, admin/audit, health
- `middleware/` security headers, request logging, rate limiting hooks

Core security decisions:
- Passwords: Argon2id (`argon2-cffi` / pwdlib[argon2] equivalent).
- Access token: short-lived JWT (HS256) with `sub`, `sid`, `tenant`, `roles/perms` snapshot or claim-light + DB checks.
- Refresh token: random/JWT+session-bound stored hash in DB; rotation on refresh; reuse detection revokes session.
- Refresh token transport: httpOnly cookie (default) + CSRF origin validation for cookie-auth endpoints; JSON response returns access token only.
- TOTP secrets encrypted with AES-256-GCM key from env; recovery codes hashed.
- Rate limiting via Redis (required in production), in-memory only for explicit dev mode.

### 5.2 Frontend (Next.js + TS)
Pages:
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`
- `/auth/2fa` (challenge) and security settings 2FA setup
- `/account/profile`, `/account/security`, `/account/sessions`
- `/admin` dashboard + users/roles/permissions/security-events sections

Frontend design:
- Central API client with credentials + access-token handling and refresh-on-401.
- Auth provider/store for current user + permissions.
- Route guards (middleware + client-side permission checks).
- Clean standalone branding and minimal dependencies.

### 5.3 Optional Multi-Tenancy (`TENANT_MODE`)
- `disabled` (default): single-tenant behavior; tenant_id fixed/null-hidden from UX.
- `enabled`: tenant_id required/derived for auth and admin scoping; all queries filtered by tenant; role/permission assignments tenant-scoped; cross-tenant tests.
- Documented limitation: integrating app must propagate tenant context for its own domain resources.

### 5.4 Bootstrap Admin
- CLI/script: `scripts/create_admin.py` (or `python -m app.scripts.create_admin`) to create first admin user + assign `admin` role.
- Works when no admin exists; safe idempotent behavior and clear output.
- Documented in README/INSTALLATION.

## 6. Extraction Map (What will be reused conceptually)

### Backend reuse candidates (by pattern)
- `jwt_adapter.py` -> token signing/verification design (simplified claims).
- `redis_token_store_adapter.py` -> verification/reset token storage.
- `redis_rate_limiter.py` -> sliding window + fail-closed production logic.
- `totp_encryptor.py` -> AES-GCM encryption for TOTP secrets.
- `issue_session_use_case.py` / `refresh_session_use_case.py` -> session lifecycle and rotation/reuse detection.
- `setup_2fa_use_case.py` / `verify_2fa_use_case.py` -> TOTP/recovery code workflow.
- `login_with_password_use_case.py` / password reset/register flows -> validation and error-handling patterns.

### Frontend reuse candidates (by pattern)
- `components/bayan/auth/*` screen composition and form UX patterns.
- `components/profile/sessions-screen.tsx` and 2FA modal UX patterns.
- `lib/api-client.ts` style interceptors/refresh pattern (to be rewritten).
- `middleware.ts` route protection pattern.

### Explicitly excluded
- Bayan book/chat/discovery/billing/telegram bot/ingestion features.
- Bayan-specific admin tabs (backup/cache/queue/reports/content etc.) unless repurposed for auth/security.
- Existing Bayan docs/reports/patch artifacts.

## 7. Implementation Sequence (next)
1. Scaffold standalone backend project (FastAPI) with config, DB models, migrations, core security utilities.
2. Implement auth/RBAC/session/2FA/audit endpoints and bootstrap admin script.
3. Scaffold standalone Next.js frontend and implement required pages + admin dashboard.
4. Add Docker/compose/env/docs.
5. Run backend/frontend tests and security checks; fix issues.
6. Package final folder + zip and produce final report.

## 8. Current Status
- Phase 1 analysis complete.
- No original Bayan source files modified.
- Standalone product directory created: `Auth-Security-Starter/` (scaffold started).
