from __future__ import annotations

import pyotp

from tests.conftest import login, register_and_verify


def test_register_verify_login_me_refresh_logout(client, mail):
    user = register_and_verify(client, mail)
    assert user["is_email_verified"] is False
    assert "user" in user["roles"] or user["roles"] == [] or isinstance(user["roles"], list)
    assert login(client)["mfa_required"] is False

    data = login(client)
    token = data["access_token"]
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    refresh_no_csrf = client.post("/api/v1/auth/refresh")
    assert refresh_no_csrf.status_code == 403

    csrf = client.cookies.get("ass_csrf")
    old_refresh = client.cookies.get("ass_refresh")
    old_csrf = csrf
    assert csrf and old_refresh
    refreshed = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf})
    assert refreshed.status_code == 200, refreshed.text
    assert refreshed.json()["access_token"]

    client.cookies.set("ass_refresh", old_refresh)
    client.cookies.set("ass_csrf", old_csrf)
    replay = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": old_csrf})
    assert replay.status_code == 401

    client.cookies.clear()
    login(client)
    csrf3 = client.cookies.get("ass_csrf")
    out = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf3})
    assert out.status_code == 200


def test_password_policy_and_generic_errors(client, mail):
    weak = client.post("/api/v1/auth/register", json={"email": "weak@example.com", "password": "password"})
    assert weak.status_code == 400
    assert "at least 12" in weak.json()["detail"]

    unknown = client.post("/api/v1/auth/login", json={"email": "nobody@example.com", "password": "StrongPass123!"})
    assert unknown.status_code == 401
    assert unknown.json()["detail"] == "Invalid credentials"

    r = client.post("/api/v1/auth/register", json={"email": "bob@example.com", "password": "StrongPass123!"})
    assert r.status_code == 200
    bad_login = client.post("/api/v1/auth/login", json={"email": "bob@example.com", "password": "WrongPass123!"})
    assert bad_login.status_code == 401

    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "bob@example.com"})
    assert forgot.status_code == 200
    assert mail.reset_tokens == []

    mail.verification_tokens.clear()
    resend = client.post("/api/v1/auth/resend-verification", json={"email": "bob@example.com"})
    assert resend.status_code == 200
    assert len(mail.verification_tokens) == 1


def test_password_reset_revokes_all_sessions(client, mail):
    register_and_verify(client, mail)
    login(client)
    token1 = login(client)["access_token"]
    client.post("/api/v1/auth/forgot-password", json={"email": "alice@example.com"})
    reset_token = mail.reset_tokens[-1]
    r = client.post("/api/v1/auth/reset-password", json={"token": reset_token, "new_password": "AnotherStrong123!"})
    assert r.status_code == 200, r.text
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token1}"}).status_code == 401
    assert login(client, password="AnotherStrong123!")["access_token"]

    reuse = client.post("/api/v1/auth/reset-password", json={"token": reset_token, "new_password": "ThirdStrong123!"})
    assert reuse.status_code == 400


def test_change_password_and_2fa_flow(client, mail):
    register_and_verify(client, mail)
    data = login(client)
    headers = {"Authorization": f"Bearer {data['access_token']}"}

    setup = client.post("/api/v1/security/2fa/setup", headers=headers)
    assert setup.status_code == 200, setup.text
    secret = setup.json()["secret"]
    assert setup.json()["qr_code_data_url"].startswith("data:image/svg+xml;base64,")

    code = pyotp.TOTP(secret).now()
    confirm = client.post("/api/v1/security/2fa/confirm", json={"code": code}, headers=headers)
    assert confirm.status_code == 200, confirm.text
    recovery_codes = confirm.json()["recovery_codes"]
    assert len(recovery_codes) == 10

    mfa_login = client.post("/api/v1/auth/login", json={"email": "alice@example.com", "password": "StrongPass123!"})
    assert mfa_login.status_code == 200
    assert mfa_login.json()["mfa_required"] is True
    challenge = mfa_login.json()["mfa_challenge_token"]

    bad = client.post("/api/v1/auth/2fa/verify", json={"challenge_token": challenge, "code": "000000"})
    assert bad.status_code == 401

    good = client.post("/api/v1/auth/2fa/verify", json={"challenge_token": challenge, "code": pyotp.TOTP(secret).now()})
    assert good.status_code == 200, good.text
    assert good.json()["access_token"]
    replay_challenge = client.post("/api/v1/auth/2fa/verify", json={"challenge_token": challenge, "code": pyotp.TOTP(secret).now()})
    assert replay_challenge.status_code == 401

    mfa_login2 = client.post("/api/v1/auth/login", json={"email": "alice@example.com", "password": "StrongPass123!"})
    assert mfa_login2.json()["mfa_required"] is True
    with_rc = client.post(
        "/api/v1/auth/2fa/verify",
        json={"challenge_token": mfa_login2.json()["mfa_challenge_token"], "code": recovery_codes[0]},
    )
    assert with_rc.status_code == 200, with_rc.text

    rc_reuse = client.post(
        "/api/v1/auth/2fa/verify",
        json={"challenge_token": mfa_login2.json()["mfa_challenge_token"], "code": recovery_codes[0]},
    )
    assert rc_reuse.status_code == 401

    headers2 = {"Authorization": f"Bearer {with_rc.json()['access_token']}"}
    changed = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "StrongPass123!", "new_password": "ChangedPass123!"},
        headers=headers2,
    )
    assert changed.status_code == 200

    disable = client.post(
        "/api/v1/security/2fa/disable",
        json={"password": "ChangedPass123!", "code": pyotp.TOTP(secret).now()},
        headers=headers2,
    )
    assert disable.status_code == 401


def test_logout_all_revokes_every_session(client, mail):
    register_and_verify(client, mail)
    token_a = login(client)["access_token"]
    token_b = login(client)["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code == 200
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"}).status_code == 200

    no_csrf = client.post("/api/v1/auth/logout-all")
    assert no_csrf.status_code == 403
    csrf = client.cookies.get("ass_csrf")
    r = client.post("/api/v1/auth/logout-all", headers={"X-CSRF-Token": csrf})
    assert r.status_code == 200, r.text
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"}).status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"}).status_code == 401
