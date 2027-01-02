# Phase 8 — Risk Prioritization

## Status
COMPLETE

## Objective
Prioritize confirmed and suspected security findings by actual exploitability and business impact, with remediation guidance mapped to ASVS and practical external patterns.

## Scope of Investigation
- Consolidated findings from Phases 1-7 (static code/config/test evidence only).
- No runtime exploitation or production validation performed.
- Severity reflects likely impact in a realistic deployment; deployment-dependent items are noted.

## Actual Files and Modules Inspected (evidence base)
- Phase reports: `01`-`07` in `reports/security-audit/`
- Core evidence files: `backend/app/core/deps.py`, `security.py`, `rate_limit.py`, `security_state.py`, `config.py`, `main.py`
- Services/routes: `backend/app/services/auth_service.py`, `password_service.py`, `token_service.py`, `session_service.py`, `mfa_service.py`, `rbac_service.py`; `backend/app/api/routes_auth.py`, `routes_admin.py`
- Frontend: `frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`, `frontend/next.config.ts`
- Tests: `backend/tests/test_auth_flows.py`, `test_security_verification.py`, `test_security_admin.py`, `test_config_and_api.py`

## Tools and Methods Used
- Manual risk scoring (impact x likelihood x confidence) using existing evidence.
- ASVS 5.0.0 / OWASP Top 10 / CWE mapping from Phase 3.

## Findings and Observations

### Prioritized findings register

