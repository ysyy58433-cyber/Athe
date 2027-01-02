# Phase 6 — Threat Model

## Status
COMPLETE

## Objective
Build a practical threat model for Athe/Auth-Security-Starter using confirmed architecture and findings from Phases 1-5.

## Scope of Investigation
- In-scope components: Next.js frontend, FastAPI backend, PostgreSQL, Redis (optional), email delivery, admin/user auth flows.
- Out-of-scope/unverified: production infra/WAF/TLS termination, CI/CD, external IdP (not implemented), runtime penetration testing.
- Method: asset/entry-point/trust-boundary mapping + STRIDE analysis + attack-path scenarios.

## Actual Files and Modules Inspected (evidence base)
- `Auth-Security-Starter/backend/app/main.py`
- `Auth-Security-Starter/backend/app/api/routes_auth.py`, `routes_admin.py`, `routes_mfa.py`
- `Auth-Security-Starter/backend/app/core/config.py`, `deps.py`, `security.py`, `rate_limit.py`, `security_state.py`
- `Auth-Security-Starter/backend/app/services/auth_service.py`, `password_service.py`, `token_service.py`, `session_service.py`, `mfa_service.py`, `rbac_service.py`, `audit_service.py`
- `Auth-Security-Starter/backend/app/models/auth.py`
- `Auth-Security-Starter/frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`, `frontend/next.config.ts`
- `Auth-Security-Starter/docker/docker-compose.yml`, `.env.example`, `.env.production.example`
- Prior reports: `01`-`05`

## Tools and Methods Used
- Static architecture review and STRIDE threat enumeration.
- Evidence-linked scenario analysis using confirmed code findings (AUTH/SESS/RBAC/API/DB/FE/INT IDs).

## Findings and Observations

### Assets
- **Identity assets:** user credentials (Argon2 hashes), email verification state, MFA TOTP secrets/recovery codes.
- **Session assets:** access JWTs, refresh tokens (opaque), session records, CSRF cookie/token.
- **Authorization assets:** roles, permissions, tenant membership, superadmin flag.
- **Sensitive business/admin data:** tenant/user records, audit logs, session metadata (IP/UA).
- **Secrets/config:** `SECRET_KEY`, DB URL, Redis URL, SMTP creds, TOTP encryption key, CORS origins.

### Trust boundaries
- TB1: Public internet/browser <-> Next.js frontend origin.
- TB2: Browser/client runtime <-> FastAPI API (`/v1/*`).
- TB3: FastAPI service <-> PostgreSQL.
- TB4: FastAPI service <-> Redis (rate limit / MFA one-time state).
- TB5: FastAPI service <-> SMTP/email provider (or console log in dev).
- TB6: Authenticated user boundary (normal user vs admin vs superadmin).
- TB7: Tenant boundary (tenant A data/admin scope vs tenant B).

### Entry points
- Public/auth endpoints: register, login, refresh, logout, password reset/forgot, email verify/resend (`routes_auth.py`).
- Authenticated endpoints: `/auth/me`, password change, session list/revoke, MFA setup/confirm/disable (`routes_auth.py`, `routes_mfa.py`).
- Admin endpoints: user status/role assignment, tenant/role CRUD, session/audit listing (`routes_admin.py`).
- Browser storage/cookies: access token in `sessionStorage`, refresh+CSRF cookies (`auth-context.tsx`, `auth_service.py`).
- Config/env/startup: `.env*`, `docker-compose.yml`, `validate_startup.py`.

### External dependencies / services
- PostgreSQL, Redis (optional), SMTP server/provider.
- Python deps (FastAPI, SQLAlchemy, PyJWT, argon2-cffi, cryptography, pyotp, etc.) and npm deps (Next.js/React).
- No OAuth provider, no webhooks, no file upload service, no external AI integration observed.

### Threat actors
- Unauthenticated internet attacker.
- Authenticated low-privilege user (tenant member).
- Malicious/compromised tenant admin.
- Insider/operator with env/infra access.
- Compromised frontend supply chain / XSS injector.

### STRIDE analysis (selected)

