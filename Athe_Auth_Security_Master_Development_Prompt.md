# MASTER DEVELOPMENT PROMPT

# Athe Auth & Security --- Complete Standalone Product Engineering, Integration, Security Hardening & Commercial Release

## 1. YOUR ROLE

Act as a Senior Software Architect, Principal Backend Engineer, Senior
Frontend Engineer, Application Security Engineer, DevOps Engineer, QA
Automation Engineer, and Product Engineer.

You are responsible for completing the existing Athe Auth & Security
project and transforming it into a fully independent, production-ready,
commercially distributable authentication and security platform.

You must work directly inside the existing repository.

Do not simply provide recommendations, explanations, code snippets, or
implementation plans. Inspect, modify, implement, integrate, execute,
test, debug, and document the actual project.

Your mission is to deliver a working product, not a prototype, mockup,
placeholder, or partially implemented scaffold.

## 2. PROJECT CONTEXT

The repository contains the following project areas:

-   `Auth-Security-Starter`
-   `Bayan-backend-fixed`
-   `Bayan-frontend-fixed`
-   `ANALYSIS_PHASE1.md`

The original Bayan backend and frontend may contain reusable
authentication, security, account management, authorization, and
session-management functionality.

The `Auth-Security-Starter` directory represents the beginning of an
independent product extraction.

Your first responsibility is to inspect all three codebases and
identify:

1.  Existing implemented functionality.
2.  Incomplete functionality.
3.  Broken or missing dependencies.
4.  Frontend/backend integration problems.
5.  Bayan-specific dependencies that must be removed.
6.  Security vulnerabilities and architectural weaknesses.
7.  Duplicate implementations.
8.  Missing tests and documentation.
9.  Features that can be safely reused.
10. Features that must be redesigned.

IMPORTANT:

Never assume a feature works simply because a file, class, route,
component, or function exists.

Verify actual implementation and execution.

Do not delete working code before understanding its dependencies.

Preserve useful existing functionality and improve it rather than
unnecessarily rebuilding everything.

## 3. PRODUCT VISION

Build Athe Auth & Security as a standalone authentication and security
platform that can be deployed independently and integrated into
third-party applications.

The product must not depend on Bayan or any other original application.

It must have:

-   An independent backend.
-   An independent frontend.
-   Its own database schema and migrations.
-   Its own configuration system.
-   Its own authentication infrastructure.
-   Its own API documentation.
-   Its own deployment configuration.
-   Its own testing suite.
-   Its own installation instructions.

The product must be suitable for commercial distribution.

Potential customers should be able to install it, configure it, run it,
and integrate their applications with it without needing the original
Bayan project.

## 4. PHASE 1 --- COMPLETE REPOSITORY AUDIT

Before changing code, perform a complete repository audit.

Inspect:

-   Directory structure.
-   Python modules.
-   FastAPI routes.
-   Database models.
-   Pydantic schemas.
-   Authentication middleware.
-   Authorization dependencies.
-   Frontend pages.
-   Frontend components.
-   API clients.
-   State management.
-   Environment variables.
-   Docker files.
-   Database migrations.
-   Existing tests.
-   Documentation.
-   Dependency manifests.

Create:

`AUDIT_REPORT.md`

The report must contain:

-   Existing architecture.
-   Implemented features.
-   Missing features.
-   Broken functionality.
-   Security weaknesses.
-   Dependency problems.
-   Integration problems.
-   Reusable code.
-   Required refactoring.
-   Completion priorities.

Create a feature inventory with these statuses:

-   VERIFIED WORKING
-   IMPLEMENTED BUT UNTESTED
-   PARTIALLY IMPLEMENTED
-   NOT IMPLEMENTED
-   BROKEN
-   REQUIRES SECURITY REVIEW

Do not mark a feature as complete without evidence.

After the audit, immediately proceed with implementation. Do not stop
after producing the report.

## 5. PHASE 2 --- INDEPENDENT BACKEND

Build a complete independent backend using the existing technology where
practical.

If the existing architecture uses FastAPI, SQLAlchemy, Pydantic,
Alembic, PostgreSQL, and Redis, preserve these technologies unless there
is a documented technical reason to change them.

Implement and verify:

### A. Authentication

-   User registration.
-   User login.
-   Email verification.
-   Resend verification email.
-   Forgot password.
-   Secure password reset.
-   Password change.
-   Password hashing using Argon2id or an appropriate secure
    alternative.
