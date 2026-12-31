# MFA (TOTP)

## Overview
- TOTP-based 2FA (RFC 6238) via `pyotp`, compatible with Google Authenticator/Microsoft Authenticator/Authy.
- Secret generated per user, encrypted at rest (`TOTP_ENCRYPTION_KEY`, Fernet/AES-GCM based helper), never stored plaintext.
- Recovery codes: 10 one-time codes, SHA-256 hashed at rest, shown only on confirm/regenerate.

## Endpoints
- `POST /api/v1/security/2fa/setup` (Bearer, verified): returns `secret`, `otpauth_uri`, `qr_code_data_url` (SVG data URL). Rate limited.
- `POST /api/v1/security/2fa/confirm` body `{"code":"123456"}`: verifies code, enables 2FA, stores recovery code hashes, returns recovery codes once.
- `POST /api/v1/security/2fa/disable` body `{"password":"...","code":"123456|recovery"}`: requires password and valid TOTP/recovery code.
- `POST /api/v1/security/2fa/recovery-codes/regenerate`: requires enabled 2FA, replaces codes, returns new codes once.
- Login flow: `/auth/login` returns MFA challenge; `/auth/2fa/verify` accepts TOTP or recovery code.

## Operational notes
- Set a strong `TOTP_ENCRYPTION_KEY` (32-byte hex) in production; changing it invalidates stored encrypted secrets.
- MFA challenge tokens are short-lived and one-time.
- Rate limits apply to login/mfa verify/setup/confirm/disable/regenerate.
- Disabling 2FA deletes stored encrypted secret and recovery code hashes.

## Example
```bash
# setup
curl -X POST http://localhost:8000/api/v1/security/2fa/setup -H "Authorization: Bearer $TOKEN"
# confirm
curl -X POST http://localhost:8000/api/v1/security/2fa/confirm -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"code":"123456"}'
```
