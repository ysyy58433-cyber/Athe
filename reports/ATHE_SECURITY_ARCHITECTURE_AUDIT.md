# Athe Security Architecture Audit

**Date:** 2026-01-02 (UTC)  
**Scope:** `Athe.md` audit-only assessment of `Auth-Security-Starter/` (FastAPI backend + Next.js frontend).  
**Mode:** Static evidence review only. No source code modified, no dependencies installed, no DB schema changes, no destructive commands, no secrets exposed.

## 1. Executive Summary

> **Phase 1 reconciliation (2026-01-02):** Re-verified against source code. **SESS-007 is a false positive** (logout/logout-all do validate CSRF+Origin). Dependency versions/test evidence were corrected to manifests and actual execution status.

Athe/Auth-Security-Starter has a solid baseline security architecture for a custom auth service: Argon2 password hashing, server-side JWT access-token verification with session checks, hashed opaque refresh tokens with rotation/reuse detection, CSRF+Origin validation on refresh/logout/logout-all, TOTP MFA with encrypted secrets and one-time challenge JTI, tenant-scoped RBAC, audit logging, and startup config validation. (`backend/app/core/security.py:16-123`, `core/deps.py:20-100`, `services/token_service.py:22-117`, `services/auth_service.py:274-357`, `core/totp.py:16-64`, `core/security_state.py:16-48`, `services/rbac_service.py:44-55`, `api/routes_admin.py:28-40`, `scripts/validate_startup.py:26-75`)

The main residual risks are not basic crypto failures but control-parity and governance gaps: last-admin tenant lockout (`RBAC-004`, `api/routes_admin.py:110-126` vs `374-386`), missing explicit anti-automation controls on refresh/reset-password and config-dependent MFA one-time-state behavior (`AUTH-010/011`, `core/rate_limit.py:56-84`, `core/security_state.py:18-49`), and browser-readable access-token custody (`SESS-009/FE-004`, `frontend/src/lib/auth-context.tsx:19-56`). No OAuth/OIDC, file upload, webhook, or AI integration code was found in inspected scope.

**Overall posture:** moderate residual risk; good candidate for staged hardening (Proposal A now, BFF token-custody refactor next). No compliance certification is claimed.

## 2. Repository and Technology Inventory

| Area | Evidence | Notes |
|---|---|---|
| Repo | `/workspaces/Athe` contains `Auth-Security-Starter/`, audit docs (`Athe.md`, `AUDIT_REPORT.md`, etc.) | Audit target is starter app |
| Backend | FastAPI 0.128+, SQLAlchemy 2.x, Alembic, Pydantic v2, PyJWT, argon2-cffi, cryptography, pyotp, qrcode, redis, httpx (`backend/requirements.txt`) | Python 3.11+ (`pyproject.toml`) |
| Frontend | Next.js ^16.5.3, React 19.1.0, TypeScript 5.9.3, Tailwind 4.2.2 (`frontend/package.json`) | App Router (`frontend/src/app/*`) |
| Data stores | PostgreSQL 16, Redis 7 (`docker/docker-compose.yml`) | Redis optional in code paths |
| Auth features | register/login/refresh/logout/reset/verify/change-password/MFA/TOTP/recovery codes/sessions/admin RBAC (`routes_auth.py`, `routes_mfa.py`, `routes_admin.py`) | Local auth only |
| Deployment | Dockerfiles, compose, `.env.example`, `.env.production.example`, startup validator | Nginx config present (`docker/nginx.conf`) but not deeply reviewed |
| Tests | `backend/tests/*` (8 files) covering auth/session/CSRF/admin/config/contracts | pytest not installed in current env; not executed |

## 3. Existing Architecture Overview

