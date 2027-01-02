# Phase 10 — License and Supply Chain Review

## Status
COMPLETE (evidence-limited: no live CVE scanner / no SBOM tool run)

## Objective
Review license and supply-chain risk for Athe and for external repositories considered during the audit.

## Scope of Investigation
- Project license/documentation and dependency manifests.
- External repos referenced in Phase 4: FastAPI full-stack template, PyCasbin, Authlib, NextAuth/Auth.js (context reference), Casbin docs ecosystem.
- Checked repository license files via official GitHub/raw sources.
- No dependency vulnerability scan tooling executed (no `pip-audit`/`npm audit`/SBOM tools confirmed available/configured).

## Actual Files and Modules Inspected
- `LICENSE`
- `Auth-Security-Starter/LICENSE`
- `Auth-Security-Starter/backend/requirements.txt`
- `Auth-Security-Starter/frontend/package.json`
- `Auth-Security-Starter/frontend/package-lock.json` (presence noted; not fully enumerated)
- `reports/security-audit/04_EXTERNAL_REPOSITORY_BENCHMARK.md`

## Tools and Methods Used
- Local file inspection (`sed`, `ls`).
- External license verification via `curl` to raw GitHub license files / GitHub pages.
- Package metadata spot-check (`python -m pip show ...`) in local environment (limited).

## Findings and Observations

### Project license / redistribution posture
- Root `LICENSE` and `Auth-Security-Starter/LICENSE` are **proprietary/restricted** ("All rights reserved", "NO COMMERCIAL LICENSE GRANTED", evaluation/internal development only until written commercial license granted).
- The project license explicitly requires third-party dependency license review/compliance before sale/sublicensing/public distribution.
- **Implication:** Athe cannot be treated as open-source reusable by default; internal reuse is allowed only per owner terms.

### Dependency inventory (declared)

#### Backend (`backend/requirements.txt`)
- FastAPI `>=0.128.0,<1.0.0`
- uvicorn `>=0.32.1,<1.0.0` (manifest)
- SQLAlchemy `>=2.0.36,<3.0.0`
- Alembic `>=1.14.0,<2.0.0`
- psycopg `>=3.2.3,<4.0.0`
- Pydantic v2 + pydantic-settings + email-validator
- PyJWT `>=2.9.0,<3.0.0`
- argon2-cffi `>=25.1.0,<26.0.0`
- cryptography `>=44.0.0,<47.0.0`
- pyotp, qrcode, redis, python-multipart, httpx

#### Frontend (`frontend/package.json`)
- Runtime: `next ^16.5.3`, `react 19.1.0`, `react-dom 19.1.0` (manifest)
- Dev: `typescript ^5.9.3`, `@types/*`, `tailwindcss ^4.2.2`, `@tailwindcss/postcss`, Playwright `^1.58.2`, Vitest `^3.2.4` (manifest)
- Package manager metadata: `pnpm@10.x`

**Observation:** Version ranges are used (normal) but there is no pinned lock strategy documented in audit scope for Python (no `requirements.lock`/`uv.lock`/`poetry.lock` seen in backend). Frontend has `package-lock.json` present.

### External repository license checks (verified)

| External project | Relevance to Athe | License (verified) | Reuse implication |
|---|---|---|---|
| `fastapi/full-stack-fastapi-template` | Reference architecture/patterns | MIT (`LICENSE` raw file verified) | Patterns reusable; copying code requires preserving MIT notice/terms for copied portions. No need to copy code. |
| `casbin/pycasbin` | Optional RBAC engine | Apache-2.0 (`LICENSE` raw file verified) | Compatible for commercial/internal use generally; requires license/notice obligations if code included. |
| `authlib/authlib` | Optional OAuth/OIDC client | BSD-3-Clause (`LICENSE` raw file verified) | Permissive; retain copyright/license notice if code copied. |
| `nextauthjs/next-auth` (Auth.js) | Contextual reference only | ISC (`LICENSE` raw file verified) | Permissive; not currently needed for Athe stack. |

