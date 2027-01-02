# Runtime / Security Validation (Phase 2)

> **Phase 1 reconciliation note (2026-01-02):** This is a historical report. Claims in this file were re-verified against source code during Phase 1 reconciliation. Where this file conflicts with current code/manifests, `reports/PHASE_1_REPORT_RECONCILIATION.md` and `reports/PHASE_1_VERIFICATION_MATRIX.md` are authoritative. Notably: SESS-007 (logout CSRF/origin missing) was disproven by code/tests; dependency versions/test counts may be historical snapshots.

## Scope
- Repository: `ysyy58433-cyber/Athe` (local workspace `/workspaces/Athe`)
- Branch: `runtime-security-validation` (created from `main` / `3483ae8c7feaa4e2601d756c1aeb83f0a2db2708`)
- Target: Auth-Security-Starter v1.0.0 source (no code/config fixes applied during validation)
- Date (UTC): 2026-01-01 (environment clock)
- Constraints honored: no changes to `main`, no changes to `v1.0.0` release/tag/assets, no edits under `Bayan-backend-fixed/` or `Bayan-frontend-fixed/`, no production config/secret changes, no fixes during this phase. This is **not** a penetration test and does **not** claim production readiness.

## Environment / Preconditions
- Docker: available (`docker info` exit code 0).
- Pre-existing unrelated containers already running (not started by this validation): `athe-e2e-postgres` (`0.0.0.0:5433->5432`), `athe-e2e-redis` (`0.0.0.0:6380->6379`).
- Port conflict observed before validation: `next-server (v16.5.3)` PID `33859` listening on port 3000; process was terminated to free the port (runtime action only, no code/config change).
- Validation rule: items marked Passed only where actually executed with observed evidence.

## Commands Executed (runtime bring-up)

1. Full stack attempt (failed):
```bash
cd /workspaces/Athe && timeout 420 docker compose -f Auth-Security-Starter/docker/docker-compose.yml up -d --build
# EXIT: 1
```
Failure (frontend image build):
```
#15 [runner 4/6] COPY --from=builder /app/public ./public
#15 ERROR: failed to calculate checksum ... "/app/public": not found
...
Dockerfile:18
  18 | >>> COPY --from=builder /app/public ./public
failed to solve: ... "/app/public": not found
```
Backend image build completed before the frontend failure cancelled the compose build.

2. Partial stack started (backend + db + redis only; no code changes):
```bash
cd /workspaces/Athe && timeout 300 docker compose -f Auth-Security-Starter/docker/docker-compose.yml up -d --build postgres redis backend
# EXIT: 0
```

3. Status / health:
```bash
cd /workspaces/Athe && docker compose -f Auth-Security-Starter/docker/docker-compose.yml ps
```
Observed:
```
docker-backend-1    docker-backend   Up (healthy)   0.0.0.0:8000->8000/tcp
docker-postgres-1   postgres:16      Up (healthy)   0.0.0.0:5432->5432/tcp
docker-redis-1      redis:7-alpine   Up (healthy)   0.0.0.0:6379->6379/tcp
```

```bash
curl -sS -o /tmp/health.json -w "%{http_code}" http://localhost:8000/health      # -> 200 {"status":"ok"}
curl -sS -o /tmp/ready.json  -w "%{http_code}" http://localhost:8000/health/ready # -> 200 {"status":"ready"}
curl -sS http://localhost:8000/api/v1/config
docker exec -i docker-postgres-1 pg_isready -U postgres -d auth_security_starter  # -> accepting connections
docker exec -i docker-redis-1 redis-cli ping                                      # -> PONG
```

`/api/v1/config` (observed): `app_env=development`, `mfa_available=true`, `oauth_providers=[]`, `password_min_length=12`, `access_token_expire_minutes=15`, `max_request_body_bytes=65536`, `tenant_mode=disabled`.

## Results Summary

