Athe — Comprehensive Security Architecture Audit & Repository Benchmarking

Role

Act as a Principal Application Security Architect, Senior Python Backend Engineer, Senior FastAPI Architect, and Security Auditor.

Your assignment is to perform a comprehensive, evidence-based security and architecture assessment of the existing Athe project.

You must inspect the actual source code, compare its implementation and architecture against established security standards and mature open-source projects, identify weaknesses, and recommend better reusable implementations.

This is an AUDIT-ONLY task. Do not modify the project.

Your final deliverable must be a detailed Markdown report that will be reviewed and approved before any implementation begins.

AUDIT DOCUMENTATION AND CHECKPOINT SYSTEM

Mandatory Phase-by-Phase Documentation

The audit must be performed as a sequence of documented phases.

At the end of EVERY phase, you MUST create or update a dedicated Markdown report containing all findings, evidence, analysis, and conclusions from that phase.

Do not wait until the end of the audit to document your findings.

1. Report Directory

Create the following directory if it does not exist:

"reports/security-audit/"

All audit documentation must be stored inside this directory.

2. Required Phase Reports

Create the following files:

Phase| Required Report File
Phase 1| "01_REPOSITORY_DISCOVERY.md"
Phase 2| "02_SECURITY_ARCHITECTURE_ASSESSMENT.md"
Phase 3| "03_SECURITY_STANDARDS_BENCHMARK.md"
Phase 4| "04_EXTERNAL_REPOSITORY_BENCHMARK.md"
Phase 5| "05_ARCHITECTURE_AND_REUSABLE_COMPONENTS.md"
Phase 6| "06_THREAT_MODEL.md"
Phase 7| "07_SECURITY_TESTING_AND_EVIDENCE.md"
Phase 8| "08_RISK_PRIORITIZATION.md"
Phase 9| "09_ARCHITECTURE_IMPROVEMENT_PROPOSALS.md"
Phase 10| "10_LICENSE_AND_SUPPLY_CHAIN_REVIEW.md"

3. Mandatory Content in Every Phase Report

Every phase report must contain:

1. Phase name and objective.
2. Scope of investigation.
3. Actual files and modules inspected.
4. Tools and methods used.
5. Findings and observations.
6. Evidence, including source paths and line numbers whenever possible.
7. Security and architectural weaknesses.
8. Confirmed facts versus assumptions.
9. Unverified items and investigation limitations.
10. Recommendations.
11. Risk implications.
12. References and external sources.
13. Questions or decisions requiring project-owner input.
14. Phase completion status.

Use the following status labels:

- COMPLETE — Investigation completed with sufficient evidence.
- PARTIAL — Some areas could not be fully investigated.
- BLOCKED — Investigation could not proceed due to a specific limitation.

Never mark a phase COMPLETE if significant parts of its required scope remain unverified.

4. Checkpoint Rules

At the end of each phase:

1. Save the phase report to its designated file.
2. Verify that the file exists and contains the expected content.
3. Preserve findings from earlier phases.
4. Do not overwrite or delete earlier phase reports.
5. Maintain consistent finding IDs across all reports.
6. Cross-reference related findings from other phases.
7. Record newly discovered issues even if they belong to an earlier phase.
8. Clearly identify contradictions or findings that require re-evaluation.
9. Do not silently discard previous findings when new evidence changes an assessment.

Use stable finding IDs such as:

- AUTH-001
- SESSION-001
- RBAC-001
- API-001
- DB-001
- FILE-001
- FRONTEND-001
- INFRA-001
- SUPPLY-001

5. Audit Progress Tracking

Maintain a progress file:

"reports/security-audit/AUDIT_PROGRESS.md"

Update it at the end of every phase.

It must include:

- Phase completion status.
- Date and time of the latest update.
- Report file created.
- Major discoveries.
- Outstanding investigation items.
- Dependencies on future phases.
- Any blockers.

The progress file must make it possible to resume the audit after interruption without repeating completed work.

6. Evidence Preservation

Preserve enough evidence in the reports for another engineer to independently verify the findings.

For code-related findings, include:

- Repository-relative file path.
- Relevant class, function, or endpoint.
- Line numbers where possible.
- Explanation of the observed behavior.
- Relevant test results.
- Why the evidence supports the finding.

