from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_db, require_permissions
from app.core.security import utcnow
from app.models.auth import AuditLog, Permission, Role, RolePermission, Session as SessionModel, User, UserRole
from app.schemas.auth import MessageOut
from app.services.audit_service import audit
from app.services.auth_service import serialize_user

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(require_permissions("users:read"))):
    total_users = db.scalar(select(func.count()).select_from(User)) or 0
    active_sessions = db.scalar(select(func.count()).select_from(SessionModel).where(SessionModel.revoked_at.is_(None), SessionModel.expires_at > utcnow())) or 0
    verified_users = db.scalar(select(func.count()).select_from(User).where(User.is_email_verified.is_(True))) or 0
    roles_count = db.scalar(select(func.count()).select_from(Role)) or 0
    return {
        "total_users": int(total_users),
        "verified_users": int(verified_users),
        "active_sessions": int(active_sessions),
        "roles_count": int(roles_count),
    }


@router.get("/users")
def list_users(db: Session = Depends(get_db), _: User = Depends(require_permissions("users:read"))):
    users = db.scalars(select(User).order_by(User.created_at.desc()).limit(200)).all()
    return {"items": [serialize_user(db, u) for u in users]}


@router.patch("/users/{user_id}/status", response_model=MessageOut)
def set_user_status(user_id: str, payload: dict, request: Request, db: Session = Depends(get_db), actor: User = Depends(require_permissions("users:write"))):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    is_active = bool(payload.get("is_active"))
    user.is_active = is_active
    user.updated_at = utcnow()
    db.add(user)
    audit(db, action="admin.user_status_changed", tenant_id=user.tenant_id, actor_user_id=actor.id, target_user_id=user.id, request=request, metadata={"is_active": is_active})
    db.commit()
    return {"message": "User status updated"}


@router.get("/roles")
def list_roles(db: Session = Depends(get_db), _: User = Depends(require_permissions("roles:read"))):
    roles = db.scalars(select(Role).order_by(Role.name.asc())).all()
    out = []
    for r in roles:
        perm_codes = db.scalars(select(Permission.code).join(RolePermission, RolePermission.permission_id == Permission.id).where(RolePermission.role_id == r.id)).all()
        out.append({"id": r.id, "name": r.name, "description": r.description, "is_system": r.is_system, "permissions": list(perm_codes)})
    return {"items": out}


@router.get("/permissions")
def list_permissions(db: Session = Depends(get_db), _: User = Depends(require_permissions("roles:read"))):
    perms = db.scalars(select(Permission).order_by(Permission.code.asc())).all()
    return {"items": [{"id": p.id, "code": p.code, "description": p.description} for p in perms]}


@router.post("/roles", response_model=MessageOut)
def create_role(payload: dict, request: Request, db: Session = Depends(get_db), actor: User = Depends(require_permissions("roles:write"))):
    name = str(payload.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Role name required")
    tenant_id = actor.tenant_id
    exists = db.scalar(select(Role).where(Role.tenant_id == tenant_id, Role.name == name))
    if exists:
        raise HTTPException(status_code=400, detail="Role already exists")
    role = Role(tenant_id=tenant_id, name=name, description=str(payload.get("description") or ""), is_system=False, created_at=utcnow(), updated_at=utcnow())
    db.add(role); db.flush()
    _set_role_permissions(db, role=role, permission_codes=list(payload.get("permissions") or []))
    audit(db, action="admin.role_created", tenant_id=tenant_id, actor_user_id=actor.id, request=request, metadata={"role": name})
    db.commit()
    return {"message": "Role created"}


def _set_role_permissions(db: Session, *, role: Role, permission_codes: list[str]) -> None:
    existing = db.scalars(select(RolePermission).where(RolePermission.role_id == role.id)).all()
    for rp in existing:
        db.delete(rp)
    db.flush()
    if not permission_codes:
        return
    perms = db.scalars(select(Permission).where(Permission.tenant_id == role.tenant_id, Permission.code.in_(permission_codes))).all()
    for p in perms:
        db.add(RolePermission(tenant_id=role.tenant_id, role_id=role.id, permission_id=p.id, created_at=utcnow()))


@router.put("/roles/{role_id}", response_model=MessageOut)
def update_role(role_id: str, payload: dict, request: Request, db: Session = Depends(get_db), actor: User = Depends(require_permissions("roles:write"))):
    role = db.get(Role, role_id)
    if not role or role.tenant_id != actor.tenant_id:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system and "name" in payload and payload["name"] != role.name:
        raise HTTPException(status_code=400, detail="System role name cannot be changed")
    if "description" in payload:
        role.description = str(payload.get("description") or "")
    if "name" in payload and not role.is_system:
        role.name = str(payload.get("name") or role.name).strip() or role.name
    role.updated_at = utcnow()
    db.add(role)
    if "permissions" in payload:
        _set_role_permissions(db, role=role, permission_codes=list(payload.get("permissions") or []))
    audit(db, action="admin.role_updated", tenant_id=role.tenant_id, actor_user_id=actor.id, request=request, metadata={"role_id": role.id})
    db.commit()
    return {"message": "Role updated"}


@router.delete("/roles/{role_id}", response_model=MessageOut)
def delete_role(role_id: str, request: Request, db: Session = Depends(get_db), actor: User = Depends(require_permissions("roles:write"))):
    role = db.get(Role, role_id)
    if not role or role.tenant_id != actor.tenant_id:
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
def assign_role(user_id: str, payload: dict, request: Request, db: Session = Depends(get_db), actor: User = Depends(require_permissions("roles:write"))):
    user = db.get(User, user_id)
    role = db.get(Role, str(payload.get("role_id") or ""))
    if not user or user.tenant_id != actor.tenant_id:
        raise HTTPException(status_code=404, detail="User not found")
    if not role or role.tenant_id != actor.tenant_id:
        raise HTTPException(status_code=404, detail="Role not found")
    exists = db.scalar(select(UserRole).where(UserRole.user_id == user.id, UserRole.role_id == role.id, UserRole.tenant_id == actor.tenant_id))
    if not exists:
        db.add(UserRole(tenant_id=actor.tenant_id, user_id=user.id, role_id=role.id, created_at=utcnow()))
        audit(db, action="admin.role_assigned", tenant_id=actor.tenant_id, actor_user_id=actor.id, target_user_id=user.id, request=request, metadata={"role": role.name})
        db.commit()
    return {"message": "Role assigned"}


@router.delete("/users/{user_id}/roles/{role_id}", response_model=MessageOut)
def remove_role(user_id: str, role_id: str, request: Request, db: Session = Depends(get_db), actor: User = Depends(require_permissions("roles:write"))):
    row = db.scalar(select(UserRole).where(UserRole.user_id == user_id, UserRole.role_id == role_id, UserRole.tenant_id == actor.tenant_id))
    if not row:
        raise HTTPException(status_code=404, detail="Role assignment not found")
    db.delete(row)
    audit(db, action="admin.role_removed", tenant_id=actor.tenant_id, actor_user_id=actor.id, target_user_id=user_id, request=request, metadata={"role_id": role_id})
    db.commit()
    return {"message": "Role removed"}


@router.get("/audit-logs")
def list_audit_logs(db: Session = Depends(get_db), _: User = Depends(require_permissions("audit:read"))):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(200)).all()
    return {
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
        ]
    }
