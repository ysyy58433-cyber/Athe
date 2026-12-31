from __future__ import annotations

from tests.conftest import login, register_and_verify


EXPECTED_PATHS = {
    "/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/2fa/verify",
    "/api/v1/auth/refresh", "/api/v1/auth/logout", "/api/v1/auth/logout-all",
    "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password",
    "/api/v1/auth/verify-email", "/api/v1/auth/resend-verification",
    "/api/v1/auth/me", "/api/v1/auth/change-password", "/api/v1/auth/csrf",
    "/api/v1/security/sessions", "/api/v1/security/events",
    "/api/v1/security/sessions/revoke-all", "/api/v1/security/sessions/{session_id}/revoke",
    "/api/v1/security/2fa/setup", "/api/v1/security/2fa/confirm",
    "/api/v1/security/2fa/disable", "/api/v1/security/2fa/recovery-codes/regenerate",
    "/api/v1/admin/stats", "/api/v1/admin/users", "/api/v1/admin/users/{user_id}/status",
    "/api/v1/admin/users/{user_id}/sessions", "/api/v1/admin/sessions/{session_id}/revoke",
    "/api/v1/admin/users/{user_id}/sessions/revoke-all", "/api/v1/admin/roles",
    "/api/v1/admin/permissions", "/api/v1/admin/roles/{role_id}",
    "/api/v1/admin/users/{user_id}/roles", "/api/v1/admin/users/{user_id}/roles/{role_id}",
    "/api/v1/admin/audit-logs", "/api/v1/config",
}


def test_openapi_contains_every_frontend_endpoint(client):
    paths = set(client.get("/openapi.json").json()["paths"].keys())
    assert EXPECTED_PATHS.issubset(paths), EXPECTED_PATHS - paths


def test_frontend_admin_and_dashboard_workflows(client, mail):
    import pyotp

    user = register_and_verify(client, mail)
    data = login(client)
    headers = {"Authorization": f"Bearer {data['access_token']}"}
    csrf = client.cookies.get("ass_csrf")

    assert client.get("/api/v1/config").json()["oauth_providers"] == []
    assert client.get("/api/v1/auth/me", headers=headers).json()["email"] == user["email"]
    assert client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf}).status_code == 200
    assert client.get("/api/v1/security/sessions", headers=headers).json()["items"]
    assert "items" in client.get("/api/v1/security/events?limit=10&offset=0", headers=headers).json()

    setup = client.post("/api/v1/security/2fa/setup", headers=headers).json()
    confirmed = client.post("/api/v1/security/2fa/confirm", json={"code": pyotp.TOTP(setup["secret"]).now()}, headers=headers)
    assert confirmed.status_code == 200
    assert len(client.post("/api/v1/security/2fa/recovery-codes/regenerate", headers=headers).json()["recovery_codes"]) == 10

    from app.db import session as db_session
    from app.core.security import hash_password, utcnow
    from app.models.auth import User as UserModel, UserRole, Role
    from app.services.rbac_service import ensure_default_rbac
    from sqlalchemy import select

    db = db_session.SessionLocal()
    try:
        admin = UserModel(
            tenant_id=user["tenant_id"], email="admin@example.com", full_name="Admin",
            password_hash=hash_password("AdminStrong123!"), created_at=utcnow(), updated_at=utcnow(), is_active=True, is_email_verified=True,
            is_superadmin=False, failed_login_attempts=0, locked_until=None, last_login_at=None,
            token_version=0, totp_secret_encrypted=None, totp_enabled=False, totp_confirmed_at=None,
        )
        db.add(admin)
        db.flush()
        ensure_default_rbac(db, tenant_id=user["tenant_id"])
        role = db.scalar(select(Role).where(Role.tenant_id == user["tenant_id"], Role.name == "admin"))
        db.add(UserRole(tenant_id=user["tenant_id"], user_id=admin.id, role_id=role.id, created_at=utcnow()))
        db.commit()
    finally:
        db.close()

    admin_token = login(client, email="admin@example.com", password="AdminStrong123!")["access_token"]
    aheaders = {"Authorization": f"Bearer {admin_token}"}

    stats = client.get("/api/v1/admin/stats", headers=aheaders).json()
    assert {"total_users", "verified_users", "active_sessions", "roles_count", "locked_users", "mfa_enabled_users", "recent_security_events"}.issubset(stats)
    assert stats["mfa_enabled_users"] == 1

    users = client.get("/api/v1/admin/users?limit=25&offset=0&email=alice&is_active=true", headers=aheaders).json()
    assert users["total"] == 1 and users["items"][0]["email"] == user["email"]
    assert client.get("/api/v1/admin/users?limit=25&offset=25", headers=aheaders).json()["items"] == []

    sessions = client.get(f"/api/v1/admin/users/{user['id']}/sessions", headers=aheaders).json()["items"]
    assert sessions

    roles = client.get("/api/v1/admin/roles", headers=aheaders).json()["items"]
    perms = client.get("/api/v1/admin/permissions", headers=aheaders).json()["items"]
    assert roles and perms
    create = client.post("/api/v1/admin/roles", json={"name": "auditor", "description": "Read only", "permissions": ["audit:read"]}, headers=aheaders)
    assert create.status_code == 200
    auditor = next(r for r in client.get("/api/v1/admin/roles", headers=aheaders).json()["items"] if r["name"] == "auditor")
    assert auditor["permissions"] == ["audit:read"]
    assert client.put(f"/api/v1/admin/roles/{auditor['id']}", json={"description": "Updated", "permissions": ["users:read"]}, headers=aheaders).status_code == 200
    assert client.post(f"/api/v1/admin/users/{user['id']}/roles", json={"role_id": auditor["id"]}, headers=aheaders).status_code == 200
    assert client.delete(f"/api/v1/admin/users/{user['id']}/roles/{auditor['id']}", headers=aheaders).status_code == 200
    assert client.delete(f"/api/v1/admin/roles/{auditor['id']}", headers=aheaders).status_code == 200

    assert "items" in client.get("/api/v1/admin/audit-logs?limit=100&offset=0&action=auth", headers=aheaders).json()
    assert client.post("/api/v1/auth/logout-all", headers={"X-CSRF-Token": client.cookies.get("ass_csrf")}).status_code == 200
