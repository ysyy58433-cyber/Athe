# Phase 3 — Security Standards Benchmarking

## Status
COMPLETE

## Objective
Benchmark Athe/Auth-Security-Starter against primary security standards and map observed weaknesses to specific ASVS 5.0.0 requirements, with supporting context from OWASP Cheat Sheets, OWASP Top 10, OWASP Secure Design guidance, and NIST SSDF.

## Scope of Investigation
- Standards baseline: OWASP ASVS 5.0.0 (CSV release v5.0.0), OWASP Cheat Sheet Series (Authentication, Session Management), OWASP Top 10:2021, OWASP Developer Guide Secure Design, NIST SSDF (SP 800-218).
- Application evidence baseline: Phase 1/2 findings and inspected source files (no new code changes, no runtime testing).
- Focus areas: authentication, session/cookies, MFA, authorization/RBAC/tenant isolation, API/input/output controls, secrets/config, logging, frontend token handling.

## Actual Files and Modules Inspected (evidence base)
- Phase artifacts: `reports/security-audit/01_REPOSITORY_DISCOVERY.md`, `reports/security-audit/02_SECURITY_ARCHITECTURE_ASSESSMENT.md`
- Backend: `Auth-Security-Starter/backend/app/core/config.py`, `security.py`, `deps.py`, `rate_limit.py`, `security_state.py`, `totp.py`, `main.py`, `api/routes_auth.py`, `api/routes_admin.py`, `services/auth_service.py`, `password_service.py`, `token_service.py`, `session_service.py`, `mfa_service.py`, `rbac_service.py`, `email_service.py`, `audit_service.py`, `models/auth.py`, `scripts/validate_startup.py`
- Frontend: `Auth-Security-Starter/frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`, `frontend/next.config.ts`
- Infra/config: `Auth-Security-Starter/docker/docker-compose.yml`, `.env.example`, `.env.production.example`

## Tools and Methods Used
- Downloaded and parsed ASVS 5.0.0 CSV (`https://github.com/OWASP/ASVS/raw/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv`, 346 rows) for requirement-level mapping.
- Reviewed OWASP Cheat Sheets (Authentication, Session Management), OWASP Top 10:2021, OWASP Developer Guide Secure Design overview, NIST SSDF project page (SP 800-218).
- Mapped Phase 2 confirmed findings to ASVS requirements; assigned status: **Pass (code evidence)** / **Partial** / **Gap** / **N/A** / **Unverified**. No runtime/browser verification performed.

## Findings and Observations

### Standards posture summary
- **Strongest alignment (code evidence):** password hashing with Argon2 (`core/security.py:16,57-65`), server-side session/token validation (`core/deps.py:20-63`), refresh token rotation/reuse detection (`services/token_service.py:56-88`, `services/auth_service.py:287-333`), CSRF+Origin checks on refresh (`core/deps.py:92-100`, `services/auth_service.py:274-286`), RBAC server-side enforcement/tenant scoping (`core/deps.py:65-89`, `api/routes_admin.py:30-40`), hashed one-time reset/verification tokens (`services/token_service.py:90-144`), audit logging of key auth/admin events (`services/audit_service.py`, usages).
- **Main gaps/misalignment:** explicit Argon2 parameter policy not documented/pinned (AUTH-009); anti-automation/rate-limit coverage and fail-closed parity incomplete (AUTH-010/011/API-007); logout/logout-all CSRF+Origin is implemented (SESS-007 false positive, reconciled); no breached-password check (only small common list) and registration enumeration tradeoff (AUTH-012); access token stored in sessionStorage (SESS-009/FE-004); missing frontend security headers/CSP evidence (API-006/FE-005); last-admin lockout governance gap (RBAC-004); no inactivity timeout/reauth-for-sensitive-profile changes (session lifetime policy gap); secrets/config and dependency governance partly documented but not full ASVS/NIST SSDF evidence.

### ASVS 5.0.0 mapping (primary)

