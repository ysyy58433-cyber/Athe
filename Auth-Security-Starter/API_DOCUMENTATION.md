# API Documentation

## Interactive docs (non-production)
- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

Production disables interactive docs by default (`APP_ENV=production`).

## Static reference
- Full endpoint reference: `docs/API_REFERENCE.md`
- Auth flows: `docs/AUTH_FLOWS.md`
- Token lifecycle: `docs/TOKEN_LIFECYCLE.md`
- RBAC: `docs/RBAC.md`
- MFA: `docs/MFA.md`
- Errors: `docs/ERROR_CODES.md`
- Config: `docs/CONFIGURATION.md`
- Integration examples: `docs/INTEGRATION_EXAMPLES.md`, `examples/python/example.py`, `examples/typescript/example.ts`

## Auth model summary
- Protected endpoints: `Authorization: Bearer <access_token>`
- Refresh/logout: HttpOnly `ass_refresh` cookie + `ass_csrf` cookie/header + Origin validation.
- Tenant mode: pass `tenant_id` on login when required (`TENANT_MODE=enabled`).
