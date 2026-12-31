from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import AnyHttpUrl, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Auth & Security Starter"
    app_env: Literal["development", "test", "production"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    secret_key: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    password_reset_token_expire_minutes: int = 30
    email_verification_token_expire_minutes: int = 60

    refresh_token_cookie_name: str = "ass_refresh"
    refresh_token_cookie_path: str = "/api/v1/auth"
    refresh_token_cookie_secure: bool = False
    refresh_token_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    csrf_cookie_name: str = "ass_csrf"

    cors_origins: str = "http://localhost:3000"
    frontend_base_url: str = "http://localhost:3000"

    database_url: str = "sqlite+pysqlite:///./auth_starter.db"
    redis_url: str = "redis://localhost:6379/0"
    rate_limit_enabled: bool = True
    rate_limit_fail_closed_in_production: bool = True

    totp_encryption_key: str = ""
    totp_issuer_name: str = "AuthSecurityStarter"

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "no-reply@example.com"
    smtp_use_tls: bool = True

    google_oauth_client_id: str = ""
    google_oauth_client_secret: str = ""

    tenant_mode: Literal["disabled", "enabled"] = "disabled"
    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""

    login_rate_limit_per_minute: int = 10
    password_reset_rate_limit_per_minute: int = 5
    register_rate_limit_per_minute: int = 10

    @field_validator("cors_origins")
    @classmethod
    def validate_cors_origins(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("CORS_ORIGINS must not be empty")
        return v

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def tenant_mode_enabled(self) -> bool:
        return self.tenant_mode == "enabled"


@lru_cache
def get_settings() -> Settings:
    return Settings()
