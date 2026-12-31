from __future__ import annotations

import smtplib
from email.message import EmailMessage

from app.core.config import get_settings


class EmailService:
    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def configured(self) -> bool:
        return bool(self.settings.smtp_host and self.settings.smtp_from_email)

    def send_email(self, *, to_email: str, subject: str, body: str) -> None:
        if not self.configured:
            # In dev/test without SMTP, caller may log/debug token.
            return
        msg = EmailMessage()
        msg["From"] = self.settings.smtp_from_email
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.set_content(body)

        with smtplib.SMTP(self.settings.smtp_host, self.settings.smtp_port, timeout=10) as smtp:
            if self.settings.smtp_use_tls:
                smtp.starttls()
            if self.settings.smtp_username:
                smtp.login(self.settings.smtp_username, self.settings.smtp_password)
            smtp.send_message(msg)

    def send_verification_email(self, *, to_email: str, token: str) -> None:
        link = f"{self.settings.frontend_base_url.rstrip('/')}/verify-email?token={token}"
        self.send_email(
            to_email=to_email,
            subject="Verify your email",
            body=f"Verify your email by opening this link:\n\n{link}\n\nIf you did not request this, ignore this message.",
        )

    def send_password_reset_email(self, *, to_email: str, token: str) -> None:
        link = f"{self.settings.frontend_base_url.rstrip('/')}/reset-password?token={token}"
        self.send_email(
            to_email=to_email,
            subject="Reset your password",
            body=f"Reset your password using this link:\n\n{link}\n\nIf you did not request this, ignore this message.",
        )
