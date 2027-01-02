# Security Audit (Phase 5)

> **Phase 1 reconciliation note (2026-01-02):** This is a historical report. Claims in this file were re-verified against source code during Phase 1 reconciliation. Where this file conflicts with current code/manifests, `reports/PHASE_1_REPORT_RECONCILIATION.md` and `reports/PHASE_1_VERIFICATION_MATRIX.md` are authoritative. Notably: SESS-007 (logout CSRF/origin missing) was disproven by code/tests; dependency versions/test counts may be historical snapshots.

Date: 2027-01-01 (commercialization Phase 5 verification; prior review 2026-12-31)
Scope: `Auth-Security-Starter/` backend (`FastAPI`), frontend (`Next.js`), auth/session/RBAC/MFA flows, config, Docker exposure, dependencies.
Method: static code review + targeted dynamic verification (pytest + live production Docker stack) + automated scans (`bandit`, `pip-audit`, `npm audit --omit=dev`).
Status: **No critical/high code defects left unresolved in reviewed scope.** Verified findings remediated. Residual risks documented. **Not an independent penetration test.**

## Evidence (executed)

- `cd Auth-Security-Starter/backend && python -m pytest -q` → **40 passed, 1 warning** (StarletteDeprecationWarning from `starlette.testclient`/httpx; no functional failure). Includes `tests/test_security_verification.py` (13 tests covering password hashing, JWT validation/tampering/expiry, refresh rotation and reuse, session revocation, CSRF/Origin, rate limiting, account recovery, MFA recovery codes, security headers/secret exposure, and two-tenant isolation).
- `python -m bandit -q -r Auth-Security-Starter/backend/app -x tests` → **0 Medium/High**, 9 Low (false positives: `"bearer"` token-type constants / `mfa_challenge_token: None` / `try_except_pass` in TOTP fallback-to-recovery verification).
- `python -m pip-audit -r Auth-Security-Starter/backend/requirements.txt` on a fresh install of the manifest → **No known vulnerabilities found** (prior `cryptography 46.0.7` advisory set resolved by `cryptography>=48.0.1,<51.0`).
- `cd Auth-Security-Starter/frontend && npm audit --omit=dev` → **0 vulnerabilities**.
- Live production Docker stack (base + prod overlay + temporary SMTP capture): startup validation (PostgreSQL/Redis/SMTP) OK, migrations applied, `/health/ready` 200, security headers + HSTS present, `/docs` 404, `TrustedHostMiddleware` rejects untrusted Host (400), RBAC admin 200 / non-admin 403, CSRF+Origin enforced, refresh reuse detection 401, reset-token single-use enforced, Redis login rate limiting 429, no secrets in `/api/v1/config` or container logs. Production ports bound to `127.0.0.1`; PostgreSQL/Redis unpublished; `no-new-privileges` applied.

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
| P5-01 | **Medium** | Older unused password-reset (and email-verification) tokens stayed valid after a newer token was issued for the same user, permitting stale-token use. | **Fixed** | `app/services/token_service.py` marks prior unused tokens `used_at` when issuing a replacement; regression tests `test_account_recovery_is_generic_and_invalidates_stale_tokens` and `test_resend_verification_invalidates_stale_verification_token`. |
| P5-02 | **Low** | `require_permissions` joined `RolePermission`/`Permission` without explicit tenant predicates, and `assign_role` allowed a superadmin to assign a role from another tenant to a user. | **Fixed** | Added `RolePermission.tenant_id`/`Permission.tenant_id` filters in `app/core/deps.py`, rejected cross-tenant role assignment in `app/api/routes_admin.py`; regression tests `test_two_independent_tenants_isolation` and `test_superadmin_cannot_assign_cross_tenant_role`. |
| P5-03 | **Low** | Unknown-email login responded faster than wrong-password login (timing side channel for account enumeration). | **Fixed** | `app/services/auth_service.py` performs Argon2 verification against a lazily generated dummy hash when the user/missing password hash is absent. |
| P5-04 | **Medium** | Production Docker healthcheck requested `http://127.0.0.1:8000/health/ready`, which `TrustedHostMiddleware` rejected (400) whenever customer `TRUSTED_HOSTS` omitted `127.0.0.1`, leaving the backend permanently unhealthy. | **Fixed** | `docker/docker-compose.yml` sends the first configured trusted host in the healthcheck `Host` header without widening the trusted-host allowlist. Verified live. |
| P5-05 | **Medium** | Published backend/frontend ports bound to all host interfaces by default; `--proxy-headers` trust scope was implicit. | **Fixed** | Added `BACKEND_BIND_HOST`/`FRONTEND_BIND_HOST` (default `127.0.0.1` in `.env.production.example`, `0.0.0.0` in dev example) and explicit `UVICORN_FORWARDED_ALLOW_IPS` (default `127.0.0.1`); documented reverse-proxy `X-Forwarded-For` overwrite requirement in `DEPLOYMENT.md`/`CONFIGURATION.md`. |

## Residual risks / operator requirements

- **Redis required for strong production rate limiting / replay defenses across processes.** In-memory fallback is single-process and volatile.
- **HS256 symmetric JWT**: secure when `SECRET_KEY` is strong and private; rotate/revoke via `token_version` + session revocation on compromise response.
- **No real penetration test performed.** This is a code-review + automated-scan audit, not a pentest.
- **MFA TOTP secret is shown once at setup** (by design for authenticator enrollment); operators must treat setup response as sensitive and deliver only over TLS.
- **Account enumeration**: register returns conflict for existing email (common tradeoff); login/reset/verify responses are generic and unknown-email login uses dummy Argon2 verification for timing equalization.
- **Proxy header trust**: `UVICORN_FORWARDED_ALLOW_IPS` must list only the real reverse proxy IP(s), and that proxy must overwrite `X-Forwarded-For`; otherwise IP-based rate limits can be bypassed.
- **SMTP/TLS/cert validation** depends on deployment environment; configure trusted SMTP and TLS in production.
- **Docker/infra hardening** (secrets manager, network policies, WAF, log retention/monitoring, backups) is deployment-specific and must be applied by operator.
- **Dependency freshness**: re-run `pip-audit`/`npm audit` in CI before release; pin/lock exact versions for reproducible builds.

## Conclusion

Commercialization Phase 5 verification found no unresolved critical/high application vulnerabilities in the reviewed code paths. All actionable application and Docker configuration findings were remediated, 40 backend tests pass, automated dependency scans are clean, and a live production Docker security smoke test passed. This is a code review + automated scan + focused runtime verification, not independent penetration-test certification.