- **Frontend:** Next.js client app uses `AuthProvider` to store access token in `sessionStorage` and calls backend with `Authorization: Bearer` (`frontend/src/lib/api.ts:21-49`, `auth-context.tsx:19-77`). Refresh uses `credentials: 'include'` and CSRF header.
- **Backend API:** FastAPI app (`app/main.py`) with CORS, trusted hosts, security headers, request-size limit, request-id middleware, `/v1` routers.
- **Services:** Auth orchestration (`auth_service.py`), password/reset/verify (`password_service.py`), refresh session lifecycle (`token_service.py`), MFA (`mfa_service.py`), RBAC (`rbac_service.py`), sessions (`session_service.py`), audit (`audit_service.py`), email (`email_service.py`).
- **Data model:** Tenant/User/Role/Permission/UserRole/Session/PasswordResetToken/EmailVerificationToken/RecoveryCode/AuditLog (`models/auth.py`).
- **Ops:** startup validator blocks insecure prod defaults (`scripts/validate_startup.py`, `core/config.py:86-116`).

## 4. Security Architecture Assessment

**Strengths (confirmed):**
- Password hashing: Argon2 `PasswordHasher()` verify/rehash (`core/security.py:16,57-69`).
- Access token: JWT HS256 with `sub/sid/ver/type/iat/exp`; decoded and type-checked (`core/security.py:72-123`, `core/deps.py:31-45`).
- Session control: refresh token random opaque (`secrets.token_urlsafe`), SHA-256 hash stored, rotation/reuse detection revokes sessions (`core/security.py:125-131`, `services/token_service.py:22-88`).
- CSRF/origin: refresh validates header vs cookie hash and Origin/Referer allowlist (`core/deps.py:92-100`, `services/auth_service.py:274-286`).
- MFA: TOTP secret encrypted (AESGCM), recovery codes hashed, login challenge uses JTI one-time consume (`core/totp.py:35-64`, `services/mfa_service.py:151-205`, `services/auth_service.py:217-272`).
- RBAC/tenancy: server-side `require_permissions()` and tenant filters (`core/deps.py:65-89`, `api/routes_admin.py:30-40,68-105`).
- Hardening: security headers, no-store, body-size limit, generic 500s, startup prod validation (`main.py:71-148`, `validate_startup.py`).

**Weaknesses (confirmed):** see Sections 14-16 and Table A.

## 5. Authentication and Session Analysis

| Control | Status | Evidence |
|---|---|---|
| Password policy | Partial | min 12/max 128, upper/lower/digit/special, small common denylist (`core/security.py:23-41`) |
| Password hashing | Good/Partial | Argon2 present; params not explicitly pinned (`core/security.py:16`) |
| Login anti-abuse | Partial | IP rate limit + account lockout (`services/auth_service.py:127-160`, `password_service.py:193-218`) |
| Enumeration | Partial | Generic login/reset/resend; register returns 409 duplicate (`password_service.py:34-36`) |
| Email verification/reset | Good | random tokens, hashed DB storage, expiry/one-time, reset revokes sessions (`token_service.py:119-159`, `password_service.py:99-147`) |
| Refresh sessions | Good | DB-backed hashed opaque refresh, rotation, reuse detection (`token_service.py:56-88`) |
| CSRF | Good (code) / partial (test depth) | Refresh/logout/logout-all validate CSRF + Origin; access token is bearer (not cookie) (`core/deps.py:92-100`, `services/auth_service.py:274-357`) |
| Session lifecycle | Good | list/revoke/revoke-all, password change/reset revoke sessions, admin revocation (`session_service.py`, `password_service.py`) |
| Cookie settings | Partial | HttpOnly refresh cookie; Secure/SameSite configurable, defaults risky off localhost (`config.py:37-41,103-106`) |
| Frontend token custody | Risky | access token in sessionStorage (`auth-context.tsx:19-56`) |

## 6. Authorization and RBAC Analysis

- **Model:** roles/permissions/user_roles/role_permissions with tenant_id (`models/auth.py:46-105`).
- **Enforcement:** `require_permissions()` checks authenticated active user and permissions; superadmin bypass (`core/deps.py:65-89`).
- **Tenant isolation:** admin list/get/update/role assignment constrained by `tenant_id == current_user.tenant_id`; cross-tenant returns 404 (`routes_admin.py:68-170,250-386`).
- **Admin lifecycle:** cannot remove own admin role or last active admin on role-unassign (`routes_admin.py:374-386`), but deactivation path lacks last-admin guard (`routes_admin.py:110-126`) — **RBAC-004**.
- **Governance gap:** superadmin break-glass exists without in-app approval workflow (RBAC-005).

