# Multi-Tenancy & Commercial Architecture (Phase 6)

Date: 2026-12-31
Status: **Supported as an optional, backend-enforced tenant-isolation mode** (`TENANT_MODE=enabled`). Default remains single-tenant (`TENANT_MODE=disabled`) for simple self-hosted deployments.

## What is implemented

### Data model (tenant-scoped)
- `Tenant` model/table: `id`, `name`, unique `slug`, `is_active`, `settings_json`, timestamps (`backend/app/models/auth.py`, migration `0001_initial` + `0002_tenant_settings`).
- Tenant-scoped core entities: users, roles, permissions, role/user assignments, sessions, email verification/reset tokens, recovery codes, audit logs, login attempts carry `tenant_id` and tenant FKs/constraints.
- Uniqueness is tenant-local where required (e.g. user email per tenant, role name per tenant, permission code per tenant).

### Tenant resolution / auth
- `TENANT_MODE=disabled` (default): requests resolve to the default tenant; registration creates/uses default tenant; login does not require tenant selection.
- `TENANT_MODE=enabled`: registration creates a tenant (name/slug derived or provided) and bootstraps default RBAC for that tenant; login requires `tenant_id` when the email exists in multiple tenants (or resolves the single match).
- Access tokens include `tenant_id`; refresh/session validation binds session to user tenant; CSRF/origin checks remain enforced for cookie refresh.

### Backend enforcement (no superficial isolation)
- Admin scoping helpers (`backend/app/api/routes_admin.py`): `_scope`, `_allows_tenant`, `_scoped_where` enforce tenant boundaries.
- Non-superadmin admins can only read/manage resources within their own tenant; cross-tenant object access returns 404/403 as appropriate.
- Tenant-scoped admin queries for users, sessions, roles, permissions, audit logs, and stats all filter by tenant.
- Role/permission/session/user mutations verify tenant ownership before acting.
- Session revocation, RBAC lookups, and token issuance use tenant_id.

### Tenant administration API (superadmin-gated for cross-tenant management)
- `GET /api/v1/admin/tenants` — list tenants (superadmin: all; tenant admin: own tenant only).
- `POST /api/v1/admin/tenants` — create tenant (superadmin only). Bootstraps default RBAC.
- `GET /api/v1/admin/tenants/{tenant_id}` — tenant details/settings (scoped).
- `PATCH /api/v1/admin/tenants/{tenant_id}` — update name/settings; `is_active` change superadmin-only.

### Tenant settings
- `settings_json` stored per tenant for commercial/configurable per-tenant options (plan/flags/limits metadata). No secrets stored.

## What is NOT claimed
- No full organization membership invite flow / multi-tenant end-user org switcher UI (tenant admin is via API; frontend is single-tenant oriented).
- No per-tenant billing, custom domains, or SSO/SAML/OIDC federation.
- No tenant-specific SMTP/branding runtime override beyond stored settings_json.
- No claim of penetration-tested tenant isolation; automated tests cover key isolation cases.

## Security / isolation tests
- `tests/test_security_admin.py::test_cross_tenant_isolation` — admin in tenant A cannot list or mutate tenant B users.
- `tests/test_security_admin.py::test_tenant_admin_isolation_and_management` — superadmin can create/update tenants; non-superadmin sees only own tenant, cannot read other tenant, cannot create tenants.
- Existing auth/RBAC/session tests pass after tenant-settings migration/model updates (`16 passed`).

## Integration method for external applications (keeps platform independent)
Use Athe Auth & Security as a standalone identity service:
1. Deploy the backend + DB + Redis; configure env/secrets and CORS for the consuming app origin.
2. Consuming app calls `/api/v1/auth/*` for registration/login/refresh/logout/2FA; stores access token in memory and relies on httpOnly refresh cookie + CSRF header flow.
3. Consuming app calls `/api/v1/auth/me` (or validates JWTs using the shared secret/issuer rules configured for the platform) for identity and RBAC claims.
4. Protect consuming-app APIs by verifying Athe-issued JWT access tokens (signature, exp, `type=access`, `sid`/`ver` semantics as applicable) or by proxying identity checks to Athe.
5. For multi-tenant SaaS, pass/resolve `tenant_id` at login/registration as configured and enforce tenant_id from trusted token claims in the consuming app.
6. Use admin/RBAC endpoints to manage roles/permissions/sessions/audit per tenant.

The core product does not embed customer-application domain models; integration is via HTTP API/JWT contract.
