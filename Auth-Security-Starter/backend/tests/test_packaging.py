from __future__ import annotations

import io
import sys

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.db.base import Base
from app.models.auth import User
from app.scripts import create_admin
from app.scripts.validate_startup import validate_configuration

VALID_PRODUCTION = {
    "secret_key": "a-very-long-random-unique-signing-secret-9f8e7d6c",
    "totp_encryption_key": "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90",
    "database_url": "postgresql+psycopg://athe:StrongDbPass91!@localhost:5432/athe",
    "refresh_token_cookie_secure": True,
    "email_mode": "smtp",
    "smtp_host": "smtp.customer.invalid",
    "smtp_from_email": "no-reply@customer.invalid",
    "cors_origins": "https://auth.customer.invalid",
    "frontend_base_url": "https://auth.customer.invalid",
    "trusted_hosts": "auth.customer.invalid",
}


def test_startup_validation_accepts_valid_production_settings():
    settings = Settings(app_env="production", **VALID_PRODUCTION)
    assert validate_configuration(settings) == []


def test_startup_validation_rejects_template_defaults():
    settings = Settings(
        app_env="production",
        **{
            **VALID_PRODUCTION,
            "totp_encryption_key": "5" * 64,
            "database_url": "postgresql+psycopg://postgres:postgres@localhost:5432/athe",
            "cors_origins": "https://auth.example.com",
            "frontend_base_url": "https://auth.example.com",
            "smtp_from_email": "no-reply@example.com",
        },
    )
    errors = "\n".join(validate_configuration(settings))
    assert "TOTP_ENCRYPTION_KEY is a placeholder" in errors
    assert "DATABASE_URL must use" in errors
    assert "CORS_ORIGINS still contains an example domain" in errors
    assert "SMTP_FROM_EMAIL still contains an example domain" in errors


def test_startup_validation_rejects_disabled_email_and_weak_secret_in_production():
    with pytest.raises(ValidationError):
        Settings(app_env="production", **{**VALID_PRODUCTION, "email_mode": "console"})
    settings = Settings(app_env="production", **{**VALID_PRODUCTION, "email_mode": "disabled"})
    errors = "\n".join(validate_configuration(settings))
    assert "EMAIL_MODE=smtp is required in production" in errors


def test_startup_validation_requires_hex_totp_key_in_development():
    settings = Settings(
        app_env="development",
        secret_key="dev-only-secret-key-at-least-32-characters",
        totp_encryption_key="not-a-hex-key",
        database_url="sqlite+pysqlite:///./dev.db",
    )
    assert any("64 hexadecimal characters" in e for e in validate_configuration(settings))


def test_health_ready_checks_redis_in_production(client, mail, monkeypatch):
    import app.core.startup_health as startup_health
    import app.main as main_module

    monkeypatch.setattr(main_module, "settings", Settings(app_env="production", **VALID_PRODUCTION))
    monkeypatch.setattr(startup_health, "check_redis_ready", lambda settings: None)
    assert client.get("/health/ready").status_code == 200

    def redis_down(settings):
        raise RuntimeError("Redis connectivity check failed")

    monkeypatch.setattr(startup_health, "check_redis_ready", redis_down)
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["detail"] == "Redis unavailable"


def test_create_admin_accepts_password_from_stdin(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'admin.db'}", future=True)
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True, class_=Session)
    monkeypatch.setattr(create_admin, "SessionLocal", TestingSessionLocal)
    monkeypatch.setattr(sys, "argv", ["create_admin.py", "--email", "bootstrap@example.org", "--password-stdin"])
    monkeypatch.setattr(sys, "stdin", io.StringIO("RootKey9#Vortex42\n"))
    assert create_admin.main() == 0
    with TestingSessionLocal() as db:
        user = db.scalar(select(User).where(User.email == "bootstrap@example.org"))
        assert user is not None
        assert user.is_email_verified is True
        assert user.is_active is True
