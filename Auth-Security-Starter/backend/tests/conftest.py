from __future__ import annotations

import os
from collections.abc import Iterator

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DEBUG", "false")
os.environ.setdefault("SECRET_KEY", "test-secret-key-at-least-32-chars-long")
os.environ.setdefault("TOTP_ENCRYPTION_KEY", "1111111111111111111111111111111111111111111111111111111111111111")
os.environ.setdefault("DATABASE_URL", "sqlite+pysqlite:///./pytest_placeholder.db")
os.environ.setdefault("EMAIL_MODE", "disabled")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.rate_limit import rate_limiter
from app.core.security_state import security_state
from app.db.base import Base
from app.db import session as db_session
from app.db.session import get_db
from app.main import app
from app.services import auth_service
from app.services import password_service
from app.services.tenant_service import get_or_create_default_tenant


class CapturingEmailService:
    def __init__(self) -> None:
        self.verification_tokens: list[str] = []
        self.reset_tokens: list[str] = []
        self.notifications: list[tuple[str, str, str]] = []

    def send_verification_email(self, *, to_email: str, token: str) -> None:
        self.verification_tokens.append(token)

    def send_password_reset_email(self, *, to_email: str, token: str) -> None:
        self.reset_tokens.append(token)

    def send_security_notification(self, *, to_email: str, subject: str, message: str) -> None:
        self.notifications.append((to_email, subject, message))


@pytest.fixture
def mail() -> CapturingEmailService:
    service = CapturingEmailService()
    original = password_service.email_service
    password_service.email_service = service
    try:
        yield service
    finally:
        password_service.email_service = original


@pytest.fixture
def client(tmp_path, mail: CapturingEmailService) -> Iterator[TestClient]:
    get_settings.cache_clear()
    rate_limiter._redis = None
    rate_limiter._memory.clear()
    security_state._redis = None
    security_state._memory.clear()
    engine = create_engine(
        f"sqlite+pysqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True, class_=Session)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    original_session_local = db_session.SessionLocal
    db_session.SessionLocal = TestingSessionLocal
    db = TestingSessionLocal()
    try:
        get_or_create_default_tenant(db)
        db.commit()
    finally:
        db.close()

    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.pop(get_db, None)
        db_session.SessionLocal = original_session_local
        engine.dispose()


def register_and_verify(client: TestClient, mail: CapturingEmailService, email: str = "alice@example.com", password: str = "StrongPass123!"):
    r = client.post("/api/v1/auth/register", json={"email": email, "password": password, "full_name": "Alice"})
    assert r.status_code == 200, r.text
    assert "verification_token_debug" not in r.json()
    token = mail.verification_tokens[-1]
    v = client.post("/api/v1/auth/verify-email", json={"token": token})
    assert v.status_code == 200, v.text
    return r.json()["user"]


def login(client: TestClient, email: str = "alice@example.com", password: str = "StrongPass123!"):
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()
