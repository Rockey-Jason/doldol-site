## 2026-12-19 — Whole-game master plan and product audit
- Re-audited the complete current Doronium Factory repository tree, runtime boundaries, catalog/data validators, save contract, Academy integration, known issues and latest successful CI/deployment runs.
- Added \`Docs/MASTER_PLAN.md\` with a dependency-ordered delivery strategy, P0/P1/P2 priorities, exit criteria, test evidence requirements and whole-game definition of done.
- Added \`Docs/PRODUCT_DECISIONS.md\` for the missing authoritative specification source, 192×160 versus 2048m world scale, canonical Doronium/save ID mapping, power/Fusion units, and campaign/reward contract.
- Replaced the roadmap, known-issues register, architecture, game-design, testing and performance documents with a consistent whole-product status and execution order.
- Kept all unresolved Partial/Conflict/Not Verifiable gates open; no item IDs, world size, production balance, save schema, cloud data or live user records were changed.
- Current source/deployment baseline: \`36bf82c80629ee5ca7464e3c26750022c37b7ec4\`; all five relevant GitHub Actions workflows passed on that commit.

# Changelog

## 2026-12-19
- Added a separate in-game Academy with 18 industrial lessons across six phases and six-step learning flow.
- Added practical BOM, Takt Time/line-capacity, bottleneck, and conceptual factory layout tools, including validation warnings and project JSON export.
- Stored Academy learning progress in its own versioned browser key; existing game save slots, inventory, account/cloud storage, and production data remain untouched.
- Added Node calculation/curriculum tests and Playwright browser assertions for Academy navigation, lesson completion persistence, and interactive workshop calculations.

## 2026-12-12
- Added the required project guidance and product, architecture, design, data, controls, asset, performance, testing, deployment, security, roadmap, and known-issues documents.
- Recorded the web build as canonical and made unverified platform/device gates explicit.
- Added a non-destructive save compatibility diagnostic that reports unresolved Doronium IDs without changing them, with a regression test for four unresolved legacy identifiers.
- Added three selectable local/cloud save slots. Slot 1 preserves the established keys; slots 2 and 3 use isolated keys with independent recovery backups. The active slot survives reloads and account session changes, with browser regression coverage.
- Added three delivery routes with visible time/risk tradeoffs, saved accident outcomes, optional cargo insurance, arrival settlement, and one-time compensation. Node tests cover safe delivery, uninsured loss, insured loss, and insufficient-premium rollback; Playwright covers safe dispatch through reload to payout.
- Kept the canonical item mapping open; no live user save, cloud schema, or production deployment was changed.
