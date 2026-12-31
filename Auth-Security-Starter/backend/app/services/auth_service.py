from __future__ import annotations

import base64
import io
import json
from datetime import timedelta

from fastapi import HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_recovery_code,
    generate_token,
    hash_password,
    hash_token,
    utcnow,
    verify_password,
)
from app.core.totp import decrypt_secret, encrypt_secret, generate_totp_setup, verify_totp_code
from app.models.auth import AuditLog, EmailVerificationToken, LoginAttempt, PasswordResetToken, RecoveryCode, Role, Session as SessionModel, Tenant, User, UserRole
from app.schemas.auth import RegisterIn
from app.services.audit_service import audit
from app.services.email_service import EmailService
from app.services.rbac_service import assign_role_by_name, ensure_default_rbac, get_user_permissions, get_user_roles
from app.services.token_service import (
    create_email_verification_token,
    create_password_reset_token,
    issue_session,
    revoke_all_user_sessions,
    revoke_session,
    rotate_session_refresh_token,
)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _default_tenant_name(email: str) -> str:
    domain = email.split("@")[-1]
    base = domain.split(".")[0] or "default"
    return f"{base.capitalize()} Workspace"


def _slugify(name: str) -> str:
    import re

    s = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return s or f"tenant-{generate_token(6)}"


def get_or_create_default_tenant(db: Session, *, name: str | None = None) -> Tenant:
    settings = get_settings()
    slug = "default"
    tenant = db.scalar(select(Tenant).where(Tenant.slug == slug))
    now = utcnow()
    if tenant:
        return tenant
    tenant = Tenant(name=name or "Default Tenant", slug=slug, is_active=True, created_at=now, updated_at=now)
    db.add(tenant)
    db.flush()
    ensure_default_rbac(db, tenant_id=tenant.id)
    # tenant_mode=enabled still uses a default tenant for bootstrap convenience
    if settings.tenant_mode_enabled and name:
        tenant.name = name
        db.add(tenant)
        db.flush()
    return tenant


def resolve_tenant_for_registration(db: Session, payload: RegisterIn) -> Tenant:
    settings = get_settings()
    if not settings.tenant_mode_enabled:
        return get_or_create_default_tenant(db)
    name = payload.tenant_name or _default_tenant_name(_normalize_email(payload.email))
    slug_base = _slugify(name)
    slug = slug_base
    i = 1
    while db.scalar(select(Tenant).where(Tenant.slug == slug)) is not None:
        i += 1
        slug = f"{slug_base}-{i}"
    now = utcnow()
    tenant = Tenant(name=name, slug=slug, is_active=True, created_at=now, updated_at=now)
    db.add(tenant)
    db.flush()
    ensure_default_rbac(db, tenant_id=tenant.id)
    return tenant


def resolve_tenant_for_login(db: Session, *, email: str, tenant_id: str | None) -> Tenant:
    settings = get_settings()
    if settings.tenant_mode_enabled:
        if tenant_id:
            tenant = db.get(Tenant, tenant_id)
            if not tenant or not tenant.is_active:
                raise HTTPException(status_code=400, detail="Invalid tenant")
            return tenant
        # try to find unique tenant by email
        matches = list(db.scalars(select(User).where(User.email == _normalize_email(email))).all())
        if len(matches) == 1:
            tenant = db.get(Tenant, matches[0].tenant_id)
            if tenant:
                return tenant
        raise HTTPException(status_code=400, detail="tenant_id is required when TENANT_MODE=enabled")
    return get_or_create_default_tenant(db)


def serialize_user(db: Session, user: User) -> dict:
    roles = get_user_roles(db, user)
    perms = get_user_permissions(db, user)
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "is_email_verified": user.is_email_verified,
        "is_superadmin": user.is_superadmin,
        "totp_enabled": bool(user.totp_enabled),
        "tenant_id": user.tenant_id,
        "roles": [{"id": r.id, "name": r.name, "description": r.description} for r in roles],
        "permissions": perms,
        "created_at": user.created_at,
        "last_login_at": user.last_login_at,
    }


