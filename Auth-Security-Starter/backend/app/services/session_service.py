from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models.auth import Session as SessionModel, User
from app.services.audit_service import audit
from app.services.token_service import revoke_all_user_sessions, revoke_session


def serialize_session(s: SessionModel, *, current_session_id: str | None = None, include_current: bool = True) -> dict:
    now = utcnow()
    data = {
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
    if include_current:
        data["is_current"] = s.id == current_session_id
    return data


def list_user_sessions(db: Session, *, user: User, current_session_id: str | None = None) -> list[dict]:
    rows = db.scalars(
        select(SessionModel)
        .where(SessionModel.user_id == user.id, SessionModel.tenant_id == user.tenant_id)
        .order_by(SessionModel.created_at.desc())
    ).all()
    return [serialize_session(s, current_session_id=current_session_id) for s in rows]


def revoke_user_session(db: Session, *, user: User, session_id: str, request) -> dict:
    s = db.get(SessionModel, session_id)
    if not s or s.user_id != user.id or s.tenant_id != user.tenant_id:
        raise HTTPException(status_code=404, detail="Session not found")
    revoke_session(db, session=s, reason="revoked_by_user")
    audit(db, action="auth.session_revoked", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"session_id": s.id})
    db.commit()
    return {"message": "Session revoked"}


def revoke_all_user_sessions_except(db: Session, *, user: User, request, except_session_id: str | None = None) -> dict:
    rows = db.scalars(
        select(SessionModel).where(
            SessionModel.user_id == user.id,
            SessionModel.tenant_id == user.tenant_id,
            SessionModel.revoked_at.is_(None),
        )
    ).all()
    n = 0
    for s in rows:
        if except_session_id and s.id == except_session_id:
            continue
        revoke_session(db, session=s, reason="revoked_all")
        n += 1
    audit(db, action="auth.sessions_revoked_all", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"count": n})
    db.commit()
    return {"message": f"Revoked {n} sessions"}


def detect_suspicious_session(db: Session, *, user: User, ip_address: str, request) -> bool:
    if not ip_address:
        return False
    recent = db.scalars(
        select(SessionModel)
        .where(
            SessionModel.user_id == user.id,
            SessionModel.revoked_at.is_(None),
            SessionModel.created_at > utcnow() - timedelta(hours=24),
        )
        .order_by(SessionModel.created_at.desc())
        .limit(5)
    ).all()
    known_ips = {s.ip_address for s in recent if s.ip_address}
    suspicious = bool(known_ips) and ip_address not in known_ips
    if suspicious:
        audit(
            db,
            action="auth.suspicious_session_detected",
            tenant_id=user.tenant_id,
            actor_user_id=user.id,
            target_user_id=user.id,
            request=request,
            metadata={"new_ip": ip_address},
        )
    return suspicious
