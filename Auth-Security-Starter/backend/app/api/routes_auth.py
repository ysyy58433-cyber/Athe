from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import get_current_active_verified_user, get_current_user, get_db
from app.models.auth import User
from app.schemas.auth import (
    ForgotPasswordIn,
    LoginIn,
    MessageOut,
    RefreshOut,
    RegisterIn,
    RegisterOut,
    ResendVerificationIn,
    ResetPasswordIn,
    TokenOut,
    TwoFactorConfirmIn,
    TwoFactorLoginIn,
    VerifyEmailIn,
    ChangePasswordIn,
)
from app.services import auth_service
from app.services.rbac_service import get_user_permissions, get_user_roles

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=RegisterOut)
def register(payload: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    return auth_service.register_user(db, payload=payload, request=request, response=response)


@router.post("/verify-email", response_model=MessageOut)
def verify_email(payload: VerifyEmailIn, request: Request, db: Session = Depends(get_db)):
    return auth_service.verify_email(db, token=payload.token, request=request)


@router.post("/resend-verification")
def resend_verification(payload: ResendVerificationIn, request: Request, db: Session = Depends(get_db)):
    return auth_service.resend_verification(db, email=payload.email, tenant_id=payload.tenant_id, request=request)


@router.post("/login", response_model=TokenOut)
def login(payload: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    return auth_service.login_user(db, email=payload.email, password=payload.password, tenant_id=payload.tenant_id, request=request, response=response)


@router.post("/2fa/verify", response_model=TokenOut)
def mfa_verify(payload: TwoFactorLoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    return auth_service.verify_mfa_login(db, challenge_token=payload.challenge_token, code=payload.code, request=request, response=response)


@router.post("/refresh", response_model=RefreshOut)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    return auth_service.refresh_tokens(db, request=request, response=response)


@router.post("/logout", response_model=MessageOut)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    return auth_service.logout(db, request=request, response=response)


@router.post("/logout-all", response_model=MessageOut)
def logout_all(request: Request, response: Response, db: Session = Depends(get_db)):
    return auth_service.logout_all(db, request=request, response=response)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordIn, request: Request, db: Session = Depends(get_db)):
    return auth_service.forgot_password(db, email=payload.email, tenant_id=payload.tenant_id, request=request)


@router.post("/reset-password", response_model=MessageOut)
def reset_password(payload: ResetPasswordIn, request: Request, db: Session = Depends(get_db)):
    return auth_service.reset_password(db, token=payload.token, new_password=payload.new_password, request=request)


@router.get("/me")
def me(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return auth_service.serialize_user(db, current_user)


@router.post("/change-password", response_model=MessageOut)
def change_password(payload: ChangePasswordIn, request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_verified_user)):
    return auth_service.change_password(db, user=current_user, current_password=payload.current_password, new_password=payload.new_password, request=request)


@router.get("/csrf")
def csrf(request: Request):
    # helpful for SPA to know cookie name; actual token is cookie set on login/refresh
    settings = get_settings()
    return {"csrf_cookie_name": settings.csrf_cookie_name, "header_name": "X-CSRF-Token"}
