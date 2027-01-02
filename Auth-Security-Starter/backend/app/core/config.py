from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDER_SECRETS = {
    "change-me-in-production-use-a-long-random-secret",
    "changeme",
    "secret",
    "0000000000000000000000000000000000000000000000000000000000000000",
    "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "1111111111111111111111111111111111111111111111111111111111111111",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Athe Auth & Security"
    app_env: Literal["development", "test", "production"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    secret_key: str = Field(min_length=32)
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_expire_minutes: int = Field(default=15, ge=1, le=60)
    refresh_token_expire_days: int = Field(default=30, ge=1, le=365)
    password_reset_token_expire_minutes: int = Field(default=30, ge=1, le=120)
    email_verification_token_expire_minutes: int = Field(default=60, ge=1, le=1440)
    mfa_challenge_expire_minutes: int = Field(default=5, ge=1, le=15)

    refresh_token_cookie_name: str = "ass_refresh"
    refresh_token_cookie_path: str = "/api/v1/auth"
    refresh_token_cookie_secure: bool = False
    refresh_token_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    csrf_cookie_name: str = "ass_csrf"

    cors_origins: str = "http://localhost:3000"
    frontend_base_url: str = "http://localhost:3000"
    trusted_hosts: str = "localhost,127.0.0.1,testserver"

    database_url: str = "sqlite+pysqlite:///./auth_starter.db"
    redis_url: str = "redis://localhost:6379/0"
    rate_limit_enabled: bool = True
    rate_limit_fail_closed_in_production: bool = True

    totp_encryption_key: str = ""
    totp_issuer_name: str = "AtheAuthSecurity"

    email_mode: Literal["smtp", "console", "disabled"] = "console"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "no-reply@example.com"
    smtp_use_tls: bool = True

    google_oauth_client_id: str = ""
    max_request_body_bytes: int = Field(default=65536, ge=1024, le=2_000_000)

    tenant_mode: Literal["disabled", "enabled"] = "disabled"
    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""

    login_rate_limit_per_minute: int = Field(default=10, ge=1)
    register_rate_limit_per_minute: int = Field(default=10, ge=1)
    password_reset_rate_limit_per_minute: int = Field(default=5, ge=1)
    verify_email_rate_limit_per_minute: int = Field(default=10, ge=1)
    mfa_rate_limit_per_minute: int = Field(default=10, ge=1)
    refresh_rate_limit_per_minute: int = Field(default=30, ge=1)
    password_min_length: int = Field(default=12, ge=8)
    account_lockout_threshold: int = Field(default=10, ge=3)
    account_lockout_minutes: int = Field(default=15, ge=1)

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
    def trusted_hosts_list(self) -> list[str]:
        return [h.strip() for h in self.trusted_hosts.split(",") if h.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def tenant_mode_enabled(self) -> bool:
        return self.tenant_mode == "enabled"

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.is_production:
            errors: list[str] = []
            if self.secret_key in _PLACEHOLDER_SECRETS:
                errors.append("SECRET_KEY must be a strong unique secret in production")
            if not self.totp_encryption_key or self.totp_encryption_key in _PLACEHOLDER_SECRETS:
                errors.append("TOTP_ENCRYPTION_KEY must be a unique 32-byte hex key in production")
            if not self.refresh_token_cookie_secure:
                errors.append("REFRESH_TOKEN_COOKIE_SECURE=true is required in production")
            if "*" in self.cors_origins_list:
                errors.append("CORS_ORIGINS must not contain '*' in production")
            if self.database_url.startswith("sqlite"):
                errors.append("PostgreSQL DATABASE_URL is required in production")
            if self.email_mode == "console":
                errors.append("EMAIL_MODE=smtp is required in production")
            if self.email_mode == "smtp" and not (self.smtp_host and self.smtp_from_email):
                errors.append("SMTP_HOST and SMTP_FROM_EMAIL are required when EMAIL_MODE=smtp")
            if errors:
                raise ValueError("Production configuration invalid: " + "; ".join(errors))
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
