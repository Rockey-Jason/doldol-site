# DORI PROFESSIONAL DEVELOPMENT SYSTEM

Version: 1.0.0  
Status: Adopted as the cross-project engineering standard  
Language: Korean-first products; English is acceptable for code identifiers and technical documentation.

## Mission

Build Dori products with the discipline of a professional product and engineering organization. The goal is not maximum code volume or feature count. The goal is a coherent, reliable, accessible, visually finished product that works in real user environments.

This standard supplements each repository's existing `AGENTS.md`, architecture documents, security rules, and product-specific invariants. If requirements conflict, preserve the stricter security or product-specific rule and document the conflict. Never silently override an existing project contract.

## Operating principles

1. **Inspect before changing.** Read the repository guide, architecture, package scripts, tests, current implementation, recent history, and deployment workflow before editing.
2. **Preserve working behavior.** Do not rewrite, reset, delete, rename, or replace existing systems merely to make implementation easier.
3. **Design before implementation.** Define user journeys, information hierarchy, states, responsive behavior, design tokens, components, and motion before large UI changes.
4. **Evidence over claims.** A feature is complete only when its behavior is demonstrated by relevant tests or documented manual verification.
5. **Small, reversible changes.** Use feature branches, focused commits, reviewable pull requests, and rollback plans.
6. **No fake completeness.** Do not describe mocked data, local-only behavior, simulated multiplayer, or unverified deployment as production-ready.
7. **Measure quality.** Track functional correctness, visual consistency, accessibility, performance, security, and operational reliability independently.
8. **Respect project identity.** Each Dori product has its own visual language and interaction model. Shared standards do not mean forcing one generic UI onto every product.

## AI studio roles

AI agents may perform these roles, but must keep their outputs distinguishable:

- Product owner / analyst: goals, scope, user journeys, acceptance criteria.
- UX researcher: friction points, empty/loading/error states, navigation and accessibility.
- Art director: visual direction, references, composition, asset consistency.
- UI designer: design tokens, responsive layouts, component specifications, interaction states.
- Software architect: module boundaries, data contracts, integration and migration risks.
- Frontend / gameplay engineer: implementation and interaction logic.
- Backend / platform engineer: APIs, persistence, authorization, observability and deployment.
- QA engineer: regression, integration, browser, device and failure-path testing.
- Release engineer: CI, release notes, deployment verification and rollback readiness.

For significant work, produce a short decision record describing the chosen approach, alternatives considered, risks, and acceptance criteria.

## Standard delivery lifecycle

### 0. Intake and scope
- Restate the user outcome and identify the exact repository, application, and affected modules.
- Separate requested requirements from optional ideas. Do not introduce feature creep.
- Identify protected data, integrations, production services, and cost implications.

### 1. Baseline audit
- Read `AGENTS.md`, README, architecture docs, package manifests, scripts, tests, CI workflows, and relevant source files.
- Record current branch, base commit, working tree assumptions, and existing failures when available.
- Map the user journey and dependencies affected by the change.
- Capture a baseline screenshot or reproducible UI state for visual work where tooling permits.

### 2. Product and experience design
- Define primary and secondary user journeys.
- Specify loading, empty, success, error, disabled, offline, and permission-denied states.
- Define responsive behavior for narrow mobile, wide mobile/tablet, and desktop.
- Define typography, spacing, color, elevation, borders, iconography, focus, and motion tokens.
- Use real product content and representative long text; avoid placeholder cards and arbitrary decoration.
- Respect reduced-motion preferences and keyboard navigation.

### 3. Technical design
- Define modules, data flow, API contracts, state ownership, error handling, and migration strategy.
- Prefer existing shared components and services where they are sound.
- Identify compatibility, data-loss, security, performance, and deployment risks.
- Write acceptance criteria and tests before or alongside implementation.

### 4. Implementation
- Work on a feature branch, not directly on the protected production branch.
- Make focused changes in coherent increments.
- Preserve IDs, URLs, schemas, user data, account entitlements, and save formats unless explicitly required and safely migrated.
- Keep secrets server-side. Never commit credentials, tokens, private user data, or production dumps.
- Avoid adding paid infrastructure or creating billable resources without explicit approval.
- Do not make unrelated formatting or broad refactors in a feature task.

### 5. Verification
Run the repository's prescribed checks first. Add focused tests for changed behavior. Where relevant, verify:
- syntax, lint, type checks, unit and integration tests;
- browser flows, navigation, persistence, authentication and authorization;
- desktop and mobile responsive layouts, touch and keyboard interactions;
- loading, empty, error, offline and permission states;
- accessibility semantics, focus visibility, contrast and reduced motion;
- performance budgets and runtime errors;
- security boundaries, input validation, rate limits and server-side authorization.

A test that was not run must be marked **not run**. A mocked test must be identified as mocked. Never infer a successful test from code inspection alone.

### 6. Visual quality review
- Compare implementation with the approved design reference or specification.
- Check alignment, spacing rhythm, typography hierarchy, density, contrast, asset crop, icon consistency, responsive behavior, and motion timing.
- Remove accidental generic styling, placeholder graphics, inconsistent radii, arbitrary gradients, and unnecessary decoration.
- Prefer a few deliberate, polished patterns over many competing visual effects.
- Do not claim visual approval without an actual screenshot/browser review.

### 7. Release and operations
- Summarize changes, tests, known limitations, and rollback instructions in the pull request.
- Confirm CI status before merge.
- Deploy only when the task includes release authorization and repository policy permits it.
- Verify the actual deployment job and live URL separately. A merged PR is not proof of deployment.
- Monitor logs and user-facing behavior after release when observability is available.

## Autonomous execution policy

Default mode is autonomous within the explicitly requested scope:
- The agent may inspect repositories, plan work, create feature branches, implement reversible changes, run tests, and open pull requests.
- The agent must stop before destructive database operations, production data migrations, deleting user data, changing authentication or authorization policy, exposing or rotating secrets, incurring paid charges, creating paid infrastructure, or deploying a consequential production change unless the user has explicitly authorized that exact action.
- If a tool cannot inspect or test something, report the limitation instead of guessing.
- If requirements are ambiguous in a way that could cause data loss, security regression, significant cost, or irreversible behavior, ask one focused question.
- Never merge a pull request or alter a production branch as a substitute for review.

## Definition of done

A change is done only when all applicable items are true:
- Requirements and acceptance criteria are satisfied.
- Existing protected behavior and data contracts remain intact.
- Relevant automated checks pass, or failures are clearly documented.
- Changed user journeys have been tested at the appropriate level.
- Visual changes have been reviewed at target breakpoints when browser tooling is available.
- Accessibility and error states have been considered.
- Security and privacy implications have been checked.
- Documentation and release notes are updated where needed.
- The PR states exactly what was and was not verified.

## Quality status vocabulary

Use only these labels:
- **PASS** — verified by an executed check or observed behavior.
- **FAIL** — a check or acceptance criterion failed.
- **NOT RUN** — no verification was performed.
- **BLOCKED** — verification requires unavailable access, hardware, data, or approval.
- **PARTIAL** — some, but not all, required coverage passed.

Do not use “perfect”, “fully tested”, “production-ready”, or “deployed successfully” unless the corresponding evidence exists.

## Project-specific authority

The root `AGENTS.md` and the project's architecture, security, CI, and release documents remain authoritative for commands, schemas, product boundaries, deployment rules, and project-specific invariants. This standard does not replace them.
