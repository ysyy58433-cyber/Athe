from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_verified_user, get_current_user, get_db
from app.models.auth import User
from app.schemas.auth import (
    MessageOut,
    RecoveryCodesOut,
    TwoFactorConfirmIn,
    TwoFactorDisableIn,
    TwoFactorSetupOut,
)
from app.services import auth_service

router = APIRouter(prefix="/security", tags=["security"])


@router.get("/sessions")
def list_sessions(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    sessions = auth_service.list_sessions(db, user=current_user)
    # mark current by request session id not available here; frontend can ignore
    return {"items": sessions}


@router.post("/sessions/{session_id}/revoke", response_model=MessageOut)
def revoke_session(session_id: str, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.revoke_user_session(db, user=current_user, session_id=session_id, request=request)


@router.post("/sessions/revoke-all", response_model=MessageOut)
def revoke_all_sessions(request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.revoke_all_sessions(db, user=current_user, request=request)


@router.post("/2fa/setup", response_model=TwoFactorSetupOut)
def setup_2fa(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.setup_2fa(db, user=current_user)


@router.post("/2fa/confirm", response_model=RecoveryCodesOut)
def confirm_2fa(payload: TwoFactorConfirmIn, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.confirm_2fa(db, user=current_user, code=payload.code, request=request)


@router.post("/2fa/disable", response_model=MessageOut)
def disable_2fa(payload: TwoFactorDisableIn, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.disable_2fa(db, user=current_user, password=payload.password, code=payload.code, request=request)


@router.post("/2fa/recovery-codes/regenerate", response_model=RecoveryCodesOut)
def regenerate_recovery_codes(request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.regenerate_recovery_codes(db, user=current_user, request=request)