## 7. API Security Analysis

- CORS allowlist from settings, credentials enabled (`main.py:109-119`, `config.py:43-99`).
- Security headers and `Cache-Control: no-store` for all responses (`main.py:131-141`).
- Request body max-size middleware returns 413 (`main.py:79-107`).
- Validation uses Pydantic schemas (`schemas/auth.py`, `schemas/admin.py`).
- No raw SQL string interpolation observed; ORM used (`SELECT 1` only in health).
- Rate limits exist for login/register/forgot-password/resend-verification/verify-email/MFA setup/confirm/disable/recovery-regen and MFA-login verify (`services/auth_service.py`, `password_service.py`, `mfa_service.py`); explicit limits missing for refresh and reset-password (AUTH-010/API-007).
- Error handling returns generic 500 (`main.py:144-148`); tests confirm 401/403/404/405/413 paths.

## 8. Database and Data Protection Analysis

- Passwords hashed with Argon2 (`core/security.py:57-65`).
- Refresh/reset/verify/recovery tokens hashed before storage (`core/security.py:125-131`, `token_service.py`).
- TOTP secrets encrypted at rest with AESGCM key from env (`core/totp.py`); startup validates key format in prod.
- Audit logs store metadata JSON but avoid raw secrets by code pattern (`audit_service.py`); coverage is event-based, not full SIEM.
- Manual commit/rollback in routes mixed with service flushes (DB-004 maintainability/integrity risk).
- No DB-at-rest/TLS configuration evidence in app (deployment responsibility).

## 9. File Processing and External Integration Analysis

- No file upload endpoints, multipart file handling, or document storage code found in inspected app routes/services.
- No webhook endpoints.
- No OAuth/OIDC/SSO integration implemented (Authlib not used).
- No AI/LLM integration.
- Email integration: SMTP or console mode; console mode prints reset/verify URLs containing tokens (`services/email_service.py:16-51`) — acceptable only for local dev.

## 10. Frontend Security Analysis

- Positive: bearer token attached via code; refresh uses CSRF header from cookie (`lib/api.ts`); backend sets no-store.
- Risks: access token stored in `sessionStorage` (SESS-009/FE-004); no frontend security headers/CSP in `next.config.ts` (FE-005).
- No dangerous HTML rendering patterns were specifically confirmed during this audit; no dedicated XSS sink review performed.
- Frontend authz is convenience only; backend RBAC is authoritative (good).

## 11. OWASP ASVS Compliance Gap Matrix

See Table D for required matrix. Summary: strongest alignment V7 session lifecycle/rotation, V8 server-side RBAC, V9 JWT validation basics; main gaps V6.1.1/V6.3.1 anti-automation, V6.2.4/6.2.12 breached passwords, V3/V14 browser token/cookie/header hardening, V13/V15 governance.

## 12. External Repository Comparison

See Table B. Benchmarked: FastAPI full-stack template (reference only), PyCasbin (defer), Authlib (only if SSO needed), Next.js/BFF pattern (recommended direction for token custody).

## 13. Reusable Components and Code Recommendations

See Table C. Highest-value reuse is internal: `token_service`, `deps.require_permissions`/CSRF helpers, `mfa_service`+`totp`, `rbac_service` (after invariant fix), `validate_startup.py`.

## 14. Confirmed Vulnerabilities

| ID | Severity | Confirmed issue | Evidence |
|---|---|---|---|
| RBAC-004 | HIGH | Last active tenant admin can be deactivated; lockout path | `api/routes_admin.py:110-126` lacks last-admin guard; role-unassign has guard at `374-386` |
| SESS-007 | FALSE POSITIVE | Logout/logout-all were reported as missing origin validation | `services/auth_service.py:317-357` calls `validate_csrf_and_origin()` and CSRF hash compare for logout/logout-all; tests `tests/test_auth_flows.py:149-153`, `tests/test_security_verification.py:155-166` |

*Note:* Other high-impact items are classified as architectural weaknesses/missing controls with strong evidence but context-dependent exploitability.

