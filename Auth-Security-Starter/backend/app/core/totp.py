from __future__ import annotations

import base64
import os
from dataclasses import dataclass

import pyotp
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.config import get_settings


@dataclass
class TotpSetup:
    secret: str
    otpauth_uri: str


def _get_aes_key() -> bytes | None:
    key_hex = (get_settings().totp_encryption_key or "").strip()
    if not key_hex:
        return None
    try:
        key = bytes.fromhex(key_hex)
    except ValueError as e:
        raise ValueError("TOTP_ENCRYPTION_KEY must be valid hex") from e
    if len(key) != 32:
        raise ValueError("TOTP_ENCRYPTION_KEY must decode to 32 bytes (64 hex chars)")
    return key


def encrypt_secret(secret: str) -> str:
    key = _get_aes_key()
    if key is None:
        # dev fallback; production should set key
        return "b64:" + base64.b64encode(secret.encode("utf-8")).decode("utf-8")
    aes = AESGCM(key)
    nonce = os.urandom(12)
    ct = aes.encrypt(nonce, secret.encode("utf-8"), None)
    return "v1:" + base64.urlsafe_b64encode(nonce + ct).decode("utf-8")


def decrypt_secret(value: str) -> str:
    if value.startswith("b64:"):
        return base64.b64decode(value[4:].encode("utf-8")).decode("utf-8")
    if not value.startswith("v1:"):
        # legacy/plain fallback
        return value
    key = _get_aes_key()
    if key is None:
        raise ValueError("TOTP_ENCRYPTION_KEY is required to decrypt stored TOTP secrets")
    raw = base64.urlsafe_b64decode(value[3:].encode("utf-8"))
    nonce, ct = raw[:12], raw[12:]
    aes = AESGCM(key)
    return aes.decrypt(nonce, ct, None).decode("utf-8")


def generate_totp_setup(*, account_name: str) -> TotpSetup:
    settings = get_settings()
    secret = pyotp.random_base32()
    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(name=account_name, issuer_name=settings.totp_issuer_name)
    return TotpSetup(secret=secret, otpauth_uri=uri)


def verify_totp_code(secret: str, code: str) -> bool:
    totp = pyotp.TOTP(secret)
    return bool(totp.verify(code.strip(), valid_window=1))