| Finding ID | Title | Severity | Affected component | Evidence | Attack scenario | Business impact | Root cause | Recommended correction | Relevant ASVS requirement | Relevant external implementation | Estimated complexity | Confidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| RBAC-004 | Last active tenant admin can be deactivated (lockout) | HIGH | `backend/app/api/routes_admin.py:110-126` (status update), compare `374-386` (role removal guard) | No last-admin guard on deactivation; role-unassign path has guard. Tests cover role removal but not deactivation (`tests/test_security_admin.py`) | Tenant admin disables the only active admin account (self/peer), leaving tenant without admin recovery path | Tenant admin lockout, operational outage, recovery requires DB/manual intervention | Incomplete invariant enforcement across admin lifecycle operations | Block deactivation/delete/demotion when target is last active admin/superadmin-equivalent for tenant; add regression tests | V8.2.1, V8.1.1 (governance) | FastAPI template uses simple superuser checks; Casbin-style authz tests for invariant matrices (Phase 4) | Low | High |
| SESS-009 / FE-004 | Access token stored in `sessionStorage` (XSS blast radius) | HIGH | `frontend/src/lib/auth-context.tsx:19-56`, `frontend/src/lib/api.ts:23-45` | Token persisted/read from sessionStorage and attached as Bearer; no equivalent httpOnly storage | If any XSS occurs, attacker reads token and calls APIs as victim until expiry | Account takeover, data exposure, admin abuse if privileged user compromised | Browser-accessible token custody | Preferred: BFF/server-side session (httpOnly cookie) with proxy to API. Minimum: strict CSP, reduce token lifetime/scope, harden XSS surfaces, avoid storing long-lived secrets | V14.3.3 (risk), V3.5.x/CSP-related hardening, OWASP Session Mgmt | Next.js auth guidance (httpOnly cookies/DAL), RawStack BFF pattern | Medium-High (BFF) / Medium (CSP+hardening) | High |
| AUTH-010 / API-007 | Anti-automation gaps (refresh unthrottled; limiter IP-only/fail-open non-prod) | MEDIUM | `core/rate_limit.py:56-84`, `services/auth_service.py:274-333` (refresh no limiter), `routes_auth.py` | Login has limiter; refresh/register/reset/verify/MFA not consistently covered; Redis unavailable => allow in non-prod | Attacker automates refresh/reset/verification/login attempts; distributed IPs bypass IP-only limits | Abuse cost, account/session churn, brute-force amplification, degraded service | Incomplete anti-automation policy and env-dependent fail behavior | Apply per-endpoint rate limits (IP+account+tenant), add refresh throttling, fail closed for sensitive auth endpoints in prod/staging; add tests | V6.3.1, V6.1.1, V11.4.2 support | FastAPI + SlowAPI/Redis patterns; template emphasizes constant-time/anti-enum controls | Medium | High |
| AUTH-011 | MFA one-time challenge state fallback is in-memory when Redis unavailable | MEDIUM | `core/security_state.py:18-49`, `services/auth_service.py:217-272`, `config.py` | One-time JTI stored in Redis when available; memory fallback otherwise; no startup fail-closed rule for this control | In multi-instance/non-Redis deployment, replay may succeed on different instance or after restart semantics differ; local replay protections weaken | MFA bypass risk in degraded/misconfigured deployments | Security-critical state not durability-enforced across environments | Require Redis (or DB-backed one-time store) for MFA challenge state in non-dev; fail startup or deny MFA login when unavailable | V6.5.1, V6.5.5, V6.6.2 | Standard server-side one-time nonce/jti stores (Redis/DB) | Medium | Medium |
| FE-005 / API-006 | Missing frontend security headers/CSP baseline | MEDIUM | `frontend/next.config.ts` (no headers/CSP), backend has headers only | No CSP/HSTS/Permissions-Policy/X-Frame-Options configured in Next.js app | XSS or clickjacking exposure has fewer browser mitigations | Increased exploit impact (supports SESS-009 chain) | Missing defense-in-depth config | Add CSP (script/object/base/frame restrictions), HSTS (at edge), XFO/CTO/Referrer-Policy/Permissions-Policy; test in deploy mode | V3.x hardening support, V1.2.1 context encoding defense-in-depth | Next.js headers config / OWASP Secure Headers guidance | Low-Medium | High |
| AUTH-009 / V6.2.4-V6.2.12 | Password policy/hashing hardening gaps (params not pinned; no breached-password corpus) | MEDIUM | `core/security.py:16-41`, `config.py:39,76` | Argon2 used but default params not explicitly pinned/documented; common-password list is tiny hardcoded set | Weakly tuned hashes or known-breached passwords reduce cracking/resistance margin | Increased account compromise likelihood under DB leak or guessing attacks | Missing explicit password-hardening policy and breached-password screening | Pin Argon2id params per env/hardware budget; add breached/common password check (larger list or k-anonymity API with privacy review); document policy | V11.4.2, V6.2.4, V6.2.12, V6.2.1 | FastAPI/pwdlib Argon2 patterns; OWASP ASVS/password cheat sheet | Medium | High |
| SESS-007 | Logout CSRF/origin validation inconsistent with refresh | LOW | `api/routes_auth.py:63-73`, `core/deps.py:92-100`, `services/auth_service.py:338-354` | Refresh validates CSRF+origin; logout compares CSRF but does not use same origin validation helper | Cross-site request triggers logout in browser context | Forced logout / nuisance (availability/integrity of session) | Inconsistent control application | Reuse `validate_csrf_and_origin` for logout (and logout-all path consistency) | V3.5.1 | Same codebase pattern already exists (`validate_csrf_and_origin`) | Low | High |
| AUTH-012 | Registration email enumeration via 409 response | LOW | `services/password_service.py:34-36` | Duplicate email returns `Email already registered` | Attacker probes emails for account existence | Privacy/account enumeration; facilitates targeted attacks | Product/API behavior favors explicitness over ambiguity | If threat model requires: return generic success/verification flow or uniform response; document risk acceptance if not | V6.3.8 | Template/OWASP anti-enumeration guidance | Low-Medium (product/UX impact) | High |
| RBAC-005 | Superadmin governance/break-glass controls not evidenced | LOW | `core/deps.py:71-75`, `api/routes_admin.py` (superadmin bypass) | Superadmin bypasses permission checks by design; no in-app approval/audit workflow beyond standard audit logs | Misused/compromised superadmin has broad access without extra controls | High-impact misuse potential, but requires privileged account | No governance control layer | Document break-glass policy, restrict creation, alert on superadmin actions, require strong MFA/operational controls | V8.1.1, V1.2.* governance aspects, NIST SSDF PO/RV | Enterprise break-glass patterns | Medium (process+code) | Medium |
| AUTH-015 / INT-003 | Password/verification tokens logged to console in console email mode | LOW | `services/email_service.py:16-51`, `config.py:53-57` | Console mode prints reset/verify URLs containing tokens | Logs exposed in shared dev/staging environment leak reset tokens | Account takeover in non-prod/shared environments | Debug convenience leaks secrets | Disable console token logging outside local dev; mask tokens; use mail catcher | V16.2.5, V13.3.1 | Standard secret redaction/logging hygiene | Low | High |
| DB-004 | Manual transaction commit/rollback pattern across services | INFORMATIONAL (maintainability) | `api/routes_auth.py` (commit/rollback), `services/*` use `db.flush()` | Many endpoints manually commit; service+route mixed transaction ownership | Future code path misses rollback/commit or double-commits causing inconsistent state | Data integrity/auth-state inconsistencies under errors | No centralized transaction boundary | Adopt unit-of-work/per-request transaction middleware/context manager; keep services side-effect aware | N/A (quality) | FastAPI SQLAlchemy session-per-request patterns | Medium | Medium |
| TEST-001 | Security regression tests missing for key gaps | MEDIUM (process risk) | `tests/*` (Phase 7) | No tests for last-admin deactivation, refresh rate limit, logout CSRF parity, endpoint-wide abuse limits; pytest not runnable in current env | Regressions reintroduce known weaknesses | Security control drift over time | Test gaps + unverified runtime execution in this env | Add targeted regression tests and CI gate; run in project venv/container | SSDF PW.8/RV.1, ASVS verification practice | Template/OSS CI test matrices | Medium | High |

