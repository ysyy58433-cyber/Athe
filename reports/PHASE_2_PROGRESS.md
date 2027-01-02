# Phase 2 Progress — Remediation (Athe)

## Status
IMPLEMENTATION COMPLETE / VALIDATION PARTIAL (code fixes implemented; runtime pytest execution blocked by missing pytest in environment)

## Starting State
- Branch: `phase2-remediation` (created from `phase1-report-reconciliation` @ `a754551`)
- Working tree was clean before Phase 2 edits.

## Confirmed Findings Remediated (code)
1. **RBAC-004 (High):** Added last-active-admin protection to `PATCH /admin/users/{id}/status` deactivation path (`backend/app/api/routes_admin.py`).
2. **AUTH-010/API-007 (Medium):** Added explicit rate limit to refresh (`services/auth_service.py`, new `refresh_rate_limit_per_minute` setting) and reset-password (`services/password_service.py`).
3. **AUTH-011/STATE (Medium):** `security_state.consume_one_time()` now fails closed in production when Redis is unavailable/missing and fail-closed is enabled (`core/security_state.py`).
4. **FE-005 (Medium, partial):** Added baseline security headers in Next.js config (`frontend/next.config.ts`: nosniff, frame deny, referrer-policy, permissions-policy, COOP/CORP, DNS prefetch off, poweredByHeader disabled). CSP not enforced to avoid breaking SPA behavior without nonce strategy.
5. **AUTH-009 hardening (Low):** Login now rehashes password when Argon2 parameters require rehash (`services/auth_service.py` uses `needs_password_rehash()`).

## Tests Added
- `backend/tests/test_security_admin.py`: `test_cannot_deactivate_last_active_admin`
- `backend/tests/test_security_verification.py`: `test_refresh_rate_limited`, `test_reset_password_rate_limited`

## Validation Executed
- `python -m compileall -q app tests` (backend) — PASS
- `python -m pytest -q` — NOT RUN (`No module named pytest` in environment)

## Not Remediated in Code (documented)
- SESS-009/FE-004 access-token sessionStorage: architectural migration (BFF/HttpOnly cookie access token) requires larger design/product change; risk documented, not silently claimed fixed.
- Full CSP on frontend: needs nonce/asset strategy validation.

## Remaining
- Run backend tests in an environment with project dependencies.
- Consider BFF/token-custody migration for SESS-009.
- Add CSP after frontend runtime verification.

## Files Changed (Phase 2)
- `Auth-Security-Starter/backend/app/api/routes_admin.py` (last-admin deactivation guard)
- `Auth-Security-Starter/backend/app/services/auth_service.py` (refresh rate limit, password rehash-on-login)
- `Auth-Security-Starter/backend/app/services/password_service.py` (reset-password + change-password rate limits)
- `Auth-Security-Starter/backend/app/core/config.py` (`refresh_rate_limit_per_minute`)
- `Auth-Security-Starter/backend/app/core/security_state.py` (fail-closed when Redis unavailable in prod)
- `Auth-Security-Starter/backend/tests/test_security_admin.py` (last-admin deactivation regression)
- `Auth-Security-Starter/backend/tests/test_security_verification.py` (refresh/reset rate-limit regressions)
- `Auth-Security-Starter/backend/.env.example`, `.env.example`, `.env.production.example` (refresh rate limit env)
- `Auth-Security-Starter/frontend/next.config.ts` (baseline security headers)

## Residual / Not Fully Remediated
- **SESS-009/FE-004 (High, architectural):** access token remains in `sessionStorage` for SPA UX. Full remediation requires BFF/HttpOnly-cookie token custody redesign (breaking change). Not falsely marked fixed.
- **FE-005:** baseline headers added; CSP still not enforced (needs nonce/asset compatibility validation).
- **DB-004:** transaction consistency refactor not attempted (risk of regression; needs dedicated pass).
- **AUTH-012:** register enumeration remains low-risk product tradeoff; not changed to avoid contract break.

## Validation Evidence
- `python -m compileall -q app tests` (backend) passed after edits.
- `python -m pytest -q` blocked: `No module named pytest` in environment.