| Finding / Control | ASVS requirement(s) | Status | Evidence (code) | Benchmark note |
|---|---|---|---|---|
| Password hashing uses Argon2; verify/rehash present; params not pinned | V11.4.2 (L2) | Partial | `core/security.py:16-17,57-69` | Argon2 is an approved password hashing function family; implementation lacks explicit parameter calibration/documentation (AUTH-009). |
| Password policy (min 12 default, max 128, complexity, common-password block) | V6.2.1, V6.2.5, V6.2.8, V6.2.9, V6.2.10 | Partial | `core/security.py:23-41`; `config.py:39,76`; `password_service.py` | Min 12 passes V6.2.1 but below 15 recommendation; no upper/lower/number/special composition rules (good for V6.2.5); allows >=64 (max 128) passes V6.2.9; no periodic rotation (good for V6.2.10). No breached-password corpus check (fails V6.2.12). |
| Breached/common password screening | V6.2.4, V6.2.12 | Gap | `core/security.py:33-41` | Small hardcoded common set (`password`, `qwerty`, etc.) is weaker than top-3000 / breached-password screening required by V6.2.4/V6.2.12. |
| Password change requires current password | V6.2.2, V6.2.3 | Pass (code evidence) | `services/password_service.py:150-169`; `api/routes_auth.py:83-86` | Current password verified before change; sessions revoked after change. |
| Generic auth errors / anti-enumeration (mostly) | V6.3.8 | Partial | `services/auth_service.py:141-151`; `password_service.py:34-36,99-118` | Login/reset/resend use generic messages; registration returns 409 for duplicate email (AUTH-012) enabling account enumeration. |
| No default admin/root accounts in app code; bootstrap script exists | V6.3.2 | Pass (code evidence) | `scripts/provision_admin.sh`; `app/scripts/create_admin.py` | No hardcoded default credentials observed; admin creation is explicit. |
| Brute-force/credential-stuffing controls | V6.3.1, V6.1.1 | Partial | `core/rate_limit.py:56-84`; `config.py:47,79-84`; `services/auth_service.py:127-128`; `password_service.py:193-218` | Rate limiting + lockout exist, but IP-only, no documented anti-automation strategy, refresh not rate-limited, and Redis-unavailable behavior differs by environment (AUTH-010/011/API-007). |
| MFA available (TOTP) but not enforced for all access | V6.3.3 | Gap/Contextual | `services/mfa_service.py`; `config.py`; no policy enforcement | MFA exists as opt-in; ASVS L2 expects MFA/strong factor for access. Acceptable only if documented risk decision. |
| MFA challenge/token one-time and expiry | V6.5.1, V6.5.5, V6.6.2 | Partial | `core/security.py:101-115`; `core/security_state.py:31-48`; `services/auth_service.py:217-272` | Challenge is JWT with exp and jti; one-time consume implemented, but in-memory fallback when Redis absent has no production fail-closed parity (AUTH-011). |
| TOTP/recovery secret handling | V6.5.2, V6.5.3 | Pass/Partial | `core/totp.py:17-64`; `services/mfa_service.py:151-168` | TOTP secret generated via pyotp/random base32 (CSPRNG-backed library) and encrypted at rest; recovery codes hashed (SHA-256) not salted/HMAC — borderline for V6.5.2 depending on entropy (codes are random). |
| Password reset flow | V6.4.1, V6.4.2, V6.4.3 | Pass/Partial | `services/password_service.py:121-147`; `token_service.py:119-144` | No knowledge-based questions seen (V6.4.2 pass). Reset tokens random/hashed/expiring/one-time. Reset does not bypass MFA for login but also does not require MFA to perform reset itself (common email-link flow) — needs product risk decision. |
| Session tokens generated server-side, random, hashed storage | V7.2.1, V7.2.2, V7.2.3 | Pass (code evidence) | `services/token_service.py:22-43`; `core/security.py:125-131` | Opaque refresh tokens generated with `secrets.token_urlsafe(48)` (~288 bits entropy) and stored as SHA-256 hashes; backend validates. Access tokens are JWTs signed server-side. |
| Session rotation on authentication / re-auth | V7.2.4 | Partial | `services/auth_service.py:63-85,199-215`; `token_service.py:56-88` | New session issued on login/MFA success; refresh rotates token. No explicit re-authentication on sensitive profile changes beyond password change flow. |
| Session timeout policy | V7.3.1, V7.3.2, V7.1.1 | Partial | `config.py:31-32`; `models/auth.py:135-136`; `token_service.py:56-87` | Absolute/rolling expiry exists (access 15 min, refresh 30 days extended on rotation). No idle-timeout / inactivity re-auth policy documented; no V7.1.1 documentation. |
| Session termination/invalidation | V7.4.1, V7.4.2, V7.4.3, V7.4.4, V7.4.5 | Pass/Partial | `services/token_service.py:90-117`; `services/auth_service.py:338-377`; `routes_admin.py:162-208`; `services/session_service.py` | Logout revokes session; logout-all/admin revoke supported; password reset/change revokes sessions and bumps token version. Deactivation revokes sessions (routes_admin.py:118-126). UI logout visibility not exhaustively verified (V7.4.4 unverified). |
| Cookie security attributes | V3.3.1, V3.5.1 (CSRF context) | Partial | `services/auth_service.py:96-120`; `core/config.py:37-41,103-106`; `core/deps.py:92-100` | HttpOnly refresh cookie set; Secure/SameSite configurable (defaults insecure/lax; prod requires Secure). No `__Host-`/`__Secure-` prefix. CSRF double-submit + Origin validation present for refresh/logout/logout-all (`core/deps.py:92-100`, `services/auth_service.py:317-357`). SESS-007 reconciled as false positive. |
| Authorization at trusted backend / IDOR-BOLA | V8.2.1, V8.2.2, V8.3.1, V8.4.1 | Pass/Partial | `core/deps.py:65-89`; `api/routes_admin.py`; `services/rbac_service.py` | Backend permission checks and tenant scoping are present; cross-tenant access returns 404. Field-level authorization is limited (V8.2.3 partial/unneeded for current scope). |
| Last-admin / privileged operation governance | V8.2.1 (operational completeness), V6.3.3 governance context | Gap | `api/routes_admin.py:110-126,374-386` | Last active admin removal blocked on role-unassign path but not on deactivation path (RBAC-004). Superadmin bypass has no in-app governance workflow (RBAC-005). |
| Self-contained JWT validation | V9.1.1, V9.1.2, V9.2.1 | Partial | `core/security.py:72-123`; `core/deps.py:31-45` | JWT signature and `exp` validated by PyJWT; algorithm constrained to HS256 by config (`config.py:30`). No explicit runtime allowlist check beyond configured algorithm; no `aud/iss` claims. |
| Secrets/config management | V13.3.1, V13.3.2, V13.3.4 | Partial | `core/config.py`; `.env.*`; `validate_startup.py`; `docker-compose.yml` | Secrets loaded from env; startup rejects weak prod defaults. No vault/HSM/KMS integration, no rotation schedule enforcement, no secret-zeroization controls (deployment-dependent). |
| Debug/error exposure | V13.4.2, V16.5.1 | Pass (code evidence) | `main.py:53-60,145-148`; `config.py` | Docs disabled in prod; generic 500 response; validation errors normalized. Debug default false. |
| Sensitive data in URLs/logs | V14.2.1, V16.2.5 | Partial | `services/email_service.py:16-51`; frontend uses body/headers | Tokens are sent in email links (normal) and logged in console email mode (AUTH-015/INT-003). No URL query secrets in backend API design observed. |
| Browser token storage / cache controls | V14.3.1, V14.3.2, V14.3.3 | Gap/Partial | `frontend/src/lib/auth-context.tsx:19-56`; `api.ts`; `main.py:131` | Access token stored in sessionStorage (XSS-sensitive) conflicting with V14.3.3 spirit/risk guidance; backend sets `Cache-Control: no-store`. No `Clear-Site-Data` on logout. |
| Dependency inventory/remediation policy | V15.1.1, V15.1.2 | Gap | `backend/requirements.txt`, `frontend/package.json` | No SBOM/inventory process evidenced; version ranges used; no documented vuln remediation SLA. (Phase 10 covers supply chain detail.) |
| Security logging | V16.2.1, V16.3.1, V16.3.2, V16.3.3 | Partial | `services/audit_service.py`; auth/admin/service call sites | Auth/admin/security events are audited with actor/target/IP/UA/metadata. Not a full security event taxonomy; no centralized immutable log sink/monitoring pipeline evidenced. |

