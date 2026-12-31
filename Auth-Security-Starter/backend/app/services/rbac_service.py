from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models.auth import Permission, Role, RolePermission, User, UserRole

DEFAULT_PERMISSIONS = [
    ("users:read", "View users"),
    ("users:write", "Create/update users"),
    ("roles:read", "View roles and permissions"),
    ("roles:write", "Manage roles and permissions"),
    ("sessions:read", "View sessions"),
    ("sessions:revoke", "Revoke sessions"),
    ("audit:read", "View audit logs"),
    ("security:manage", "Manage security settings"),
]

DEFAULT_ROLES = {
    "admin": [p[0] for p in DEFAULT_PERMISSIONS],
    "user": [],
}


def ensure_default_rbac(db: Session, *, tenant_id: str) -> None:
    existing_perms = {p.code for p in db.scalars(select(Permission).where(Permission.tenant_id == tenant_id)).all()}
    now = utcnow()
    for code, desc in DEFAULT_PERMISSIONS:
        if code not in existing_perms:
            db.add(Permission(tenant_id=tenant_id, code=code, description=desc, created_at=now, updated_at=now))
    db.flush()
    perms = {p.code: p for p in db.scalars(select(Permission).where(Permission.tenant_id == tenant_id)).all()}

    existing_roles = {r.name: r for r in db.scalars(select(Role).where(Role.tenant_id == tenant_id)).all()}
    for role_name, codes in DEFAULT_ROLES.items():
        role = existing_roles.get(role_name)
        if role is None:
            role = Role(
                tenant_id=tenant_id,
                name=role_name,
                description="System role" if role_name in ("admin", "user") else "",
                is_system=role_name in ("admin", "user"),
                created_at=now,
                updated_at=now,
            )
            db.add(role)
            db.flush()
            existing_roles[role_name] = role
        current_codes = {
            rp.permission_id
            for rp in db.scalars(select(RolePermission).where(RolePermission.tenant_id == tenant_id, RolePermission.role_id == role.id)).all()
        }
        for code in codes:
            perm = perms.get(code)
            if not perm or perm.id in current_codes:
                continue
            db.add(RolePermission(tenant_id=tenant_id, role_id=role.id, permission_id=perm.id, created_at=now))
    db.flush()


def get_user_permissions(db: Session, user: User) -> list[str]:
    if user.is_superadmin:
        return [p[0] for p in DEFAULT_PERMISSIONS]
    stmt = (
        select(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .join(UserRole, UserRole.role_id == RolePermission.role_id)
        .where(
            UserRole.user_id == user.id,
            UserRole.tenant_id == user.tenant_id,
            RolePermission.tenant_id == user.tenant_id,
            Permission.tenant_id == user.tenant_id,
        )
        .distinct()
    )
    return sorted(db.scalars(stmt).all())


def get_user_roles(db: Session, user: User) -> list[Role]:
    stmt = select(Role).join(UserRole, UserRole.role_id == Role.id).where(UserRole.user_id == user.id, UserRole.tenant_id == user.tenant_id)
    return list(db.scalars(stmt).all())


def assign_role_by_name(db: Session, *, user: User, role_name: str) -> None:
    role = db.scalar(select(Role).where(Role.tenant_id == user.tenant_id, Role.name == role_name))
    if role is None:
        raise ValueError(f"Role not found: {role_name}")
    existing = db.scalar(
        select(UserRole).where(UserRole.tenant_id == user.tenant_id, UserRole.user_id == user.id, UserRole.role_id == role.id)
    )
    if existing:
        return
    db.add(UserRole(tenant_id=user.tenant_id, user_id=user.id, role_id=role.id, created_at=utcnow()))
    db.flush()
