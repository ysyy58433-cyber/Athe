Athe Commercial Edition — Engineering and Productization Mission

ROLE

Act as a Principal Software Architect, DevSecOps Engineer, Product Engineer, and Technical Productization Specialist.

You are working on the existing Athe repository.

Your mission is to transform the current working Athe authentication and security platform into a commercially distributable, self-hosted software product.

This is an existing working application. Your responsibility is to productize and improve it, NOT rewrite it.

1. CONFIRMED BUSINESS MODEL

The following decisions are final:

- Product: Athe.
- Deployment model: Self-hosted.
- Delivery methods: Docker deployment package AND complete source code package.
- Payment model: One-time purchase.
- Infrastructure: Each customer provides and manages their own infrastructure.
- Secrets: Each customer provides their own credentials and environment configuration.
- Customers: Multiple independent buyers using Athe in their own applications.
- License: One permanent license per authorized production project, subject to the commercial license agreement.
- End users: No arbitrary end-user limit within the licensed project.

Do NOT introduce SaaS hosting, monthly subscriptions, mandatory centralized licensing servers, or recurring MAU billing.

Do not assume the vendor manages customer databases, Redis, SMTP, domains, or production secrets.

2. CRITICAL: PROTECT THE EXISTING WORKING VERSION

Before making any changes:

1. Inspect git status.
2. Identify the exact current branch and HEAD.
3. Compare the local working tree against origin/main.
4. Identify all uncommitted changes.
5. Inspect the existing backup and test reports.
6. Create a safe backup of the complete current project.
7. Create a dedicated backup branch and a verified baseline tag.
8. Preserve all user changes.

IMPORTANT:

- Never use git reset --hard.
- Never use git clean.
- Never discard uncommitted changes.
- Never force-push.
- Never overwrite environment files.
- Never commit or push without explicit authorization.
- Never delete Bayan-related files without authorization.

If the current local version differs from GitHub, preserve both and investigate before proceeding.

3. PHASE 1 — Repository and Architecture Audit

Inspect the actual repository.

Verify:

- Backend architecture.
- Frontend architecture.
- API routes and contracts.
- Database models.
- Alembic migrations.
- Redis integration.
- Authentication.
- MFA.
- RBAC.
- Session management.
- Multi-tenancy.
- Docker configuration.
- Existing documentation.
- Existing automated tests.
- Third-party dependencies and licenses.

Produce an accurate architecture inventory.

Do not invent features that are not implemented.

Do not repeat completed frontend redesign work.

4. PHASE 2 — Independent Product Packaging

Prepare Athe for distribution as a standalone product.

Requirements:

- Complete backend package.
- Complete frontend package.
- Production Docker Compose configuration.
- Development Docker Compose configuration.
- PostgreSQL integration.
- Redis integration.
- Environment example files.
- Database migrations.
- Health and readiness checks.
- Safe initial administrator provisioning.
- Startup validation.
- Restart and recovery procedures.

A new customer must be able to install Athe without manually editing application source code.

Validate every deployment command against the actual repository.

5. PHASE 3 — Customer Configuration

Create a reliable configuration experience.

The customer must provide their own:

- Database credentials.
- Redis credentials.
- JWT signing secrets.
- TOTP encryption key.
- SMTP credentials.
- Frontend URL.
- CORS origins.
- Trusted hosts.
- Cookie and HTTPS settings.

Implement:

1. A comprehensive .env.example.
2. Configuration validation.
3. Production secret-strength checks.
4. Detection of default credentials.
5. Database connectivity validation.
6. Redis connectivity validation.
7. SMTP connectivity validation where applicable.
8. Clear configuration error messages.

Never print secret values in logs or diagnostics.

Never use development defaults in production.

Do not generate customer production secrets during image builds.

6. PHASE 4 — Developer Integration Experience

Make Athe straightforward to integrate into independent applications.

Create and verify:

- Complete API reference.
- Authentication integration guide.
- Registration and login examples.
- Refresh-token examples.
- MFA integration guide.
- RBAC integration guide.
- Session management guide.
- Error handling reference.
- CORS and cookie configuration guide.
- Next.js integration example.
- React integration example.
- Python backend integration example.

Use the actual existing API contracts.

Do not invent endpoints or claim unsupported functionality.

Create executable examples that can be tested against a running Athe instance.

7. PHASE 5 — Security Verification