## 15. Potential Vulnerabilities and Unverified Risks

| ID | Type | Severity | Item | Evidence / limitation |
|---|---|---|---|---|
| SESS-009/FE-004 | Architectural weakness | HIGH | Access token in sessionStorage amplifies XSS into account takeover | `frontend/src/lib/auth-context.tsx:19-56`, `api.ts:23-45`; no confirmed XSS sink |
| AUTH-010/API-007 | Missing control / weakness | MEDIUM | Endpoint-wide anti-automation parity gap; rate limiter fail-open outside prod | `core/rate_limit.py:56-84`, refresh path unthrottled `services/auth_service.py:274-333` |
| AUTH-011 | Architectural weakness | MEDIUM | MFA one-time JTI state uses in-memory fallback when Redis unavailable | `core/security_state.py:18-49` |
| FE-005 | Missing control | MEDIUM | No frontend CSP/security headers | `frontend/next.config.ts` |
| AUTH-009 | Weakness | MEDIUM | Argon2 params not pinned/documented; no breached-password corpus | `core/security.py:16-41` |
| AUTH-012 | Design risk | LOW | Registration enumeration via 409 | `services/password_service.py:34-36` |
| AUTH-015/INT-003 | Information disclosure risk | LOW | Console email mode logs reset/verify tokens | `services/email_service.py:16-51` |
| RBAC-005 | Governance weakness | LOW | Superadmin break-glass without workflow | `core/deps.py:71-75` |
| DB-004 | Integrity/maintainability | INFO | Manual transaction boundaries | routes/services commit pattern |

## 16. Threat Model and Attack Surface

Primary attack surfaces: `/v1/auth/*`, `/v1/security/*`, `/v1/admin/*`, browser token storage, refresh cookie flows, email reset links, env/config. Key STRIDE chains: Spoofing (credential/MFA abuse), Tampering (refresh replay/CSRF), Information Disclosure (sessionStorage+XSS, log token leakage), DoS (auth endpoint abuse), EoP (admin governance/lockout). Detailed model and Mermaid diagrams: `reports/security-audit/06_THREAT_MODEL.md`.

## 17. Architecture Improvement Proposals

### Proposal A — Minimal Safe Improvements (preserve architecture)
- Fix RBAC-004 in admin status/delete paths; add regression tests.
- Add rate limits to refresh/register/reset/verify/MFA; fail-closed in prod/staging for auth-critical controls.
- Reuse `validate_csrf_and_origin` for logout/logout-all.
- Make MFA one-time JTI store mandatory outside dev (Redis/DB) or deny flow.
- Pin Argon2 params; add breached-password check; document policy.
- Add Next.js security headers/CSP and deployment header baseline.
- Extend startup validator for risky auth settings.

### Proposal B — Improved Modular Architecture
- BFF/server-side session custody: move access/refresh tokens out of browser JS into HttpOnly server-managed session boundary.
- Split auth orchestration into focused services + policy module.
- Centralize authorization invariants and table-driven allow/deny tests (Casbin-style matrix, no engine migration required).
- Introduce request-scoped transaction/UoW boundary.
- Add SBOM/vuln-scan CI and structured audit shipping.

## 18. Current Architecture vs Proposed Improved Architecture

See Table E. Recommendation: **Proposal A now, staged B1/B2 later**. A closes confirmed/high-value gaps quickly with low regression risk; B removes XSS token-custody risk by design.

## 19. Dependency and License Review

- Athe license is proprietary/restricted (`LICENSE`, `Auth-Security-Starter/LICENSE`): no commercial license granted by default.
- External reference licenses verified: FastAPI template MIT, PyCasbin Apache-2.0, Authlib BSD-3-Clause, NextAuth ISC (details in `reports/security-audit/10_LICENSE_AND_SUPPLY_CHAIN_REVIEW.md`).
- Supply-chain gaps: no SBOM, no vuln scan evidence, backend deps unpinned/lockfile absent, transitive licenses unreviewed.
- No dependency CVE scan was run in this audit.

## 20. Test Results and Coverage Gaps

