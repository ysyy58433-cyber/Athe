# Phase 2 — Security Architecture Assessment

## Status
COMPLETE

## Objective
Perform a detailed security architecture review of authentication, session/cookie handling, authorization/RBAC, API security, data protection, file handling, external integrations, and frontend security based on source evidence.

## Scope of Investigation
- Backend auth/session/MFA/password-reset/email-verification flows
- RBAC/admin/tenant isolation enforcement
- API middleware, validation, error handling, rate limiting, security headers
- DB schema/migrations and sensitive-data handling
- Frontend auth client/context and security-relevant behavior
- Docker/startup/dependency/config surfaces relevant to security architecture

## Files and Modules Inspected
- `Auth-Security-Starter/backend/app/main.py`
- `Auth-Security-Starter/backend/app/core/config.py`
- `Auth-Security-Starter/backend/app/core/deps.py`
- `Auth-Security-Starter/backend/app/core/security.py`
- `Auth-Security-Starter/backend/app/core/rate_limit.py`
- `Auth-Security-Starter/backend/app/core/security_state.py`
- `Auth-Security-Starter/backend/app/core/totp.py`
- `Auth-Security-Starter/backend/app/core/startup_health.py`
- `Auth-Security-Starter/backend/app/api/routes_auth.py`
- `Auth-Security-Starter/backend/app/api/routes_security.py`
- `Auth-Security-Starter/backend/app/api/routes_admin.py`
- `Auth-Security-Starter/backend/app/api/routes_system.py`
- `Auth-Security-Starter/backend/app/services/auth_service.py`
- `Auth-Security-Starter/backend/app/services/password_service.py`
- `Auth-Security-Starter/backend/app/services/token_service.py`
- `Auth-Security-Starter/backend/app/services/session_service.py`
- `Auth-Security-Starter/backend/app/services/mfa_service.py`
- `Auth-Security-Starter/backend/app/services/rbac_service.py`
- `Auth-Security-Starter/backend/app/services/tenant_service.py`
- `Auth-Security-Starter/backend/app/services/email_service.py`
- `Auth-Security-Starter/backend/app/services/audit_service.py`
- `Auth-Security-Starter/backend/app/models/auth.py`
- `Auth-Security-Starter/backend/app/db/session.py`
- `Auth-Security-Starter/backend/app/db/types.py`
- `Auth-Security-Starter/backend/app/schemas/auth.py`
- `Auth-Security-Starter/backend/app/schemas/admin.py`
- `Auth-Security-Starter/backend/app/scripts/validate_startup.py`
- `Auth-Security-Starter/backend/app/scripts/create_admin.py`
- `Auth-Security-Starter/backend/alembic/versions/0001_initial.py`
- `Auth-Security-Starter/backend/alembic/versions/0002_tenant_settings.py`
- `Auth-Security-Starter/backend/requirements.txt`
- `Auth-Security-Starter/backend/Dockerfile`
- `Auth-Security-Starter/frontend/src/lib/api.ts`
- `Auth-Security-Starter/frontend/src/lib/auth-context.tsx`
- `Auth-Security-Starter/frontend/src/app/login/page.tsx`
- `Auth-Security-Starter/frontend/src/app/reset-password/page.tsx`
- `Auth-Security-Starter/frontend/src/app/admin/page.tsx`
- `Auth-Security-Starter/frontend/package.json`
- `Auth-Security-Starter/frontend/next.config.ts`
- `Auth-Security-Starter/frontend/Dockerfile`
- `Auth-Security-Starter/docker/docker-compose.yml`
- `Auth-Security-Starter/docker/docker-compose.dev.yml`
- `Auth-Security-Starter/docker/docker-compose.prod.yml`
- `Auth-Security-Starter/scripts/provision_admin.sh`
- Tests reviewed for behavior evidence: `backend/tests/test_auth_flows.py`, `backend/tests/test_security_admin.py`

## Tools and Methods Used
- Static code review of backend/frontend/infra sources
- Endpoint inventory via route grep (40 route decorators)
- Pattern search for risky frontend sinks (`dangerouslySetInnerHTML`/`eval`/etc.) and upload/webhook/OAuth handlers
- Review of existing tests as behavioral claims (not executed)

## Findings and Observations

### 2.1 Authentication