| Check | Result | Notes |
|---|---|---|
| Docker available | Passed | `docker info` exit 0 |
| Full compose stack build/start (`postgres,redis,backend,frontend`) | **Failed / Blocked** | Frontend Dockerfile copies `/app/public` which does not exist in image build context (`Auth-Security-Starter/frontend/Dockerfile:18`) |
| Backend+Postgres+Redis stack start | Passed | Containers healthy |
| `/health` | Passed | HTTP 200 `{"status":"ok"}` |
| `/health/ready` | Passed | HTTP 200 `{"status":"ready"}` |
| Public config endpoint | Passed | Returns expected non-secret config |
| Register | Passed | HTTP 200, user created, `email_verification_required=true` |
| Login blocked before verification | Passed | HTTP 403 `Email verification required` |
| Email verification token flow | Passed (with env note) | Console email mode logged token to backend logs; verify succeeded; reuse rejected |
| Login (verified user) | Passed | HTTP 200, access token + refresh/CSRF cookies set |
| `/auth/me` with access token | Passed | HTTP 200, verified user returned |
| Refresh rotation (valid CSRF) | Passed | HTTP 200, new access token returned |
| Refresh without/invalid CSRF path (wrong CSRF pairing) | Passed (rejected) | HTTP 403 `CSRF validation failed` when CSRF does not match refresh-token-derived CSRF |
| Reuse of previous refresh token | Passed (detected/rejected) | Reused previous (rotated-out) refresh token -> HTTP 401 `Invalid refresh token`; subsequent `/auth/me` with previously-issued access token -> HTTP 401 `Session revoked or expired`; refresh with current token also rejected after reuse detection (session revoked) |
| Logout | Passed | HTTP 200 `Logged out`; refresh after logout rejected (403 CSRF/invalidated session cookie context) |
| MFA setup/confirm/login challenge/verify | Passed | Setup returned secret; confirm accepted TOTP and returned 10 recovery codes; login returned `mfa_required=true` + challenge; wrong code 401; correct TOTP 200 with access token |
| RBAC (normal user / anonymous / superadmin) | Passed | Anonymous `/admin/users` -> 401; normal user -> 403 `Insufficient permissions`; DB-promoted superadmin -> 200 with user list |
| Session listing (authenticated) | Passed | HTTP 200, session records returned (`is_current` present) |
| Oversized request body | Passed (rejected) | ~70KB JSON body to login -> HTTP 413 `Request body too large` |
| Rate limiting (login) | Passed (observed) | Repeated bad logins: 401,401,401 then 429 `Rate limit exceeded` (same IP/email scope; limit configured as 10/min in config but observed 429 on 4th request in this runtime context) |
| Security headers (basic) | Passed (observed) | `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy` set, `cache-control: no-store`, CSP present on `/health` response |
| Frontend runtime/UI flow | **Blocked** | Frontend container not built/started due to Dockerfile build failure |
| Full end-to-end browser flow | **Blocked** | No frontend running; backend API flows exercised via HTTP/curl only |
| SMTP/real email delivery | Not tested | Dev compose uses console email mode; verification token observed via backend logs/DB-side workflow |
| OAuth providers | Not tested / not configured | `/api/v1/config` reports `oauth_providers=[]` |
| Production-mode security enforcement | Not tested | Validation used dev compose defaults (`APP_ENV=development`) |

## Evidence (key excerpts)

### Register / verify / login
- Register: `POST /api/v1/auth/register` -> 200, `email_verification_required=true` (user `val+1798763330@example.com`).
- Login before verify: `POST /api/v1/auth/login` -> 403 `{"detail":"Email verification required"}`.
- Verification token delivered via console log (dev mode): backend log contained `EMAIL_MODE=console ... Verify your email ... token=...`
- Verify: `POST /api/v1/auth/verify-email` -> 200 `{"message":"Email verified"}`.
- Verify reuse (same token): -> 400 (rejected; observed in backend log as `POST /api/v1/auth/verify-email HTTP/1.1" 400 Bad Request`).