- Reviewed 8 backend test files. Strongest coverage: refresh rotation/reuse, CSRF/origin on refresh, session revocation, MFA challenge/recovery, RBAC tenant scoping, config/security headers/body limit.
- Safe execution attempted: `python -m pytest --version` -> `No module named pytest` (blocked). No tests executed.
- Key gaps: no test for RBAC-004 deactivation path; no refresh endpoint rate-limit test; no logout CSRF parity test; no endpoint-wide abuse tests; no browser/CSP/cookie runtime tests; no CI/SBOM evidence.

## 21. Prioritized Remediation Roadmap

See Table F. Order: P0 lifecycle/abuse controls, P1 token-custody hardening and password policy, P2 governance/supply-chain/process.

## 22. Final Engineering Recommendation

Preserve the existing FastAPI/Next.js/Postgres/Redis architecture and harden it. Do **not** replace the auth module with FastAPI template or introduce PyCasbin/Authlib now. Implement Proposal A immediately, then plan Proposal B1 (BFF token custody) as the next security architecture milestone if the product remains internet-facing/multi-tenant.

**Stop condition:** Audit-only deliverable complete. No code changes implemented.

## Required Tables

### A. Security Findings

| ID | Component | Severity | Finding | Evidence | Recommendation |
|---|---|---|---|---|---|
| RBAC-004 | `backend/app/api/routes_admin.py` | HIGH | Last active tenant admin can be deactivated (lockout) | Status-update path lacks last-admin guard (`:110-126`); role-unassign path has guard (`:374-386`); no deactivation regression test (`backend/tests/test_security_admin.py`) | Block deactivation/delete when target is last active admin for tenant; add regression tests |
| SESS-009 / FE-004 | `frontend/src/lib/auth-context.tsx`, `frontend/src/lib/api.ts` | HIGH | Access token stored in `sessionStorage` (XSS blast radius) | Token persisted/read from sessionStorage (`auth-context.tsx:19-56`) and sent as Bearer (`api.ts:23-45`) | Move to BFF/server-side HttpOnly session custody; if deferred, strict CSP + short token lifetime + XSS hardening |
| AUTH-010 / API-007 | `core/rate_limit.py`, `services/auth_service.py`, auth routes | MEDIUM | Anti-automation parity gap; refresh unthrottled; limiter fail-open outside prod | Limiter allows when Redis unavailable/not prod (`rate_limit.py:56-84`); login limited (`services/auth_service.py:127-128`) but refresh not (`:274-333`) | Per-endpoint/IP+account limits (login/register/reset/verify/MFA/refresh); fail-closed in prod/staging |
| AUTH-011 | `core/security_state.py`, `services/auth_service.py` | MEDIUM | MFA one-time JTI state falls back to in-memory when Redis unavailable | In-memory fallback (`security_state.py:18-49`); MFA challenge consume required (`auth_service.py:244-252`) but durability depends on env | Require Redis/DB one-time store outside dev; fail closed if unavailable |
| FE-005 / API-006 | `frontend/next.config.ts`, frontend deploy | MEDIUM | Missing frontend security headers/CSP | No headers/CSP config in `next.config.ts`; backend sets headers only (`backend/app/main.py:131-141`) | Add CSP, frame/referrer/permissions/content-type policies, HSTS at edge |
| AUTH-009 | `backend/app/core/security.py` | MEDIUM | Argon2 parameters not pinned; breached-password screening minimal | `PasswordHasher()` defaults (`security.py:16`); tiny common-password set (`:33-41`) | Pin/tune Argon2id params; add breached-password/top-N check; document policy |
| SESS-007 | `backend/app/services/auth_service.py`, `core/deps.py` | NONE (false positive) | Logout CSRF/origin validation reported missing | Code validates CSRF+Origin for logout/logout-all (`auth_service.py:317-357`) | Remove from remediation backlog; optional DRY refactor only |
| AUTH-012 | `backend/app/services/password_service.py` | LOW | Registration enables account enumeration | Duplicate email returns 409 "Email already registered" (`password_service.py:34-36`) | Generic response / same UX for existing/new or explicit risk acceptance |
| AUTH-015 / INT-003 | `backend/app/services/email_service.py` | LOW | Console email mode logs reset/verify tokens | Tokens printed in URLs (`email_service.py:27-48`) | Mask/disable token logging outside local dev; use mail catcher |
| DB-004 | auth routes/services | INFORMATIONAL | Manual transaction commit/rollback pattern | Commits/rollbacks in routes (e.g. `routes_auth.py:41-47,56-60`) with service flushes | Request-scoped transaction/UoW boundary |

