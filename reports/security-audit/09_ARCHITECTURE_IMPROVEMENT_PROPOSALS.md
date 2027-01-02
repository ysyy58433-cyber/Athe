# Phase 9 — Architecture Improvement Proposals

## Status
COMPLETE

## Objective
Propose two compatible improvement paths for Athe: minimal safe hardening and a more modular target architecture, then recommend one.

## Scope of Investigation
- Based on Phases 1-8 evidence only (no code changes).
- Constrained to existing stack: FastAPI + SQLAlchemy/Alembic + PostgreSQL + Redis + Next.js.
- Prioritizes reuse of existing modules and mature OSS patterns where justified.

## Actual Files and Modules Inspected (evidence base)
- `reports/security-audit/01`-`08`
- Key code anchors: `backend/app/api/routes_auth.py`, `routes_admin.py`, `core/deps.py`, `core/rate_limit.py`, `core/security_state.py`, `core/security.py`, `services/*`, `frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`, `frontend/next.config.ts`

## Tools and Methods Used
- Design synthesis from confirmed findings and external benchmark (Phase 4).
- Change-impact comparison (security, compatibility, complexity, regression risk).

## Findings and Observations

### Proposal A — Minimal Safe Improvements (recommended first)

**Goal:** Fix high-risk issues with minimal behavioral/API disruption.

#### A1. Admin lifecycle invariant fix (P0, RBAC-004)
- Change: in `routes_admin.py` status update (and any future delete path), block deactivation/removal of last active admin in tenant (reuse role-unassign guard logic).
- Reuse: existing `selectinload(User.roles)` + role checks.
- Compatibility: no schema change; API behavior only in dangerous edge case.
- Regression risk: low.

#### A2. Auth anti-abuse parity (P0/P1, AUTH-010/API-007; SESS-007 false positive)
- Change: add rate-limit dependency/checks to refresh, register, forgot/reset, verify/resend, MFA verify; centralize limits in config.
- Change: use `validate_csrf_and_origin` consistently for logout endpoints.
- Change: make limiter fail-closed in prod/staging for auth-critical endpoints (or explicit `AUTH_RATE_LIMIT_FAIL_OPEN=false` default in prod).
- Reuse: `core/rate_limit.py`, `core/deps.py`, existing audit events.
- Compatibility: additive controls; may affect abusive clients only.

#### A3. MFA one-time state hardening (P1, AUTH-011)
- Change: in non-dev, require Redis/DB-backed JTI one-time store; reject MFA challenge completion if store unavailable.
- Reuse: `core/security_state.py`.
- Compatibility: deployment requirement (Redis) becomes explicit.

#### A4. Password hardening (P1, AUTH-009)
- Change: pin Argon2 parameters in config/constants; add tests documenting chosen params; add larger breached/common password denylist (local file) first.
- Reuse: `core/security.py` / `PasswordHasher`.
- Compatibility: transparent to users except weak-password rejects.

#### A5. Frontend defense-in-depth (P1, FE-005/FE-004)
- Change: add Next.js security headers/CSP (`next.config.ts` or middleware/proxy headers), disable unnecessary browser features.
- Change: keep sessionStorage only as temporary compatibility mode but add strict CSP and token lifetime review.
- Compatibility: may require CSP tuning for assets.

#### A6. Tests and config guardrails (P1)
- Add regression tests for RBAC-004, refresh rate limit, logout CSRF parity, MFA fail-closed behavior.
- Extend `validate_startup.py` to warn/fail on risky auth-control config outside dev.

**Expected outcome:** materially reduces top risks with small PRs and low migration cost.

### Proposal B — Improved Modular Architecture (target)

**Goal:** Make security boundaries explicit and reduce XSS/session-governance risk by design.

#### B1. BFF/session-custody boundary (addresses SESS-009/FE-004)
- Change: move browser auth to server-side session (Next.js Route Handlers/server actions or small BFF) holding access/refresh tokens in encrypted HttpOnly cookies/server store.
- Browser receives only opaque app session cookie; frontend no longer reads bearer token from `sessionStorage`.
- Reuse: existing backend token/session APIs; adapt frontend `api.ts` to same-origin BFF endpoints.
- Benefit: removes direct token exfiltration on XSS in browser JS context.

