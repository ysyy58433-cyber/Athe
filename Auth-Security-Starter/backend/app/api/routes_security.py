from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_verified_user, get_db
from app.models.auth import User
from app.schemas.auth import (
    MessageOut,
    RecoveryCodesOut,
    TwoFactorConfirmIn,
    TwoFactorDisableIn,
    TwoFactorSetupOut,
)
from app.services.mfa_service import confirm_2fa, disable_2fa, regenerate_recovery_codes, setup_2fa
from app.services.session_service import list_user_sessions, revoke_all_user_sessions_except, revoke_user_session

router = APIRouter(prefix="/security", tags=["security"])


@router.get("/sessions")
def list_sessions(request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    sessions = list_user_sessions(db, user=current_user, current_session_id=getattr(request.state, "session_id", None))
    return {"items": sessions}


@router.get("/events")
def list_my_security_events(
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_verified_user),
):
    from sqlalchemy import func, select

    from app.models.auth import AuditLog

    limit = min(max(limit, 1), 200)
    offset = max(offset, 0)
    cond = AuditLog.actor_user_id == current_user.id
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
                "ip_address": r.ip_address,
                "user_agent": r.user_agent,
                "created_at": r.created_at,
                "metadata_json": r.metadata_json,
            }
            for r in rows
        ],
    }


@router.post("/sessions/revoke-all", response_model=MessageOut)
def revoke_all_sessions(
    request: Request,
    except_current: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_verified_user),
):
    except_session_id = getattr(request.state, "session_id", None) if except_current else None
    return revoke_all_user_sessions_except(db, user=current_user, request=request, except_session_id=except_session_id)


@router.post("/sessions/{session_id}/revoke", response_model=MessageOut)
def revoke_session(session_id: str, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return revoke_user_session(db, user=current_user, session_id=session_id, request=request)


@router.post("/2fa/setup", response_model=TwoFactorSetupOut)
def setup_2fa_endpoint(request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return setup_2fa(db, user=current_user, request=request)


@router.post("/2fa/confirm", response_model=RecoveryCodesOut)
def confirm_2fa_endpoint(payload: TwoFactorConfirmIn, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return confirm_2fa(db, user=current_user, code=payload.code, request=request)


@router.post("/2fa/disable", response_model=MessageOut)
def disable_2fa_endpoint(payload: TwoFactorDisableIn, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return disable_2fa(db, user=current_user, password=payload.password, code=payload.code, request=request)


@router.post("/2fa/recovery-codes/regenerate", response_model=RecoveryCodesOut)
def regenerate_recovery_codes_endpoint(request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return regenerate_recovery_codes(db, user=current_user, request=request)