def _issue_tokens_for_user(db: Session, *, user: User, request: Request) -> tuple[str, SessionModel, str]:
    issued = issue_session(
        db,
        user_id=user.id,
        tenant_id=user.tenant_id,
        user_agent=request.headers.get("user-agent", ""),
        ip_address=request.client.host if request.client else "",
    )
    perms = get_user_permissions(db, user)
    roles = [r.name for r in get_user_roles(db, user)]
    access = create_access_token(subject=user.id, session_id=issued.session.id, tenant_id=user.tenant_id, roles=roles, permissions=perms)
    return access, issued.session, issued.refresh_token


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.refresh_token_cookie_name,
        value=refresh_token,
        httponly=True,
        secure=settings.refresh_token_cookie_secure,
        samesite=settings.refresh_token_cookie_samesite,
        max_age=settings.refresh_token_expire_days * 24 * 3600,
        path=settings.refresh_token_cookie_path,
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(key=settings.refresh_token_cookie_name, path=settings.refresh_token_cookie_path)


def _csrf_token_for(refresh_token: str) -> str:
    # deterministic CSRF token tied to refresh token; sent as non-httpOnly cookie + header
    return hash_token("csrf:" + refresh_token)[:48]


def _set_csrf_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=_csrf_token_for(refresh_token),
        httponly=False,
        secure=settings.refresh_token_cookie_secure,
        samesite=settings.refresh_token_cookie_samesite,
        max_age=settings.refresh_token_expire_days * 24 * 3600,
        path=settings.refresh_token_cookie_path,
    )


def _clear_csrf_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(key=settings.csrf_cookie_name, path=settings.refresh_token_cookie_path)


def _validate_csrf(request: Request) -> None:
    settings = get_settings()
    cookie = request.cookies.get(settings.csrf_cookie_name)
    header = request.headers.get("x-csrf-token")
    if not cookie or not header or cookie != header:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="CSRF validation failed")


