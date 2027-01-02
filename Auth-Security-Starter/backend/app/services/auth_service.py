from __future__ import annotations

import secrets

from fastapi import HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import get_csrf_token_for, validate_csrf_and_origin
from app.core.rate_limit import enforce_rate_limit
from app.core.security import (
    constant_time_compare,
    create_access_token,
    create_mfa_challenge_token,
    decode_token,
    hash_password,
    hash_token,
    needs_password_rehash,
    utcnow,
    verify_password,
)
from app.models.auth import Session as SessionModel, User
from app.services.audit_service import audit
from app.services.mfa_service import consume_mfa_challenge, verify_mfa_code_or_recovery
from app.services.password_service import (
    change_password,
    forgot_password,
    handle_failed_login,
    log_attempt,
    register_user,
    resend_verification,
    reset_password,
    verify_email,
)
from app.services.rbac_service import get_user_permissions, get_user_roles
from app.services.session_service import (
    detect_suspicious_session,
    list_user_sessions,
    revoke_all_user_sessions_except,
    revoke_user_session,
)
from app.services.tenant_service import normalize_email, resolve_tenant_for_login
from app.services.token_service import issue_session, revoke_all_user_sessions, revoke_session, rotate_session_refresh_token


_dummy_password_hash: str | None = None


def _verify_dummy_password(password: str) -> None:
    global _dummy_password_hash
    if _dummy_password_hash is None:
        _dummy_password_hash = hash_password(secrets.token_urlsafe(32))
    verify_password(_dummy_password_hash, password)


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
    access = create_access_token(
        subject=user.id,
        session_id=issued.session.id,
        tenant_id=user.tenant_id,
        roles=roles,
        permissions=perms,
        token_version=user.token_version or 0,
    )
    return access, issued.session, issued.refresh_token


def set_refresh_cookie(response: Response, refresh_token: str) -> None:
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
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=get_csrf_token_for(refresh_token),
        httponly=False,
        secure=settings.refresh_token_cookie_secure,
        samesite=settings.refresh_token_cookie_samesite,
        max_age=settings.refresh_token_expire_days * 24 * 3600,
        path="/",
    )


def clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(key=settings.refresh_token_cookie_name, path=settings.refresh_token_cookie_path)
    response.delete_cookie(key=settings.csrf_cookie_name, path="/")


