from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class UserStatusIn(BaseModel):
    is_active: bool


class RoleCreateIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str = Field(default="", max_length=500)
    permissions: list[str] = Field(default_factory=list)


class RoleUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    permissions: list[str] | None = None


class AssignRoleIn(BaseModel):
    role_id: str


class TenantCreateIn(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    slug: str | None = Field(default=None, max_length=100)
    settings_json: dict | None = None


class TenantUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    is_active: bool | None = None
    settings_json: dict | None = None


class SessionOut(BaseModel):
    id: str
    created_at: datetime
    last_seen_at: datetime
    expires_at: datetime
    revoked_at: datetime | None
    revoked_reason: str | None
    ip_address: str
    user_agent: str
    device_label: str
    is_current: bool = False
    is_active: bool


class AuditLogOut(BaseModel):
    id: str
    action: str
    actor_user_id: str | None
    target_user_id: str | None
    tenant_id: str | None
    ip_address: str
    created_at: datetime
    metadata_json: str
