from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.core.security import hash_password, hash_token, utcnow, validate_password_policy, verify_password
from app.models.auth import EmailVerificationToken, LoginAttempt, PasswordResetToken, User
from app.services.audit_service import audit
from app.services.email_service import email_service
from app.services.rbac_service import assign_role_by_name
from app.services.tenant_service import normalize_email, resolve_tenant_for_login, resolve_tenant_for_registration
from app.services.token_service import (
    create_email_verification_token,
    create_password_reset_token,
    revoke_all_user_sessions,
)


def register_user(db: Session, *, payload, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="register", limit=settings.register_rate_limit_per_minute)
    policy_error = validate_password_policy(payload.password)
    if policy_error:
        raise HTTPException(status_code=400, detail=policy_error)
    email = normalize_email(payload.email)
    tenant = resolve_tenant_for_registration(db, payload)
    existing = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Unable to register with this email")

    now = utcnow()
    user = User(
        tenant_id=tenant.id,
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        is_active=True,
        is_email_verified=False,
        is_superadmin=False,
        failed_login_attempts=0,
        locked_until=None,
        last_login_at=None,
        token_version=0,
        totp_secret_encrypted=None,
        totp_enabled=False,
        totp_confirmed_at=None,
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    db.flush()
    assign_role_by_name(db, user=user, role_name="user")
    token = create_email_verification_token(db, user_id=user.id, tenant_id=user.tenant_id)
    email_service.send_verification_email(to_email=user.email, token=token)
    audit(db, action="auth.register", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    db.refresh(user)
    return {"user": user, "email_verification_required": True}


def verify_email(db: Session, *, token: str, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="verify_email", limit=settings.verify_email_rate_limit_per_minute)
    row = db.scalar(select(EmailVerificationToken).where(EmailVerificationToken.token_hash == hash_token(token)))
    if not row or row.used_at is not None or row.expires_at <= utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
    user = db.get(User, row.user_id)
    if not user or user.tenant_id != row.tenant_id:
        raise HTTPException(status_code=400, detail="Invalid token")
    row.used_at = utcnow()
    user.is_email_verified = True
    user.updated_at = utcnow()
    db.add(row)
    db.add(user)
    audit(db, action="auth.email_verified", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "Email verified"}


def resend_verification(db: Session, *, email: str, tenant_id: str | None, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="resend_verification", limit=settings.password_reset_rate_limit_per_minute)
    email_n = normalize_email(email)
    tenant = resolve_tenant_for_login(db, email=email_n, tenant_id=tenant_id)
    user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email_n))
    if user and user.is_active and not user.is_email_verified:
        token = create_email_verification_token(db, user_id=user.id, tenant_id=user.tenant_id)
        email_service.send_verification_email(to_email=user.email, token=token)
        audit(db, action="auth.verification_resent", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
    return {"message": "If the account exists and is unverified, a verification email was sent"}


def forgot_password(db: Session, *, email: str, tenant_id: str | None, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="forgot_password", limit=settings.password_reset_rate_limit_per_minute)
    email_n = normalize_email(email)
    tenant = resolve_tenant_for_login(db, email=email_n, tenant_id=tenant_id)
    user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email_n))
    if user and user.is_active and user.is_email_verified:
        token = create_password_reset_token(db, user_id=user.id, tenant_id=user.tenant_id)
        email_service.send_password_reset_email(to_email=user.email, token=token)
        audit(db, action="auth.password_reset_requested", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
    return {"message": "If the account exists, a reset email was sent"}


def reset_password(db: Session, *, token: str, new_password: str, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="reset_password", limit=settings.password_reset_rate_limit_per_minute)
    policy_error = validate_password_policy(new_password)
    if policy_error:
        raise HTTPException(status_code=400, detail=policy_error)
    row = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(token)))
    if not row or row.used_at is not None or row.expires_at <= utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user = db.get(User, row.user_id)
    if not user or user.tenant_id != row.tenant_id:
        raise HTTPException(status_code=400, detail="Invalid token")
    row.used_at = utcnow()
    user.password_hash = hash_password(new_password)
    user.token_version = (user.token_version or 0) + 1
    user.failed_login_attempts = 0
    user.locked_until = None
    user.updated_at = utcnow()
    db.add(row)
    db.add(user)
    revoke_all_user_sessions(db, user_id=user.id, tenant_id=user.tenant_id, reason="password_reset")
    audit(db, action="auth.password_reset_completed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "Password reset successful"}


def change_password(db: Session, *, user: User, current_password: str, new_password: str, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="change_password", limit=settings.password_reset_rate_limit_per_minute)
    policy_error = validate_password_policy(new_password)
    if policy_error:
        raise HTTPException(status_code=400, detail=policy_error)
    if not user.password_hash or not verify_password(user.password_hash, current_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.password_hash = hash_password(new_password)
    user.token_version = (user.token_version or 0) + 1
    user.updated_at = utcnow()
    db.add(user)
    revoke_all_user_sessions(db, user_id=user.id, tenant_id=user.tenant_id, reason="password_changed")
    audit(db, action="auth.password_changed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "Password changed. Please log in again."}


def log_attempt(db: Session, *, tenant_id: str, email: str, request: Request, success: bool, reason: str) -> None:
    db.add(
        LoginAttempt(
            tenant_id=tenant_id,
            email=email,
            ip_address=request.client.host if request.client else "",
            success=success,
            reason=reason[:200],
            created_at=utcnow(),
        )
    )


def handle_failed_login(db: Session, *, user: User | None, tenant_id: str, email: str, request: Request) -> None:
    settings = get_settings()
    now = utcnow()
    if user:
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        if user.failed_login_attempts >= settings.account_lockout_threshold:
            user.locked_until = now + timedelta(minutes=settings.account_lockout_minutes)
            user.failed_login_attempts = 0
            email_service.send_security_notification(
                to_email=user.email,
                subject="Account temporarily locked",
                message="Your account was locked after repeated failed login attempts.",
            )
            audit(db, action="auth.account_locked", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        user.updated_at = now
        db.add(user)
        log_attempt(db, tenant_id=user.tenant_id, email=email, request=request, success=False, reason="bad_credentials")
        audit(db, action="auth.login_failed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
    else:
        log_attempt(db, tenant_id=tenant_id, email=email, request=request, success=False, reason="unknown_user")
        db.commit()