**Confirmed strengths**
- **AUTH-001 (positive): Password hashing uses Argon2 PasswordHasher.** `hash_password`/`verify_password` use `argon2.PasswordHasher()` and invalid-hash/mismatch are handled; rehash check exists (`backend/app/core/security.py:16-17,57-69`). Argon2id is argon2-cffi default, but parameters are not explicitly pinned/documented in code.
- **AUTH-002 (positive): Password policy enforced server-side.** Min length configurable (default 12), max 128, requires lower/upper/digit, rejects 4+ repeated chars and common passwords (`backend/app/core/security.py:23-41`, `config.py:39,76`). Policy applied on register/reset/change (`password_service.py:25-28,121-125,150-153`).
- **AUTH-003 (positive): Login flow includes anti-enumeration/timing measures.** Unknown-user path performs dummy password verify (`auth_service.py:39-45,143-150`); invalid credentials return generic `Invalid credentials` (`141-151`); forgot-password and resend-verification return generic messages (`password_service.py:99-118`). Register returns generic conflict `Unable to register with this email` (`34-36`).
- **AUTH-004 (positive): Access tokens are short-lived JWTs with session/version binding.** Access token includes `sub`, `sid`, `tenant_id`, `roles`, `permissions`, `ver`, `type=access`, expiry (`security.py:72-98`, default 15 min in `config.py:31`). Auth dependency validates type, subject/session, user active state, token version, tenant match, session existence/revocation/expiry (`deps.py:20-63`).
- **AUTH-005 (positive): Refresh token rotation and reuse detection implemented.** Refresh tokens are random URL-safe tokens stored as SHA-256 hashes; rotation stores previous hash and rotates on match; presented previous hash triggers reuse detection and session revocation; missing/expired/revoked sessions rejected (`token_service.py:22-87`, `auth_service.py:274-333`). Reuse of an old rotated token revokes all user sessions (`auth_service.py:287-305`).
- **AUTH-006 (positive): Email verification and password reset use hashed, expiring, one-time DB tokens.** Verification/reset tokens generated randomly, stored hashed, stale tokens invalidated, expiry enforced, marked used on success (`token_service.py:90-144`, `password_service.py:65-147`). Password reset/change bump `token_version` and revoke all sessions (`password_service.py:138-148,160-167`).
- **AUTH-007 (positive): MFA uses encrypted TOTP secret + recovery codes + one-time challenge token.** TOTP secret encrypted with AES-GCM using 32-byte hex key (`totp.py:17-52`); setup/confirm/disable/regenerate endpoints rate-limited and audited (`mfa_service.py`). MFA login requires challenge JWT (`type=mfa_challenge`, jti, expiry) and one-time consumption (`security.py:101-115`, `auth_service.py:217-272`, `mfa_service.py:155-158`).
- **AUTH-008 (positive): Brute-force controls present.** Per-IP rate limits on login/register/reset/verify/MFA endpoints (`config.py:79-83`, usages in services); failed-login counter + temporary lockout with notification/audit (`password_service.py:193-218`, `auth_service.py:131-141`).

**Weaknesses / risks**
- **AUTH-009 (medium): Argon2 parameters are not explicitly pinned.** `PasswordHasher()` uses library defaults (`security.py:16`); this is acceptable only if defaults meet deployment policy. No explicit memory/time/parallelism parameters or documented calibration. *Evidence:* `security.py:16`.
- **AUTH-010 (medium): Rate limiting is IP-only and has environment-dependent fallback behavior.** Key is `scope:ip` only (`rate_limit.py:78-84`), so distributed attempts and credential stuffing per account are weakly constrained. Redis errors fall back to in-memory unless production+fail-closed (`rate_limit.py:56-69`); in non-production (or misconfigured prod settings) limits become process-local/resettable. *Evidence:* `rate_limit.py:56-84`, `config.py:47`.
- **AUTH-011 (medium): MFA challenge one-time state is not fail-closed when Redis is absent.** `security_state.consume_one_time()` uses Redis `SET NX` when available; on Redis exception in prod+fail-closed it returns False, but when Redis is simply not configured it uses in-memory deque without a production fail-closed guard (`security_state.py:27-48`). This differs from rate limiter behavior and can allow replay across process restarts/instances in degraded deployments. *Evidence:* `security_state.py:27-48`, compare `rate_limit.py:64-69`.
- **AUTH-012 (low): Registration enables account-existence oracle by design.** Duplicate registration returns HTTP 409 `Unable to register with this email` (`password_service.py:34-36`). This is a common tradeoff but still allows enumeration.
- **AUTH-013 (low): Login/refresh lack explicit endpoint rate limiting.** Login is limited (`auth_service.py:127-128`) and MFA verify is limited (`217-220`), but `/auth/refresh` has no `enforce_rate_limit` call (`auth_service.py:274+`). Refresh still requires valid cookie+CSRF+origin and rotates on success; abuse impact is mainly resource/DB load.
- **AUTH-014 (info): OAuth/Google/account-linking not implemented.** Config exposes `google_oauth_client_id` and `/config` returns empty `oauth_providers` (`config.py:61`, `routes_system.py:19-23`); no OAuth routes/services found. Prior docs claiming OAuth should be treated as unimplemented.
- **AUTH-015 (low): Email delivery logs sensitive tokens in console mode.** Console mode logs full email body containing verification/reset links (`email_service.py:16-21`). Acceptable only for local dev; dangerous if enabled outside dev.

