from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger("athe.email")


class EmailService:
    def send_email(self, *, to_email: str, subject: str, body: str) -> None:
        settings = get_settings()
        if settings.email_mode == "disabled":
            return
        if settings.email_mode == "console":
            logger.warning("EMAIL_MODE=console (development only) — message to %s: %s", to_email, body)
            return
        if not (settings.smtp_host and settings.smtp_from_email):
            raise RuntimeError("SMTP_HOST and SMTP_FROM_EMAIL are required when EMAIL_MODE=smtp")
        msg = EmailMessage()
        msg["From"] = settings.smtp_from_email
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.set_content(body)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(msg)

    def send_verification_email(self, *, to_email: str, token: str) -> None:
        link = f"{get_settings().frontend_base_url.rstrip('/')}/verify-email?token={token}"
        self.send_email(
            to_email=to_email,
            subject="Verify your email",
            body=f"Verify your email by opening this link:\n\n{link}\n\nIf you did not request this, ignore this message.",
        )

    def send_password_reset_email(self, *, to_email: str, token: str) -> None:
        link = f"{get_settings().frontend_base_url.rstrip('/')}/reset-password?token={token}"
        self.send_email(
            to_email=to_email,
            subject="Reset your password",
            body=f"Reset your password using this link:\n\n{link}\n\nIf you did not request this, ignore this message.",
        )

    def send_security_notification(self, *, to_email: str, subject: str, message: str) -> None:
        self.send_email(to_email=to_email, subject=subject, body=message)


email_service = EmailService()