### Severity rationale (anti-inflation)
- No **CRITICAL** assigned because no confirmed unauthenticated RCE/SQLi/auth bypass was evidenced in code. Highest issues require a precondition (XSS, misconfiguration, privileged admin action, or abuse conditions).
- **HIGH** used only where impact is direct account/tenant compromise or lockout with clear code evidence.

## Confirmed Facts vs Assumptions
- **Confirmed:** RBAC-004, SESS-009/FE-004, AUTH-010/API-007, AUTH-011, FE-005, SESS-007, AUTH-012, AUTH-015/INT-003 are evidenced in code/config/tests.
- **Assumption:** Production deploy enforces HTTPS/Redis/secret management; if not, AUTH-010/AUTH-011 severity increases.
- **Assumption:** An XSS exists somewhere in current/future frontend codebase; SESS-009 is a blast-radius multiplier, not a confirmed XSS.

## Unverified Items and Investigation Limitations
- No runtime exploit confirmation, no load/rate-limit testing, no browser security testing.
- No dependency CVE confirmation or infra control validation.
- No confirmation of production logging/monitoring controls.

## Recommendations (execution order)
1. **P0 now:** Fix RBAC-004 and add regression test.
2. **P0 now:** Add refresh rate limiting + consistent logout CSRF/origin validation.
3. **P0/P1:** Make MFA one-time state fail-closed in non-dev and document Redis requirement.
4. **P1:** Frontend hardening (CSP/headers) and decide BFF token-custody migration for SESS-009.
5. **P1:** Password hardening (Argon2 params, breached-password check) and anti-automation policy expansion.
6. **P2:** Logging redaction, transaction-boundary cleanup, governance docs/process.

## Risk Implications
- Current residual risk is **moderate-to-high** for a multi-tenant auth platform due to admin-lockout and token-custody/XSS-amplification concerns.
- Most fixes are low/medium complexity and compatible with existing FastAPI/Next.js stack.

## References and External Sources
- `reports/security-audit/02_SECURITY_ARCHITECTURE_ASSESSMENT.md`
- `reports/security-audit/03_SECURITY_STANDARDS_BENCHMARK.md`
- `reports/security-audit/04_EXTERNAL_REPOSITORY_BENCHMARK.md`
- `reports/security-audit/06_THREAT_MODEL.md`
- `reports/security-audit/07_SECURITY_TESTING_AND_EVIDENCE.md`
- OWASP ASVS 5.0.0, OWASP Top 10:2021, OWASP Cheat Sheets, NIST SSDF

## Questions / Decisions Requiring Project-Owner Input
- Acceptable tradeoff for registration anti-enumeration (UX vs privacy)?
- Is BFF migration acceptable for frontend token custody?
- Required ASVS level and target deployment environments (dev/staging/prod) for fail-closed controls?

## Phase Completion Status
COMPLETE — Findings prioritized with evidence, severity, ASVS mapping, and remediation plan.