### B. Repository Comparison

| Component | Athe Current Design | External Reference | Better Approach | Compatibility |
|---|---|---|---|---|
| Password hashing | Argon2 via `argon2-cffi` PasswordHasher | FastAPI template/docs (`pwdlib`/Argon2) | Keep Argon2; pin params + rehash policy | High |
| Auth tokens/sessions | JWT access + DB hashed refresh rotation/reuse detection | FastAPI template simpler JWT bearer | Keep Athe design (stronger) | High |
| Frontend token storage | Access token in sessionStorage; refresh cookie | Next.js auth guide / RawStack BFF (HttpOnly server-side session) | BFF/server-side custody for access+refresh | Medium |
| RBAC | Custom DB RBAC + tenant checks | PyCasbin RBAC/domains | Keep custom now; add Casbin-style test matrix; consider PyCasbin only if policy complexity grows | High now / Medium later |
| OAuth/OIDC | Not implemented | Authlib FastAPI/Starlette integration | Use Authlib only when SSO required (PKCE S256, issuer/aud/JWKS validation) | High (conditional) |
| Anti-enumeration | Generic login/reset; register 409 | FastAPI template constant-time/enum guidance | Align registration/reset messaging policy | High |
| Audit/security events | DB audit_log writes | Enterprise SIEM patterns | Keep table; add structured taxonomy + export/alerting | High |

### C. Reusable Code Opportunities

| Feature | Repository | Files/Modules | Adaptation Required | Risk | License |
|---|---|---|---|---|---|
| Auth/session core (reuse as-is) | Athe | `backend/app/services/token_service.py`, `models/auth.py` session fields | Add tests/metrics only | Low | Athe proprietary (internal) |
| CSRF/origin guard reuse | Athe | `backend/app/core/deps.py:92-100` | Apply to logout/logout-all consistently | Low | Athe proprietary |
| RBAC dependency pattern | Athe | `backend/app/core/deps.py:65-89`, `services/rbac_service.py` | Add last-admin invariant + test matrix | Low | Athe proprietary |
| MFA/TOTP module | Athe | `backend/app/services/mfa_service.py`, `core/totp.py`, `core/security_state.py` | Fail-closed one-time state outside dev | Low-Med | Athe proprietary |
| Startup security validator | Athe | `backend/app/scripts/validate_startup.py`, `core/config.py` | Extend checks for rate-limit/MFA-store/prod flags | Low | Athe proprietary |
| Auth flow reference patterns | fastapi/full-stack-fastapi-template | `backend/app/api/deps.py`-style JWT dep, recovery patterns (reference only) | Extract pattern, not code; keep Athe session model | Low | MIT |
| RBAC test-matrix pattern | PyCasbin/docs (reference) | domain RBAC model/policy test approach | Adapt as pytest table-driven cases for Athe RBAC | Low | Apache-2.0 (docs/code reference) |
| OIDC client integration (future) | Authlib | FastAPI/Starlette OAuth client integration | Only if SSO requested; wire to tenant/user linking | Medium | BSD-3-Clause |
| BFF token custody pattern | Next.js docs / RawStack | Next.js cookies/DAL/server actions; RawStack session pattern | Refactor frontend auth transport; keep backend contracts | Medium | Docs/reference patterns |

### D. ASVS Gap Analysis

