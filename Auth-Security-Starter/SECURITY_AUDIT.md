# Security Audit (Phase 5)

Date: 2026-12-31
Scope: `Auth-Security-Starter/` backend (`FastAPI`), frontend (`Next.js`), auth/session/RBAC/MFA flows, config, Docker, dependencies.
Method: static code review + targeted dynamic verification (pytest) + automated scans (`bandit`, `pip-audit`, `npm audit --omit=dev`).
Status: **No critical/high code defects left unresolved in reviewed scope.** Residual risks documented.

## Evidence (executed)

- `cd Auth-Security-Starter/backend && python -m pytest -q` → **15 passed, 1 warning** (StarletteDeprecationWarning from `starlette.testclient`/httpx; no functional failure).
- `python -m bandit -q -r Auth-Security-Starter/backend/app -x tests` → **0 Medium/High**, 8 Low (all false positives: `"bearer"` token type constants / `mfa_challenge_token: None`).
- `python -m pip_audit -r Auth-Security-Starter/backend/requirements.txt` → **7 known vulns in `cryptography 46.0.7`** (PYSEC-2026-3552/3553/3554, GHSA-537c-gmf6-5ccf). Remediation: pinned requirement raised to `cryptography>=48.0.1,<51.0` (install/lock must pull fixed build in deployment).
- `cd Auth-Security-Starter/frontend && npm audit --omit=dev` → **0 vulnerabilities**.

## Checklist (requested)

| Check | Result | Evidence / notes |
|---|---|---|
| Authentication bypass | **Pass (reviewed)** | Protected routes use `get_current_user`/`get_current_active_verified_user` (`app/core/deps.py`). Token must be bearer, type `access`, `sub`+`sid` present, user active, token version matches, session exists/not revoked/not expired, tenant matches. |
| Broken access control / privilege escalation | **Pass (reviewed)** | Backend RBAC enforced via `require_permissions(...)` on all `/admin/*` routes. Frontend admin layout also checks, but backend is authoritative. Role delete blocked for system/assigned roles; last active admin protection on role removal; self-deactivation blocked. |
| IDOR / insecure direct object refs | **Pass (reviewed)** | Admin object access scoped by `_allows_tenant` / `_scoped_where` (tenant match or superadmin). User-session revoke checks `session.user_id/tenant_id`. Session revoke/list filtered by current user + tenant. 404 returned for cross-tenant objects. |
| JWT validation weaknesses | **Pass (reviewed)** | JWT signed HS256 with required `SECRET_KEY` (min 32, placeholder blocked in prod). Decode uses configured key/alg; `type` checked (`access`/`mfa_challenge`). Access token carries `ver` (token_version) and `sid`; both validated against DB. MFA challenge is JWT with `jti` and one-time consume. |
| Refresh token replay | **Pass (reviewed)** | Refresh tokens stored as SHA-256 hash only. Rotation on use (`rotate_session_refresh_token`) stores previous hash. Reuse of previous hash or unknown token triggers revocation/audit (`auth.refresh_reuse_detected`) and all-user-session revocation when active session token is replayed. |
| Session fixation | **Pass (reviewed)** | New random refresh token issued per login/MFA-login; session id is server-generated UUID; refresh rotates token hash. No client-supplied session identifier accepted. |
| CSRF | **Pass (reviewed, cookie-refresh design)** | Refresh/logout/logout-all require `X-CSRF-Token` header matching `ass_csrf` cookie (derived from refresh token hash) **and** Origin validation against allowed CORS origins (`validate_csrf_and_origin`). Access token is bearer (not cookie) for API calls. |
| XSS | **Pass (reviewed)** | Frontend renders React text (no `dangerouslySetInnerHTML`/raw HTML sinks found in `src`). Backend returns JSON; security headers include `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` for API responses. |
| SQL injection | **Pass (reviewed)** | SQLAlchemy ORM / parameterized `select()` used throughout; no raw SQL string interpolation found in app code. |
| Rate-limit bypass | **Pass with caveat** | Rate limits applied to register/login/refresh-sensitive flows/forgot/reset/verify/resend/2FA endpoints (`enforce_rate_limit`). Redis-backed when available; in-memory fallback; production fails closed when Redis unavailable by config (`RATE_LIMIT_FAIL_CLOSED_IN_PRODUCTION`). Caveat: in-memory limits are per-process and reset on restart; deploy with Redis in prod. |
| Weak password reset workflows | **Pass (reviewed)** | Reset token random, stored hashed, single-use (`used_at`), expires (configurable, default 30 min). Reset validates password policy, rotates `token_version`, clears lockout/failed attempts, revokes all sessions, audits. Responses are generic to avoid account enumeration. |
| OAuth redirect vulnerabilities | **N/A (not implemented)** | No OAuth/OIDC endpoints/redirect flows present. Public config reports `oauth_providers: []`. |
| Tenant isolation weaknesses | **Pass for implemented scope** | Tenant id bound to user/session/token; registration/login resolve tenant; admin queries scoped by `_scoped_where`; cross-tenant object access denied/404. Caveat: `tenant_mode=enabled` is a supported mode but needs full E2E coverage per deployment topology (see residual risk). |
| Sensitive information exposure | **Pass (reviewed)** | Passwords hashed (Argon2/pwdlib). Refresh/reset/verify tokens stored hashed. TOTP secrets encrypted at rest (Fernet/AES-GCM key). API does not expose raw session tokens. Logs use generic messages; console email mode warns and is disallowed in production config. |
| Insecure configuration defaults | **Pass (reviewed)** | Production validator rejects placeholder secret, missing/placeholder TOTP key, insecure refresh cookie, `*` CORS, SQLite DB, console email, missing SMTP when smtp mode (`config.py`). Debug defaults false; docs disabled in production. `.env.example` uses placeholders only. |
| Secret leakage | **Pass (reviewed)** | No real secrets committed; `.env.example` placeholders. Tokens not logged. Recovery codes returned once on generation/confirm/regenerate only. |
| Debug mode exposure | **Pass (reviewed)** | `debug` default false. `/docs` and `/openapi.json` disabled when `APP_ENV=production`. Unhandled errors return generic 500; detailed exception logged server-side. |