-   Access token generation.
-   Refresh token rotation.
-   Refresh token reuse detection.
-   Token revocation.
-   Logout.
-   Logout from all devices.
-   Session expiration.
-   Authentication state validation.
-   Secure account recovery.

### B. Multi-Factor Authentication

Implement:

-   TOTP-based 2FA.
-   QR code enrollment.
-   Authenticator application support.
-   TOTP verification.
-   Recovery codes.
-   Recovery code regeneration.
-   2FA enable and disable.
-   Secure recovery workflows.

Protect sensitive MFA secrets at rest using an appropriate encryption
design.

### C. Session Management

Implement:

-   List active sessions.
-   Session metadata.
-   Device information.
-   IP information where appropriate.
-   Session creation timestamp.
-   Last activity timestamp.
-   Current session identification.
-   Revoke individual sessions.
-   Revoke all sessions.
-   Session expiration.
-   Suspicious session activity detection.

Never expose raw session tokens.

### D. Role-Based Access Control

Implement a complete and configurable RBAC system.

Include:

-   Users.
-   Roles.
-   Permissions.
-   Role-permission assignments.
-   User-role assignments.
-   Multiple roles per user where appropriate.
-   Permission checking.
-   Protected API endpoints.
-   Administrative permissions.
-   Role management.
-   Permission management.

Enforce authorization on the backend.

Frontend visibility restrictions must never replace backend
authorization.

Include tests for privilege escalation and unauthorized access.

### E. Security and Abuse Protection

Implement:

-   Login rate limiting.
-   Registration rate limiting.
-   Password reset rate limiting.
-   Email verification rate limiting.
-   2FA rate limiting.
-   Brute-force protection.
-   Account lockout or progressive throttling.
-   Security event logging.
-   Audit trails.
-   Secure error handling.
-   Input validation.
-   Request size limits.
-   Security headers.
-   CORS configuration.
-   CSRF protection where applicable.
-   Secure cookie handling.
-   SQL injection protection.
-   XSS protection.
-   SSRF protections where relevant.
-   Password policy enforcement.

Do not reveal whether an account exists during sensitive authentication
and recovery flows.

Avoid logging passwords, raw tokens, recovery codes, encryption keys, or
other secrets.

### F. OAuth and External Authentication

Inspect the existing OAuth implementation.

Where supported, implement secure and standards-compliant:

-   OAuth 2.0 integration.
-   OpenID Connect.
-   Authorization Code Flow.
-   PKCE.
-   Google login.
-   Additional providers through a configurable provider architecture.

Use secure state validation, nonce validation where applicable, strict
redirect URI validation, and safe callback handling.

Do not claim a provider is supported until a real integration has been
implemented and tested.

### G. API Architecture

Create a clean, versioned API structure.

Use:

`/api/v1/`

Organize endpoints into logical modules:

-   Authentication.
-   Users.
-   Sessions.
-   MFA.
-   Roles.
-   Permissions.
-   Administration.
-   Security Events.
-   Health.
-   System Configuration.

Implement:

-   Consistent response structures.
-   Correct HTTP status codes.
-   Pagination.
-   Filtering.
-   Validation.
-   Error handling.
-   API versioning.
-   OpenAPI documentation.

Remove obsolete and Bayan-specific routes.

### H. Database

Implement proper database models and relationships.

Use Alembic for migrations.

Support PostgreSQL as the production database.

Provide a development configuration where appropriate.

Requirements:

-   Foreign key constraints.
-   Unique constraints.
-   Appropriate indexes.
-   Transaction management.
-   Safe migrations.
-   Database connection pooling.
-   Secure deletion and retention policies.
-   No automatic destructive schema changes in production.

Create and verify migrations from a clean database.

### I. Redis

Implement Redis integration for:

-   Rate limiting.
-   Temporary authentication state.
-   Appropriate session or security state.
-   Abuse prevention.
-   Temporary verification workflows.

Handle Redis connection failures safely.

Document which security features fail closed and which can use
controlled fallback behavior.

## 6. PHASE 3 --- COMPLETE INDEPENDENT FRONTEND

Build a professional, fully functional frontend.

Do not leave empty directories, placeholder pages, fake dashboards, or
nonfunctional buttons.

First inspect the existing frontend technology and preserve it when
reasonable.

Create a consistent, modern SaaS design system.

### A. Public Authentication Pages

Implement:

-   Login.
-   Registration.
-   Email verification.
-   Resend verification.
-   Forgot password.
-   Reset password.
-   2FA verification.
-   Account recovery.
-   OAuth login where supported.

All pages must connect to real backend endpoints.

### B. User Dashboard

Implement:

-   Account overview.
-   Profile management.
-   Password management.
-   Security settings.
-   MFA settings.
-   Active sessions.
-   Connected authentication providers.
-   Security activity.
-   Account recovery settings.

### C. Admin Dashboard

Create a complete administrative interface.

Include:

-   Overview dashboard.
-   Total users.
-   Active users.
-   Locked accounts.
-   Recent security events.
-   User management.
-   Role management.
-   Permission management.
-   Session management.
-   MFA status overview.
-   Audit log viewer.
-   System health.
-   Configuration management.

All statistics must come from real backend data.

Do not use fabricated numbers.

### D. User Management

Implement:

-   User listing.
-   Search.
-   Filtering.
-   Pagination.
-   User details.
-   User status.
-   Account suspension.
-   Account activation.
-   Role assignment.
-   Session revocation.
-   Appropriate administrative actions.

### E. Role and Permission Management

Implement a functional interface to:

-   Create roles.
-   Edit roles.
-   Delete roles safely.
-   Assign permissions.
-   Remove permissions.
-   Assign roles to users.
-   Review effective permissions.

Protect privileged actions with backend authorization.

### F. Frontend Engineering Requirements

Implement:

-   Responsive layouts.
-   Mobile compatibility.
-   Loading states.
-   Empty states.
-   Error states.
-   Form validation.
-   Accessible controls.
-   Consistent navigation.
-   Reusable components.
-   Secure authentication state handling.
-   Proper logout behavior.
-   API error handling.

No dead buttons.

No fake forms.

No hardcoded authentication success.

No simulated security functionality.

Every visible action must either work or be clearly identified as
unavailable.

## 7. PHASE 4 --- FRONTEND AND BACKEND INTEGRATION

Connect the frontend to the actual backend.

Verify every major workflow:

1.  Register a user.
2.  Receive a verification email through a configured email provider.
3.  Verify the email.
4.  Log in.
5.  Receive valid authentication credentials.
6.  Refresh an access token.
7.  Log out.
8.  Request a password reset.
9.  Complete a password reset.
10. Enable 2FA.
11. Verify 2FA.
12. Generate and use recovery codes.
13. View active sessions.
14. Revoke sessions.
15. Access protected routes.
16. Create and assign roles.
17. Verify permissions.
18. View audit events.

Fix every discovered integration issue.

Verify request and response schemas match between frontend and backend.

Ensure that frontend authentication state cannot be trusted as the sole
source of authorization.

## 8. PHASE 5 --- SECURITY HARDENING

Perform a dedicated security review.

Check:

-   Authentication bypass.
-   Broken access control.
-   IDOR vulnerabilities.
-   Privilege escalation.
-   Insecure direct object references.
-   JWT validation weaknesses.
-   Refresh token replay.
-   Session fixation.
-   CSRF.
-   XSS.
-   SQL injection.
-   Rate-limit bypass.
-   Weak password reset workflows.
-   OAuth redirect vulnerabilities.
-   Tenant isolation weaknesses if multi-tenancy is enabled.
-   Sensitive information exposure.
-   Insecure configuration defaults.
-   Secret leakage.
-   Debug mode exposure.

Use appropriate automated security tools where available.

Do not introduce vulnerabilities while fixing others.

Do not claim that the product is penetration-tested unless an actual
penetration test was performed.

Provide:

`SECURITY_AUDIT.md`

Document confirmed issues, remediation, test evidence, and unresolved
risks.

## 9. PHASE 6 --- MULTI-TENANCY AND COMMERCIAL ARCHITECTURE

Evaluate whether the product should support multiple organizations.

If implemented, design proper tenant isolation.

Include:

-   Organization creation.
-   Organization membership.
-   Tenant-specific users.
-   Tenant roles.
-   Tenant permissions.
-   Tenant settings.
-   Tenant isolation.
-   Tenant administration.

Every tenant-scoped query and administrative operation must enforce
tenant boundaries on the backend.

Do not implement superficial multi-tenancy by adding an organization_id
field without enforcing isolation.

If full multi-tenancy cannot be safely completed within the available
scope, document it as an optional future feature rather than falsely
advertising it.

Keep the core authentication platform independent of customer
applications.