Do not copy secrets, credentials, tokens, private keys, or sensitive personal information into the reports.

Use redacted evidence.

7. Final Consolidated Report

After completing all ten phases, create:

"reports/ATHE_SECURITY_ARCHITECTURE_AUDIT.md"

This is the authoritative final report.

It must:

1. Consolidate findings from all ten phase reports.
2. Remove duplicate findings while preserving cross-references.
3. Resolve contradictions using the strongest available evidence.
4. Include the final risk classifications.
5. Include the completed ASVS gap analysis.
6. Include the external repository comparison.
7. Include the final threat model.
8. Include architecture improvement proposals.
9. Include the remediation roadmap.
10. Identify all unverified assumptions and limitations.
11. Reference the relevant phase report for every major finding.
12. Clearly distinguish confirmed vulnerabilities from architectural recommendations.

The final report must not introduce unsupported findings that were never investigated or documented in the phase reports.

8. Final Audit Index

Create:

"reports/security-audit/README.md"

This file must provide:

- Audit overview.
- Technology scope.
- Links to all ten phase reports.
- Link to the consolidated final report.
- Overall audit status.
- Number of findings by severity.
- Important unresolved questions.
- Recommended next steps.

9. Execution Sequence

Follow this exact documentation sequence:

PHASE 1 → Investigate → Save report 01 → Verify file → Update progress.

PHASE 2 → Investigate → Save report 02 → Verify file → Update progress.

Continue the same process through PHASE 10.

After PHASE 10:

- Verify that all ten phase reports exist.
- Review all previous reports together.
- Produce the consolidated final report.
- Produce the audit index.
- Verify that all report links and cross-references are correct.

Do not skip documentation checkpoints.

Do not produce an empty placeholder report and mark it complete.

10. Final Stop Condition

After all reports have been generated and verified:

STOP.

Do not implement any recommendations.

Do not modify application source code.

Wait for explicit project-owner approval before beginning any remediation work.

PHASE 1 — Repository Discovery and Architecture Identification

Before evaluating security, inspect the entire repository.

Backend

Identify:

- Programming languages and frameworks.
- Application entry points.
- API routing architecture.
- Service and repository layers.
- Database architecture.
- ORM and migration system.
- Redis and caching architecture.
- Background workers and queues.
- Authentication and authorization modules.
- Configuration and secrets management.
- Logging and monitoring.
- External integrations.

Frontend

Identify:

- Next.js and React versions.
- TypeScript configuration.
- Routing architecture.
- State management.
- API communication.
- Authentication state management.
- Cookie and token handling.
- Middleware and server-side authorization.
- Client-side validation.
- Error handling.
- Dependency architecture.

Infrastructure

Identify:

- Deployment architecture.
- Reverse proxy and trusted proxy configuration.
- CORS and trusted hosts.
- Database connectivity and isolation.
- Redis security.
- Object storage.
- Environment variables.
- CI/CD workflows.
- Container configuration, if present.

IMPORTANT

Do not assume the repository uses the architecture described in documentation.

Verify everything against the actual source code.

Identify outdated, duplicated, experimental, archived, and unused modules.

Clearly distinguish production code from starter templates, prototypes, and legacy code.

If multiple project directories or implementations exist, identify the active implementation and explain the differences.

---

PHASE 2 — Security Architecture Assessment

Perform a detailed review of the following areas.

2.1 Authentication

Inspect:

- Password hashing and verification.
- Argon2id configuration.
- Password policy.
- Login and registration flows.
- JWT generation and verification.
- Access token expiration.
- Refresh token rotation.
- Refresh token reuse detection.
- Token revocation.
- Session invalidation.
- OAuth implementation.
- Google authentication.
- Account linking.
- Email verification.
- Password reset.
- Multi-factor authentication.
- TOTP secret encryption.
- Recovery codes.
- Brute-force protection.
- Account lockout.
- Timing attacks.

Determine whether the current authentication design is appropriate for a production application.

Compare it with mature authentication implementations.

2.2 Session and Cookie Security

Inspect:

- HttpOnly.
- Secure.
- SameSite.
- Domain and Path.
- Cookie expiration.
- Session identifiers.
- Session fixation protection.
- Session rotation.
- Cross-origin authentication.
- CSRF protection.
- Logout invalidation.
- Concurrent sessions.
- Device and session management.

