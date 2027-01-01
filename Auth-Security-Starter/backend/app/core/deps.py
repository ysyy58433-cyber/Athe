from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import constant_time_compare, decode_token, hash_token, utcnow
from app.db.session import get_db
from app.models.auth import Permission, Role, RolePermission, Session as SessionModel, User, UserRole


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    authorization: str | None = Header(default=None),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_token(token)
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    if payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    user_id = str(payload.get("sub") or "")
    sid = str(payload.get("sid") or "")
    if not user_id or not sid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")
    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User inactive or not found")
    if int(payload.get("ver", -1)) != int(user.token_version or 0):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token revoked")
    if get_settings().tenant_mode_enabled and payload.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token tenant mismatch")
    sess = db.get(SessionModel, sid)
    if not sess or sess.user_id != user.id or sess.revoked_at is not None or sess.expires_at <= utcnow():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired")
    if sess.tenant_id != user.tenant_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session tenant mismatch")
    request.state.user = user
    request.state.session_id = sid
    return user


def get_current_active_verified_user(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_email_verified:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Email verification required")
    return current_user


def require_permissions(*codes: str):
    def dep(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)) -> User:
        if current_user.is_superadmin:
            return current_user
        stmt = (
            select(Permission.code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .join(UserRole, UserRole.role_id == RolePermission.role_id)
            .where(
                UserRole.user_id == current_user.id,
                UserRole.tenant_id == current_user.tenant_id,
                RolePermission.tenant_id == current_user.tenant_id,
                Permission.tenant_id == current_user.tenant_id,
            )
        )
        owned = set(db.scalars(stmt).all())
        missing = [c for c in codes if c not in owned]
        if missing:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return current_user

    return dep


def get_csrf_token_for(refresh_token: str) -> str:
    return hash_token("csrf:" + refresh_token)[:48]


def validate_csrf_and_origin(request: Request) -> None:
    settings = get_settings()
    cookie = request.cookies.get(settings.csrf_cookie_name)
    header = request.headers.get("x-csrf-token")
    if not cookie or not header or not constant_time_compare(cookie, header):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="CSRF validation failed")
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") not in settings.cors_origins_list:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Untrusted origin")
