from __future__ import annotations

import base64
import io

import qrcode
from fastapi import HTTPException
from qrcode.image.svg import SvgPathImage
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.core.security import generate_recovery_code, hash_token, utcnow
from app.core.security_state import security_state
from app.core.totp import decrypt_secret, encrypt_secret, generate_totp_setup, verify_totp_code
from app.models.auth import RecoveryCode, User
from app.services.audit_service import audit


def setup_2fa(db: Session, *, user: User, request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="2fa_setup", limit=settings.mfa_rate_limit_per_minute)
    if user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA is already enabled")
    setup = generate_totp_setup(account_name=user.email)
    user.totp_secret_encrypted = encrypt_secret(setup.secret)
    user.totp_confirmed_at = None
    user.updated_at = utcnow()
    db.add(user)
    audit(db, action="auth.2fa_setup_started", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    img = qrcode.make(setup.otpauth_uri, image_factory=SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    data_url = "data:image/svg+xml;base64," + base64.b64encode(buf.getvalue()).decode("utf-8")
    return {"secret": setup.secret, "otpauth_uri": setup.otpauth_uri, "qr_code_data_url": data_url}


def confirm_2fa(db: Session, *, user: User, code: str, request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="2fa_confirm", limit=settings.mfa_rate_limit_per_minute)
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
    codes = _generate_recovery_codes(db, user)
    db.add(user)
    audit(db, action="auth.2fa_enabled", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"recovery_codes": codes}


def disable_2fa(db: Session, *, user: User, password: str, code: str | None, request) -> dict:
    from app.core.security import verify_password

    settings = get_settings()
    enforce_rate_limit(request, scope="2fa_disable", limit=settings.mfa_rate_limit_per_minute)
    if not user.password_hash or not verify_password(user.password_hash, password):
        raise HTTPException(status_code=400, detail="Invalid password")
    if user.totp_enabled:
        if not code:
            raise HTTPException(status_code=400, detail="2FA code required")
        secret = decrypt_secret(user.totp_secret_encrypted) if user.totp_secret_encrypted else ""
        if not secret or not verify_totp_code(secret, code):
            rc = db.scalar(
                select(RecoveryCode).where(
                    RecoveryCode.user_id == user.id,
                    RecoveryCode.code_hash == hash_token(code.strip().upper()),
                    RecoveryCode.used_at.is_(None),
                )
            )
            if not rc:
                raise HTTPException(status_code=400, detail="Invalid 2FA code")
            rc.used_at = utcnow()
            db.add(rc)
    user.totp_enabled = False
    user.totp_secret_encrypted = None
    user.totp_confirmed_at = None
    user.updated_at = utcnow()
    _clear_recovery_codes(db, user)
    db.add(user)
    audit(db, action="auth.2fa_disabled", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"message": "2FA disabled"}


def regenerate_recovery_codes(db: Session, *, user: User, request) -> dict:
    settings = get_settings()
    enforce_rate_limit(request, scope="2fa_recovery_regen", limit=settings.mfa_rate_limit_per_minute)
    if not user.totp_enabled:
        raise HTTPException(status_code=400, detail="2FA is not enabled")
    _clear_recovery_codes(db, user)
    codes = _generate_recovery_codes(db, user)
    audit(db, action="auth.recovery_codes_regenerated", tenant_id=user.tenant_id, actor_user_id=user.id, target_user_id=user.id, request=request)
    db.commit()
    return {"recovery_codes": codes}


def verify_mfa_code_or_recovery(db: Session, *, user: User, code: str) -> bool:
    if not code.strip():
        return False
    try:
        if verify_totp_code(decrypt_secret(user.totp_secret_encrypted), code):
            return True
    except Exception:
        pass
    code_hash = hash_token(code.strip().upper())
    rc = db.scalar(
        select(RecoveryCode).where(
            RecoveryCode.user_id == user.id,
            RecoveryCode.code_hash == code_hash,
            RecoveryCode.used_at.is_(None),
        )
    )
    if rc:
        rc.used_at = utcnow()
        db.add(rc)
        return True
    return False


def consume_mfa_challenge(jti: str) -> bool:
    settings = get_settings()
    return security_state.consume_one_time(f"mfa:challenge:{jti}", settings.mfa_challenge_expire_minutes * 60)


def _generate_recovery_codes(db: Session, user: User) -> list[str]:
    codes = [generate_recovery_code() for _ in range(10)]
    for c in codes:
        db.add(RecoveryCode(tenant_id=user.tenant_id, user_id=user.id, code_hash=hash_token(c), used_at=None, created_at=utcnow()))
    return codes


def _clear_recovery_codes(db: Session, user: User) -> None:
    for r in db.scalars(select(RecoveryCode).where(RecoveryCode.user_id == user.id)).all():
        db.delete(r)
