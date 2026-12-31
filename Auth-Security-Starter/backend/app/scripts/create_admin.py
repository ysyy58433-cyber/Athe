from __future__ import annotations

import argparse
import sys
from pathlib import Path

from sqlalchemy import inspect, select

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app.core.security import hash_password, utcnow, validate_password_policy  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models.auth import Tenant, User  # noqa: E402
from app.services.rbac_service import assign_role_by_name, ensure_default_rbac  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Create or promote a bootstrap admin user")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--full-name", default="Administrator")
    parser.add_argument("--tenant-slug", default="default")
    parser.add_argument("--superadmin", action="store_true", help="Grant global break-glass superadmin")
    args = parser.parse_args()

    policy_error = validate_password_policy(args.password)
    if policy_error:
        print(f"Password rejected: {policy_error}", file=sys.stderr)
        return 2

    db = SessionLocal()
    try:
        if not inspect(db.bind).has_table("tenants"):
            print("Database not migrated. Run 'alembic upgrade head' first.", file=sys.stderr)
            return 1
        tenant = db.scalar(select(Tenant).where(Tenant.slug == args.tenant_slug))
        if tenant is None:
            now = utcnow()
            tenant = Tenant(
                name="Default Tenant" if args.tenant_slug == "default" else args.tenant_slug,
                slug=args.tenant_slug,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(tenant)
            db.flush()
        ensure_default_rbac(db, tenant_id=tenant.id)

        email = args.email.strip().lower()
        user = db.scalar(select(User).where(User.tenant_id == tenant.id, User.email == email))
        now = utcnow()
        if user is None:
            user = User(
                tenant_id=tenant.id,
                email=email,
                full_name=args.full_name,
                password_hash=hash_password(args.password),
                is_active=True,
                is_email_verified=True,
                is_superadmin=args.superadmin,
                failed_login_attempts=0,
                created_at=now,
                updated_at=now,
            )
            db.add(user)
            db.flush()
            print(f"Created admin user: {email}")
        else:
            user.password_hash = hash_password(args.password)
            user.is_active = True
            user.is_email_verified = True
            if args.superadmin:
                user.is_superadmin = True
            user.updated_at = now
            db.add(user)
            print(f"Updated existing user as admin: {email}")

        assign_role_by_name(db, user=user, role_name="admin")
        db.commit()
        print(f"Tenant: {tenant.slug} ({tenant.id})")
        print("Done.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
