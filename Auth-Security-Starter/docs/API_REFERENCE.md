# API Reference

Base URL: `http://localhost:8000/api/v1` (configurable via `API_V1_PREFIX`)
Auth: `Authorization: Bearer <access_token>` for protected endpoints.
Refresh/logout CSRF: send `X-CSRF-Token` header matching `ass_csrf` cookie (set by login/refresh) and include cookies (`credentials: include`).

## System
### `GET /health` (no prefix)
Response `200`: `{"status":"ok"}`

### `GET /api/v1/config`
Response `200`:
```json
{"app_name":"Athe Auth & Security","app_env":"development","password_min_length":12,"tenant_mode":"disabled","mfa_available":true,"oauth_providers":[],"access_token_expire_minutes":15,"max_request_body_bytes":65536}
```

## Auth (`/api/v1/auth`)
### `POST /auth/register`
Body:
```json
{"email":"user@example.com","password":"StrongPass123!","full_name":"User","tenant_name":"Acme (optional, TENANT_MODE=enabled)"}
```
Response `200`:
```json
{"user":{"id":"...","email":"user@example.com","full_name":"User","is_active":true,"is_email_verified":false,"is_superadmin":false,"totp_enabled":false,"tenant_id":"...","roles":[{"id":"...","name":"user","description":"..."}],"permissions":[],"created_at":"...","last_login_at":null},"email_verification_required":true}
```
Errors: `400` weak password, `409` email conflict.

### `POST /auth/verify-email`
Body: `{"token":"<raw email token>"}`
Response `200`: `{"message":"Email verified"}`

### `POST /auth/resend-verification`
Body: `{"email":"user@example.com","tenant_id":"optional when TENANT_MODE=enabled"}`
Response `200`: generic message (no account enumeration).

### `POST /auth/login`
Body: `{"email":"user@example.com","password":"StrongPass123!","tenant_id":"required only in TENANT_MODE=enabled when ambiguous"}`
Response `200` (no MFA):
```json
{"access_token":"<jwt>","token_type":"bearer","expires_in":900,"user":{...},"mfa_required":false,"mfa_challenge_token":null}
```
Response `200` (MFA required): `{"access_token":"","token_type":"bearer","expires_in":0,"user":{...},"mfa_required":true,"mfa_challenge_token":"<jwt>"}`
Side effects: sets `ass_refresh` (HttpOnly) and `ass_csrf` cookies.
Errors: `401` invalid credentials, `403` email verification required, `423` locked.

### `POST /auth/2fa/verify`
Body: `{"challenge_token":"<mfa_challenge_token>","code":"123456 or recovery-code"}`
Response `200`: same token shape as successful login. Sets refresh/CSRF cookies.

### `POST /auth/refresh` (CSRF + cookie)
Headers: `X-CSRF-Token: <ass_csrf cookie value>`. Cookies: `ass_refresh`, `ass_csrf`.
Response `200`: `{"access_token":"<jwt>","token_type":"bearer","expires_in":900}`
Errors: `401` missing/invalid/reused/expired/revoked; reuse detection revokes session family.

### `POST /auth/logout` / `POST /auth/logout-all` (CSRF + cookie)
Response `200`: `{"message":"Logged out"}` / `{"message":"Logged out from all devices"}`. Clears cookies.

### `POST /auth/forgot-password`
Body: `{"email":"user@example.com","tenant_id":"optional"}`. Response `200` generic.

### `POST /auth/reset-password`
Body: `{"token":"<raw reset token>","new_password":"StrongPass123!"}`. Response `200`: `{"message":"Password reset successful"}`

### `GET /auth/me` (Bearer)
Response `200`: user object with roles/permissions.

### `POST /auth/change-password` (Bearer, verified)
Body: `{"current_password":"...","new_password":"..."}`. Response `200`: message; sessions/tokens revoked.

### `GET /auth/csrf`
Response `200`: `{"csrf_cookie_name":"ass_csrf","header_name":"X-CSRF-Token"}`

## Security (`/api/v1/security`, Bearer + verified)
### `GET /security/sessions`
Response: `{"items":[{"id":"...","created_at":"...","last_seen_at":"...","expires_at":"...","revoked_at":null,"revoked_reason":null,"ip_address":"...","user_agent":"...","device_label":"","is_current":true,"is_active":true}]}`

### `POST /security/sessions/{session_id}/revoke`
Response `200`: `{"message":"Session revoked"}` (owner-only).

### `POST /security/sessions/revoke-all?except_current=true|false`
Response `200`: `{"message":"Revoked N sessions"}`

### `GET /security/events?limit=50&offset=0`
Returns current user's audit/security events (paged).

### `POST /security/2fa/setup`
Response `200`: `{"secret":"BASE32","otpauth_uri":"otpauth://...","qr_code_data_url":"data:image/svg+xml;base64,..."}`

### `POST /security/2fa/confirm`
Body: `{"code":"123456"}`. Response `200`: `{"recovery_codes":["ABCDE-FGHIJ", ...]}`

### `POST /security/2fa/disable`
Body: `{"password":"...","code":"123456 or recovery code"}`. Response `200`: message.

### `POST /security/2fa/recovery-codes/regenerate`
Response `200`: `{"recovery_codes":[...]}`

## Admin (`/api/v1/admin`, Bearer + verified + RBAC)
Permissions: `users:read|write`, `roles:read|write`, `sessions:read|revoke`, `audit:read`.

### Users/sessions
- `GET /admin/stats?tenant_id=` (superadmin may scope) — totals.
- `GET /admin/users?tenant_id=&email=&is_active=&limit=&offset=` — paged users.
- `PATCH /admin/users/{user_id}/status` body `{"is_active":false}`.
- `GET /admin/users/{user_id}/sessions` — list user sessions.
- `POST /admin/sessions/{session_id}/revoke` — revoke session.
- `POST /admin/users/{user_id}/sessions/revoke-all`.

### Roles/permissions
- `GET /admin/roles?tenant_id=`, `GET /admin/permissions?tenant_id=`.
- `POST /admin/roles` body `{"name":"auditor","description":"...","permissions":["users:read"]}`.
- `PUT /admin/roles/{role_id}` body `{"name?","description?","permissions?":[]}` (system role name/permissions immutable).
- `DELETE /admin/roles/{role_id}` (blocked for system/assigned).
- `POST /admin/users/{user_id}/roles` body `{"role_id":"..."}`.
- `DELETE /admin/users/{user_id}/roles/{role_id}` (last active admin protected).

### Audit
- `GET /admin/audit-logs?tenant_id=&action=&limit=&offset=`.

### Tenants (Phase 6)
- `GET /admin/tenants?limit=&offset=` (superadmin: all; tenant admin: own only).
- `POST /admin/tenants` (superadmin) body `{"name":"Acme","slug":"acme","settings_json":{}}`.
- `GET /admin/tenants/{tenant_id}`.
- `PATCH /admin/tenants/{tenant_id}` body `{"name?","is_active?":bool(superadmin),"settings_json?":{}}`.

## Common error shape
```json
{"detail":"..."}
```
Validation: `{"detail":"Validation error","errors":[{"loc":["body","email"],"msg":"..."}]}` (422).
