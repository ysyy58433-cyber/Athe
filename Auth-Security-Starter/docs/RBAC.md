# RBAC

## Model
- **Permission**: `code` + description, tenant-scoped (e.g. `users:read`).
- **Role**: named set of permissions, tenant-scoped. System roles: `admin`, `user`.
- **UserRole**: assigns role to user within tenant.
- **Enforcement**: backend dependency `require_permissions(*codes)` checks authenticated verified user permissions; superadmin bypasses role lookup.

## Default permissions
| Code | Meaning |
|---|---|
| `users:read` | View users/stats/tenant info |
| `users:write` | Activate/deactivate users |
| `roles:read` | View roles/permissions |
| `roles:write` | Create/update/delete/assign roles; tenant admin operations |
| `sessions:read` | View sessions |
| `sessions:revoke` | Revoke sessions |
| `audit:read` | View audit logs |
| `security:manage` | Reserved for security settings |

## Default roles
- `admin`: all default permissions.
- `user`: no admin permissions.

## Rules
- Tenant isolation: roles/permissions/assignments are tenant-scoped; admin endpoints reject cross-tenant access.
- System roles (`admin`, `user`) cannot be renamed or have permissions changed; cannot be deleted.
- Role with assigned users cannot be deleted.
- Last active admin in a tenant cannot be removed from `admin` role.
- Self-deactivation is blocked.
- Frontend hides admin UI based on permissions, but backend remains authoritative.

## Managing RBAC
Use admin endpoints (Bearer token with `roles:*` permissions):
```bash
# list permissions
curl -H "Authorization: Bearer $TOKEN" http://localhost:8000/api/v1/admin/permissions

# create role
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"auditor","description":"Read only","permissions":["users:read","audit:read"]}' \
  http://localhost:8000/api/v1/admin/roles

# assign role
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"role_id":"<role-id>"}' http://localhost:8000/api/v1/admin/users/<user-id>/roles
```
