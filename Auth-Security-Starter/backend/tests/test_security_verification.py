from __future__ import annotations

from datetime import timedelta

import jwt
import pyotp
from sqlalchemy import select, text

from app.core.config import get_settings
from app.core.security import create_access_token, decode_token, hash_password, hash_token, utcnow, verify_password
from app.db import session as db_session
from app.models.auth import (
    EmailVerificationToken,
    PasswordResetToken,
    RecoveryCode,
    Role,
    Tenant,
    User,
)
from app.services.rbac_service import assign_role_by_name, ensure_default_rbac
from tests.conftest import login, register_and_verify


def _db():
    return db_session.SessionLocal()


def _promote_to_admin(email: str) -> str:
    db = _db()
    try:
        user = db.scalar(select(User).where(User.email == email))
        assert user is not None
        assign_role_by_name(db, user=user, role_name="admin")
        db.commit()
        return user.id
    finally:
        db.close()


def test_password_hashing_uses_salted_argon2id(client, mail):
    register_and_verify(client, mail)
    db = _db()
    try:
        user = db.scalar(select(User).where(User.email == "alice@example.com"))
        assert user is not None
        stored = user.password_hash
        assert stored and stored.startswith("$argon2id$")
        assert verify_password(stored, "StrongPass123!")
        assert not verify_password(stored, "WrongPass123!")
        assert stored != hash_password("StrongPass123!")
    finally:
        db.close()


def test_jwt_validation_and_tampering(client, mail):
    register_and_verify(client, mail)
    data = login(client)
    token = data["access_token"]
    payload = decode_token(token)
    assert payload["type"] == "access"
    assert payload["sub"] and payload["sid"] and payload["ver"] == 0

    header, body, signature = token.split(".")
    tampered = f"{header}.{body}.{signature[:-2]}AA"
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tampered}"}).status_code == 401

    settings = get_settings()
    challenge = jwt.encode(
        {"sub": payload["sub"], "sid": payload["sid"], "type": "mfa_challenge", "exp": payload["exp"]},
        settings.secret_key,
        algorithm=settings.jwt_algorithm,
    )
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {challenge}"}).status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": token}).status_code == 401

    no_sid = jwt.encode({k: v for k, v in payload.items() if k != "sid"}, settings.secret_key, algorithm=settings.jwt_algorithm)
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {no_sid}"}).status_code == 401


def test_expired_tokens_are_rejected(client, mail):
    register_and_verify(client, mail)
    data = login(client)
    payload = decode_token(data["access_token"])
    settings = get_settings()
    expired = jwt.encode({**payload, "exp": payload["iat"] - 10}, settings.secret_key, algorithm=settings.jwt_algorithm)
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    db = _db()
    try:
        verify_row = db.scalar(select(EmailVerificationToken))
        assert verify_row is not None
        verify_row.used_at = None
        verify_row.expires_at = utcnow() - timedelta(minutes=1)
        db.commit()
    finally:
        db.close()
    assert client.post("/api/v1/auth/verify-email", json={"token": mail.verification_tokens[-1]}).status_code == 400

    assert client.post("/api/v1/auth/forgot-password", json={"email": "alice@example.com"}).status_code == 200
    reset_token = mail.reset_tokens[-1]
    db = _db()
    try:
        row = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(reset_token)))
        assert row is not None
        row.expires_at = utcnow() - timedelta(minutes=1)
        db.commit()
    finally:
        db.close()
    assert client.post("/api/v1/auth/reset-password", json={"token": reset_token, "new_password": "AnotherStrong123!"}).status_code == 400


def test_refresh_rate_limited(client, mail, monkeypatch):
    register_and_verify(client, mail)
    login(client)
    from app.core.config import get_settings
    settings = get_settings()
    monkeypatch.setattr(settings, "refresh_rate_limit_per_minute", 2)
    responses = []
    for _ in range(5):
        csrf = client.cookies.get("ass_csrf")
        assert csrf
        responses.append(client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf}))
    assert any(r.status_code == 429 for r in responses)


