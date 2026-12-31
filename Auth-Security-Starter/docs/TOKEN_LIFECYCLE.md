# Token Lifecycle

## Access token (JWT, Bearer)
- Type: `access` (HS256, `SECRET_KEY`).
- Claims: `sub` (user id), `sid` (session id), `tenant_id`, `roles`, `permissions`, `ver` (user token_version), `iat`, `exp`.
- TTL: `ACCESS_TOKEN_EXPIRE_MINUTES` (default 15, max 60).
- Storage: client memory only (not localStorage). Sent as `Authorization: Bearer`.
- Validation: signature/exp, type, user active, token_version match, session exists/not revoked/not expired, tenant match.

## Refresh token (opaque, cookie)
- Random URL-safe token (not JWT), stored server-side as SHA-256 hash in `sessions.refresh_token_hash`.
- Delivered as HttpOnly cookie (`ass_refresh`, path `/api/v1/auth`, SameSite configurable, Secure in production).
- TTL: `REFRESH_TOKEN_EXPIRE_DAYS` (default 30). Rotation extends session by configured TTL on refresh.
- Rotation: on refresh, presented hash must equal current hash; server stores previous hash, issues new hash.
- Reuse detection: presenting previous hash (or replayed invalid token with known previous) triggers revocation/audit; active compromised session family is revoked.
- Revocation: logout revokes current session; logout-all/password change/reset/admin disable revoke sessions; `token_version` bump invalidates access tokens.

## CSRF token (cookie + header)
- `ass_csrf` cookie (non-HttpOnly, readable by SPA) contains derived value from refresh token.
- Required on refresh/logout/logout-all as `X-CSRF-Token` header; server also validates Origin against CORS allowlist.

## MFA challenge token (JWT)
- Type: `mfa_challenge`, short TTL (`MFA_CHALLENGE_EXPIRE_MINUTES`, default 5), contains `sub`, `tenant_id`, `jti`.
- One-time use enforced via security state (`mfa:challenge:{jti}`); cannot be used as access token.

## Email verification / password reset tokens
- Random opaque tokens, emailed as raw value; only SHA-256 hash stored in DB.
- Single-use (`used_at`) and expiring (`EMAIL_VERIFICATION_TOKEN_EXPIRE_MINUTES`, `PASSWORD_RESET_TOKEN_EXPIRE_MINUTES`).

## Recovery codes
- Generated on 2FA confirm/regenerate (10 codes). Only hashes stored; shown once. Single-use.