def login_user(db: Session, *, email: str, password: str, tenant_id: str | None, request: Request, response: Response) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="login", limit=settings.login_rate_limit_per_minute)
    email_n = normalize_email(email)
    tenant = resolve_tenant_for_login(db, email=email_n, tenant_id=tenant_id)
    user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email_n))
    generic_error = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    now = utcnow()

    if user and user.locked_until and user.locked_until > now:
        log_attempt(db, tenant_id=user.tenant_id, email=email_n, request=request, success=False, reason="locked")
        audit(db, action="auth.login_locked", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        raise HTTPException(status_code=423, detail="Account temporarily locked. Try again later.")

    if not user or not user.password_hash:
        _verify_dummy_password(password)
        handle_failed_login(db, user=user, tenant_id=tenant.id, email=email_n, request=request)
        raise generic_error

    if not verify_password(user.password_hash, password):
        handle_failed_login(db, user=user, tenant_id=tenant.id, email=email_n, request=request)
        raise generic_error

    if needs_password_rehash(user.password_hash):
        user.password_hash = hash_password(password)

    if not user.is_active:
        audit(db, action="auth.login_disabled", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        raise generic_error

    user.failed_login_attempts = 0
    user.locked_until = None
    user.updated_at = now
    db.add(user)

    if not user.is_email_verified:
        log_attempt(db, tenant_id=user.tenant_id, email=email_n, request=request, success=False, reason="email_not_verified")
        audit(db, action="auth.login_blocked_unverified", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        raise HTTPException(status_code=403, detail="Email verification required")

    if user.totp_enabled:
        challenge = create_mfa_challenge_token(user_id=user.id, tenant_id=user.tenant_id)
        log_attempt(db, tenant_id=user.tenant_id, email=email_n, request=request, success=True, reason="password_ok_mfa_required")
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
    set_refresh_cookie(response, refresh)
    user.last_login_at = now
    db.add(user)
    log_attempt(db, tenant_id=user.tenant_id, email=email_n, request=request, success=True, reason="ok")
    detect_suspicious_session(db, user=user, ip_address=request.client.host if request.client else "", request=request)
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
    enforce_rate_limit(request, scope="mfa_login", limit=settings.mfa_rate_limit_per_minute)
    try:
        payload = decode_token(challenge_token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired MFA challenge")
    if payload.get("type") != "mfa_challenge":
        raise HTTPException(status_code=401, detail="Invalid MFA challenge")
    jti = str(payload.get("jti") or "")
    if not jti:
        raise HTTPException(status_code=401, detail="Invalid MFA challenge")
    user = db.get(User, str(payload.get("sub")))
    if (
        not user
        or not user.is_active
        or not user.is_email_verified
        or not user.totp_enabled
        or not user.totp_secret_encrypted
        or (settings.tenant_mode_enabled and payload.get("tenant_id") != user.tenant_id)
    ):
        raise HTTPException(status_code=401, detail="Invalid MFA challenge")

    if not verify_mfa_code_or_recovery(db, user=user, code=code):
        audit(db, action="auth.mfa_failed", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid MFA code")

    if not consume_mfa_challenge(jti):
        raise HTTPException(status_code=401, detail="Invalid or already used MFA challenge")
    access, session, refresh = _issue_tokens_for_user(db, user=user, request=request)
    set_refresh_cookie(response, refresh)
    user.last_login_at = utcnow()
    db.add(user)
    log_attempt(db, tenant_id=user.tenant_id, email=user.email, request=request, success=True, reason="mfa_ok")
    detect_suspicious_session(db, user=user, ip_address=request.client.host if request.client else "", request=request)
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
    enforce_rate_limit(request, scope="refresh", limit=settings.refresh_rate_limit_per_minute)
    validate_csrf_and_origin(request)
    token = request.cookies.get(settings.refresh_token_cookie_name)
    if not token:
        raise HTTPException(status_code=401, detail="Missing refresh token")
    if not constant_time_compare(request.headers.get("x-csrf-token", ""), get_csrf_token_for(token)):
        raise HTTPException(status_code=403, detail="CSRF validation failed")
    token_hash = hash_token(token)
    session = db.scalar(select(SessionModel).where(SessionModel.refresh_token_hash == token_hash))
    if session is None:
        previous = db.scalar(select(SessionModel).where(SessionModel.previous_refresh_token_hash == token_hash))
        if previous is not None:
            reason = "refresh_token_reuse_detected"
            if previous.revoked_at is None:
                revoke_all_user_sessions(db, user_id=previous.user_id, tenant_id=previous.tenant_id, reason=reason)
            audit(
                db,
                action="auth.refresh_reuse_detected",
                tenant_id=previous.tenant_id,
                actor_user_id=previous.user_id,
                target_user_id=previous.user_id,
                request=request,
                metadata={"session_id": previous.id},
            )
            db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    if session.revoked_at is not None:
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Session revoked")
    if session.expires_at <= utcnow():
        revoke_session(db, session=session, reason="expired")
        db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Session expired")
    user = db.get(User, session.user_id)
    if not user or not user.is_active:
        revoke_session(db, session=session, reason="user_inactive")
        db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid session")

    try:
        new_refresh = rotate_session_refresh_token(db, session=session, presented_refresh_token=token)
    except ValueError:
        db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    roles = [r.name for r in get_user_roles(db, user)]
    perms = get_user_permissions(db, user)
    access = create_access_token(
        subject=user.id,
        session_id=session.id,
        tenant_id=user.tenant_id,
        roles=roles,
        permissions=perms,
        token_version=user.token_version or 0,
    )
    audit(
        db,
        action="auth.refresh_rotated",
        tenant_id=user.tenant_id,
        actor_user_id=user.id,
        target_user_id=user.id,
        request=request,
        metadata={"session_id": session.id},
    )
    db.commit()
    set_refresh_cookie(response, new_refresh)
    return {"access_token": access, "token_type": "bearer", "expires_in": settings.access_token_expire_minutes * 60}


def logout(db: Session, *, request: Request, response: Response) -> dict:
    settings = get_settings()
    validate_csrf_and_origin(request)
    token = request.cookies.get(settings.refresh_token_cookie_name)
    if token:
        if not constant_time_compare(request.headers.get("x-csrf-token", ""), get_csrf_token_for(token)):
            raise HTTPException(status_code=403, detail="CSRF validation failed")
        session = db.scalar(select(SessionModel).where(SessionModel.refresh_token_hash == hash_token(token)))
        if session and session.revoked_at is None:
            revoke_session(db, session=session, reason="logout")
            audit(db, action="auth.logout", tenant_id=session.tenant_id, actor_user_id=session.user_id, target_user_id=session.user_id, request=request, metadata={"session_id": session.id})
            db.commit()
    clear_refresh_cookie(response)
    return {"message": "Logged out"}


def logout_all(db: Session, *, request: Request, response: Response) -> dict:
    settings = get_settings()
    validate_csrf_and_origin(request)
    token = request.cookies.get(settings.refresh_token_cookie_name)
    if token:
        if not constant_time_compare(request.headers.get("x-csrf-token", ""), get_csrf_token_for(token)):
            raise HTTPException(status_code=403, detail="CSRF validation failed")
        session = db.scalar(select(SessionModel).where(SessionModel.refresh_token_hash == hash_token(token)))
        if session and session.revoked_at is None:
            count = revoke_all_user_sessions(db, user_id=session.user_id, tenant_id=session.tenant_id, reason="logout_all")
            audit(
                db,
                action="auth.logout_all",
                tenant_id=session.tenant_id,
                actor_user_id=session.user_id,
                target_user_id=session.user_id,
                request=request,
                metadata={"count": count},
            )
            db.commit()
    clear_refresh_cookie(response)
    return {"message": "Logged out from all devices"}
