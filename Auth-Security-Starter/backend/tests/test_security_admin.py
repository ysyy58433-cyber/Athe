from __future__ import annotations

from sqlalchemy import select

from app.db.session import get_db
from app.models.auth import Tenant, User
from app.services.rbac_service import assign_role_by_name
from tests.conftest import login, register_and_verify


def _promote_admin(email: str) -> None:
    db = next(get_db())
    try:
        user = db.scalar(select(User).where(User.email == email))
        assign_role_by_name(db, user=user, role_name="admin")
        db.commit()
    finally:
        db.close()


def test_sessions_list_current_revoke_others(client, mail):
    register_and_verify(client, mail)
    login(client)
    token1 = login(client)["access_token"]
    headers = {"Authorization": f"Bearer {token1}"}
    sessions = client.get("/api/v1/security/sessions", headers=headers)
    assert sessions.status_code == 200
    items = sessions.json()["items"]
    assert len(items) >= 2
    current = [s for s in items if s["is_current"]]
    assert len(current) == 1
    other = [s for s in items if not s["is_current"]][0]
    r = client.post(f"/api/v1/security/sessions/{other['id']}/revoke", headers=headers)
    assert r.status_code == 200
    revoked = client.get("/api/v1/security/sessions", headers=headers).json()["items"]
    assert any(s["id"] == other["id"] and s["revoked_at"] for s in revoked)

    r2 = client.post("/api/v1/security/sessions/revoke-all", headers=headers)
    assert r2.status_code == 200
    remaining = client.get("/api/v1/security/sessions", headers=headers).json()["items"]
    assert [s["id"] for s in remaining if s["is_active"]] == [current[0]["id"]]


def test_admin_rbac_and_tenant_scoping(client, mail):
    register_and_verify(client, mail, email="admin@example.com")
    register_and_verify(client, mail, email="member@example.com")
    _promote_admin("admin@example.com")

    member_token = login(client, email="member@example.com")["access_token"]
    member_headers = {"Authorization": f"Bearer {member_token}"}
    assert client.get("/api/v1/admin/stats", headers=member_headers).status_code == 403

    admin_token = login(client, email="admin@example.com")["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    stats = client.get("/api/v1/admin/stats", headers=admin_headers)
    assert stats.status_code == 200, stats.text
    assert stats.json()["total_users"] == 2

    role = client.post(
        "/api/v1/admin/roles",
        json={"name": "auditor", "description": "Read only", "permissions": ["users:read", "audit:read"]},
        headers=admin_headers,
    )
    assert role.status_code == 200, role.text
    roles = client.get("/api/v1/admin/roles", headers=admin_headers).json()["items"]
    auditor = next(r for r in roles if r["name"] == "auditor")
    assert set(auditor["permissions"]) == {"users:read", "audit:read"}

    db = next(get_db())
    try:
        member = db.scalar(select(User).where(User.email == "member@example.com"))
        assert member
        assign_role_by_name(db, user=member, role_name="auditor")
        db.commit()
        member_id = str(member.id)
    finally:
        db.close()

    assert client.get("/api/v1/admin/stats", headers=member_headers).status_code == 200
    assert client.patch(f"/api/v1/admin/users/{member_id}/status", json={"is_active": False}, headers=member_headers).status_code == 403

    logs = client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert logs.status_code == 200
    assert any(item["action"] == "admin.role_created" for item in logs.json()["items"])


def test_cross_tenant_isolation(client, mail):
    register_and_verify(client, mail, email="a@example.com")
    _promote_admin("a@example.com")
    token_a = login(client, email="a@example.com")["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    db = next(get_db())
    try:
        from app.core.security import hash_password, utcnow
        from app.services.rbac_service import ensure_default_rbac

        now = utcnow()
        tenant_b = Tenant(name="B Corp", slug="b-corp", is_active=True, created_at=now, updated_at=now)
        db.add(tenant_b)
        db.flush()
        ensure_default_rbac(db, tenant_id=tenant_b.id)
        user_b = User(
            tenant_id=tenant_b.id,
            email="b@bcorp.com",
            full_name="B",
            password_hash=hash_password("StrongPass123!"),
            is_active=True,
            is_email_verified=True,
            created_at=now,
            updated_at=now,
        )
        db.add(user_b)
        db.flush()
        assign_role_by_name(db, user=user_b, role_name="admin")
        db.commit()
        id_b = user_b.id
    finally:
        db.close()

    assert client.get("/api/v1/admin/users", headers=headers_a).status_code == 200
    users_a = client.get("/api/v1/admin/users", headers=headers_a).json()["items"]
    assert len(users_a) == 1 and users_a[0]["email"] == "a@example.com"
    assert client.patch(f"/api/v1/admin/users/{id_b}/status", json={"is_active": False}, headers=headers_a).status_code == 404


def test_admin_pagination_and_filters(client, mail):
    register_and_verify(client, mail, email="admin@example.com")
    register_and_verify(client, mail, email="member@example.com")
    _promote_admin("admin@example.com")
    token = login(client, email="admin@example.com")["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    p1 = client.get("/api/v1/admin/users?limit=1&offset=0", headers=headers).json()
    p2 = client.get("/api/v1/admin/users?limit=1&offset=1", headers=headers).json()
    assert p1["total"] == 2 and len(p1["items"]) == 1
    assert p2["total"] == 2 and len(p2["items"]) == 1
    assert p1["items"][0]["id"] != p2["items"][0]["id"]

    filtered = client.get("/api/v1/admin/users?email=member&is_active=true", headers=headers).json()
    assert filtered["total"] == 1 and filtered["items"][0]["email"] == "member@example.com"

    logs = client.get("/api/v1/admin/audit-logs?action=login_success&limit=10", headers=headers).json()
    assert all("login_success" in row["action"] for row in logs["items"])
