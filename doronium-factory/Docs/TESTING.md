# Testing and evidence policy

## Canonical automation

The canonical game validation workflow is `.github/workflows/doronium-factory-validation.yml`. It performs JavaScript syntax checks, required runtime contract checks, Node unit/regression suites for catalog, simulation, Fusion, data validation, production, failure, custody, factory systems, skills, saves, terrain and fluids, then runs the Playwright browser smoke/regression suite.

The systems workflow is `.github/workflows/doronium-factory-tests.yml`. Site quality and Pages build/deploy workflows run separately and must be checked on the exact main commit.

## Existing browser coverage

The Playwright runner is `doronium-factory/e2e/factory-smoke.mjs`. Current coverage includes:
- Main menu, story, continue/new game and save-slot switching.
- Desktop WebGL and 390×844 mobile-emulation WebGL.
- Analog joystick pointer-drag movement, immediate release-to-neutral, 360-degree direction input, landscape PWA manifest, expanded 844×390 menu height, and factory-only suppression of global cloud-sync/notification injection.
- Player movement/jump/input cleanup, collision, safe spawn and camera obstruction.
- Speed-scaled first-/third-person walking and sprint camera motion, including smooth stop fade and reduced-motion suppression.
- Registry audits, 18 canonical tick-stage results (13 direct + five explicit delegations), fixed real-game Dori-to-Doronium deterministic replay, ItemStack/fluid ownership audits, reservation invariants, production/power/conveyor (including closed-loop atomic rotation), Fusion and machine failure/repair.
- Save/reload, multi-slot restoration, delivery in-transit/reload/settlement and duplicate-claim prevention.
- Virtual 36,000 fixed 0.1-second ticks with production and resource-ledger checks.
- Unified main campaign: eight chapter / twelve mission manifest, starter-resource-to-first-Doronium production flow, first-ingredient collection persistence, campaign HUD, mission ordering, and absence of separate Academy/tutorial UI.

## Latest verified baseline

The following all completed successfully on main commit `36bf82c80629ee5ca7464e3c26750022c37b7ec4` on 2026-12-19:
- Doronium validation #2238 — https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185545
- Doronium Systems Tests #190 — https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185519
- Dori Site Quality Gate #1112 — https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185601
- ROCKEY deployment #1294 — https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185495
- Pages build/deployment #4021 — https://github.com/Rockey-Jason/doldol-site/actions/runs/50460184318

These are repository CI results, not claims of a physical Android/iOS test, a live user-account cloud sync test, or a real-time 60-minute soak.

## Local focused checks

Use Node 22:
- `node --test doronium-factory/<module>.test.mjs`
- Run the relevant test module after every domain change.
- Run the complete game validation workflow for changes that affect simulation, save, catalog, UI, or runtime contracts.

The browser runner requires Playwright/Chromium; follow `doronium-factory/e2e/package.json` and the workflow setup. Do not call a partial syntax check a full browser regression.

## Required new coverage under the master plan

1. Canonical manifest and unknown-ID diagnostic tests.
2. Explicit tick-stage handler contracts and deterministic replay/state-hash tests.
3. Global ownership ledger, transaction rollback and property/fault-injection tests.
4. Power graph, conveyor loop/deadlock/backpressure and fluid branch/conservation tests.
5. Blueprint footprint/port/place/cancel/refund idempotency tests.
6. Per-machine failure/repair and in-progress save/resume tests.
7. Quest/reward idempotency, skill-effect integration and economy progression simulations.
8. Keyboard/screen-reader/contrast/reduced-motion and responsive screenshot tests.
9. Representative large-factory performance scenario plus memory/frame-time budgets.
10. Physical supported-device, authenticated cloud, cross-device, and wall-clock soak evidence.

## Evidence distinctions

- **Node unit tests:** prove the tested pure/domain cases.
- **Playwright browser tests:** prove Chromium automation and browser-emulation behavior.
- **Mobile emulation:** not a physical Android/iOS device.
- **36,000 virtual ticks:** simulated one-hour progression; not a wall-clock 60-minute thermal/memory soak.
- **Save fixtures:** not a live user's local/cloud save.
- **CI/deploy success:** not proof of every route, account, device or production scenario.

A task is complete only when the exact relevant tests passed on the exact commit and all remaining manual gates are honestly labelled.

## Current mobile interaction contract

- Analog joystick: 360-degree pointer drag, variable-speed movement, and release-to-neutral in first-person, third-person, and strategy-map modes.
- Screen orientation: factory-scoped PWA manifest requests landscape; session start, title-menu return, pageshow, focus, fullscreen and visibility resume retry native orientation locking. Manual rotation remains the fallback where browser APIs refuse locking.
- Mobile menu: the ≡ panel uses the full available viewport height; movement/action controls are hidden while the panel is open.
- Cache contracts: `factory.js?v=143`, `world3d.js?v=50`, `walk-camera-motion.js?v=1`, `mobile-ux.css?v=3`, and the v130 service-worker shell are validated together.


## G2 added regression coverage

- ItemStack ownership includes a distinct `MERGER_QUEUE` domain so the snapshot owner matches the custody-journal owner.
- Fluid volumes use litres separately from integer ItemStack counts; tank capacity, total conservation, whole-input and fractional-remainder component validation are tested.
- A fully occupied four-belt directed cycle rotates atomically while preserving quantity and source Stack IDs; a denied custody edge leaves the whole cycle unchanged.
- These tests cover specific regressions only. They do not prove arbitrary graph deadlock recovery, full fluid physics or exhaustive world-wide single-owner registration.


## G2 candidate evidence

The exact-commit validation on `8e68a0ffa78ff3f7942f3d2f2f3cab328aa349f9` passed static/runtime contracts, WebGL/interaction/virtual-one-hour Playwright regression, system tests and site quality. PWA cross-browser install QA passed; Android Chrome install was skipped for the PR event. The newer fluid audit edge-case hardening is validated separately on the current branch head before any gate-closure decision.