def test_reset_password_rate_limited(client, mail, monkeypatch):
    from app.core.config import get_settings
    settings = get_settings()
    monkeypatch.setattr(settings, "password_reset_rate_limit_per_minute", 2)
    responses = []
    for _ in range(4):
        responses.append(client.post("/api/v1/auth/reset-password", json={"token": "bad-token", "new_password": "AnotherStrong123!"}))
    assert any(r.status_code == 429 for r in responses)


def test_refresh_rotation_and_reuse_detection_revokes_all_sessions(client, mail):
    register_and_verify(client, mail)
    first = login(client)
    second = login(client)
    first_csrf = client.cookies.get("ass_csrf")
    first_refresh = client.cookies.get("ass_refresh")
    assert first_csrf and first_refresh

    rotated = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": first_csrf})
    assert rotated.status_code == 200
    assert rotated.json()["access_token"]

    client.cookies.set("ass_refresh", first_refresh)
    client.cookies.set("ass_csrf", first_csrf)
    replay = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": first_csrf})
    assert replay.status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {first['access_token']}"}).status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {second['access_token']}"}).status_code == 401

    admin_id = _promote_to_admin("alice@example.com")
    db = _db()
    try:
        events = db.execute(text("SELECT action FROM audit_logs WHERE actor_user_id = :uid"), {"uid": admin_id}).all()
        assert any(row[0] == "auth.refresh_reuse_detected" for row in events)
    finally:
        db.close()


def test_session_revocation_invalidates_bearer_and_refresh(client, mail):
    register_and_verify(client, mail)
    data = login(client)
    headers = {"Authorization": f"Bearer {data['access_token']}"}
    sessions = client.get("/api/v1/security/sessions", headers=headers).json()["items"]
    current = next(s for s in sessions if s["is_current"])
    csrf = client.cookies.get("ass_csrf")
    assert csrf

    revoked = client.post(f"/api/v1/security/sessions/{current['id']}/revoke", headers=headers)
    assert revoked.status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    assert client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf}).status_code == 401