### 2.2 Session and Cookie Security

**Confirmed strengths**
- **SESS-001 (positive): Refresh token cookie is HttpOnly; CSRF cookie is non-HttpOnly for double-submit.** `set_refresh_cookie` sets refresh cookie HttpOnly with configured Secure/SameSite/path/max-age; CSRF cookie is non-HttpOnly with same Secure/SameSite and `/` path (`auth_service.py:96-120`).
- **SESS-002 (positive): Refresh/logout/refresh CSRF and Origin checks are enforced.** `validate_csrf_and_origin()` requires cookie+header match via constant-time compare and validates `Origin` when present against allowed CORS origins (`deps.py:92-100`). `refresh_tokens`, `logout`, `logout_all` all validate CSRF/origin behavior (`auth_service.py:274-286,338-376`).
- **SESS-003 (positive): Session invalidation and rotation controls exist.** New session issued at login/MFA success; refresh rotates token hash and extends expiry; logout revokes session; logout-all revokes all; password reset/change and admin deactivation revoke sessions / bump token version (`token_service.py`, `password_service.py:138-167`, `routes_admin.py:118-126`).
- **SESS-004 (positive): Session fixation risk is low.** Refresh token is server-generated random value; no client-supplied session identifier accepted. Session records are server-side (`token_service.py:22-43`).
- **SESS-005 (positive): Concurrent sessions are supported and user-manageable.** `/security/sessions` lists sessions with current marker and active state; revoke-one and revoke-all-except-current supported (`routes_security.py:21-74`, `session_service.py`).

**Weaknesses / risks**
- **SESS-006 (medium): Cookie Secure defaults to false and SameSite defaults to lax (config-dependent).** Defaults are `refresh_token_cookie_secure=False`, `samesite=lax` (`config.py:37-41`); production validator requires secure=true (`config.py:103-104`) but non-prod deployments may still use insecure cookies. SameSite lax is generally reasonable for same-site flows but should be paired with strict Origin/CSRF protections (present on refresh/logout).
- **SESS-007 (low): Logout endpoints do not call `validate_csrf_and_origin()` (Origin check omitted) though they do CSRF hash compare.** `refresh_tokens` calls `validate_csrf_and_origin()` (`auth_service.py:276`), but `logout`/`logout_all` only compare CSRF header to hash derived from refresh cookie (`341-345,360-364`). Impact limited because attacker cannot know refresh token to compute matching CSRF value; still inconsistent defense-in-depth.
- **SESS-008 (low): Refresh token reuse revokes all sessions, but only when a previous-hash match is presented.** This is good; however reuse detection depends on DB-stored previous hash for the same session record and normal token lookup path. No device-binding or absolute refresh-family metadata beyond previous hash was observed.
- **SESS-009 (info): Access token stored in browser sessionStorage.** Frontend stores access token in `sessionStorage` and keeps it in memory (`frontend/src/lib/auth-context.tsx:19-56`, `api.ts:4-57`). This avoids persistent localStorage but remains XSS-exfiltrable; refresh token is HttpOnly cookie.

### 2.3 Authorization and RBAC