def register_user(db: Session, *, payload: RegisterIn, request: Request, response: Response) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="register", limit=settings.register_rate_limit_per_minute)
    email = _normalize_email(payload.email)
    tenant = resolve_tenant_for_registration(db, payload)
    existing = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email))
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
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
    # First user in a tenant becomes admin automatically (bootstrap convenience) except production? keep safe:
    user_count = db.scalar(select(func.count()).select_from(User).where(User.tenant_id == tenant.id)) or 0
    if int(user_count) == 1:
        assign_role_by_name(db, user=user, role_name="admin")
    token = create_email_verification_token(db, user_id=user.id, tenant_id=user.tenant_id)
    EmailService().send_verification_email(to_email=user.email, token=token)
    audit(db, action="auth.register", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    db.refresh(user)
    out = {"user": serialize_user(db, user), "email_verification_required": True}
    if settings.app_env != "production":
        out["verification_token_debug"] = token
    return out


def verify_email(db: Session, *, token: str, request: Request) -> dict:
    token_hash = hash_token(token)
    row = db.scalar(select(EmailVerificationToken).where(EmailVerificationToken.token_hash == token_hash))
    if not row or row.used_at is not None or row.expires_at < utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
    user = db.get(User, row.user_id)
    if not user:
        raise HTTPException(status_code=400, detail="Invalid token")
    row.used_at = utcnow()
    user.is_email_verified = True
    user.updated_at = utcnow()
    db.add(row); db.add(user)
    audit(db, action="auth.email_verified", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "Email verified"}


def resend_verification(db: Session, *, email: str, tenant_id: str | None, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="resend_verification", limit=5)
    email_n = _normalize_email(email)
    tenant = resolve_tenant_for_login(db, email=email_n, tenant_id=tenant_id)
    user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email_n))
    if not user:
        return {"message": "If the account exists, a verification email was sent"}
    if user.is_email_verified:
        return {"message": "Email is already verified"}
    token = create_email_verification_token(db, user_id=user.id, tenant_id=user.tenant_id)
    EmailService().send_verification_email(to_email=user.email, token=token)
    audit(db, action="auth.verification_resent", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    out = {"message": "If the account exists, a verification email was sent"}
    if settings.app_env != "production":
        out["verification_token_debug"] = token
    return out


def login_user(db: Session, *, email: str, password: str, tenant_id: str | None, request: Request, response: Response) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="login", limit=settings.login_rate_limit_per_minute)
    email_n = _normalize_email(email)
    tenant = resolve_tenant_for_login(db, email=email_n, tenant_id=tenant_id)
    user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email_n))
    generic_error = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    now = utcnow()
    if user and user.locked_until and user.locked_until > now:
        audit(db, action="auth.login_locked", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"until": user.locked_until.isoformat()})
        db.add(LoginAttempt(tenant_id=user.tenant_id, email=email_n, ip_address=request.client.host if request.client else "", success=False, reason="locked", created_at=now))
        db.commit()
        raise HTTPException(status_code=423, detail="Account temporarily locked. Try again later.")

    if not user or not user.password_hash or not verify_password(user.password_hash, password):
        if user:
            user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
            if user.failed_login_attempts >= 10:
                user.locked_until = now + timedelta(minutes=15)
                user.failed_login_attempts = 0
            user.updated_at = now
            db.add(user)
            db.add(LoginAttempt(tenant_id=user.tenant_id, email=email_n, ip_address=request.client.host if request.client else "", success=False, reason="bad_credentials", created_at=now))
            audit(db, action="auth.login_failed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
            db.commit()
        else:
            db.add(LoginAttempt(tenant_id=tenant.id, email=email_n, ip_address=request.client.host if request.client else "", success=False, reason="unknown_user", created_at=now))
            db.commit()
        raise generic_error

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    # reset failed attempts on successful password check
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now
    user.updated_at = now
    db.add(user)

    if not user.is_email_verified:
        db.add(LoginAttempt(tenant_id=user.tenant_id, email=email_n, ip_address=request.client.host if request.client else "", success=False, reason="email_not_verified", created_at=now))
        audit(db, action="auth.login_blocked_unverified", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        raise HTTPException(status_code=403, detail="Email verification required")

    if user.totp_enabled:
        challenge = create_access_token(subject=user.id, session_id="mfa", tenant_id=user.tenant_id, roles=[], permissions=["mfa:challenge"])
        # overwrite token type by embedding custom claim through jwt? easiest: make separate token
        from jwt import encode as jwt_encode
        challenge = jwt_encode(
            {"sub": user.id, "tenant_id": user.tenant_id, "type": "mfa_challenge", "iat": int(now.timestamp()), "exp": int((now + timedelta(minutes=5)).timestamp())},
            settings.secret_key,
            algorithm=settings.jwt_algorithm,
        )
        db.add(LoginAttempt(tenant_id=user.tenant_id, email=email_n, ip_address=request.client.host if request.client else "", success=True, reason="password_ok_mfa_required", created_at=now))
        audit(db, action="auth.login_mfa_challenge", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        return {
            "access_token": "",
            "token_type": "bearer",
            "expires_in": 0,
            "user": serialize_user(db, user),
            "mfa_required": True,
            "mfa_challenge_token": challenge,
        }

    access, session, refresh = _issue_tokens_for_user(db, user=user, request=request)
    _set_refresh_cookie(response, refresh)
    _set_csrf_cookie(response, refresh)
    db.add(LoginAttempt(tenant_id=user.tenant_id, email=email_n, ip_address=request.client.host if request.client else "", success=True, reason="ok", created_at=now))
    audit(db, action="auth.login_success", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"session_id": session.id})
    db.commit()
    return {
        "access_token": access,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": serialize_user(db, user),
        "mfa_required": False,
        "mfa_challenge_token": None,
    }

def verify_mfa_login(db: Session, *, challenge_token: str, code: str, request: Request, response: Response) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="mfa_login", limit=10)
    try:
        payload = decode_access_token(challenge_token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired MFA challenge")
    if payload.get("type") != "mfa_challenge":
        raise HTTPException(status_code=401, detail="Invalid MFA challenge")
    user = db.get(User, str(payload.get("sub")))
    if not user or not user.is_active or not user.totp_enabled or not user.totp_secret_encrypted:
        raise HTTPException(status_code=401, detail="Invalid MFA challenge")
    ok = False
    if code.strip():
        # try TOTP
        try:
            ok = verify_totp_code(decrypt_secret(user.totp_secret_encrypted), code)
        except Exception:
            ok = False
        if not ok:
            # try recovery code
            code_hash = hash_token(code.strip().upper())
            rc = db.scalar(select(RecoveryCode).where(RecoveryCode.user_id == user.id, RecoveryCode.code_hash == code_hash, RecoveryCode.used_at.is_(None)))
            if rc:
                rc.used_at = utcnow()
                db.add(rc)
                ok = True
    if not ok:
        audit(db, action="auth.mfa_failed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid MFA code")

    access, session, refresh = _issue_tokens_for_user(db, user=user, request=request)
    _set_refresh_cookie(response, refresh)
    _set_csrf_cookie(response, refresh)
    user.last_login_at = utcnow()
    user.updated_at = utcnow()
    db.add(user)
    db.add(LoginAttempt(tenant_id=user.tenant_id, email=user.email, ip_address=request.client.host if request.client else "", success=True, reason="mfa_ok", created_at=utcnow()))
    audit(db, action="auth.mfa_login_success", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"session_id": session.id})
    db.commit()
    return {
        "access_token": access,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": serialize_user(db, user),
        "mfa_required": False,
        "mfa_challenge_token": None,
    }


def refresh_tokens(db: Session, *, request: Request, response: Response) -> dict:
    settings = get_settings()
    _validate_csrf(request)
    token = request.cookies.get(settings.refresh_token_cookie_name)
    if not token:
        raise HTTPException(status_code=401, detail="Missing refresh token")
    token_hash = hash_token(token)
    session = db.scalar(select(SessionModel).where(SessionModel.refresh_token_hash == token_hash))
    if session is None:
        # possible reuse of previous token
        prev = db.scalar(select(SessionModel).where(SessionModel.previous_refresh_token_hash == token_hash))
        if prev is not None and prev.revoked_at is None:
            prev.revoked_at = utcnow()
            prev.revoked_reason = "refresh_token_reuse_detected"
            db.add(prev)
            audit(db, action="auth.refresh_reuse_detected", tenant_id=prev.tenant_id, actor_user_id=prev.user_id, target_user_id=prev.user_id, request=request, metadata={"session_id": prev.id})
            db.commit()
        _clear_refresh_cookie(response)
        _clear_csrf_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    if session.revoked_at is not None:
        _clear_refresh_cookie(response); _clear_csrf_cookie(response)
        raise HTTPException(status_code=401, detail="Session revoked")
    if session.expires_at < utcnow():
        revoke_session(db, session=session, reason="expired")
        db.commit()
        _clear_refresh_cookie(response); _clear_csrf_cookie(response)
        raise HTTPException(status_code=401, detail="Session expired")
    user = db.get(User, session.user_id)
    if not user or not user.is_active:
        revoke_session(db, session=session, reason="user_inactive")
        db.commit()
        _clear_refresh_cookie(response); _clear_csrf_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid session")
    try:
        new_refresh = rotate_session_refresh_token(db, session=session, presented_refresh_token=token)
    except ValueError:
        db.commit()
        _clear_refresh_cookie(response); _clear_csrf_cookie(response)
        raise HTTPException(status_code=401, detail="Refresh token invalid")
    roles = [r.name for r in get_user_roles(db, user)]
    perms = get_user_permissions(db, user)
    access = create_access_token(subject=user.id, session_id=session.id, tenant_id=user.tenant_id, roles=roles, permissions=perms)
    session.last_seen_at = utcnow()
    db.add(session)
    audit(db, action="auth.refresh_rotated", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"session_id": session.id})
    db.commit()
    _set_refresh_cookie(response, new_refresh)
    _set_csrf_cookie(response, new_refresh)
    return {"access_token": access, "token_type": "bearer", "expires_in": settings.access_token_expire_minutes * 60}