#### B2. Explicit auth policy modules
- Split `auth_service.py` into focused services: `login_service`, `refresh_service`, `recovery_service`, `mfa_challenge_service`.
- Add `core/policies.py` (or package) for rate-limit policy, enumeration policy, CSRF policy, session policy.
- Benefit: easier audits/testing, fewer missing-control inconsistencies.

#### B3. Authorization invariants module
- Centralize invariants (`cannot_disable_last_active_admin`, tenant-scope checks) in `services/admin_policy.py`.
- Add Casbin-style decision test matrix (table-driven allow/deny cases) without adopting Casbin runtime.
- Defer PyCasbin until domain/ABAC/externalized policy requirements appear.

#### B4. Unified transaction boundary
- Use request-scoped DB transaction (SQLAlchemy session/Unit of Work) to avoid manual commit/rollback duplication in routes.
- Benefit: consistency and lower integrity bugs.

#### B5. Operational security components
- Secrets provider interface (env now, KMS/Vault later).
- Structured audit event schema + shipper integration.
- SBOM/dependency scan in CI (Phase 10 follow-up).

**Expected outcome:** stronger long-term security posture and maintainability; moderate refactor effort.

## Architecture comparison

| Criterion | Proposal A (Minimal Safe) | Proposal B (Modular BFF + policy modules) |
|---|---|---|
| Security improvement | High for known code gaps; medium for XSS token-theft chain (mitigated, not removed) | Highest (removes browser token custody; clearer policy enforcement) |
| Compatibility with current stack | Very high | High, but frontend auth flow changes |
| Implementation complexity | Low-Medium | Medium-High |
| Maintenance cost | Slightly lower short term | Lower long term (clear boundaries) |
| Regression risk | Low | Medium (auth flow/session handling refactor) |
| Performance | Neutral | Neutral/slight overhead from BFF hop (usually acceptable) |
| Scalability | Good | Good; better policy/test scaling |
| Time to reduce critical risk | Fast | Slower |

## Recommended path
**Recommend Proposal A now, then staged Proposal B.**
- Implement A1-A4/A6 immediately (fast risk reduction, minimal breakage).
- Implement A5 now as mitigation.
- Plan B1 (BFF token custody) as next architecture milestone if the app handles sensitive tenant/admin workflows or internet-facing high-risk users.
- Adopt B2-B4 incrementally during normal feature work.

## Confirmed Facts vs Assumptions
- **Confirmed:** Proposal A items map directly to evidenced findings and existing modules.
- **Assumption:** Team can enforce Redis in non-dev for stronger MFA/rate-limit guarantees.
- **Assumption:** BFF migration is acceptable for product/UX; requires design confirmation.

## Unverified Items and Investigation Limitations
- No effort estimation in person-days from team velocity.
- No production traffic profile to size rate limits precisely.
- No frontend XSS sink audit performed (Phase 2 noted risk pattern only).

## Recommendations
1. Execute Proposal A as a single hardening sprint (P0/P1 findings).
2. Create ADR for token-custody model (sessionStorage+Bearer vs BFF HttpOnly session).
3. Add security regression tests before/with refactors.

## Risk Implications
- Doing A only leaves residual XSS token-theft impact.
- Doing B without A's quick fixes delays easy high-value remediation.

## References and External Sources
- Phase 2-8 reports
- Next.js Authentication/Data Security/Cookies docs (Phase 4)
- RawStack BFF auth pattern (Phase 4)
- OWASP ASVS/Cheat Sheets (Phase 3)

## Questions / Decisions Requiring Project-Owner Input
- Approve staged plan (A now, B1 next)?
- Is Redis mandatory in staging/prod?
- Is there appetite for BFF refactor in frontend?

## Phase Completion Status
COMPLETE — Two architecture proposals compared; staged recommendation provided.