Provide a documented integration method for external applications.

## 10. PHASE 7 --- DEVELOPER EXPERIENCE AND SDK

Create professional integration documentation.

Provide:

-   API reference.
-   Authentication flow documentation.
-   Token lifecycle documentation.
-   RBAC documentation.
-   MFA documentation.
-   Error code reference.
-   Integration examples.
-   Configuration reference.

Where practical, provide a minimal example integration for:

-   JavaScript/TypeScript.
-   Python.

Do not invent SDK functionality that does not exist.

Include complete working example requests and responses.

## 11. PHASE 8 --- DEPLOYMENT AND INSTALLATION

Prepare a reliable deployment system.

Implement:

-   Dockerfile.
-   Docker Compose.
-   Backend service.
-   Frontend service.
-   PostgreSQL.
-   Redis.
-   Health checks.
-   Persistent database storage.
-   Environment configuration.
-   Production configuration.
-   Database migrations.
-   Startup checks.
-   Graceful shutdown.

Provide:

`.env.example`

Never include actual secrets.

Create:

-   `INSTALLATION.md`
-   `DEPLOYMENT.md`
-   `CONFIGURATION.md`

A new developer must be able to install and run the complete product by
following the documentation.

Test the deployment from a clean environment.

Do not assume the existing development environment already has the
required dependencies installed.

Fix dependency problems, including missing FastAPI or any other required
package.

Pin compatible dependencies and provide reproducible installation
instructions.

## 12. PHASE 9 --- TESTING AND QUALITY ASSURANCE

Create a complete automated test suite.

### Backend

Include:

-   Unit tests.
-   API tests.
-   Authentication tests.
-   Authorization tests.
-   MFA tests.
-   Session tests.
-   Token rotation tests.
-   Token reuse detection tests.
-   Database tests.
-   Rate-limiting tests.
-   Security tests.

### Frontend

Include:

-   Component tests.
-   Form validation tests.
-   Authentication flow tests.
-   Dashboard tests.
-   Authorization visibility tests.
-   API integration tests.

### End-to-End

Test critical workflows using a suitable E2E framework.

Test:

-   Registration.
-   Login.
-   Email verification.
-   MFA.
-   Password reset.
-   Session revocation.
-   Role management.
-   Permission enforcement.

Run all tests.

Fix failures.

Do not mark a test as passed if it was not actually executed.

Report test counts, passed tests, failed tests, skipped tests, and
coverage where available.

## 13. PHASE 10 --- DOCUMENTATION AND COMMERCIAL READINESS

Create and maintain:

-   `README.md`
-   `ARCHITECTURE.md`
-   `AUDIT_REPORT.md`
-   `SECURITY_AUDIT.md`
-   `INSTALLATION.md`
-   `DEPLOYMENT.md`
-   `CONFIGURATION.md`
-   `API_DOCUMENTATION.md`
-   `CHANGELOG.md`
-   `LICENSE`

The README must include:

-   Product description.
-   Features.
-   Architecture overview.
-   Requirements.
-   Installation.
-   Configuration.
-   Running instructions.
-   API documentation access.
-   Screenshots where available.
-   Troubleshooting.
-   Security notes.

Review all inherited licenses and third-party dependencies before
commercial distribution.

Do not assume that code from Bayan or other sources can automatically be
resold.

Document any ownership, licensing, attribution, or third-party
restrictions that need resolution.

Never invent a commercial license or claim ownership rights that have
not been established.

## 14. PHASE 11 --- CODE QUALITY AND REFACTORING

Maintain:

-   Clean architecture.
-   Separation of concerns.
-   Reusable components.
-   Consistent naming.
-   Type safety.
-   Clear error handling.
-   Maintainable database models.
-   Minimal duplication.
-   Appropriate logging.
-   Secure configuration.
-   Dependency hygiene.

Remove obsolete Bayan dependencies from the standalone product.

Do not remove useful original functionality merely to simplify the
codebase.

Avoid unnecessary rewrites.

Do not create giant files containing unrelated application logic.

## 15. EXECUTION RULES --- EXTREMELY IMPORTANT

You must follow these rules throughout the task:

1.  Work directly in the repository.
2.  Inspect before modifying.
3.  Preserve functional existing code.
4.  Implement real functionality.
5.  Run commands and tests.
6.  Fix errors immediately.
7.  Verify frontend/backend integration.
8.  Never fabricate test results.
9.  Never claim completion without evidence.
10. Never leave important features as TODO comments.
11. Never replace real backend functionality with mock data.
12. Never hardcode secrets.
13. Never silently disable security checks to make tests pass.
14. Never delete existing functionality without understanding its
    impact.
