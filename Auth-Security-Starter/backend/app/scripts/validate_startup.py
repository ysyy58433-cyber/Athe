from __future__ import annotations

import argparse
import re
import smtplib
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

from sqlalchemy import create_engine, text

from app.core.config import Settings, get_settings
from app.core.startup_health import check_redis_ready

_HEX_64 = re.compile(r"^[0-9a-fA-F]{64}$")
_DEFAULT_DB_PASSWORDS = {"", "postgres", "password", "admin", "changeme", "secret", "123456"}
_EXAMPLE_DOMAINS = ("example.com", "example.org", "example.net")


def validate_configuration(settings: Settings) -> list[str]:
    errors: list[str] = []
    key_hex = (settings.totp_encryption_key or "").strip()
    if not _HEX_64.match(key_hex):
        errors.append("TOTP_ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 bytes)")

    backend_root = Path(__file__).resolve().parents[2]
    if not list((backend_root / "alembic" / "versions").glob("*.py")):
        errors.append("Alembic migration files are missing from the backend package")

    if settings.is_production:
        if settings.secret_key in {"secret", "changeme"} or len(set(settings.secret_key)) < 12:
            errors.append("SECRET_KEY is too weak for production (use a long random unique value)")
        if key_hex.lower() in {"0" * 64, "1" * 64, "a" * 64, "f" * 64} or len(set(key_hex.lower())) < 8:
            errors.append("TOTP_ENCRYPTION_KEY is a placeholder or too weak for production")

        parsed = urlparse(settings.database_url)
        if not parsed.password or parsed.password.lower() in _DEFAULT_DB_PASSWORDS:
            errors.append("DATABASE_URL must use a strong customer-provided PostgreSQL password")

        for label, value in (
            ("CORS_ORIGINS", settings.cors_origins),
            ("FRONTEND_BASE_URL", settings.frontend_base_url),
            ("TRUSTED_HOSTS", settings.trusted_hosts),
        ):
            if any(domain in value.lower() for domain in _EXAMPLE_DOMAINS):
                errors.append(f"{label} still contains an example domain")
            if not value.strip():
                errors.append(f"{label} must not be empty")

        if settings.email_mode == "disabled":
            errors.append("EMAIL_MODE=smtp is required in production for email verification and password reset")
        if settings.email_mode == "smtp" and any(d in settings.smtp_from_email.lower() for d in _EXAMPLE_DOMAINS):
            errors.append("SMTP_FROM_EMAIL still contains an example domain")

    return errors


def check_database(settings: Settings, *, retries: int = 10, delay: float = 2.0) -> None:
    engine = create_engine(settings.database_url, future=True, pool_pre_ping=True)
    try:
        last_error: Exception | None = None
        for attempt in range(retries):
            try:
                with engine.connect() as conn:
                    conn.execute(text("SELECT 1"))
                return
            except Exception as exc:
                last_error = exc
                if attempt + 1 < retries:
                    time.sleep(delay)
        raise RuntimeError(f"Database connectivity check failed after {retries} attempts: {type(last_error).__name__}")
    finally:
        engine.dispose()


def check_redis(settings: Settings, *, retries: int = 10, delay: float = 2.0) -> None:
    check_redis_ready(settings, retries=retries, delay=delay)


def check_smtp(settings: Settings) -> None:
    if settings.email_mode != "smtp":
        return
    if not settings.smtp_host or not settings.smtp_from_email:
        raise RuntimeError("SMTP_HOST and SMTP_FROM_EMAIL are required when EMAIL_MODE=smtp")
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
    except smtplib.SMTPAuthenticationError as exc:
        raise RuntimeError("SMTP authentication failed") from exc
    except Exception as exc:
        raise RuntimeError(f"SMTP connectivity check failed for configured host: {type(exc).__name__}") from exc


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate Athe startup configuration and dependencies")
    parser.add_argument("--retries", type=int, default=10)
    parser.add_argument("--delay", type=float, default=2.0)
    parser.add_argument("--skip-smtp", action="store_true")
    args = parser.parse_args(argv)

    settings = get_settings()
    errors = validate_configuration(settings)
    if errors:
        for error in errors:
            print(f"Startup validation failed: {error}", file=sys.stderr)
        return 1

    checks = [("Database", lambda: check_database(settings, retries=args.retries, delay=args.delay))]
    if settings.is_production or not args.skip_smtp:
        checks.append(("Redis", lambda: check_redis(settings, retries=args.retries, delay=args.delay)))
    if settings.email_mode == "smtp" and not args.skip_smtp:
        checks.append(("SMTP", lambda: check_smtp(settings)))

    for label, check in checks:
        try:
            check()
        except Exception as exc:
            print(f"Startup validation failed: {label} - {exc}", file=sys.stderr)
            return 1
        print(f"Startup validation: {label} OK")

    print("Startup validation passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
