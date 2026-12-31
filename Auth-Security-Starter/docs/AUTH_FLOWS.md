# Authentication Flows

## 1) Registration + Email Verification
1. Client `POST /api/v1/auth/register` with email/password/full_name (+tenant_name when TENANT_MODE=enabled).
2. Server validates password policy, creates tenant (enabled mode) or uses default, creates inactive-unverified user, assigns `user` role, creates hashed verification token, sends verification link.
3. Client opens link / submits token to `POST /api/v1/auth/verify-email`.
4. Server validates token hash + expiry + unused, marks email verified, audits.

## 2) Login (no MFA)
1. Client `POST /api/v1/auth/login` (tenant_id only when enabled/ambiguous).
2. Server rate-limits, resolves tenant, checks lockout, verifies Argon2 password, checks active+verified.
3. Server creates session (hashed refresh token), issues access JWT (sub,sid,tenant_id,roles,permissions,ver,exp), sets `ass_refresh` HttpOnly cookie + `ass_csrf` cookie.
4. Client stores access token in memory; uses Bearer for API calls.

## 3) Login with MFA
1. Password step succeeds but `totp_enabled=true` -> server returns `mfa_required=true` + short-lived `mfa_challenge_token` (no refresh cookie).
2. Client submits `POST /api/v1/auth/2fa/verify` with challenge token + TOTP code or recovery code.
3. Server validates challenge JWT type/jti (one-time), verifies TOTP/recovery code, creates session, issues tokens/cookies.

## 4) Refresh Rotation
1. Client calls `POST /api/v1/auth/refresh` with cookies and `X-CSRF-Token` header.
2. Server validates CSRF+Origin, hashes presented refresh token, finds session.
3. If token matches current hash: rotates to new refresh hash, stores previous hash, updates last_seen/expires, issues new access token.
4. If token matches previous hash or unknown-but-reused: revokes sessions / detects reuse, audits, returns 401.
5. Client replaces in-memory access token.

## 5) Logout
- `POST /auth/logout`: CSRF+cookie required; revokes current session, clears cookies.
- `POST /auth/logout-all`: revokes all user sessions, clears cookies.

## 6) Password Reset
1. `POST /auth/forgot-password` always returns generic response.
2. If account exists/active/verified, server stores hashed reset token (expiry) and emails link.
3. `POST /auth/reset-password` validates token+expiry+unused, enforces password policy, updates hash, increments `token_version`, clears lockout counters, revokes all sessions.

## 7) Change Password (authenticated)
1. `POST /auth/change-password` with current/new password.
2. Server verifies current password + policy, updates hash, increments token_version, revokes all sessions. Client must re-login.

## 8) 2FA Enrollment
1. `POST /security/2fa/setup` -> server generates TOTP secret, encrypts at rest, returns secret/otpauth URI/QR.
2. User scans in authenticator app.
3. `POST /security/2fa/confirm` with code -> enables TOTP, generates recovery codes (hashed at rest), returns codes once.
4. Disable requires password + current 2FA code/recovery code.

## 9) Session Management
- `GET /security/sessions` lists sessions with `is_current`/`is_active`.
- Revoke one or revoke all except current. Admins can revoke by user/session under RBAC + tenant scope.