def test_csrf_and_origin_protection(client, mail):
    register_and_verify(client, mail)
    login(client)
    csrf = client.cookies.get("ass_csrf")
    assert csrf
    assert client.post("/api/v1/auth/refresh").status_code == 403
    assert client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": "wrong"}).status_code == 403
    assert client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example.com"}).status_code == 403
    assert client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf, "Origin": "http://localhost:3000"}).status_code == 200
    assert client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example.com"}).status_code == 403
    assert client.post("/api/v1/auth/logout").status_code == 403
    assert client.post("/api/v1/auth/logout-all").status_code == 403
    assert client.post("/api/v1/auth/logout-all", headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example.com"}).status_code == 403


def test_rate_limiting_enforced(client, mail, monkeypatch):
    monkeypatch.setenv("LOGIN_RATE_LIMIT_PER_MINUTE", "3")
    get_settings.cache_clear()
    from app.core.rate_limit import rate_limiter

    rate_limiter._memory.clear()
    statuses = [client.post("/api/v1/auth/login", json={"email": "nobody@example.com", "password": "StrongPass123!"}).status_code for _ in range(5)]
    assert statuses[:3] == [401, 401, 401]
    assert statuses[3:] == [429, 429]
    get_settings.cache_clear()


def test_account_recovery_is_generic_and_invalidates_stale_tokens(client, mail):
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": "unknown@example.com"})
    assert unknown.status_code == 200
    assert unknown.json() == {"message": "If the account exists, a reset email was sent"}
    assert mail.reset_tokens == []

    register_and_verify(client, mail)
    token_a = login(client)["access_token"]
    assert client.post("/api/v1/auth/forgot-password", json={"email": "alice@example.com"}).status_code == 200
    first = mail.reset_tokens[-1]
    assert client.post("/api/v1/auth/forgot-password", json={"email": "alice@example.com"}).status_code == 200
    second = mail.reset_tokens[-1]
    assert first != second

    assert client.post("/api/v1/auth/reset-password", json={"token": first, "new_password": "StaleReset123!"}).status_code == 400
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code == 200

    assert client.post("/api/v1/auth/reset-password", json={"token": second, "new_password": "FreshReset123!"}).status_code == 200
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code == 401
    assert login(client, password="FreshReset123!")["access_token"]


def test_resend_verification_invalidates_stale_verification_token(client, mail):
    r = client.post("/api/v1/auth/register", json={"email": "verify@example.com", "password": "StrongPass123!"})
    assert r.status_code == 200
    first = mail.verification_tokens[-1]
    assert client.post("/api/v1/auth/resend-verification", json={"email": "verify@example.com"}).status_code == 200
    second = mail.verification_tokens[-1]
    assert first != second
    assert client.post("/api/v1/auth/verify-email", json={"token": first}).status_code == 400
    assert client.post("/api/v1/auth/verify-email", json={"token": second}).status_code == 200


def test_superadmin_cannot_assign_cross_tenant_role(client, mail, monkeypatch):
    monkeypatch.setenv("TENANT_MODE", "enabled")
    get_settings.cache_clear()
    from app.core.rate_limit import rate_limiter

    rate_limiter._memory.clear()
    db = _db()
    try:
        now = utcnow()
        tenant_a = Tenant(name="Tenant A", slug="tenant-a-super", is_active=True, created_at=now, updated_at=now)
        tenant_b = Tenant(name="Tenant B", slug="tenant-b-super", is_active=True, created_at=now, updated_at=now)
        db.add_all([tenant_a, tenant_b])
        db.flush()
        ensure_default_rbac(db, tenant_id=tenant_a.id)
        ensure_default_rbac(db, tenant_id=tenant_b.id)
        superadmin = User(tenant_id=tenant_a.id, email="super@tenant-a.example", full_name="Super", password_hash=hash_password("StrongPass123!"), is_active=True, is_email_verified=True, is_superadmin=True, created_at=now, updated_at=now)
        user_b = User(tenant_id=tenant_b.id, email="member@tenant-b.example", full_name="Member", password_hash=hash_password("StrongPass123!"), is_active=True, is_email_verified=True, created_at=now, updated_at=now)
        db.add_all([superadmin, user_b])
        db.flush()
        role_a_id = db.scalar(select(Role.id).where(Role.tenant_id == tenant_a.id, Role.name == "admin"))
        db.commit()
        tenant_a_id = tenant_a.id
        user_b_id = user_b.id
    finally:
        db.close()

    r = client.post("/api/v1/auth/login", json={"email": "super@tenant-a.example", "password": "StrongPass123!", "tenant_id": tenant_a_id})
    assert r.status_code == 200, r.text
    headers = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.post(f"/api/v1/admin/users/{user_b_id}/roles", json={"role_id": role_a_id}, headers=headers).status_code == 404
    db = _db()
    try:
        db.expire_all()
        user_b = db.get(User, user_b_id)
        assert all(role.id != role_a_id for role in user_b.roles)
    finally:
        db.close()
    get_settings.cache_clear()


def test_mfa_recovery_codes_are_hashed_and_single_use(client, mail):
    register_and_verify(client, mail)
    headers = {"Authorization": f"Bearer {login(client)['access_token']}"}
    setup = client.post("/api/v1/security/2fa/setup", headers=headers)
    secret = setup.json()["secret"]
    confirm = client.post("/api/v1/security/2fa/confirm", json={"code": pyotp.TOTP(secret).now()}, headers=headers)
    assert confirm.status_code == 200
    codes = confirm.json()["recovery_codes"]
    assert len(codes) == 10

    db = _db()
    try:
        rows = db.scalars(select(RecoveryCode)).all()
        assert len(rows) == 10
        assert all(len(r.code_hash) == 64 and r.code_hash != c for r in rows for c in codes)
    finally:
        db.close()

    login1 = client.post("/api/v1/auth/login", json={"email": "alice@example.com", "password": "StrongPass123!"}).json()
    used = client.post("/api/v1/auth/2fa/verify", json={"challenge_token": login1["mfa_challenge_token"], "code": codes[0]})
    assert used.status_code == 200
    login2 = client.post("/api/v1/auth/login", json={"email": "alice@example.com", "password": "StrongPass123!"}).json()
    reused = client.post("/api/v1/auth/2fa/verify", json={"challenge_token": login2["mfa_challenge_token"], "code": codes[0]})
    assert reused.status_code == 401


def test_security_headers_and_no_secret_exposure(client, mail, caplog):
    with caplog.at_level("DEBUG"):
        register_and_verify(client, mail)
        login(client)
        config = client.get("/api/v1/config").json()
        assert "secret_key" not in config and "totp_encryption_key" not in config and "smtp_password" not in config

    assert "test-secret-key-at-least-32-chars-long" not in caplog.text
    assert mail.verification_tokens[-1] not in caplog.text
    refresh_cookie = client.cookies.get("ass_refresh")
    assert refresh_cookie and refresh_cookie not in caplog.text

    resp = client.get("/health")
    for header in ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "cache-control", "content-security-policy"]:
        assert header in resp.headers


