from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import generate_token, hash_token, utcnow
from app.models.auth import EmailVerificationToken, PasswordResetToken, Session as SessionModel


@dataclass
class IssuedSession:
    session: SessionModel
    refresh_token: str


def issue_session(
    db: Session,
    *,
    user_id: str,
    tenant_id: str,
    user_agent: str,
    ip_address: str,
    device_label: str = "",
) -> IssuedSession:
    settings = get_settings()
    now = utcnow()
    refresh_token = generate_token(48)
    session = SessionModel(
        tenant_id=tenant_id,
        user_id=user_id,
        refresh_token_hash=hash_token(refresh_token),
        previous_refresh_token_hash=None,
        user_agent=(user_agent or "")[:512],
        ip_address=(ip_address or "")[:64],
        device_label=(device_label or "")[:200],
        created_at=now,
        last_seen_at=now,
        expires_at=now + timedelta(days=settings.refresh_token_expire_days),
        revoked_at=None,
        revoked_reason=None,
    )
    db.add(session)
    db.flush()
    return IssuedSession(session=session, refresh_token=refresh_token)


def rotate_session_refresh_token(db: Session, *, session: SessionModel, presented_refresh_token: str) -> str:
    settings = get_settings()
    now = utcnow()
    presented_hash = hash_token(presented_refresh_token)
    if session.previous_refresh_token_hash and presented_hash == session.previous_refresh_token_hash:
        session.revoked_at = now
        session.revoked_reason = "refresh_token_reuse_detected"
        db.add(session)
        db.flush()
        raise ValueError("refresh_token_reuse_detected")
    if presented_hash != session.refresh_token_hash:
        raise ValueError("refresh_token_mismatch")

    new_refresh = generate_token(48)
    session.previous_refresh_token_hash = session.refresh_token_hash
    session.refresh_token_hash = hash_token(new_refresh)
    session.last_seen_at = now
    session.expires_at = now + timedelta(days=settings.refresh_token_expire_days)
    db.add(session)
    db.flush()
    return new_refresh


def revoke_session(db: Session, *, session: SessionModel, reason: str) -> None:
    if session.revoked_at is None:
        session.revoked_at = utcnow()
        session.revoked_reason = reason
        db.add(session)
        db.flush()


def revoke_all_user_sessions(db: Session, *, user_id: str, tenant_id: str, reason: str) -> int:
    now = utcnow()
    sessions = list(
        db.scalars(
            select(SessionModel).where(
                SessionModel.user_id == user_id,
                SessionModel.tenant_id == tenant_id,
                SessionModel.revoked_at.is_(None),
            )
        ).all()
    )
    for s in sessions:
        s.revoked_at = now
        s.revoked_reason = reason
        db.add(s)
    db.flush()
    return len(sessions)


def create_email_verification_token(db: Session, *, user_id: str, tenant_id: str) -> str:
    settings = get_settings()
    token = generate_token(32)
    now = utcnow()
    stale = db.scalars(
        select(EmailVerificationToken).where(
            EmailVerificationToken.user_id == user_id,
            EmailVerificationToken.tenant_id == tenant_id,
            EmailVerificationToken.used_at.is_(None),
        )
    ).all()
    for row in stale:
        row.used_at = now
        db.add(row)
    db.add(
        EmailVerificationToken(
            tenant_id=tenant_id,
            user_id=user_id,
            token_hash=hash_token(token),
            created_at=now,
            expires_at=now + timedelta(minutes=settings.email_verification_token_expire_minutes),
            used_at=None,
        )
    )
    db.flush()
    return token


def create_password_reset_token(db: Session, *, user_id: str, tenant_id: str) -> str:
    settings = get_settings()
    token = generate_token(32)
    now = utcnow()
    stale = db.scalars(
        select(PasswordResetToken).where(
            PasswordResetToken.user_id == user_id,
            PasswordResetToken.tenant_id == tenant_id,
            PasswordResetToken.used_at.is_(None),
        )
    ).all()
    for row in stale:
        row.used_at = now
        db.add(row)
    db.add(
        PasswordResetToken(
            tenant_id=tenant_id,
            user_id=user_id,
            token_hash=hash_token(token),
            created_at=now,
            expires_at=now + timedelta(minutes=settings.password_reset_token_expire_minutes),
            used_at=None,
        )
    )
    db.flush()
    return token
