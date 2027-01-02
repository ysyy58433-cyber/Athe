from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_db, require_permissions
from app.core.security import utcnow
from app.models.auth import AuditLog, Permission, Role, RolePermission, Session as SessionModel, Tenant, User, UserRole
from app.schemas.admin import AssignRoleIn, RoleCreateIn, RoleUpdateIn, TenantCreateIn, TenantUpdateIn, UserStatusIn
from app.schemas.auth import MessageOut
from app.services.audit_service import audit
from app.services.auth_service import serialize_user
from app.services.rbac_service import ensure_default_rbac
from app.services.tenant_service import slugify
from app.services.token_service import revoke_all_user_sessions, revoke_session

router = APIRouter(prefix="/admin", tags=["admin"])


def _scope(actor: User, tenant_id: str | None = None) -> str | None:
    if actor.is_superadmin:
        return tenant_id
    if tenant_id and tenant_id != actor.tenant_id:
        raise HTTPException(status_code=403, detail="Cross-tenant access denied")
    return actor.tenant_id


def _allows_tenant(actor: User, tenant_id: str) -> bool:
    return actor.is_superadmin or tenant_id == actor.tenant_id


def _scoped_where(actor: User, model, tenant_id: str | None = None):
    scoped = _scope(actor, tenant_id)
    if scoped is None:
        return True
    return model.tenant_id == scoped


@router.get("/stats")
def stats(
    tenant_id: str | None = None,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("users:read")),
):
    cond = _scoped_where(actor, User, tenant_id)
    total_users = db.scalar(select(func.count()).select_from(User).where(cond)) or 0
    verified_users = db.scalar(select(func.count()).select_from(User).where(cond, User.is_email_verified.is_(True))) or 0
    sess_cond = _scoped_where(actor, SessionModel, tenant_id)
    active_sessions = db.scalar(
        select(func.count()).select_from(SessionModel).where(sess_cond, SessionModel.revoked_at.is_(None), SessionModel.expires_at > utcnow())
    ) or 0
    role_cond = _scoped_where(actor, Role, tenant_id)
    roles_count = db.scalar(select(func.count()).select_from(Role).where(role_cond)) or 0
    locked_users = db.scalar(select(func.count()).select_from(User).where(cond, User.locked_until.is_not(None), User.locked_until > utcnow())) or 0
    mfa_enabled_users = db.scalar(select(func.count()).select_from(User).where(cond, User.totp_enabled.is_(True))) or 0
    recent_events = db.scalars(select(AuditLog).where(_scoped_where(actor, AuditLog, tenant_id)).order_by(AuditLog.created_at.desc()).limit(10)).all()
    return {
        "total_users": int(total_users),
        "verified_users": int(verified_users),
        "active_sessions": int(active_sessions),
        "roles_count": int(roles_count),
        "locked_users": int(locked_users),
        "mfa_enabled_users": int(mfa_enabled_users),
        "recent_security_events": [
            {"id": r.id, "action": r.action, "created_at": r.created_at, "actor_user_id": r.actor_user_id, "ip_address": r.ip_address}
            for r in recent_events
        ],
    }


@router.get("/users")
def list_users(
    tenant_id: str | None = None,
    email: str | None = None,
    is_active: bool | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("users:read")),
):
    limit = min(max(limit, 1), 200)
    offset = max(offset, 0)
    cond = _scoped_where(actor, User, tenant_id)
    if email:
        cond = cond & User.email.contains(email.strip().lower())
    if is_active is not None:
        cond = cond & (User.is_active.is_(is_active))
    total = db.scalar(select(func.count()).select_from(User).where(cond)) or 0
    users = db.scalars(select(User).where(cond).order_by(User.created_at.desc()).limit(limit).offset(offset)).all()
    return {"total": int(total), "limit": limit, "offset": offset, "items": [serialize_user(db, u) for u in users]}


@router.patch("/users/{user_id}/status", response_model=MessageOut)
def set_user_status(
    user_id: str,
    payload: UserStatusIn,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("users:write")),
):
    user = db.get(User, user_id)
    if not user or not _allows_tenant(actor, user.tenant_id):
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == actor.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own account")
    if not payload.is_active and user.is_active:
        admin_role = db.scalar(select(Role).where(Role.tenant_id == user.tenant_id, Role.name == "admin"))
        if admin_role:
            is_admin = db.scalar(
                select(func.count()).select_from(UserRole).where(
                    UserRole.tenant_id == user.tenant_id, UserRole.user_id == user.id, UserRole.role_id == admin_role.id
                )
            )
            if int(is_admin or 0) > 0:
                active_admins = db.scalar(
                    select(func.count())
                    .select_from(UserRole)
                    .join(User, User.id == UserRole.user_id)
                    .where(UserRole.tenant_id == user.tenant_id, UserRole.role_id == admin_role.id, User.is_active.is_(True))
                )
                if int(active_admins or 0) <= 1:
                    raise HTTPException(status_code=400, detail="Cannot deactivate the last active admin in the tenant")
    user.is_active = payload.is_active
    user.updated_at = utcnow()
    if not payload.is_active:
        user.token_version = (user.token_version or 0) + 1
        revoke_all_user_sessions(db, user_id=user.id, tenant_id=user.tenant_id, reason="account_deactivated")
    db.add(user)
    audit(
        db,
        action="admin.user_status_changed",
        tenant_id=user.tenant_id,
        actor_user_id=actor.id,
        target_user_id=user.id,
        request=request,
        metadata={"is_active": payload.is_active},
    )
    db.commit()
    return {"message": "User status updated"}


