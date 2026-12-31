# Error Codes / Responses

The API uses HTTP status codes with JSON error bodies.

## Shape
```json
{"detail":"Human-readable message"}
```
Validation errors (422):
```json
{"detail":"Validation error","errors":[{"loc":["body","field"],"msg":"...","type":"..."}]}
```

## Common statuses
| Status | Meaning | Typical cases |
|---:|---|---|
| 200 | Success | Normal responses |
| 400 | Bad request | Invalid/expired token, bad password, invalid 2FA, bad state |
| 401 | Unauthenticated | Missing/invalid/expired access token, invalid credentials, invalid refresh/challenge |
| 403 | Forbidden | Missing permission, unverified email for protected action, CSRF/origin failure, cross-tenant/superadmin restriction |
| 404 | Not found | User/session/role/tenant not found or not in allowed tenant scope |
| 409 | Conflict | Email already registered (tenant scope) |
| 413 | Payload too large | Body exceeds `MAX_REQUEST_BODY_BYTES` |
| 422 | Validation error | Schema/type/field validation |
| 423 | Locked | Account temporarily locked after failed logins |
| 429 | Rate limited | Login/register/reset/verify/2FA rate limit exceeded |
| 500 | Server error | Unexpected error (generic message; details logged server-side) |

## Security-sensitive generic responses
- Forgot password / resend verification: generic success message to avoid account enumeration.
- Login failure: generic `Invalid credentials`.
- Some not-found cases return 404 to avoid leaking cross-tenant existence.

## Operational errors
- `500 TOTP encryption key misconfigured` indicates missing/invalid server TOTP key (deployment issue).
- `401 Session revoked or expired` / `Token revoked` require re-authentication.