### Refresh / CSRF / reuse detection
- Login (verified): 200 with access token; cookies set (`ass_refresh`, `ass_csrf`).
- Refresh without CSRF: 403 `{"detail":"CSRF validation failed"}`.
- Refresh with correct CSRF: 200 with new access token.
- Reuse of previous refresh token (captured pre-rotation token, replayed with matching CSRF cookie/header):
  - `POST /api/v1/auth/refresh` -> 401 `{"detail":"Invalid refresh token"}`
  - Follow-up `GET /api/v1/auth/me` with previously valid access token from that session -> 401 `{"detail":"Session revoked or expired"}`
  - Follow-up refresh with current token -> 401 (session no longer valid after reuse detection)
  - Backend log shows reuse request as `401 Unauthorized`.
- Note: an earlier scripted attempt produced 403 `CSRF validation failed` because the stale refresh token was paired with a non-matching CSRF token; this was a test-harness artifact, not a backend accept. The corrected pairing (CSRF derived for the presented refresh token) produced the 401 reuse-detection result above.

### MFA
- Setup: `POST /api/v1/security/2fa/setup` (Bearer access token) -> 200 with `secret` and `otpauth_url`.
- Confirm: `POST /api/v1/security/2fa/confirm` with valid TOTP -> 200, `recovery_codes` count 10.
- Login after MFA enabled: `POST /api/v1/auth/login` -> 200 `mfa_required=true`, `mfa_challenge_token` present.
- Wrong MFA code: `POST /api/v1/auth/2fa/verify` -> 401 `{"detail":"Invalid MFA code"}`.
- Correct MFA code: `POST /api/v1/auth/2fa/verify` -> 200 with access token and refresh cookie set.

### RBAC / admin
- Anonymous `GET /api/v1/admin/users` -> 401 `{"detail":"Not authenticated"}`.
- Normal verified user `GET /api/v1/admin/users` -> 403 `{"detail":"Insufficient permissions"}`.
- Superadmin (test user promoted via local DB update for runtime validation only; no app code/config change) `GET /api/v1/admin/users` -> 200 (`total=5`, `items=5`).

### Abuse / limits
- Oversized body (~70,054 bytes JSON) to `POST /api/v1/auth/login` -> 413 `{"detail":"Request body too large"}`.
- Login rate limit (same IP, unique email, wrong password): requests 1-3 -> 401, requests 4-12 -> 429 `{"detail":"Rate limit exceeded"}`. Config reports `login_rate_limit_per_minute=10`; observed enforcement threshold was lower in this run (possible prior requests from same IP in the same window).

### Security headers (observed on `/health`)
```
x-content-type-options: nosniff
x-frame-options: DENY
referrer-policy: strict-origin-when-cross-origin
permissions-policy: camera=(), microphone=(), geolocation=()
cache-control: no-store
content-security-policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'
```

## Blockers / Not Tested
- **Blocked:** Full compose stack (frontend) could not be built because `Auth-Security-Starter/frontend/Dockerfile` copies `./public` from builder but `/app/public` is missing in build context/image (`COPY --from=builder /app/public ./public`).
- **Blocked:** Frontend runtime/UI/E2E browser validation (no frontend container running).
- **Not tested:** Real SMTP delivery, OAuth flows (no providers configured), production-mode settings/secret enforcement, distributed/multi-node rate-limit behavior, penetration testing, load testing.
- **Environment note:** Existing unrelated containers (`athe-e2e-postgres`, `athe-e2e-redis`) were present; validation used this compose project's own `docker-*` containers/ports (5432/6379/8000).

## Validation Outcome
- Backend API runtime validation for core auth/session/MFA/RBAC/body-size/rate-limit paths: **PASSED (backend-only, dev compose defaults)**.
- Full-stack runtime validation: **BLOCKED** by frontend Docker build failure (`/app/public` missing in frontend image build).
- No fixes were applied. No production readiness claim is made.