### Supply-chain risk assessment (current project)

| Risk | Severity | Evidence | Recommendation |
|---|---|---|---|
| No SBOM/dependency inventory process evidenced | MEDIUM | No SBOM files/scanner config observed; manifests only | Generate SBOM (CycloneDX/SPDX) for backend/frontend; store in CI artifacts |
| No automated vulnerability scanning evidenced | MEDIUM | No audit command/results in repo; Phase 7 could not run tests | Add `pip-audit`/`uv pip audit` and `npm audit`/`pnpm audit` + SCA in CI |
| Python deps unpinned/lockfile absent (backend) | LOW-MEDIUM | `requirements.txt` uses ranges; no lockfile in backend | Pin via lock/constraints file for reproducible deployments |
| Transitive dependency/license visibility incomplete | MEDIUM | Only direct deps reviewed | Use SBOM + license scanner (e.g., pip-licenses/scancode) before redistribution |
| Unverified maintenance/security advisories for all deps | MEDIUM | No advisory review performed | Establish monthly dependency review + security advisory watch |
| Third-party code provenance rules exist but process unproven | LOW | Athe LICENSE requires rights review before commercial distribution | Create a documented provenance/SBOM checklist in release process |

### External component adoption guidance (if reused later)
- **Authlib (BSD-3-Clause):** acceptable for OIDC/SSO feature if needed; prefer dependency use over code copy.
- **PyCasbin (Apache-2.0):** acceptable if RBAC complexity justifies it; keep policy files/versioned tests.
- **FastAPI template (MIT):** use as reference; avoid wholesale import of frontend/auth patterns that would regress Athe controls.

## Confirmed Facts vs Assumptions
- **Confirmed:** Athe project license is restrictive/proprietary and requires third-party license review before commercial use.
- **Confirmed:** External licenses checked: FastAPI template MIT, PyCasbin Apache-2.0, Authlib BSD-3-Clause, NextAuth ISC.
- **Assumption:** No copyleft dependencies are present in transitive trees (unverified without SBOM/license scan).
- **Assumption:** CI/CD may exist outside repo; not evidenced here.

## Unverified Items and Investigation Limitations
- No CVE lookup/scanner execution (`pip-audit`, `npm audit`, OSV, GitHub Advisory API) in this audit.
- No transitive dependency license enumeration.
- No package signature/provenance (Sigstore/SLSA) verification.
- No runtime image/container supply-chain scan.

## Recommendations
1. **P1:** Add SBOM generation + dependency vulnerability scanning to CI for backend and frontend.
2. **P1:** Create backend lock/constraints file and document update policy.
3. **P1:** Before commercial distribution, complete third-party license inventory (including transitive deps) and keep notices as required.
4. **P2:** Add dependency update cadence and security advisory triage ownership.
5. **P2:** If adopting PyCasbin/Authlib, use pinned versions and review advisories before release.

## Risk Implications
- Legal/commercial risk: redistribution without transitive-license review conflicts with project license instructions.
- Security risk: unscanned dependency tree may contain known vulnerabilities despite clean application code.

## References and External Sources
- Project licenses: `LICENSE`, `Auth-Security-Starter/LICENSE`
- FastAPI template: https://github.com/fastapi/full-stack-fastapi-template (MIT)
- PyCasbin: https://github.com/casbin/pycasbin (Apache-2.0)
- Authlib: https://github.com/authlib/authlib (BSD-3-Clause)
- NextAuth/Auth.js: https://github.com/nextauthjs/next-auth (ISC)
- NIST SSDF: https://csrc.nist.gov/projects/ssdf

## Questions / Decisions Requiring Project-Owner Input
- Who is the legal rights holder for commercial licensing?
- Is there an approved process/tooling for SBOM and license compliance?
- Are there target distribution markets requiring specific compliance artifacts?

## Phase Completion Status
COMPLETE (evidence-limited) — license posture and supply-chain risks documented; scanner/SBOM execution not performed.