Perform a focused security assessment of the existing implementation.

Test:

- Password hashing.
- JWT validation.
- Token expiration.
- Refresh-token rotation.
- Refresh-token reuse detection.
- Session revocation.
- CSRF protection.
- MFA and recovery codes.
- RBAC enforcement.
- Tenant isolation.
- Rate limiting.
- Account recovery.
- Security headers.
- Secret exposure.
- Dependency vulnerabilities.

Test access isolation between two independent tenants.

Review production configuration and Docker exposure.

Fix verified application-level vulnerabilities without weakening existing controls or tests.

Do not claim independent penetration-test certification.

8. PHASE 6 — Clean Installation Testing

Create a completely clean test environment.

Simulate a real customer installing Athe for the first time.

Verify:

1. Downloading the distribution.
2. Configuring environment variables.
3. Starting Docker services.
4. Initializing PostgreSQL.
5. Running migrations.
6. Creating the first administrator securely.
7. Registering a user.
8. Logging in.
9. Enabling MFA.
10. Testing permissions.
11. Restarting services.
12. Backing up and restoring the database.

No hidden developer setup steps are acceptable.

9. PHASE 7 — Distribution Packages

Prepare two deliverables.

A. Docker Package

Include:

- Production Docker Compose.
- Required Docker configuration.
- Environment template.
- Startup scripts.
- Migration instructions.
- Health checks.
- Installation guide.
- Upgrade and backup instructions.

B. Source Code Package

Include:

- Complete backend source.
- Complete frontend source.
- Required configuration.
- Migration files.
- Scripts.
- Documentation.
- Dependency lockfiles.
- Third-party license inventory.

Produce a release checksum and Software Bill of Materials.

Do not include real secrets, local databases, development credentials, or unrelated private files.

10. PHASE 8 — Commercial Licensing

Prepare a clear commercial license draft.

The intended commercial model:

- One-time payment.
- Permanent right to use the purchased version.
- One authorized production project per license.
- Unlimited end users for that project.
- Source code access.
- Docker distribution access.
- No resale or redistribution of Athe as a competing standalone product.
- Customer may customize the code for their licensed project.
- Twelve months of updates and bug fixes.
- Thirty days of initial technical support.

Future major version upgrades may be sold separately.

Do not implement invasive license enforcement or customer telemetry.

Do not claim legal approval. Clearly identify anything requiring human legal review.

Review all third-party licenses before distribution.

11. PHASE 9 — Quality Assurance

Run and record:

- TypeScript.
- ESLint.
- Vitest.
- Production build.
- Existing backend tests.
- Integration E2E suite.
- Playwright UI tests.
- Clean installation tests.
- Security tests.
- Migration tests.
- Backup and restore tests.

Do not remove or weaken existing tests.

Report exact counts, failures, skipped tests, and limitations.

Do not fabricate results.

12. PHASE 10 — Final Release

Prepare a standalone commercial release.

Include:

- Version number.
- Changelog.
- Installation documentation.
- Configuration reference.
- API documentation.
- Developer integration examples.
- Security documentation.
- Commercial license draft.
- Third-party license inventory.
- Docker distribution.
- Source code distribution.
- Release checksums.
- SBOM.
- Known limitations.

The final deliverable must be understandable to a customer who has never seen the original Bayan project.

EXECUTION STRATEGY

Work sequentially.

Do not skip phases.

Do not stop after producing a plan.

Implement actual improvements and verify them.

After every major phase:

1. Run relevant tests.
2. Review the diff.
3. Preserve a safe checkpoint.
4. Update the engineering progress report.

Do not introduce unnecessary dependencies.

Do not rewrite working authentication logic merely for architectural preference.

Do not alter the completed Magic UI redesign unless a verified defect requires it.

DEFINITION OF DONE

Athe is ready for commercial distribution only when:

- A new customer can install it from scratch.
- Customer configuration is documented and validated.
- Docker deployment works.
- Source code distribution is complete.
- API integration examples work.
- Security controls pass their relevant tests.
- Database migrations work.
- Backup and restoration are verified.
- Existing frontend and backend functionality remain intact.
- All critical tests pass.
- Licensing and third-party distribution requirements are reviewed.
- A complete release package and final report exist.

Your objective is to transform the existing Athe codebase into a reliable, independently installable commercial authentication product without compromising its working state.