### OWASP Top 10:2021 mapping

| Top 10 category | Relevant findings | Status |
|---|---|---|
| A01 Broken Access Control | RBAC-001/002/003 positive; RBAC-004 last-admin deactivation gap; RBAC-005 superadmin governance | Mostly aligned, gaps remain |
| A02 Cryptographic Failures | AUTH-001/006/007 positive; AUTH-009 Argon2 params not pinned; secrets management deployment-dependent | Partial |
| A03 Injection | API-001/002 positive; no raw SQL except constant `SELECT 1` | No evidence of injection in inspected scope |
| A04 Insecure Design | AUTH-010/011/API-007 anti-automation parity gaps; RBAC-004 lifecycle gap; no documented threat model before this audit | Partial |
| A05 Security Misconfiguration | SESS-006 default cookie settings; API-006/FE-005 missing frontend headers/CSP; dev/prod behavior differences | Partial |
| A06 Vulnerable and Outdated Components | Unverified (no scanner/SBOM) | Unverified (Phase 10) |
| A07 Identification and Authentication Failures | Strong baseline; gaps AUTH-009/010/011/012/013, MFA opt-in | Partial |
| A08 Software and Data Integrity Failures | No CI/CD/integrity evidence reviewed; dependency provenance not evidenced | Unverified |
| A09 Security Logging and Monitoring Failures | Audit logs exist but no alerting/monitoring/retention evidence | Partial |
| A10 SSRF | No outbound URL fetch features identified | N/A (current scope) |

