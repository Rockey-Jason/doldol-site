# Doronium Factory — Phase 5 Final Integration & Release Report

- Date: 2026-11-29
- Repository: https://github.com/Rockey-Jason/doldol-site
- Final code commit: `d03912f5eaedb399b2aed9c79d346c8389d822e7`
- Branch: `main`
- Runtime: existing Three.js browser game (no Unity project/build is claimed)
- Delivery plan: five phases; **Phase 5 is the terminal phase. No Phase 6 is planned.**

## Delivered in the final phase

### Save and item identity
- Save envelope and runtime schema were advanced to version 5; the game version is `v5.0-final-integration`.
- Existing Doronium aliases are migrated idempotently in saved ItemStacks, active reservations, inventory totals, metadata, production/gathering statistics, machine variants and filters, machine input/output queues, and mine-elevator buffers.
- When old and canonical IDs coexist in a saved quantity map, quantities are merged. Elevator-buffer quality and purity are quantity-weighted and synthetic state is preserved.
- Legacy saves receive an empty bounded custody journal at hydration. The existing local save key, Supabase table/key and account-scoped storage key were not changed.
- The migration maps the game's current legacy IDs; it does **not** make the full current catalog equal to the separate B9 canonical Doronium manifest. The ID/catalog/recipe/Infinity manifest conflict remains documented.

### Machine reliability and repair
- The deterministic failure hazard engine is now connected to the live fixed-step production pipeline through `FAILURE_CHECK` and `FAILURE_RESOLUTION`.
- The active profile evaluates temperature, pressure, power allocation, condition/wear and machine load, and stores RNG state and failure events in the runtime save.
- A failure pauses the machine (or marks it broken at zero condition), applies the configured grade outcome and preserves committed recipe inputs and active process metadata.
- Machine details and the building management panel expose a repair action. Repair requires in-game currency, restores condition to 100%, clears the failure lock and records the repaired tick.
- The current implementation uses a shared validated profile. Per-machine authoritative FailureProfile data, machine-specific failure residue/scrap, and a full repair-material recipe are still open specification items.

### Item custody and traceability
- Added a bounded, persisted custody event journal (`custody-runtime.js`) with monotonic event IDs, tick, item, quantity, source/destination owner, reason, source Stack IDs, quality, purity and synthetic flag.
- Events are emitted for instrumented inventory acquisitions/transfers and spending, machine input/recipe/output/collection transitions, and committed one-segment conveyor transfers.
- Save-time validation checks journal counters, IDs, event fields and retained-history limits.
- This is a bounded transfer-history journal for instrumented paths, **not** a globally reconciled ownership/balance ledger. Storage, elevator, shipping and every automatic logistics path are not yet covered end-to-end.

### Automated regression and release
- Added unit tests for alias migration/idempotency, conveyor transfer events, custody journal bounds/tamper detection, and Phase 5 save schema.
- Added Playwright assertions for forced machine failure, preservation of in-progress recipe state, paid repair, and the live machine supply → recipe consume → production output → collection custody path.
- Updated the required factory workflow to parse the new modules, run the new unit suites and assert the live runtime hooks.

## Verification on the final code commit

All listed GitHub Actions workflows completed successfully on commit `d03912f5eaedb399b2aed9c79d346c8389d822e7`:

| Check | Result | Evidence |
|---|---|---|
| Doronium Factory validation | **Success** — static/runtime checks and desktop + mobile-emulation Playwright WebGL regression | [Run 46267464389](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389) |
| Doronium Factory Systems Tests | **Success** — Phase 3/4 systems and Phase 5 persistence/provenance/determinism/stress checks | [Run 46267464360](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464360) |
| Dori Site Quality Gate | **Success** | [Run 46267464359](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464359) |
| ROCKEY deployment | **Success** | [Run 46267464508](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464508) |
| GitHub Pages build/deployment | **Success** | [Run 46267463775](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267463775) |

Browser run facts:
- Both desktop and mobile-emulation renderers reported WebGL and the browser suite result was `PASS`.
- Catalog/static data audit: 294 resources, 273 total recipes (256 catalog recipes), 75 building definitions, 18 research records, 282 catalog items and 52 catalog machine rows; validation reported no data warnings.
- Runtime and custody validation passed; failure profile validation passed; save schema and runtime schema were both 5.
- World generation audit: 72 generated mine deposits across five levels (16/11/16/15/14).
- The virtual simulation ran 36,000 fixed 0.1-second ticks, approximately 32,400 simulated seconds, produced 296 iron plates, and preserved ore-equivalent and coal-equivalent balances at 50,000 and 30,000. This is **not** a wall-clock 60-minute device soak.
- Mobile regression used a 390×844 emulated viewport with visible touch controls and movement. This is **not** a physical Android/iOS test.
- Desktop and mobile-emulation screenshots: [Artifact 15312905648](https://github.com/Rockey-Jason/doldol-site/actions/runs/46267464389/artifacts/15312905648).

## Remaining release boundaries

Phase 5 implementation and the current browser deployment are verified, but the larger v4.5.0 specification is **not fully complete**. The remaining Partial/Conflict items are:

1. Full B9 canonical Doronium catalog/recipe/physical profile/Infinity manifest alignment; the save migration only remaps legacy IDs.
2. Fully authoritative global ownership accounting for every storage, elevator, sorter, shipping and automated logistics transfer; the current custody journal records instrumented paths only.
3. Full power cable/port topology and advanced fluid pressure, thermal exchange, contamination, leak/rupture, one-way valve, multi-fluid and per-edge branch-flow behavior.
4. Per-machine FailureProfile data, machine-specific residue/scrap outcomes and repair-material recipes.
5. Packaging/shipping contracts, delivery risk/insurance and complete economy/progression reconciliation.
6. The 192×160 legacy world scale versus the specification's 2048m×2048m world remains a conflict; no unsafe global coordinate conversion was attempted.
7. Physical Android/iOS, gamepad, low-end PC, wall-clock hour-long soak and physical-device memory/performance profiling were not performed.

The game is deployed, and the five-stage delivery plan has reached its final stage. The overall specification should continue to be reported as **Partial/Conflict** until these separate gates are completed.