**Confirmed strengths**
- **RBAC-001 (positive): RBAC model is tenant-scoped and permission checks are backend-enforced.** Roles/permissions/assignments include `tenant_id` and unique constraints (`models/auth.py:75-118`, migration). `require_permissions()` resolves permissions via tenant-scoped joins and returns 403 for missing permissions (`deps.py:65-89`). Admin routes use permission dependencies (`routes_admin.py`).
- **RBAC-002 (positive): Object/tenant access checks return 404 for cross-tenant targets.** Admin helpers `_scope`/`_allows_tenant` prevent cross-tenant access; user/role/session/tenant lookups gate on tenant (`routes_admin.py:30-40,105-109,136-140,171-175,197-201,...`). Tests cover cross-tenant isolation (`tests/test_security_admin.py`).
- **RBAC-003 (positive): Some privilege-escalation guardrails exist.** Cannot self-deactivate (`routes_admin.py:110-112`); cannot delete system role or reassign its permissions/name (`293-299,324-325`); cannot remove last active admin role assignment (`374-386`).

**Weaknesses / risks**
- **RBAC-004 (high): Last-admin protection is incomplete.** Admin role removal is protected (`routes_admin.py:374-386`), but user deactivation does not prevent deactivating the last active admin in a tenant (only self-deactivation is blocked, `110-112`). This can lock out tenant administration. Also no protection against demoting/removing admin via direct DB or future endpoints beyond current checks.
- **RBAC-005 (medium): Superadmin is a powerful global bypass with limited controls.** `is_superadmin` bypasses permission checks (`deps.py:71-73`) and can cross tenant scope (`_scope` returns requested tenant). Superadmin grant path exists in CLI script (`create_admin.py`), but no in-app audited workflow/dual control/mfa requirement was observed.
- **RBAC-006 (medium): Authorization model is static RBAC, not ABAC/policy engine.** Permissions are coarse (`users:*`, `roles:*`, etc.) and role updates replace permission sets directly. No resource attributes, ownership policies, environment/time-based policy, or centralized policy decision point beyond code checks. Acceptable for starter scope but limited for complex delegated admin/multi-tenant enterprise needs.
- **RBAC-007 (low): `create_role`/tenant-scoped admin actions bind to actor tenant, limiting superadmin tenant management ergonomics.** `create_role` sets `tenant_id = actor.tenant_id` (`routes_admin.py:264-279`); superadmin can read/update tenants but creating roles for another tenant is not exposed. Not a vuln, but an authorization-model consistency gap.
- **RBAC-008 (info): BOLA/IDOR review found no obvious direct object exposure in inspected endpoints.** Object access is generally mediated by tenant/user checks. Unverified for any future/uninspected endpoints.

### 2.4 API Security

