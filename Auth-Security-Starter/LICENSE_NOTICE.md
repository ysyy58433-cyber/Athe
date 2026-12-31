# Licensing / Ownership Notice (Commercial Readiness)

Status: **REQUIRES HUMAN LEGAL/OWNERSHIP REVIEW BEFORE COMMERCIAL DISTRIBUTION.**

## What was reviewed (technical inventory only)
- Source inputs present in workspace: `Bayan-backend-fixed/`, `Bayan-frontend-fixed/`, `Auth-Security-Starter/`.
- `Auth-Security-Starter` contains newly structured standalone code plus patterns/endpoints inspired by Bayan auth flows.
- No license file was found in `Bayan-backend-fixed/` or `Bayan-frontend-fixed/` during this audit.

## Required before selling/distributing
1. **Confirm provenance/ownership** of all code in `Auth-Security-Starter`, especially any logic adapted from Bayan.
2. **Obtain written rights** (assignment/license) for any Bayan-derived code, or remove/replace it.
3. **Do not claim clean-room/commercial clearance** without legal review.
4. **Review third-party licenses** for all dependencies and include required notices.
5. **Confirm trademark/branding rights** for the product name and any related marks.

## Third-party dependency license review (high-level)
Backend (from `backend/requirements.txt`): FastAPI/Starlette/Pydantic/SQLAlchemy/Alembic/psycopg/PyJWT/argon2-cffi/cryptography/pyotp/qrcode/redis/python-dotenv/httpx/pytest etc. Common licenses include MIT/BSD/Apache-2.0; verify exact versions.
Frontend (from `frontend/package.json`): Next.js/React/TypeScript/Vitest/Playwright etc., generally MIT/Apache-2.0; verify exact versions and bundled artifacts.

Action required: run a license scan in CI (e.g. `pip-licenses`, `license-checker`) and archive reports for the exact release build.

## Distribution statement
Until the above is completed, treat this package as **not cleared for commercial resale**.
