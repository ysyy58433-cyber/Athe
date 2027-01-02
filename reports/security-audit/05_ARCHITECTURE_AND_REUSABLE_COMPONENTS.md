# Phase 5 — Architecture and Reusable Components

## Status
COMPLETE

## Objective
Assess Athe's current architecture for secure modularity and identify reusable/extractable components, missing components, and justified replacements/refactors based on Phase 1-4 evidence.

## Scope of Investigation
- Reviewed architecture and module boundaries across backend, frontend, DB, scripts, and Docker/deploy config.
- Evaluated reuse potential (as-is, with refactor, extractable) and fit to Athe stack (FastAPI, SQLAlchemy, Pydantic, Next.js).
- No code changes, no dependency install, no runtime tests.

## Actual Files and Modules Inspected
- Backend core: `app/core/config.py`, `security.py`, `deps.py`, `rate_limit.py`, `security_state.py`, `totp.py`, `db.py`, `middleware.py`, `main.py`
- Backend API: `app/api/routes_auth.py`, `routes_admin.py`, `routes_mfa.py`
- Backend services: `app/services/auth_service.py`, `password_service.py`, `token_service.py`, `session_service.py`, `mfa_service.py`, `rbac_service.py`, `audit_service.py`, `email_service.py`
- Backend models/schemas/scripts: `app/models/auth.py`, `app/schemas/auth.py`, `app/schemas/admin.py`, `app/scripts/create_admin.py`, `scripts/validate_startup.py`
- Frontend: `src/lib/api.ts`, `src/lib/auth-context.tsx`, `src/app/*` (structure via prior phase), `next.config.ts`
- Ops/config: `docker/docker-compose.yml`, `.env.example`, `.env.production.example`, `backend/requirements.txt`, `frontend/package.json`

## Tools and Methods Used
- Static code inspection and cross-reference of Phase 2-4 findings.
- Boundary analysis by responsibility (authn, authz, session, audit, config, UI transport).

## Findings and Observations

### Architecture map (current)
- **API layer (FastAPI routes):** request parsing/HTTP wiring (`routes_auth.py`, `routes_admin.py`, `routes_mfa.py`).
- **Security/core layer:** config + crypto/JWT/password policy + auth dependencies + CSRF/rate-limit primitives (`core/*`).
- **Domain/service layer:** auth lifecycle, password/reset/email verification, session persistence/rotation, MFA, RBAC, audit (`services/*`).
- **Persistence layer:** SQLAlchemy models + Alembic migrations; PostgreSQL primary, Redis optional for rate-limit/MFA one-time state.
- **Frontend layer:** Next.js app router UI + client auth context + fetch wrapper; no backend-for-frontend token vault.
- **Operational layer:** env templates, docker compose, startup validator, admin bootstrap script.

### Component assessment (reuse/extract/refactor)

| Component | Current role | Assessment | Reuse classification | Notes / evidence |
|---|---|---|---|---|
| `services/token_service.py` (session/refresh tokens) | Opaque refresh generation, hash storage, rotation, revocation, reuse detection | Strong reusable core | **Reuse as-is (internal module)** | Good primitives (`issue_session`, `rotate_refresh_token`, `revoke_*`). Minor refactor only for observability hooks. |
| `services/auth_service.py` (login/refresh/logout/MFA login completion) | Orchestrates auth flows | Good but dense | **Reuse with refactor** | Central flow logic; contains repeated patterns/policy decisions. Refresh/reset-password lack explicit rate limits (AUTH-010); logout/logout-all CSRF+Origin already validated (SESS-007 false positive). |
| `core/security.py` | Password hashing/policy, JWT encode/decode, token hashing, cookies | Good reusable primitives | **Reuse with targeted refactor** | Keep Argon2/JWT primitives; pin Argon2 params and consider typed token claims/issuer-aud support later (AUTH-009). |
| `core/deps.py` | Current-user auth, CSRF/origin checks, permission dependency | Reusable security boundary | **Reuse with refactor** | Good `require_permissions()` pattern; extend to consistent CSRF use (logout) and optional rate-limit dependencies. |
| `services/rbac_service.py` + admin routes | Role/permission assignment and admin APIs | Usable baseline | **Reuse with refactor** | RBAC model is simple and stack-native; fix last-admin deactivation invariant and add authz regression tests (RBAC-004). |
| `services/password_service.py` | Registration, reset, change, verification | Good service boundary | **Reuse with refactor** | Solid token-hash/revocation patterns; add breached-password policy and registration enumeration decision (AUTH-012). |
| `services/mfa_service.py` + `core/totp.py` + `core/security_state.py` | TOTP setup/confirm/login challenge, encrypted secrets, replay protection | Valuable reusable security module | **Reuse with refactor** | Crypto/use-once design good; make one-time-state fail-closed in non-dev and standardize challenge storage policy (AUTH-011). |
| `services/audit_service.py` + `models.AuditLog` | Security event persistence | Reusable baseline | **Reuse as-is (extend later)** | Simple, centralized API; add taxonomy/structured metadata conventions and sink integration later. |
| `services/session_service.py` | User session list/revoke/suspicious-IP heuristic | Reusable | **Reuse with refactor** | Useful admin/user feature; suspicious-IP signal is basic heuristic, keep as informational. |
| `core/rate_limit.py` | Redis/in-memory fixed-window limiter | Useful primitive | **Reuse with refactor** | Needs endpoint coverage expansion and production fail-closed parity (AUTH-010). |
| `scripts/validate_startup.py` + `config.py` | Startup security validation | Strong operational guard | **Reuse as-is** | Good fail-fast pattern for prod secrets/insecure defaults. |
| Frontend `lib/api.ts` + `lib/auth-context.tsx` | Client auth transport/state | Functional but risky shape | **Refactor / partial replace** | sessionStorage bearer token increases XSS blast radius (SESS-009/FE-004); API wrapper otherwise reusable. |
| `frontend/next.config.ts` | Next config | Minimal | **Refactor** | Add security headers/CSP baseline (FE-005/API-006). |