**Confirmed strengths**
- **API-001 (positive): Input validation uses Pydantic schemas and constrained fields.** Request models enforce email/type/length bounds for key fields (`schemas/auth.py`, `schemas/admin.py`). FastAPI validation errors are normalized (`main.py:137-142`).
- **API-002 (positive): SQL injection risk is low in inspected code.** SQLAlchemy ORM/select statements are used; only raw SQL is constant `SELECT 1` (`main.py:171`).
- **API-003 (positive): Baseline security headers and request size limits exist.** Middleware sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`, HSTS on secure-cookie deployments, and restrictive CSP for non-doc API paths (`main.py:124-135`). Body size limit enforced by Content-Length and streaming read for POST/PUT/PATCH (`70-121`).
- **API-004 (positive): CORS/trusted-host controls are configured.** TrustedHostMiddleware and CORS allowlist are enabled (`main.py:62-69`); production config rejects wildcard CORS and requires trusted hosts/CORS/non-example domains (`config.py:95-123`, `validate_startup.py`).
- **API-005 (positive): Error handling avoids stack traces.** Unhandled exceptions return generic 500 and are logged server-side (`main.py:145-148`).

**Weaknesses / risks**
- **API-006 (medium): Security headers/CSP are API-response focused; frontend protections are not evidenced.** Backend sets CSP only on API responses (and exempts docs/openapi paths) (`main.py:133-135`); Next.js config has no security headers/CSP (`frontend/next.config.ts`). Browser-side CSP/HSTS/Frame protections for the frontend depend on deployment proxy/CDN configuration (unverified).
- **API-007 (low): Rate limiting coverage is incomplete for some endpoints.** No explicit limits on refresh, logout, `/me`, admin reads, or config/health endpoints. Health/ready performs DB and Redis checks (`main.py:164-180`) and could be used for resource probing.
- **API-008 (low): Pagination/abuse controls are partial.** Admin list endpoints cap limits to 200 (`routes_admin.py:86-88,398-401,441-443`), but no global rate limit or query complexity controls; audit/security event listing is per-user but still unthrottled.
- **API-009 (info): OpenAPI/docs disabled only in production.** Non-production exposes `/docs` and `/openapi.json` (`main.py:56-60`) by design.
- **API-010 (info): No file upload endpoints, SSRF-prone fetchers, or markdown rendering sinks identified.** Route inventory shows auth/security/admin/system only; no upload/webhook/fetch integrations in app code.

### 2.5 Database and Data Protection

**Confirmed strengths**
- **DB-001 (positive): Sensitive auth secrets are not stored in plaintext.** Passwords hashed with Argon2 (`security.py`); refresh/reset/verification tokens and recovery codes stored as hashes (`token_service.py`, `mfa_service.py`, models). TOTP secrets encrypted (`totp.py`, `models.auth.py`).
- **DB-002 (positive): Tenant scoping is present in schema and many queries.** Core auth tables include `tenant_id` and unique constraints per tenant (users email, role names, permission codes, assignments) (`models/auth.py`, `0001_initial.py`).
- **DB-003 (positive): Migration/startup safety controls exist.** Alembic migrations are present; startup validation checks DB connectivity and migration files; production startup runs validation and `alembic upgrade head` in compose (`validate_startup.py`, `docker-compose.yml:68`).

**Weaknesses / risks**
- **DB-004 (medium): Transaction management is manual and inconsistent.** Services/routes call `db.commit()` in many places (`password_service.py`, `auth_service.py`, `mfa_service.py`, admin routes), while dependency `get_db()` only closes the session (`db/session.py:18-23`). No uniform unit-of-work/rollback-on-exception pattern; partial multi-write operations may be harder to reason about.
- **DB-005 (medium): Some DB uniqueness/index assumptions are incomplete.** Email verification/password reset token lookup uses scalar query by hash without `tenant_id` constraint (`password_service.py:69,125`), relying on globally unique hash/index. Hash uniqueness is indexed/unique (good), but tenant binding is not validated before loading token in code path except after user fetch. Also `sessions.previous_refresh_token_hash` is not indexed (lookup on reuse path filters by previous hash; `0001_initial.py` indexes refresh_token_hash only).
- **DB-006 (low): No evidence of DB encryption-at-rest/key management beyond field-level TOTP encryption.** DB/TLS-at-rest is deployment responsibility; no app-layer envelope key rotation for TOTP secrets.
- **DB-007 (low): SQLite/dev fallback and create_all in non-production can drift from migration-first posture.** `main.py` runs `Base.metadata.create_all()` when not production (`32-36`), while production uses Alembic. This can mask migration issues until prod.
- **DB-008 (info): RLS not used.** Given single-service SQLAlchemy app and tenant_id columns, application-level tenant filtering is the current model. RLS could add defense-in-depth but would require careful DB-role/session context design; not recommended as an immediate drop-in.

### 2.6 File Uploads and Document Processing

- **FILE-001 (info): No file upload/document processing endpoints identified.** No `UploadFile`, multipart handlers, archive/PDF processing, or storage integrations found in backend routes/services. Attack surface for upload/path traversal/malicious file processing is currently minimal.

### 2.7 External Integrations

**Confirmed strengths / observations**
- **INT-001 (low): SMTP integration is minimal and timeout-bounded.** SMTP send uses `timeout=10` and optional STARTTLS/login (`email_service.py:23-35`). Startup validation can test SMTP connectivity (`validate_startup.py:100-117`).
- **INT-002 (info): No OAuth provider callbacks, webhooks, AI providers, Telegram, or object-storage integrations implemented.** Only SMTP/email and Redis/Postgres infrastructure integrations are present.

**Weaknesses / risks**
- **INT-003 (medium): Outbound email contains security tokens and has limited delivery hardening.** Verification/reset emails embed raw tokens in links (`email_service.py:37-51`). There is no provider abstraction for retries/backoff/audit of delivery failures, and console mode may leak tokens to logs (`16-21`).
- **INT-004 (low): Redis/SMTP availability can affect security behavior.** Redis is used for rate limiting and MFA challenge one-time state; SMTP required in prod for verification/reset. Startup checks exist, but runtime degradation behavior differs by component (`rate_limit.py`, `security_state.py`).

### 2.8 Frontend Security

**Confirmed strengths**
- **FE-001 (positive): Frontend uses backend for auth decisions and refresh flow.** API client attaches bearer token, uses `credentials: include`, sends CSRF header for CSRF-marked calls, and retries once on 401 via refresh (`frontend/src/lib/api.ts:31-80`). Protected data loads go through backend endpoints.
- **FE-002 (positive): No obvious unsafe HTML sinks found.** Search found no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or markdown renderers in `frontend/src`.
- **FE-003 (positive): Auth state is cleared on refresh failure/expired session.** Callback clears sessionStorage and user state (`api.ts:24-29`, `auth-context.tsx:22-26`).

**Weaknesses / risks**
- **FE-004 (medium): Access token is stored in sessionStorage (XSS-sensitive).** Token persistence in `sessionStorage` (`auth-context.tsx:19,33,49-56`, `api.ts`) means any successful XSS can exfiltrate/use access token until expiry. Refresh token is HttpOnly cookie, which reduces but does not eliminate session takeover risk.
- **FE-005 (low): Frontend security headers/CSP are not configured in Next.js.** `next.config.ts` only sets `output: "standalone"` and `reactStrictMode` (`frontend/next.config.ts`). No explicit CSP, frame, referrer, or permissions headers in app config.
- **FE-006 (low): Client-side route protection is not fully assessed here.** Admin page uses client-side data loading and backend enforcement appears authoritative; however UI-level authorization/redirect behavior across all admin/dashboard pages was not exhaustively reviewed.
- **FE-007 (info): Next.js/React versions are very recent; dependency vulnerability status unverified.** `frontend/package.json` uses Next `^16.5.3` and React `19.1.0`; no audit executed.

## Confirmed Facts vs Assumptions
- **Confirmed:** Core auth/session/RBAC controls described above exist in code; refresh cookie is HttpOnly and CSRF/origin checks exist for refresh/logout/logout-all; MFA secrets encrypted; tokens/recovery codes hashed; admin endpoints enforce permission deps and tenant checks.
- **Assumptions / unverified:** Runtime cookie behavior in real browsers/proxies (Secure, domain, HTTPS, forwarded headers) matches production deployment; Redis/SMTP are correctly provisioned in production; tests pass in current environment; no additional routes/middleware outside inspected app tree.
- **Not implemented (confirmed by absence):** OAuth/Google login/linking flows, file upload endpoints, webhooks, external AI/object-storage integrations.

## Unverified Items and Investigation Limitations
- No code executed, no tests run, no dynamic auth-flow or browser verification.
- Did not inspect every frontend page/component for authorization UX or sensitive-data rendering.
- Did not inspect backup script contents or infrastructure beyond compose/start scripts.
- Did not perform dependency vulnerability scanning/SBOM analysis (Phase 10).

## Recommendations
1. Pin/document Argon2 parameters and align with OWASP/password-hashing guidance (AUTH-009).
2. Add per-account/device-aware throttling for login/MFA/reset and rate-limit refresh/logout-sensitive endpoints; ensure fail-closed/rate-limit parity for MFA one-time state (AUTH-010/011/API-007).
3. Make logout/logout-all consistently enforce Origin via `validate_csrf_and_origin()` and consider uniform CSRF middleware for cookie-auth flows (SESS-007).
4. Add last-active-admin protection on deactivation/role changes and review superadmin governance (RBAC-004/005).
5. Add frontend security headers/CSP at proxy/app layer and document XSS-hardening expectations given sessionStorage token model (SESS-009/FE-004/FE-005).
6. Standardize DB transaction boundaries (unit-of-work) and add index/review for `previous_refresh_token_hash` lookup path (DB-004/DB-005).
7. Avoid logging raw email token content outside tightly controlled local dev; redact secrets in logs (AUTH-015/INT-003).

## Risk Implications
- Highest practical risks from this phase: admin lockout/privileged governance gaps (RBAC-004/005), config-dependent anti-abuse controls (AUTH-010/011), and XSS impact due to sessionStorage access tokens (FE-004).
- Core cryptographic/session design is generally solid for a starter, but production assurance depends on strict config, deployment headers/TLS, and operational controls.

## References and External Sources
- Internal code references listed above (primary evidence).
- ASVS/OWASP/CWE comparison to be completed in Phase 3.
- External repository comparison to be completed in Phase 4.

## Questions / Decisions Requiring Project-Owner Input
- Is public self-registration intended in production, and should duplicate-email 409 be accepted?
- Is Redis mandatory in all environments where MFA/rate limiting are expected?
- Is superadmin intended as break-glass only, and are there operational controls around its use?
- Is frontend deployed behind a proxy that sets CSP/HSTS/frame protections?

## Phase Completion Status
COMPLETE — Security architecture assessment completed with code-level evidence. Dynamic/runtime verification remains pending for later phases.
