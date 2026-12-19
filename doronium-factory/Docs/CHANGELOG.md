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