| ASVS Requirement | Current Status | Evidence | Gap | Priority |
|---|---|---|---|---|
| V6.2.1/V6.2.4/V6.2.12 password policy & breached passwords | Partial/Gap | `core/security.py:23-41` min12 + small denylist; no breached corpus | No top-3000/breached-password screening; min < 15 recommendation | P1 |
| V6.3.1/V6.1.1 anti-automation controls | Partial | `core/rate_limit.py:56-84`, login limited in `auth_service.py:127-128` | Missing endpoint coverage/parity; fail-open non-prod | P0 |
| V6.5.1/V6.5.5/V6.6.2 MFA one-time binding/lifetime | Partial | `security_state.py:31-48`, challenge JWT in `auth_service.py` | In-memory fallback weakens replay resistance in some deployments | P1 |
| V7.2.2/V7.2.3/V7.4.1 session token mgmt/termination | Pass (code evidence) | `token_service.py:22-117`, `session_service.py`, `auth_service.py:317-357` | Minor: add explicit regression for logout missing-CSRF case (defense-in-depth) | P2 |
| V7.3.1/V7.3.2 session timeout/inactivity | Partial | access 15m / refresh 30d in `config.py:31-32`; rotation extends refresh | No inactivity timeout / reauth policy documented | P2 |
| V8.2.1/V8.2.2 access control | Partial | `deps.py:65-89`, tenant filters in `routes_admin.py` | Last-admin deactivation lockout path (RBAC-004) | P0 |
| V3.3.1/V3.5.1 cookie/CSRF protections | Partial | refresh cookie set (`auth_service.py:96-120`); CSRF/origin on refresh | Logout CSRF/origin parity; cookie prefixes/Secure defaults by env | P1 |
| V14.3.3 browser storage of sensitive data | Gap | `frontend/src/lib/auth-context.tsx:19-56` | Access token in sessionStorage | P1 |
| V13.3.1/V13.3.4 secrets management/rotation | Partial | env-based secrets; startup checks (`validate_startup.py`) | No vault/KMS/rotation evidence | P2 |
| V15.1.1/V15.1.2 dependency inventory/remediation | Gap | manifests only (`requirements.txt`, `package.json`) | No SBOM/vuln scan/SLA evidence | P1 |

### E. Architecture Comparison

| Criterion | Current | Proposal A (Minimal Safe) | Proposal B (Modular/BFF) |
|---|---|---|---|
| Security improvement | Baseline moderate | High for known gaps | Highest (removes browser token custody) |
| Compatibility | N/A | Very high | High (frontend flow changes) |
| Implementation complexity | N/A | Low-Medium | Medium-High |
| Maintenance cost | Medium | Medium-low | Lower long-term |
| Regression risk | N/A | Low | Medium |
| Performance | Good | Neutral | Neutral/slight BFF hop |
| Scalability | Good | Good | Good+ |
| Long-term maintainability | Medium | Medium | High |

### F. Remediation Roadmap

| Priority | Task | Dependencies | Complexity | Expected Benefit |
|---|---|---|---|---|
| P0 | Fix RBAC-004 last-admin deactivation/delete invariant + tests | None | Low | Prevent tenant admin lockout |
| P0 | Add rate limiting to refresh/register/reset/verify/MFA + consistent logout CSRF/origin | `core/rate_limit.py`, route/deps wiring | Low-Medium | Reduce auth abuse/replay surface |
| P1 | Make MFA one-time JTI state fail-closed outside dev | Redis/DB availability decision | Medium | Prevent replay in degraded deployments |
| P1 | Add frontend CSP/security headers; harden cookie/env defaults | Next config/deploy/proxy | Low-Medium | Reduce XSS/clickjacking impact |
| P1 | Pin Argon2 params + breached-password screening + policy docs | Product policy for password UX | Medium | Improve credential-cracking resistance |
| P1 | Add security regression tests/CI gate (pytest + targeted cases) | Test env setup | Medium | Prevent reintroduction of known gaps |
| P1 | SBOM + dependency/license/vuln scanning in CI | Tooling selection | Medium | Supply-chain visibility/compliance |
| P2 | BFF/server-side token custody migration | Frontend architecture decision | High | Remove sessionStorage token theft blast radius |
| P2 | Transaction boundary refactor (UoW/request-scoped) | Service/route refactor plan | Medium | Reduce integrity drift |
| P2 | Superadmin break-glass governance + monitoring/alerting | Product/ops process | Medium | Reduce privileged misuse risk |