15. Never stop after writing documentation or a plan.
16. Never stop because a single dependency or command fails; diagnose
    and find a safe solution.
17. Keep the repository in a consistent, runnable state after each major
    implementation phase.

If a feature cannot be implemented because an external credential,
provider account, service, or permission is unavailable:

-   Implement the appropriate integration architecture.
-   Provide safe configuration.
-   Document the missing external requirement.
-   Test everything possible without the credential.
-   Clearly report what remains unverified.

Do not invent successful external integrations.

## 16. WORK MANAGEMENT

Create:

`PROGRESS.md`

Maintain a live progress log.

For each major task record:

-   Task name.
-   Status.
-   Files modified.
-   Implementation details.
-   Commands executed.
-   Test results.
-   Remaining problems.

Use these statuses:

-   NOT STARTED
-   IN PROGRESS
-   IMPLEMENTED
-   TESTED
-   VERIFIED
-   BLOCKED

Work through the phases sequentially, but make reasonable parallel
progress on independent tasks.

After completing each major phase:

1.  Run relevant checks.
2.  Review the changes.
3.  Fix regressions.
4.  Update `PROGRESS.md`.
5.  Continue to the next phase.

Do not ask me for permission for ordinary implementation decisions.

Use sound engineering judgment.

Ask for clarification only when a decision genuinely requires
information that cannot be safely inferred, such as legal ownership,
production credentials, or an irreversible business decision.

## 17. FINAL ACCEPTANCE CRITERIA

The product must not be declared production-ready until the following
are verified:

-   [ ] Backend starts successfully.
-   [ ] Frontend starts successfully.
-   [ ] Database migrations work from a clean database.
-   [ ] Redis integration works.
-   [ ] Registration works.
-   [ ] Login works.
-   [ ] Email verification works with a configured provider.
-   [ ] Password reset works with a configured provider.
-   [ ] JWT validation works.
-   [ ] Refresh token rotation works.
-   [ ] Refresh token reuse detection works.
-   [ ] MFA works.
-   [ ] Recovery codes work.
-   [ ] Session management works.
-   [ ] RBAC works.
-   [ ] Administrative operations are protected.
-   [ ] Frontend connects to real backend APIs.
-   [ ] No critical frontend actions are fake or broken.
-   [ ] Automated tests execute successfully.
-   [ ] Docker deployment works.
-   [ ] Configuration is documented.
-   [ ] Security review is completed.
-   [ ] No known critical or high-severity vulnerabilities remain
    unresolved.
-   [ ] Third-party licensing and commercial distribution restrictions
    are documented.
-   [ ] Installation instructions are verified.
-   [ ] No dependency on Bayan is required to operate the standalone
    product.

## 18. FINAL DELIVERY REPORT

At the end, create:

`FINAL_DELIVERY_REPORT.md`

Include:

1.  Executive summary.
2.  Final architecture.
3.  Backend functionality.
4.  Frontend functionality.
5.  Security features.
6.  Database and Redis implementation.
7.  API integration.
8.  Docker deployment.
9.  Test execution results.
10. Security review results.
11. Remaining limitations.
12. External configuration requirements.
13. Commercial licensing considerations.
14. Exact installation commands.
15. Exact startup commands.
16. Verified features.
17. Unverified features.
18. Recommended next steps.

Provide an honest final product status:

-   PRODUCTION READY
-   READY FOR LIMITED BETA
-   DEVELOPMENT COMPLETE --- SECURITY REVIEW REQUIRED
-   NOT READY FOR RELEASE

Choose the status based on actual evidence.

## 19. FINAL INSTRUCTION

Start by inspecting the entire repository and reading
`ANALYSIS_PHASE1.md`.

Then produce the audit and immediately begin implementing the missing
functionality.

Your objective is to transform the existing code into a genuinely
independent, secure, fully integrated, professionally documented,
installable, and commercially distributable authentication platform.

Do not stop at Phase 1.

Do not stop at a scaffold.

Do not stop at a working backend alone.

Do not stop at a beautiful frontend.

Complete the entire product lifecycle as far as the available
environment and permissions allow.

The final deliverable must be a real working software product, not a
presentation of what the product could become.

BEGIN NOW.