@router.get("/users/{user_id}/sessions")
def list_user_sessions(
    user_id: str,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("sessions:read")),
):
    user = db.get(User, user_id)
    if not user or not _allows_tenant(actor, user.tenant_id):
        raise HTTPException(status_code=404, detail="User not found")
    rows = db.scalars(
        select(SessionModel)
        .where(SessionModel.user_id == user.id, SessionModel.tenant_id == user.tenant_id)
        .order_by(SessionModel.created_at.desc())
    ).all()
    now = utcnow()
    return {
        "items": [
            {
                "id": s.id,
                "created_at": s.created_at,
                "last_seen_at": s.last_seen_at,
                "expires_at": s.expires_at,
                "revoked_at": s.revoked_at,
                "revoked_reason": s.revoked_reason,
                "ip_address": s.ip_address,
                "user_agent": s.user_agent,
                "device_label": s.device_label,
                "is_active": s.revoked_at is None and s.expires_at > now,
            }
            for s in rows
        ]
    }


@router.post("/sessions/{session_id}/revoke", response_model=MessageOut)
def admin_revoke_session(
    session_id: str,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("sessions:revoke")),
):
    s = db.get(SessionModel, session_id)
    if not s or not _allows_tenant(actor, s.tenant_id):
        raise HTTPException(status_code=404, detail="Session not found")
    revoke_session(db, session=s, reason="revoked_by_admin")
    audit(
        db,
        action="admin.session_revoked",
        tenant_id=s.tenant_id,
        actor_user_id=actor.id,
        target_user_id=s.user_id,
        request=request,
        metadata={"session_id": s.id},
    )
    db.commit()
    return {"message": "Session revoked"}


@router.post("/users/{user_id}/sessions/revoke-all", response_model=MessageOut)
def admin_revoke_all_sessions(
    user_id: str,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("sessions:revoke")),
):
    user = db.get(User, user_id)
    if not user or not _allows_tenant(actor, user.tenant_id):
        raise HTTPException(status_code=404, detail="User not found")
    count = revoke_all_user_sessions(db, user_id=user.id, tenant_id=user.tenant_id, reason="revoked_by_admin")
    audit(
        db,
        action="admin.sessions_revoked_all",
        tenant_id=user.tenant_id,
        actor_user_id=actor.id,
        target_user_id=user.id,
        request=request,
        metadata={"count": count},
    )
    db.commit()
    return {"message": f"Revoked {count} sessions"}