### NIST SSDF (SP 800-218) practice mapping (high-level)

| SSDF group/practice | Observation | Status |
|---|---|---|
| PO.1/PO.2 (security requirements/roles) | Some security requirements encoded in code/config; no formal secure-SDLC policy/role evidence in repo | Gap/Unverified |
| PO.3/PO.5 (tooling/secure environments) | Docker/startup validation exists; CI/security pipeline not inspected | Partial |
| PS.1-PS.3 (protect code/secrets/integrity) | Secrets via env; no vault/signing/provenance/SBOM evidence | Partial |
| PW.4/PW.5 (secure coding/reuse) | ORM, Pydantic validation, safe crypto primitives used; no formal SAST/dep-scan evidence | Partial |
| PW.8/PW.9 (config/security testing) | Startup config validation and tests exist; no evidence of automated security test gate | Partial |
| RV.1-RV.3 (vuln identification/response/root cause) | No vuln disclosure/process evidence beyond docs; audit logs support incident evidence | Gap/Unverified |

## Confirmed Facts vs Assumptions
- **Confirmed:** Mappings are based on ASVS 5.0.0 CSV requirements and direct code evidence cited above/Phase 2.
- **Confirmed:** The application implements many baseline controls (Argon2, hashed rotating refresh tokens, CSRF/origin checks, RBAC/tenant checks, MFA, audit logs).
- **Assumption:** Production uses HTTPS, secure cookie settings, managed secrets, and external monitoring not visible in repo.
- **Assumption:** Library defaults (Argon2id params, PyJWT validation behavior) are secure for current versions; not verified by runtime/config inspection.

## Unverified Items and Investigation Limitations
- No dynamic testing (auth flows, browser cookie behavior, CORS preflight, CSRF exploitation attempts, rate-limit exhaustion).
- No dependency vulnerability scan/SBOM/license audit (Phase 10).
- No CI/CD, infra, WAF, TLS termination, or log-monitoring platform review.
- ASVS "Pass (code evidence)" means code appears to satisfy requirement intent; it is not certification/compliance.

## Recommendations
1. **P0:** Fix anti-automation parity/fail-closed gaps (AUTH-010/011/API-007): rate-limit refresh and sensitive endpoints, add account/device-aware throttling, make MFA one-time state fail-closed in all non-dev deployments.
2. **P0:** Address admin lifecycle governance (RBAC-004/005): block disabling/deleting last active tenant admin; define superadmin break-glass controls and auditing.
3. **P1:** Strengthen password policy to ASVS L2 intent (AUTH-009/V6.2.4/V6.2.12): pin Argon2 params, add breached-password/top-list check, document password policy.
4. **P1:** Harden session/token posture (SESS-006/007/009): enforce secure cookie defaults outside local dev, add `__Host-` prefix where viable, align logout CSRF/origin checks, document XSS threat model or move to BFF/session-cookie-only access token pattern.
5. **P1:** Improve secrets/dependency governance (V13.3.x, V15.1.x, SSDF PS/PW/RV): vault/KMS, rotation schedule, SBOM, vuln scanning/remediation SLA.
6. **P2:** Expand security docs and tests to ASVS verification artifacts (V1/V6/V7/V8/V16 docs, test evidence).

## Risk Implications
- Partial ASVS alignment means the core auth architecture is promising but **not audit-verified for compliance**; highest residual risk is configuration-dependent control degradation and account/admin lifecycle abuse.
- XSS + sessionStorage token exposure remains a high-impact chain despite backend session controls.

## References and External Sources
- OWASP ASVS 5.0.0: https://asvs.owasp.org/ and CSV `OWASP_Application_Security_Verification_Standard_5.0.0_en.csv` (v5.0.0)
- OWASP Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP Top 10:2021: https://owasp.org/Top10/2021/
- OWASP Developer Guide (Design): https://devguide.owasp.org/en/04-design/
- NIST SSDF SP 800-218: https://csrc.nist.gov/projects/ssdf
- Phase 2 evidence: `reports/security-audit/02_SECURITY_ARCHITECTURE_ASSESSMENT.md`

## Questions / Decisions Requiring Project-Owner Input
- What ASVS target level (L1/L2/L3) is required for release?
- Is MFA mandatory for admins/all users, or opt-in?
- Is public registration required, and is account-existence 409 acceptable?
- Is a BFF/cookie-only browser token model acceptable to reduce XSS token theft impact?
- Are vault/KMS, SIEM/alerting, and SBOM/vuln scanning available in the target deployment?

## Phase Completion Status
COMPLETE — Standards benchmark completed with ASVS 5.0.0 requirement-level mapping based on static code evidence and Phase 2 findings. No compliance certification is claimed.
