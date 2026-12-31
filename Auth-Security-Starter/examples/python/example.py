"""Minimal Athe Auth & Security integration example (Python).

Requirements: Python 3.10+, `requests` (`pip install requests`)
Run: python example.py
"""
from __future__ import annotations

import os
import requests

BASE = os.getenv("AUTH_BASE_URL", "http://localhost:8000/api/v1")
TENANT_ID = os.getenv("AUTH_TENANT_ID")  # set when TENANT_MODE=enabled


def main() -> None:
    s = requests.Session()  # keeps refresh/csrf cookies

    # Register
    r = s.post(f"{BASE}/auth/register", json={
        "email": "demo@example.com",
        "password": "StrongPass123!",
        "full_name": "Demo User",
        # TENANT_MODE=enabled: include tenant_name to create a tenant on first registration
        # "tenant_name": "Acme",
    })
    print("register", r.status_code, r.json())

    # Login (after email verification in real flow)
    r = s.post(f"{BASE}/auth/login", json={
        "email": "demo@example.com",
        "password": "StrongPass123!",
        **({"tenant_id": TENANT_ID} if TENANT_ID else {}),
    })
    r.raise_for_status()
    data = r.json()
    if data.get("mfa_required"):
        # Complete MFA when enabled
        code = os.environ["MFA_CODE"]  # from authenticator/recovery code
        r = s.post(f"{BASE}/auth/2fa/verify", json={
            "challenge_token": data["mfa_challenge_token"],
            "code": code,
        })
        r.raise_for_status()
        data = r.json()
    access = data["access_token"]
    headers = {"Authorization": f"Bearer {access}"}
    print("login user", data["user"]["email"])

    # Current user
    me = s.get(f"{BASE}/auth/me", headers=headers)
    me.raise_for_status()
    print("me", me.json()["email"], me.json()["roles"])

    # Refresh (requires CSRF header + cookies)
    csrf = s.cookies.get("ass_csrf")
    r = s.post(f"{BASE}/auth/refresh", headers={"X-CSRF-Token": csrf or ""})
    r.raise_for_status()
    access = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {access}"}
    print("refreshed", bool(access))

    # Authenticated API call example: list own sessions
    sessions = s.get(f"{BASE}/security/sessions", headers=headers)
    print("sessions", sessions.status_code, len(sessions.json().get("items", [])))

    # Logout (CSRF + cookies)
    csrf = s.cookies.get("ass_csrf")
    out = s.post(f"{BASE}/auth/logout", headers={"X-CSRF-Token": csrf or ""})
    print("logout", out.status_code, out.json())


if __name__ == "__main__":
    main()