@router.get("/roles")
def list_roles(
    tenant_id: str | None = None,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:read")),
):
    roles = db.scalars(
        select(Role).where(_scoped_where(actor, Role, tenant_id)).order_by(Role.name.asc())
    ).all()
    out = []
    for r in roles:
        perm_codes = db.scalars(
            select(Permission.code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .where(RolePermission.role_id == r.id)
        ).all()
        out.append({"id": r.id, "name": r.name, "description": r.description, "is_system": r.is_system, "permissions": list(perm_codes)})
    return {"items": out}


@router.get("/permissions")
def list_permissions(
    tenant_id: str | None = None,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:read")),
):
    perms = db.scalars(
        select(Permission).where(_scoped_where(actor, Permission, tenant_id)).order_by(Permission.code.asc())
    ).all()
    return {"items": [{"id": p.id, "code": p.code, "description": p.description} for p in perms]}


def _set_role_permissions(db: Session, *, role: Role, permission_codes: list[str]) -> None:
    existing = db.scalars(select(RolePermission).where(RolePermission.role_id == role.id)).all()
    for rp in existing:
        db.delete(rp)
    db.flush()
    if not permission_codes:
        return
    perms = db.scalars(
        select(Permission).where(Permission.tenant_id == role.tenant_id, Permission.code.in_(permission_codes))
    ).all()
    for p in perms:
        db.add(RolePermission(tenant_id=role.tenant_id, role_id=role.id, permission_id=p.id, created_at=utcnow()))


@router.post("/roles", response_model=MessageOut)
def create_role(
    payload: RoleCreateIn,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    tenant_id = actor.tenant_id
    exists = db.scalar(select(Role).where(Role.tenant_id == tenant_id, Role.name == payload.name))
    if exists:
        raise HTTPException(status_code=400, detail="Role already exists")
    role = Role(
        tenant_id=tenant_id,
        name=payload.name,
        description=payload.description,
        is_system=False,
        created_at=utcnow(),
        updated_at=utcnow(),
    )
    db.add(role)
    db.flush()
    _set_role_permissions(db, role=role, permission_codes=payload.permissions)
    audit(db, action="admin.role_created", tenant_id=tenant_id, actor_user_id=actor.id, request=request, metadata={"role": role.name})
    db.commit()
    return {"message": "Role created"}


@router.put("/roles/{role_id}", response_model=MessageOut)
def update_role(
    role_id: str,
    payload: RoleUpdateIn,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    role = db.get(Role, role_id)
    if not role or not _allows_tenant(actor, role.tenant_id):
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system and (payload.name is not None or payload.permissions is not None):
        raise HTTPException(status_code=400, detail="System role name and permissions cannot be changed")
    if payload.description is not None:
        role.description = payload.description
    if payload.name is not None and not role.is_system:
        clash = db.scalar(select(Role).where(Role.tenant_id == role.tenant_id, Role.name == payload.name, Role.id != role.id))
        if clash:
            raise HTTPException(status_code=400, detail="Role name already exists")
        role.name = payload.name
    role.updated_at = utcnow()
    db.add(role)
    if payload.permissions is not None:
        _set_role_permissions(db, role=role, permission_codes=payload.permissions)
    audit(db, action="admin.role_updated", tenant_id=role.tenant_id, actor_user_id=actor.id, request=request, metadata={"role_id": role.id})
    db.commit()
    return {"message": "Role updated"}


@router.delete("/roles/{role_id}", response_model=MessageOut)
def delete_role(
    role_id: str,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    role = db.get(Role, role_id)
    if not role or not _allows_tenant(actor, role.tenant_id):
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="System role cannot be deleted")
    assigned = db.scalar(select(func.count()).select_from(UserRole).where(UserRole.role_id == role.id))
    if int(assigned or 0) > 0:
        raise HTTPException(status_code=400, detail="Role is assigned to users")
    db.delete(role)
    audit(db, action="admin.role_deleted", tenant_id=role.tenant_id, actor_user_id=actor.id, request=request, metadata={"role_id": role_id, "name": role.name})
    db.commit()
    return {"message": "Role deleted"}


@router.post("/users/{user_id}/roles", response_model=MessageOut)
def assign_role(
    user_id: str,
    payload: AssignRoleIn,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    user = db.get(User, user_id)
    role = db.get(Role, payload.role_id)
    if not user or not _allows_tenant(actor, user.tenant_id):
        raise HTTPException(status_code=404, detail="User not found")
    if not role or not _allows_tenant(actor, role.tenant_id) or role.tenant_id != user.tenant_id:
        raise HTTPException(status_code=404, detail="Role not found")
    exists = db.scalar(select(UserRole).where(UserRole.user_id == user.id, UserRole.role_id == role.id, UserRole.tenant_id == user.tenant_id))
    if not exists:
        db.add(UserRole(tenant_id=user.tenant_id, user_id=user.id, role_id=role.id, created_at=utcnow()))
        audit(db, action="admin.role_assigned", tenant_id=user.tenant_id, actor_user_id=actor.id, target_user_id=user.id, request=request, metadata={"role": role.name})
        db.commit()
    return {"message": "Role assigned"}


@router.delete("/users/{user_id}/roles/{role_id}", response_model=MessageOut)
def remove_role(
    user_id: str,
    role_id: str,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    user = db.get(User, user_id)
    role = db.get(Role, role_id)
    if not user or not _allows_tenant(actor, user.tenant_id):
        raise HTTPException(status_code=404, detail="User not found")
    if not role or not _allows_tenant(actor, role.tenant_id):
        raise HTTPException(status_code=404, detail="Role not found")
    row = db.scalar(select(UserRole).where(UserRole.user_id == user.id, UserRole.role_id == role.id, UserRole.tenant_id == user.tenant_id))
    if not row:
        raise HTTPException(status_code=404, detail="Role assignment not found")
    if role.name == "admin":
        admin_role = db.scalar(select(Role).where(Role.tenant_id == user.tenant_id, Role.name == "admin"))
        admins = db.scalar(
            select(func.count())
            .select_from(UserRole)
            .join(User, User.id == UserRole.user_id)
            .where(UserRole.tenant_id == user.tenant_id, UserRole.role_id == admin_role.id, User.is_active.is_(True))
        ) if admin_role else 0
        if int(admins or 0) <= 1:
            raise HTTPException(status_code=400, detail="Cannot remove the last active admin in the tenant")
    db.delete(row)
    audit(db, action="admin.role_removed", tenant_id=user.tenant_id, actor_user_id=actor.id, target_user_id=user.id, request=request, metadata={"role_id": role_id})
    db.commit()
    return {"message": "Role removed"}


@router.get("/audit-logs")
def list_audit_logs(
    tenant_id: str | None = None,
    action: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("audit:read")),
):
    limit = min(max(limit, 1), 200)
    offset = max(offset, 0)
    cond = _scoped_where(actor, AuditLog, tenant_id)
    if action:
        cond = cond & AuditLog.action.contains(action.strip())
    total = db.scalar(select(func.count()).select_from(AuditLog).where(cond)) or 0
    rows = db.scalars(select(AuditLog).where(cond).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)).all()
    return {
        "total": int(total),
        "limit": limit,
        "offset": offset,
        "items": [
            {
                "id": r.id,
                "action": r.action,
                "actor_user_id": r.actor_user_id,
                "target_user_id": r.target_user_id,
                "tenant_id": r.tenant_id,
                "ip_address": r.ip_address,
                "created_at": r.created_at,
                "metadata_json": r.metadata_json,
            }
            for r in rows
        ],
    }


def _serialize_tenant(db: Session, t: Tenant) -> dict:
    users = db.scalar(select(func.count()).select_from(User).where(User.tenant_id == t.id)) or 0
    roles = db.scalar(select(func.count()).select_from(Role).where(Role.tenant_id == t.id)) or 0
    try:
        settings = json.loads(t.settings_json or "{}")
    except Exception:
        settings = {}
    return {"id": t.id, "name": t.name, "slug": t.slug, "is_active": t.is_active, "settings": settings, "users_count": int(users), "roles_count": int(roles), "created_at": t.created_at, "updated_at": t.updated_at}


@router.get("/tenants")
def list_tenants(
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("users:read")),
):
    limit = min(max(limit, 1), 200)
    offset = max(offset, 0)
    if actor.is_superadmin:
        q = select(Tenant)
        total = db.scalar(select(func.count()).select_from(Tenant)) or 0
    else:
        q = select(Tenant).where(Tenant.id == actor.tenant_id)
        total = 1
    rows = db.scalars(q.order_by(Tenant.created_at.desc()).limit(limit).offset(offset)).all()
    return {"total": int(total), "limit": limit, "offset": offset, "items": [_serialize_tenant(db, t) for t in rows]}


@router.post("/tenants", response_model=MessageOut)
def create_tenant(
    payload: TenantCreateIn,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    if not actor.is_superadmin:
        raise HTTPException(status_code=403, detail="Superadmin required to create tenants")
    slug_base = slugify(payload.slug or payload.name)
    slug = slug_base
    i = 1
    while db.scalar(select(Tenant).where(Tenant.slug == slug)) is not None:
        i += 1
        slug = f"{slug_base}-{i}"
    now = utcnow()
    tenant = Tenant(name=payload.name.strip(), slug=slug, is_active=True, settings_json=json.dumps(payload.settings_json or {}), created_at=now, updated_at=now)
    db.add(tenant)
    db.flush()
    ensure_default_rbac(db, tenant_id=tenant.id)
    audit(db, action="admin.tenant_created", tenant_id=tenant.id, actor_user_id=actor.id, request=request, metadata={"name": tenant.name, "slug": tenant.slug})
    db.commit()
    return {"message": "Tenant created"}


@router.get("/tenants/{tenant_id}")
def get_tenant(
    tenant_id: str,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("users:read")),
):
    tenant = db.get(Tenant, tenant_id)
    if not tenant or not _allows_tenant(actor, tenant.id):
        raise HTTPException(status_code=404, detail="Tenant not found")
    return _serialize_tenant(db, tenant)


@router.patch("/tenants/{tenant_id}", response_model=MessageOut)
def update_tenant(
    tenant_id: str,
    payload: TenantUpdateIn,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permissions("roles:write")),
):
    tenant = db.get(Tenant, tenant_id)
    if not tenant or not _allows_tenant(actor, tenant.id):
        raise HTTPException(status_code=404, detail="Tenant not found")
    if payload.name is not None:
        tenant.name = payload.name.strip()
    if payload.is_active is not None:
        if not actor.is_superadmin:
            raise HTTPException(status_code=403, detail="Superadmin required to change tenant active state")
        tenant.is_active = payload.is_active
    if payload.settings_json is not None:
        tenant.settings_json = json.dumps(payload.settings_json)
    tenant.updated_at = utcnow()
    db.add(tenant)
    audit(db, action="admin.tenant_updated", tenant_id=tenant.id, actor_user_id=actor.id, request=request, metadata={"tenant_id": tenant.id})
    db.commit()
    return {"message": "Tenant updated"}