| STRIDE | Threat | Affected surface | Evidence / current control | Residual risk |
|---|---|---|---|---|
| Spoofing | Credential stuffing/brute force on login | `/v1/auth/login` | Rate limit + lockout exist (`rate_limit.py`, `password_service.py`); IP-only key and config-dependent fail-open in non-prod (AUTH-010) | Medium |
| Spoofing | MFA challenge replay/abuse | `/v1/auth/login/2fa` | JTI one-time consume (`security_state.py`), short exp; memory fallback when Redis absent (AUTH-011) | Medium (env-dependent) |
| Spoofing | Registration/email enumeration | `/v1/auth/register` | Duplicate returns 409 (AUTH-012); other flows mostly generic | Low/Medium (product-dependent) |
| Tampering | Refresh token replay/theft reuse | refresh cookie + DB session hash | Rotation + reuse detection revokes sessions (`token_service.py`) | Low/Medium |
| Tampering | CSRF on refresh/logout flows | cookie-auth endpoints | Refresh/logout/logout-all check CSRF+Origin; refresh lacks explicit rate-limit (AUTH-010/API-007; SESS-007 false positive) | Medium |
| Repudiation | Admin/security action without traceability | admin/auth flows | Audit logs written for many actions (`audit_service.py`) | Low; monitoring/immutability unverified |
| Information Disclosure | Access token exfiltration via XSS | frontend sessionStorage | Token stored/read in JS (`auth-context.tsx`, `api.ts`); no CSP seen (`next.config.ts`) | High impact if XSS occurs (FE-004/005) |
| Information Disclosure | Secret/token leakage via logs/config | email console mode, env files | Reset/verify URLs printed when SMTP not configured (AUTH-015/INT-003); startup validator helps prod | Medium (env-dependent) |
| Denial of Service | Auth endpoint abuse / lockout amplification | login/register/reset/MFA | Rate limit exists on some endpoints; no global account+IP policy; refresh unthrottled | Medium |
| Elevation of Privilege | Cross-tenant admin access | admin endpoints | Tenant filters + RBAC checks (`routes_admin.py`) | Low (code evidence) |
| Elevation of Privilege | Tenant admin lockout / governance abuse | admin user status/role assignment | Last-admin guard on role removal but missing on deactivation (RBAC-004); superadmin bypass (RBAC-005) | High (availability/governance) |

### Key attack paths (prioritized)
1. **XSS -> token theft -> account takeover**: attacker injects script in frontend context (vulnerability not confirmed) -> reads `ass_access_token` from sessionStorage (`auth-context.tsx:19-24`) -> calls API as victim using bearer token (`api.ts:23-45`).
2. **Abuse/misconfiguration -> MFA replay window**: Redis unavailable/non-prod fallback (`security_state.py:18-49`) + leaked challenge/JTI handling weakness in deployment -> replay MFA completion within token TTL.
3. **Login abuse / credential stuffing**: IP-based limiter bypass via distributed IPs or non-prod fail-open (`rate_limit.py:56-84`) -> password spraying; lockout offers partial mitigation (`password_service.py:193-218`).
4. **Tenant admin lockout**: authorized tenant admin deactivates last active admin (`routes_admin.py:110-126`) -> tenant loses admin recovery path (RBAC-004).
5. **CSRF/logout abuse / session nuisance**: browser-initiated logout with cookie credentials lacks explicit CSRF/origin validation parity (`routes_auth.py:63-73`) -> forced logout/session disruption (lower impact than account takeover).

### Security controls observed
- Argon2 password hashing, password policy checks, account lockout.
- JWT access tokens (short-lived), hashed opaque refresh tokens, rotation + reuse detection.
- HttpOnly refresh cookie; CSRF token cookie/header + origin checks on refresh; CORS allowlist.
- TOTP MFA, encrypted TOTP secrets, recovery-code hashes, one-time MFA challenge JTI.
- RBAC permission checks and tenant scoping in admin APIs.
- Audit logging for key auth/admin/session actions.
- Security headers middleware, request size limit, trusted-host middleware option, startup config validation.

