# Configuration Reference

Source: `backend/app/core/config.py` (`.env`). Production startup validates critical settings.

## Core
| Variable | Default | Notes |
|---|---|---|
| `APP_NAME` | Athe Auth & Security | Display name |
| `APP_ENV` | development | `development|test|production` |
| `DEBUG` | false | Keep false in production |
| `API_V1_PREFIX` | /api/v1 | API prefix |
| `SECRET_KEY` | (required) | JWT signing key; min 32 chars; must be unique in prod |
| `JWT_ALGORITHM` | HS256 | Access/challenge JWT alg |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | 15 | 1-60 |
| `REFRESH_TOKEN_EXPIRE_DAYS` | 30 | 1-365 |
| `PASSWORD_RESET_TOKEN_EXPIRE_MINUTES` | 30 | 1-120 |
| `EMAIL_VERIFICATION_TOKEN_EXPIRE_MINUTES` | 60 | 1-1440 |
| `MFA_CHALLENGE_EXPIRE_MINUTES` | 5 | 1-15 |

## Cookies / CORS / Hosts
| Variable | Default | Notes |
|---|---|---|
| `REFRESH_TOKEN_COOKIE_NAME` | ass_refresh | HttpOnly refresh cookie |
| `REFRESH_TOKEN_COOKIE_PATH` | /api/v1/auth | Cookie path |
| `REFRESH_TOKEN_COOKIE_SECURE` | false | Must be true in prod |
| `REFRESH_TOKEN_COOKIE_SAMESITE` | lax | `lax|strict|none` |
| `CSRF_COOKIE_NAME` | ass_csrf | CSRF cookie for refresh/logout |
| `CORS_ORIGINS` | http://localhost:3000 | Comma-separated; no `*` in prod |
| `FRONTEND_BASE_URL` | http://localhost:3000 | Used in email links |
| `TRUSTED_HOSTS` | localhost,127.0.0.1,testserver | TrustedHostMiddleware |

## Data / Security
| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | sqlite+pysqlite:///./auth_starter.db | PostgreSQL required in prod |
| `REDIS_URL` | redis://localhost:6379/0 | Needed for shared rate limit/replay protections |
| `RATE_LIMIT_ENABLED` | true | |
| `RATE_LIMIT_FAIL_CLOSED_IN_PRODUCTION` | true | Fail closed when Redis unavailable in prod |
| `TOTP_ENCRYPTION_KEY` | empty | Required in prod; 64-hex 32-byte key |
| `TOTP_ISSUER_NAME` | AtheAuthSecurity | Authenticator label |
| `MAX_REQUEST_BODY_BYTES` | 65536 | Request size limit |

## Email
| Variable | Default | Notes |
|---|---|---|
| `EMAIL_MODE` | console | `smtp|console|disabled`; console forbidden in prod |
| `SMTP_HOST` / `SMTP_PORT` | /587 | SMTP server |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | empty | Optional auth |
| `SMTP_FROM_EMAIL` | no-reply@example.com | From address |
| `SMTP_USE_TLS` | true | STARTTLS |

## Multi-tenancy / bootstrap
| Variable | Default | Notes |
|---|---|---|
| `TENANT_MODE` | disabled | `disabled|enabled` |
| `BOOTSTRAP_ADMIN_EMAIL` | empty | Used by create_admin script |
| `BOOTSTRAP_ADMIN_PASSWORD` | empty | Used by create_admin script |

## Password / lockout / rate limits
| Variable | Default |
|---|---:|
| `PASSWORD_MIN_LENGTH` | 12 |
| `ACCOUNT_LOCKOUT_THRESHOLD` | 10 |
| `ACCOUNT_LOCKOUT_MINUTES` | 15 |
| `LOGIN_RATE_LIMIT_PER_MINUTE` | 10 |
| `REGISTER_RATE_LIMIT_PER_MINUTE` | 10 |
| `PASSWORD_RESET_RATE_LIMIT_PER_MINUTE` | 5 |
| `VERIFY_EMAIL_RATE_LIMIT_PER_MINUTE` | 10 |
| `MFA_RATE_LIMIT_PER_MINUTE` | 10 |

## Production checklist
- Set strong unique `SECRET_KEY` and `TOTP_ENCRYPTION_KEY`.
- Use PostgreSQL + Redis.
- Set `REFRESH_TOKEN_COOKIE_SECURE=true`, HTTPS, explicit CORS/TRUSTED_HOSTS.
- Set `EMAIL_MODE=smtp` and valid SMTP settings.
- Run `alembic upgrade head` before serving traffic.
