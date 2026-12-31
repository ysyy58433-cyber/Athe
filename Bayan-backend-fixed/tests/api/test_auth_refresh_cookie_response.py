"""Regression tests for refresh-token transport in authentication responses."""

from __future__ import annotations

from types import SimpleNamespace

from presentation.api.auth_response import refresh_token_response_value
from presentation.api.auth_schema import Auth2faOut, TokenOut, VerifyOtpOut


def test_cookie_mode_omits_refresh_token_from_json(monkeypatch) -> None:
    monkeypatch.setattr(
        "presentation.api.auth_response.get_settings",
        lambda: SimpleNamespace(AUTH_REFRESH_COOKIE_MODE=True),
    )
    assert refresh_token_response_value("secret-refresh-token") is None
    payload = TokenOut(
        access_token="access",
        refresh_token=refresh_token_response_value("secret-refresh-token"),
        user_id="user-1",
        expires_in=900,
        tenant_id="tenant-1",
    ).model_dump(exclude_none=True)
    assert "refresh_token" not in payload


def test_legacy_mode_keeps_refresh_token_only_when_explicitly_enabled(monkeypatch) -> None:
    monkeypatch.setattr(
        "presentation.api.auth_response.get_settings",
        lambda: SimpleNamespace(AUTH_REFRESH_COOKIE_MODE=False),
    )
    assert refresh_token_response_value("legacy-refresh") == "legacy-refresh"


def test_all_auth_response_models_allow_cookie_mode_omission() -> None:
    assert "refresh_token" not in Auth2faOut(
        access_token="access", user_id="user-1", expires_in=900, tenant_id="tenant-1"
    ).model_dump(exclude_none=True)
    assert "refresh_token" not in VerifyOtpOut(
        access_token="access", user_id="user-1", expires_in=900, tenant_id="tenant-1"
    ).model_dump(exclude_none=True)