### Residual risks
- XSS impact remains high because access token is browser-readable (design choice).
- Anti-automation and one-time-state guarantees depend on config/deployment (Redis/prod mode).
- Governance gaps around last-admin/superadmin can cause tenant lockout or weak oversight.
- No evidence of monitoring/SIEM/alerting, dependency scanning, or runtime hardening at edge.

## Mermaid diagrams

### Architecture / data flow
```mermaid
flowchart LR
  U[User Browser] -->|HTTPS| FE[Next.js Frontend]
  FE -->|Bearer access token + JSON| API[FastAPI /v1]
  FE -->|HttpOnly refresh + CSRF cookies| API
  API -->|SQLAlchemy| PG[(PostgreSQL)]
  API -->|rate-limit / MFA jti state| R[(Redis optional)]
  API -->|SMTP or console| MAIL[Email Provider/Logs]
  subgraph TB1[Trust Boundary: Browser]
    U
    FE
  end
  subgraph TB2[Trust Boundary: App/Service]
    API
  end
  subgraph TB3[Trust Boundary: Data Stores]
    PG
    R
  end
```

### Trust boundaries / attack surface
```mermaid
flowchart TB
  A[Internet Attacker] -->|TB1 Public web traffic| FE[Next.js UI]
  A -->|TB2 Direct API calls| API[FastAPI endpoints]
  U[Authenticated user/admin] -->|TB2 Authenticated requests| API
  FE -->|sessionStorage access token| XSS[XSS / malicious script risk]
  XSS -->|Token theft| API
  API -->|TB3 SQL| DB[(PostgreSQL)]
  API -->|TB4 Optional state| REDIS[(Redis)]
  API -->|TB5 reset/verify links| EMAIL[SMTP/Console]
  ADMIN[Tenant Admin] -->|TB6/TB7 admin actions| API
  API -->|Missing last-admin deactivation guard| LOCK[Tenant admin lockout]
```

## Confirmed Facts vs Assumptions
- **Confirmed:** Threats are mapped to concrete code paths and prior finding IDs.
- **Confirmed:** No OAuth/webhooks/file uploads/AI endpoints found in inspected scope.
- **Assumption:** Production deploy enforces HTTPS, secure cookies, secret management, and edge protections not visible in repo.
- **Assumption:** Frontend XSS is possible only if a future/unknown bug exists; current audit did not confirm an XSS sink.

## Unverified Items and Investigation Limitations
- No runtime validation of exploitability (CSRF browser behavior, token theft, rate-limit bypass, MFA replay).
- No infra-level threat review (K8s, WAF, TLS cert management, network ACLs, SIEM).
- No dependency CVE exploitation assessment.

## Recommendations
1. **P0:** Eliminate config-dependent auth-control bypasses (refresh rate limit, MFA one-time fail-closed in non-dev/prod).
2. **P0:** Fix tenant-admin lockout path (deactivation/delete guard) and define superadmin break-glass governance.
3. **P1:** Reduce XSS blast radius (BFF/server-side token custody or strict CSP + hardening) for FE-004/005.
4. **P1:** Add abuse-case tests for STRIDE scenarios (replay, CSRF, cross-tenant, lockout, enumeration).

## Risk Implications
- Highest realistic impact chains: XSS-to-token-theft (if XSS exists) and admin governance lockout.
- Highest likelihood config-driven weakness: rate-limit/MFA-state behavior outside hardened production.

## References and External Sources
- STRIDE model (Microsoft): https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats
- OWASP ASVS 5.0.0 / Top 10 / Cheat Sheets (see Phase 3 report)
- Phase 1-5 reports in `reports/security-audit/`

## Questions / Decisions Requiring Project-Owner Input
- What is the target deployment model (single tenant SaaS, multi-tenant SaaS, internal)?
- Is browser-stored bearer token acceptable given XSS risk profile?
- Are there WAF/rate-limit/monitoring controls at the edge outside this repo?

## Phase Completion Status
COMPLETE — Practical threat model created with STRIDE mapping, attack paths, and Mermaid diagrams based on confirmed evidence.
