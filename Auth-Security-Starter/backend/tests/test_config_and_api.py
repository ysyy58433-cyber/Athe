from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.totp import decrypt_secret, encrypt_secret
from tests.conftest import register_and_verify

DEFAULTS = {
    "secret_key": "test-secret-key-at-least-32-chars-long",
    "totp_encryption_key": "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90",
    "database_url": "postgresql+psycopg://u:p@localhost:5432/db",
    "refresh_token_cookie_secure": True,
    "email_mode": "smtp",
    "smtp_host": "smtp.example.com",
    "smtp_from_email": "no-reply@example.com",
}


def test_production_config_rejects_insecure_defaults():
    with pytest.raises(ValidationError):
        Settings(app_env="production", secret_key="change-me-in-production-use-a-long-random-secret", totp_encryption_key=DEFAULTS["totp_encryption_key"], database_url=DEFAULTS["database_url"], refresh_token_cookie_secure=True, email_mode="smtp", smtp_host="smtp.example.com", smtp_from_email="no-reply@example.com")
    with pytest.raises(ValidationError):
        Settings(app_env="production", **{**DEFAULTS, "refresh_token_cookie_secure": False})
    ok = Settings(app_env="production", **DEFAULTS)
    assert ok.is_production is True


def test_totp_secret_encryption_roundtrip():
    encrypted = encrypt_secret("JBSWY3DPEHPK3PXP")
    assert encrypted.startswith("v1:")
    assert decrypt_secret(encrypted) == "JBSWY3DPEHPK3PXP"
    with pytest.raises(ValueError):
        decrypt_secret("b64:WkpTV1kzRFBFSFBLM1BYUA==")


def test_security_headers_openapi_and_body_limit(client, mail):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    assert "/api/v1/auth/register" in paths
    assert "/api/v1/security/sessions" in paths
    assert "/api/v1/admin/roles" in paths
    assert "/health" in paths

    too_big = client.post("/api/v1/auth/register", content=b"x" * 70000, headers={"content-type": "application/json"})
    assert too_big.status_code == 413

    register_and_verify(client, mail)
    assert client.get("/api/v1/auth/register").status_code == 405


def test_public_config_and_security_events(client, mail):
    from tests.conftest import login, register_and_verify

    cfg = client.get("/api/v1/config")
    assert cfg.status_code == 200
    assert cfg.json()["oauth_providers"] == []
    assert cfg.json()["mfa_available"] is True

    register_and_verify(client, mail)
    token = login(client)["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    events = client.get("/api/v1/security/events", headers=headers)
    assert events.status_code == 200
    assert any(e["action"] == "auth.login_success" for e in events.json()["items"])

    users = client.get("/api/v1/admin/users", headers=headers)
    assert users.status_code == 403