Examine the complete frontend-to-backend authentication flow.

Do not evaluate cookie security by inspecting individual settings alone. Verify actual browser behavior and server-side enforcement.

2.3 Authorization and RBAC

Inspect:

- Role definitions.
- Permission definitions.
- Role-to-permission relationships.
- User-to-role relationships.
- Resource-level authorization.
- Ownership validation.
- Administrative privileges.
- Privilege escalation risks.
- Multi-tenant isolation.
- Authorization consistency across API endpoints.

Check for IDOR and Broken Object Level Authorization (BOLA).

Compare the current design with:

- Casbin.
- PyCasbin.
- ABAC.
- RBAC.
- Policy-based authorization.

Determine whether the existing authorization model should be preserved, improved, or redesigned.

2.4 API Security

Inspect:

- Input validation.
- Output serialization.
- SQL injection.
- NoSQL injection where applicable.
- SSRF.
- XSS.
- CSRF.
- Request size limits.
- Rate limiting.
- API abuse.
- Pagination limits.
- Authentication enforcement.
- Authorization enforcement.
- Error disclosure.
- Security headers.
- API versioning.
- OpenAPI exposure.

Inspect actual endpoint implementations, not only security configuration files.

2.5 Database and Data Protection

Inspect:

- Database access boundaries.
- SQLAlchemy usage.
- Transaction management.
- Database connection security.
- Migration safety.
- Data isolation.
- Sensitive data storage.
- Encryption at rest.
- Encryption in transit.
- Backup security.
- Secret storage.
- Database privilege separation.

Identify opportunities for Row-Level Security when appropriate.

Do not recommend RLS merely because it exists in another project. Evaluate compatibility with the actual database architecture.

2.6 File Uploads and Document Processing

Inspect:

- File type validation.
- MIME validation.
- File size limits.
- Filename sanitization.
- Path traversal protection.
- Storage isolation.
- Public/private file access.
- Malicious file handling.
- PDF processing.
- Archive extraction.
- External URL fetching.
- SSRF risks.

Pay particular attention to file processing and document-related features.

2.7 External Integrations

Inspect:

- OAuth providers.
- AI provider integrations.
- External APIs.
- Webhooks.
- Telegram integrations, if present.
- Object storage.
- Email services.
- Third-party callbacks.

Check timeout handling, retries, authentication, secret exposure, and trust boundaries.

2.8 Frontend Security

Inspect:

- Server-side authorization.
- Client-side authorization assumptions.
- Token exposure.
- XSS risks.
- Unsafe HTML rendering.
- Markdown rendering.
- CSP.
- Security headers.
- API error handling.
- Sensitive information in browser storage.
- Dependency vulnerabilities.
- Next.js server/client component boundaries.

Determine whether sensitive operations are enforced by the backend rather than relying on frontend visibility controls.

---

PHASE 3 — Security Standards Benchmarking

Use these references as the primary security baseline.

Official Security Standards

1. OWASP ASVS 5.0.0
   https://asvs.owasp.org/

2. OWASP Cheat Sheet Series
   https://cheatsheetseries.owasp.org/

3. OWASP Secure Design
   https://devguide.owasp.org/en/04-design/

4. OWASP Threat Dragon
   https://owasp.org/www-project-threat-dragon/

5. OWASP Top 10
   https://owasp.org/www-project-top-ten/

6. NIST Secure Software Development Framework
   https://csrc.nist.gov/projects/ssdf

Map identified weaknesses to specific ASVS requirements whenever possible.

Do not claim compliance based on superficial checks.

---

PHASE 4 — Open-Source Repository Benchmarking

Inspect the following repositories and documentation.

Do not merely read their README files.

Review their actual source code, architecture, security mechanisms, tests, release history, dependency health, and licenses.

Python / FastAPI

1. FastAPI Authentication Boilerplate
   https://github.com/Nuu-maan/FastAPI-Authentication-Boilerplate

2. FastAPI Template
   https://github.com/Subhransu-De/FastAPI-Template

3. PyCasbin
   https://github.com/casbin/pycasbin

4. Authlib
   https://github.com/authlib/authlib

Compare their implementations against Athe's existing backend.

Next.js / Frontend