## Confirmed issues & remediations

| ID | Severity | Finding | Status | Fix / evidence |
|---|---|---|---|---|
| SA-01 | **Medium** | 2FA setup/confirm/disable/recovery-regeneration endpoints lacked explicit rate limiting (bruteforce/abuse surface). | **Fixed** | Added `enforce_rate_limit` to `setup_2fa`, `confirm_2fa`, `disable_2fa`, `regenerate_recovery_codes`; route passes `Request` to setup. Tests pass. |
| SA-02 | **Medium** | Dependency vulnerability set in `cryptography 46.0.7` (PYSEC-2026-3552/3553/3554, GHSA-537c-gmf6-5ccf). | **Fixed in manifest** | `backend/requirements.txt` updated to `cryptography>=48.0.1,<51.0`. Deployment must reinstall/lock to a fixed version. |
| SA-03 | **Low** | Bandit B105 false positives on token-type string constants. | **Accepted (false positive)** | No secrets; values are protocol constants (`"bearer"`, `None`). |
| SA-04 | **Low** | TestClient/httpx deprecation warning. | **Accepted** | Non-runtime; test stack warning only. |

## Residual risks / operator requirements

- **Redis required for strong production rate limiting / replay defenses across processes.** In-memory fallback is single-process and volatile.
- **HS256 symmetric JWT**: secure when `SECRET_KEY` is strong and private; rotate/revoke via `token_version` + session revocation on compromise response.
- **No real penetration test performed.** This is a code-review + automated-scan audit, not a pentest.
- **MFA TOTP secret is shown once at setup** (by design for authenticator enrollment); operators must treat setup response as sensitive and deliver only over TLS.
- **Account enumeration**: register returns conflict for existing email (common tradeoff); login/reset/verify responses are generic.
- **SMTP/TLS/cert validation** depends on deployment environment; configure trusted SMTP and TLS in production.
- **Docker/infra hardening** (secrets manager, network policies, WAF, log retention/monitoring, backups) is deployment-specific and must be applied by operator.
- **Dependency freshness**: re-run `pip-audit`/`npm audit` in CI before release; pin/lock exact versions for reproducible builds.

## Conclusion

Phase 5 hardening review found no unresolved critical/high application vulnerabilities in the reviewed code paths. The two actionable findings (2FA rate limiting, cryptography minimum version) were remediated in code/manifest, and existing automated tests pass after the changes.