### Reusable components / extraction candidates
1. **Auth Session Core (extractable module):** `token_service` + session model/revocation interfaces + audit hooks. Reusable by other FastAPI services needing DB-backed refresh sessions.
2. **Auth Policy/Deps package:** `deps.get_current_user`, `require_permissions`, CSRF/origin validators, rate-limit dependency. Can become a shared internal security package.
3. **MFA package:** TOTP encryption/verification + challenge token lifecycle + recovery-code generation/verification.
4. **Audit event helper:** typed action constants + metadata schema conventions (small internal library).
5. **Startup security validator:** reusable preflight checks for FastAPI services.

### Components to avoid extracting now
- **RBAC into external engine (PyCasbin) now:** current scope is small; migration cost/risk > benefit (Phase 4). Keep custom RBAC and add tests.
- **Full auth-platform replacement (Keycloak/Authlib-based custom build):** not justified by current requirements; Athe already has working local auth.

### Missing / weak components (architecture)
- **Anti-automation policy layer:** no unified per-endpoint/account/IP policy for login/register/reset/refresh/MFA verify (AUTH-010/API-007).
- **Browser token custody boundary:** no BFF/server-side session vault; bearer token exposed to JS runtime (SESS-009).
- **Security headers/CSP layer (frontend):** missing CSP/HSTS/Permissions-Policy/XFO/CTO at app edge (FE-005).
- **Authorization regression suite:** no explicit matrix for cross-tenant/last-admin/role-downgrade invariants.
- **Secrets/key lifecycle management:** env-only; no rotation/KMS integration evidence (deployment gap).
- **Domain event/monitoring pipeline:** audit logs exist but no alerting/SIEM integration contract.

### Recommended target boundaries (minimal-change compatible)
- Keep **routes -> services -> models** structure.
- Introduce thin **policy modules** (no new framework): `auth_policies.py` (rate-limit/enum/lockout), `session_policies.py` (timeouts/reauth), `admin_policies.py` (last-admin invariant).
- Add **frontend BFF boundary** (Next route handlers/server actions) only if chosen; otherwise add CSP + strict token handling and threat acceptance.

## Confirmed Facts vs Assumptions
- **Confirmed:** Codebase already has modular service separation for auth/session/MFA/RBAC/audit.
- **Confirmed:** Core reusable primitives exist and are used consistently (password hashing, token hashing, session rotation, RBAC dependency).
- **Assumption:** A future SSO/OIDC requirement may arise, but it is not present now.
- **Assumption:** Team prefers incremental refactor over platform replacement.

## Unverified Items and Investigation Limitations
- No runtime profiling/latency analysis.
- No production deployment topology review (reverse proxy/WAF/TLS termination).
- No test execution to confirm refactor safety net.

## Recommendations
1. **P0:** Refactor existing modules (not replace): centralize anti-abuse policy for auth endpoints; fix last-admin deactivation invariant; fail-closed MFA one-time state outside dev.
2. **P1:** Harden frontend boundary: add security headers/CSP now; evaluate BFF token-custody refactor for SESS-009.
3. **P1:** Extract internal reusable "auth-core" interfaces (session/token/audit contracts) to reduce drift before adding features.
4. **P2:** Only introduce PyCasbin/Authlib when triggered by concrete requirements (complex ABAC/domain policies or OIDC SSO).

## Risk Implications
- Replacing working modules prematurely creates regression risk in auth flows.
- Not refactoring the identified weak boundaries leaves known exploitable/abusable paths (rate-limit parity, admin lockout, XSS token theft impact).

## References and External Sources
- Phase 2: `reports/security-audit/02_SECURITY_ARCHITECTURE_ASSESSMENT.md`
- Phase 3: `reports/security-audit/03_SECURITY_STANDARDS_BENCHMARK.md`
- Phase 4: `reports/security-audit/04_EXTERNAL_REPOSITORY_BENCHMARK.md`

## Questions / Decisions Requiring Project-Owner Input
- Should access tokens remain browser-readable (current) or move to BFF/server-side custody?
- Is OIDC/SSO planned in near-term roadmap?
- Is custom RBAC expected to evolve to ABAC/domain policy delegation?

## Phase Completion Status
COMPLETE — Architecture decomposition and reuse/refactor assessment completed with stack-compatible recommendations.
