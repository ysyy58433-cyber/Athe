from __future__ import annotations

from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter(tags=["system"])


@router.get("/config")
def public_config():
    settings = get_settings()
    return {
        "app_name": settings.app_name,
        "app_env": settings.app_env,
        "password_min_length": settings.password_min_length,
        "tenant_mode": settings.tenant_mode,
        "mfa_available": True,
        "oauth_providers": [],
        "access_token_expire_minutes": settings.access_token_expire_minutes,
        "max_request_body_bytes": settings.max_request_body_bytes,
    }