def test_two_independent_tenants_isolation(client, mail, monkeypatch):
    monkeypatch.setenv("TENANT_MODE", "enabled")
    get_settings.cache_clear()
    from app.core.rate_limit import rate_limiter

    rate_limiter._memory.clear()

    db = _db()
    try:
        now = utcnow()
        tenant_a = Tenant(name="Tenant A", slug="tenant-a", is_active=True, created_at=now, updated_at=now)
        tenant_b = Tenant(name="Tenant B", slug="tenant-b", is_active=True, created_at=now, updated_at=now)
        db.add_all([tenant_a, tenant_b])
        db.flush()
        ensure_default_rbac(db, tenant_id=tenant_a.id)
        ensure_default_rbac(db, tenant_id=tenant_b.id)
        for tenant, email in [
            (tenant_a, "admin@tenant-a.example"),
            (tenant_a, "user@tenant-a.example"),
            (tenant_b, "admin@tenant-b.example"),
            (tenant_b, "user@tenant-b.example"),
        ]:
            db.add(User(tenant_id=tenant.id, email=email, full_name=email, password_hash=hash_password("StrongPass123!"), is_active=True, is_email_verified=True, created_at=now, updated_at=now))
        db.flush()
        for email in ("admin@tenant-a.example", "admin@tenant-b.example"):
            user = db.scalar(select(User).where(User.email == email))
            assert user is not None
            assign_role_by_name(db, user=user, role_name="admin")
        db.commit()
        tenant_a_id, tenant_b_id = tenant_a.id, tenant_b.id
        user_b_id = db.scalar(select(User.id).where(User.email == "user@tenant-b.example"))
        role_a_id = db.scalar(select(Role.id).where(Role.tenant_id == tenant_a_id, Role.name == "admin"))
    finally:
        db.close()

    r_a = client.post("/api/v1/auth/login", json={"email": "admin@tenant-a.example", "password": "StrongPass123!", "tenant_id": tenant_a_id})
    r_b = client.post("/api/v1/auth/login", json={"email": "admin@tenant-b.example", "password": "StrongPass123!", "tenant_id": tenant_b_id})
    assert r_a.status_code == 200, r_a.text
    assert r_b.status_code == 200, r_b.text
    token_a = r_a.json()["access_token"]
    token_b = r_b.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    users_a = client.get("/api/v1/admin/users", headers=headers_a).json()["items"]
    users_b = client.get("/api/v1/admin/users", headers=headers_b).json()["items"]
    assert {u["email"] for u in users_a} == {"admin@tenant-a.example", "user@tenant-a.example"}
    assert {u["email"] for u in users_b} == {"admin@tenant-b.example", "user@tenant-b.example"}

    assert client.patch(f"/api/v1/admin/users/{user_b_id}/status", json={"is_active": False}, headers=headers_a).status_code == 404
    assert all(row["tenant_id"] == tenant_a_id for row in client.get("/api/v1/admin/audit-logs", headers=headers_a).json()["items"])
    assert client.get(f"/api/v1/admin/tenants/{tenant_b_id}", headers=headers_a).status_code == 404
    assert client.get("/api/v1/admin/roles?tenant_id=" + tenant_b_id, headers=headers_a).status_code == 403

    db = _db()
    try:
        role_a = db.get(Role, role_a_id)
        user_b = db.scalar(select(User).where(User.email == "user@tenant-b.example"))
        assert role_a is not None and user_b is not None
        assert client.post(f"/api/v1/admin/users/{user_b.id}/roles", json={"role_id": role_a.id}, headers=headers_a).status_code == 404
        db.expire_all()
        assert role_a.id not in [r.id for r in user_b.roles]
    finally:
        db.close()

    get_settings.cache_clear()