def logout(db: Session, *, request: Request, response: Response) -> dict:
    settings = get_settings()
    token = request.cookies.get(settings.refresh_token_cookie_name)
    if token:
        token_hash = hash_token(token)
        session = db.scalar(select(SessionModel).where(SessionModel.refresh_token_hash == token_hash))
        if session and session.revoked_at is None:
            revoke_session(db, session=session, reason="logout")
            audit(db, action="auth.logout", tenant_id=session.tenant_id, actor_user_id=session.user_id, target_user_id=session.user_id, request=request, metadata={"session_id": session.id})
            db.commit()
    _clear_refresh_cookie(response)
    _clear_csrf_cookie(response)
    return {"message": "Logged out"}


def forgot_password(db: Session, *, email: str, tenant_id: str | None, request: Request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="forgot_password", limit=settings.password_reset_rate_limit_per_minute)
    email_n = _normalize_email(email)
    tenant = resolve_tenant_for_login(db, email=email_n, tenant_id=tenant_id)
    user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email_n))
    if user and user.is_active:
        token = create_password_reset_token(db, user_id=user.id, tenant_id=user.tenant_id)
        EmailService().send_password_reset_email(to_email=user.email, token=token)
        audit(db, action="auth.password_reset_requested", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        if settings.app_env != "production":
            return {"message": "If the account exists, a reset email was sent", "reset_token_debug": token}
    return {"message": "If the account exists, a reset email was sent"}


def reset_password(db: Session, *, token: str, new_password: str, request: Request) -> dict:
    row = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(token)))
    if not row or row.used_at is not None or row.expires_at < utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user = db.get(User, row.user_id)
    if not user:
        raise HTTPException(status_code=400, detail="Invalid token")
    row.used_at = utcnow()
    user.password_hash = hash_password(new_password)
    user.token_version = (user.token_version or 0) + 1
    user.updated_at = utcnow()
    db.add(row); db.add(user)
    revoke_all_user_sessions(db, user_id=user.id, tenant_id=user.tenant_id, reason="password_reset")
    audit(db, action="auth.password_reset_completed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "Password reset successful"}


def change_password(db: Session, *, user: User, current_password: str, new_password: str, request: Request) -> dict:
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


def setup_2fa(db: Session, *, user: User) -> dict:
    if user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA is already enabled")
    setup = generate_totp_setup(account_name=user.email)
    user.totp_secret_encrypted = encrypt_secret(setup.secret)
    user.totp_confirmed_at = None
    user.updated_at = utcnow()
    db.add(user)
    db.commit()
    # QR code as data URL (PNG) using qrcode
    import qrcode
    img = qrcode.make(setup.otpauth_uri)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    data_url = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("utf-8")
    return {"secret": setup.secret, "otpauth_uri": setup.otpauth_uri, "qr_code_data_url": data_url}


def confirm_2fa(db: Session, *, user: User, code: str, request: Request) -> dict:
    if not user.totp_secret_encrypted:
        raise HTTPException(status_code=400, detail="2FA setup not started")
    try:
        secret = decrypt_secret(user.totp_secret_encrypted)
    except Exception:
        raise HTTPException(status_code=500, detail="TOTP encryption key misconfigured")
    if not verify_totp_code(secret, code):
        raise HTTPException(status_code=400, detail="Invalid 2FA code")
    user.totp_enabled = True
    user.totp_confirmed_at = utcnow()
    user.updated_at = utcnow()
    # generate recovery codes
    codes = [generate_recovery_code() for _ in range(10)]
    # remove old unused
    old = db.scalars(select(RecoveryCode).where(RecoveryCode.user_id == user.id)).all()
    for r in old:
        db.delete(r)
    for c in codes:
        db.add(RecoveryCode(tenant_id=user.tenant_id, user_id=user.id, code_hash=hash_token(c), used_at=None, created_at=utcnow()))
    db.add(user)
    audit(db, action="auth.2fa_enabled", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"recovery_codes": codes}


def disable_2fa(db: Session, *, user: User, password: str, code: str | None, request: Request) -> dict:
    if not user.password_hash or not verify_password(user.password_hash, password):
        raise HTTPException(status_code=400, detail="Invalid password")
    if user.totp_enabled:
        if not code:
            raise HTTPException(status_code=400, detail="2FA code required")
        secret = decrypt_secret(user.totp_secret_encrypted) if user.totp_secret_encrypted else ""
        if not secret or not verify_totp_code(secret, code):
            # allow recovery code too
            rc = db.scalar(select(RecoveryCode).where(RecoveryCode.user_id == user.id, RecoveryCode.code_hash == hash_token(code.strip().upper()), RecoveryCode.used_at.is_(None)))
            if not rc:
                raise HTTPException(status_code=400, detail="Invalid 2FA code")
            rc.used_at = utcnow(); db.add(rc)
    user.totp_enabled = False
    user.totp_secret_encrypted = None
    user.totp_confirmed_at = None
    user.updated_at = utcnow()
    for r in db.scalars(select(RecoveryCode).where(RecoveryCode.user_id == user.id)).all():
        db.delete(r)
    db.add(user)
    audit(db, action="auth.2fa_disabled", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "2FA disabled"}


def regenerate_recovery_codes(db: Session, *, user: User, request: Request) -> dict:
    if not user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA is not enabled")
    for r in db.scalars(select(RecoveryCode).where(RecoveryCode.user_id == user.id)).all():
        db.delete(r)
    codes = [generate_recovery_code() for _ in range(10)]
    for c in codes:
        db.add(RecoveryCode(tenant_id=user.tenant_id, user_id=user.id, code_hash=hash_token(c), used_at=None, created_at=utcnow()))
    audit(db, action="auth.recovery_codes_regenerated", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"recovery_codes": codes}


def list_sessions(db: Session, *, user: User) -> list[dict]:
    rows = db.scalars(select(SessionModel).where(SessionModel.user_id == user.id, SessionModel.tenant_id == user.tenant_id).order_by(SessionModel.created_at.desc())).all()
    now = utcnow()
    return [
        {
            "id": s.id,
            "created_at": s.created_at,
            "last_seen_at": s.last_seen_at,
            "expires_at": s.expires_at,
            "revoked_at": s.revoked_at,
            "ip_address": s.ip_address,
            "user_agent": s.user_agent,
            "device_label": s.device_label,
            "is_current": False,
            "is_active": s.revoked_at is None and s.expires_at > now,
        }
        for s in rows
    ]


def revoke_user_session(db: Session, *, user: User, session_id: str, request: Request) -> dict:
    s = db.get(SessionModel, session_id)
    if not s or s.user_id != user.id or s.tenant_id != user.tenant_id:
        raise HTTPException(status_code=404, detail="Session not found")
    revoke_session(db, session=s, reason="revoked_by_user")
    audit(db, action="auth.session_revoked", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"session_id": s.id})
    db.commit()
    return {"message": "Session revoked"}


def revoke_all_sessions(db: Session, *, user: User, request: Request, except_session_id: str | None = None) -> dict:
    rows = db.scalars(select(SessionModel).where(SessionModel.user_id == user.id, SessionModel.tenant_id == user.tenant_id, SessionModel.revoked_at.is_(None))).all()
    n = 0
    for s in rows:
        if except_session_id and s.id == except_session_id:
            continue
        revoke_session(db, session=s, reason="revoked_all")
        n += 1
    audit(db, action="auth.sessions_revoked_all", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request, metadata={"count": n})
    db.commit()
    return {"message": f"Revoked {n} sessions"}
