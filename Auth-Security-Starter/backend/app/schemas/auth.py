from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class MessageOut(BaseModel):
    message: str


class TenantOut(BaseModel):
    id: str
    name: str
    slug: str


class RoleOut(BaseModel):
    id: str
    name: str
    description: str = ""


class PermissionOut(BaseModel):
    id: str
    code: str
    description: str = ""


class UserOut(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    is_active: bool
    is_email_verified: bool
    is_superadmin: bool = False
    totp_enabled: bool
    tenant_id: str
    roles: list[RoleOut] = []
    permissions: list[str] = []
    created_at: datetime | None = None
    last_login_at: datetime | None = None


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="", max_length=200)
    tenant_name: str | None = Field(default=None, max_length=200)


class RegisterOut(BaseModel):
    user: UserOut
    email_verification_required: bool = True
    verification_token_debug: str | None = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    tenant_id: str | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut
    mfa_required: bool = False
    mfa_challenge_token: str | None = None


class RefreshOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class ForgotPasswordIn(BaseModel):
    email: EmailStr
    tenant_id: str | None = None


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class VerifyEmailIn(BaseModel):
    token: str


class ResendVerificationIn(BaseModel):
    email: EmailStr
    tenant_id: str | None = None


class TwoFactorSetupOut(BaseModel):
    secret: str
    otpauth_uri: str
    qr_code_data_url: str


class TwoFactorConfirmIn(BaseModel):
    code: str = Field(min_length=6, max_length=20)


class TwoFactorDisableIn(BaseModel):
    password: str
    code: str | None = None


class TwoFactorLoginIn(BaseModel):
    challenge_token: str
    code: str = Field(min_length=6, max_length=32)


class RecoveryCodesOut(BaseModel):
    recovery_codes: list[str]


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)