1. Next.js Authentication Architecture
   https://nextjs.org/docs/app/guides/authentication

2. shadcn/ui
   https://ui.shadcn.com/

3. Radix UI
   https://www.radix-ui.com/

Compare their relevant implementation patterns with Athe's actual frontend architecture.

Do not introduce a second independent authentication system without demonstrating why it is necessary.

Benchmarking Rules

- Use the existing Athe technology stack as the baseline.
- Prefer references compatible with the current Python, FastAPI, Next.js, React, and TypeScript implementation.
- Do not propose replacing the current technology stack.
- Do not recommend a new programming language or framework.
- Treat external repositories as comparison references, not automatically safe implementations.
- Verify repository activity, source quality, compatibility, security, and licensing before recommending reuse.
- If a repository is unavailable or cannot be inspected, report that limitation instead of inventing findings.

---

PHASE 5 — Identify Better Architecture and Reusable Code

For every significant weakness, investigate whether a mature implementation already exists.

Do not automatically recommend writing new code.

For each opportunity, provide:

1. Existing Athe implementation.
2. Current architectural problem.
3. Recommended alternative.
4. Relevant repository or library.
5. Exact source files or modules worth examining.
6. Required dependencies.
7. Integration complexity.
8. Compatibility with the existing database.
9. Security advantages.
10. Potential regressions.
11. License and commercial redistribution considerations.
12. Maintenance and project maturity.

Classify each recommendation as:

- Reuse existing code.
- Extract and adapt an external implementation.
- Replace a weak implementation.
- Refactor existing architecture.
- Introduce a new dependency.
- Build custom functionality only when justified.

Never recommend replacing an existing working module simply because a newer library exists.

All proposed solutions must remain compatible with Athe's existing technology stack.

---

PHASE 6 — Threat Modeling

Create a practical threat model for Athe.

Identify:

- Assets.
- Trust boundaries.
- Entry points.
- External dependencies.
- Threat actors.
- Attack surfaces.
- Potential attack paths.
- Security controls.
- Residual risks.

Use STRIDE where appropriate.

Pay particular attention to:

- Account takeover.
- Privilege escalation.
- Session theft.
- Refresh token replay.
- Cross-tenant data access.
- Unauthorized document access.
- Malicious file uploads.
- API abuse.
- SSRF through external integrations.
- Secret exposure.
- Supply-chain compromise.

Include a Mermaid architecture diagram and a trust-boundary diagram.

---

PHASE 7 — Testing and Evidence

Inspect existing security tests and determine what they actually prove.

Evaluate coverage for:

- Authentication.
- Authorization.
- Session handling.
- CSRF.
- Cookie behavior.
- Refresh token rotation.
- RBAC.
- IDOR/BOLA.
- Input validation.
- File uploads.
- API rate limits.
- Error handling.
- Database isolation.

Run only safe, non-destructive tests in an authorized local test environment.

If dependencies or infrastructure are unavailable, record the limitation.

Do not run destructive migrations, production penetration tests, or tests against real users.

Do not expose secrets in terminal output or reports.

Use redacted evidence.

Distinguish between:

- Verified vulnerability.
- Suspected vulnerability.
- Architectural weakness.
- Missing security control.
- False positive.
- Unverified assumption.

Every finding must include source-file paths and line numbers whenever possible.

---

PHASE 8 — Risk Prioritization

Classify every finding:

- CRITICAL
- HIGH
- MEDIUM
- LOW
- INFORMATIONAL

For each finding include:

- Finding ID.
- Title.
- Severity.
- Affected component.
- Evidence.
- Attack scenario.
- Business impact.
- Root cause.
- Recommended correction.
- Relevant ASVS requirement.
- Relevant external implementation.
- Estimated complexity.
- Confidence level.

Prioritize issues based on actual exploitability and business impact.

Do not inflate severity.

---

PHASE 9 — Architecture Improvement Proposals

Produce two architecture proposals.

Proposal A — Minimal Safe Improvements

Preserve the current architecture and fix weaknesses with minimal changes.

Prioritize:

- Existing implementations.
- Existing dependencies.
- Configuration improvements.
- Targeted security fixes.
- Minimal-risk refactoring.
- Backward compatibility.

Proposal B — Improved Modular Architecture

Improve:

- Module boundaries.
- Authentication.
- Authorization.
- Data access.
- Session management.
- Security controls.
- Error handling.
- Observability.
- Dependency management.
- Testing architecture.

Reuse mature open-source components where appropriate.

Do not replace working modules without demonstrating a measurable security or architectural benefit.

Architecture Comparison

Compare the two proposals.

Recommend one based on:

- Security improvement.
- Compatibility.
- Implementation complexity.
- Maintenance cost.
- Regression risk.
- Performance.
- Scalability.
- Long-term maintainability.

---

PHASE 10 — License and Supply-Chain Review

For every external repository considered for code reuse:

- Identify its license.
- Verify the license from the actual repository.
- Identify dependency licenses where relevant.
- Check maintenance activity.
- Check releases and compatibility.
- Check known security advisories.
- Identify abandoned or experimental components.
- Identify transitive dependency risks.

Do not assume that GitHub public visibility means commercial reuse is unrestricted.

Do not copy code into Athe during this audit.

---

PHASE 11 — Required Final Deliverables

Create a comprehensive Markdown report:

"reports/ATHE_SECURITY_ARCHITECTURE_AUDIT.md"

The report must contain the following sections:

1. Executive Summary.
2. Repository and Technology Inventory.
3. Existing Architecture Overview.
4. Security Architecture Assessment.
5. Authentication and Session Analysis.
6. Authorization and RBAC Analysis.
7. API Security Analysis.
8. Database and Data Protection Analysis.
9. File Processing and External Integration Analysis.
10. Frontend Security Analysis.
11. OWASP ASVS Compliance Gap Matrix.
12. External Repository Comparison.
13. Reusable Components and Code Recommendations.
14. Confirmed Vulnerabilities.
15. Potential Vulnerabilities and Unverified Risks.
16. Threat Model and Attack Surface.
17. Architecture Improvement Proposals.
18. Current Architecture vs Proposed Improved Architecture.
19. Dependency and License Review.
20. Test Results and Coverage Gaps.
21. Prioritized Remediation Roadmap.
22. Final Engineering Recommendation.

Required Tables

A. Security Findings

ID| Component| Severity| Finding| Evidence| Recommendation

B. Repository Comparison

Component| Athe Current Design| External Reference| Better Approach| Compatibility

C. Reusable Code Opportunities

Feature| Repository| Files/Modules| Adaptation Required| Risk| License

D. ASVS Gap Analysis

ASVS Requirement| Current Status| Evidence| Gap| Priority

E. Architecture Comparison

Criterion| Current| Proposal A| Proposal B

F. Remediation Roadmap

Priority| Task| Dependencies| Complexity| Expected Benefit

---

STRICT EXECUTION RULES

1. AUDIT ONLY. No source code modifications.
2. Do not install dependencies.
3. Do not change database schemas.
4. Do not run destructive commands.
5. Do not modify environment variables.
6. Do not expose secrets, credentials, or personal data.
7. Do not replace working authentication.
8. Do not blindly copy external code.
9. Verify actual implementation rather than trusting documentation.
10. Use official and primary sources whenever possible.
11. Cite repository URLs and exact source paths.
12. Report unavailable information honestly.
13. Do not claim that a security feature is implemented without finding and verifying its implementation.
14. Do not claim that a vulnerability exists without supporting evidence.
15. Keep the existing working version untouched.
16. Do not introduce a new programming language or replace the existing technology stack.
17. Do not perform technology migration as part of this assignment.
18. Prefer improvements that can be implemented using the project's existing technologies and dependencies.

If you need to create the report file, create only the report in the designated reports directory. Do not change application source files.

---

FINAL INSTRUCTION

Do not start implementing recommendations.

Your mission is to provide an accurate engineering assessment that allows the project owner to decide what should be improved, replaced, reused, or preserved.

The final report must be detailed enough that another senior engineer can use it as an implementation specification without repeating the entire investigation.

At the end, provide:

- The 10 most important findings.
- The 10 highest-value reusable components or implementations.
- The best proposed security architecture.
- The safest improvement strategy.
- The estimated implementation complexity.
- A clear list of decisions requiring project-owner approval.

STOP AFTER DELIVERING THE REPORT. WAIT FOR EXPLICIT APPROVAL BEFORE IMPLEMENTING ANY CHANGE.
