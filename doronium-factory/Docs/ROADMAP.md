# Roadmap and phase status

- Planning baseline: 2026-12-19
- Baseline main commit: `36bf82c80629ee5ca7464e3c26750022c37b7ec4`
- Status means repository evidence only. A code path or screen does not equal a release gate.
- Full ordered backlog and acceptance criteria: `MASTER_PLAN.md`.
- Unresolved product-owner decisions: `PRODUCT_DECISIONS.md`.

| Phase | Status | Priority | Remaining gate |
|---|---|---:|---|
| A. Specification lock and audit | Partial / Blocked | P0 | The referenced v4.5.0 source specification is not committed in the current repository tree. Confirm the authoritative document, Doronium manifest, world coordinate units, power/Fusion units, and campaign/reward structure. |
| B. Simulation and data integrity | Partial | P0/P1 | The 0.1 s fixed-step runtime, ItemStack reservations, save schema v5 and 18-stage trace exist. Explicit authoritative stage contracts, global ownership/provenance, deterministic replay and domain-wide idempotent claims remain open. |
| C. Factory systems | Partial | P1 | Production, failure, local power, conveyors, fluid pipes/pumps/tanks/valves and shipping foundations exist. Full port topology, advanced routing/flow, per-machine failure profiles and end-to-end custody reconciliation remain open. |
| D. World and construction | Partial / Conflict | P0/P2 | 192×160 generated world and five mine levels exist. The target 2048m×2048m coordinate mapping is unresolved. Multi-tile blueprints, port previews and atomic place/cancel/refund are incomplete. |
| E. Progression, story, economy and Academy | Partial | P1/P2 | 18 research nodes, 20 skill nodes, campaign quests, seven-stage Fusion, three shipping routes and the 18-lesson Academy exist. Some skill effects, campaign/chapter mapping, canonical Fusion data and economy balance remain incomplete. |
| F. Visual quality and accessibility | Partial | P2 | Browser 3D scene, UI, touch controls, procedural assets and story illustrations exist. Complete authored art/audio coverage, keyboard/screen-reader review and physical-device UX are not verified. |
| G. Performance, security and release | Not ready | P1 release gate | CI and Pages deployment passed on the baseline commit. Physical-device tests, wall-clock 60-minute soak, large-factory performance, live authenticated cloud sync, rollback rehearsal and release materials remain open. |
| H. Live operations | Not verified | Release gate | Monitoring, support/diagnostics, incident handling and save-safe rollback need a rehearsed release-owner process. |
| Platform scope | Web only | — | Current supported artifact is the browser game. Native Windows/Steam/Deck/Android/iOS releases are separate, unverified goals. |

## Mandatory execution order

1. Close Phase A decisions before changing canonical IDs, world scale, power/Fusion balance or chapter rewards.
2. Build Phase B transaction, ownership and simulation contracts before expanding automatic logistics.
3. Complete Phase C network and machine behavior on top of those contracts.
4. Implement Phase D migration and blueprints only after the world coordinate decision is approved.
5. Finish Phase E progression and economy using the canonical catalog and ownership ledger.
6. Complete Phase F presentation/accessibility against stable behavior.
7. Complete Phase G physical, long-session, account/security and rollback evidence before calling the overall game release-ready.

## Latest verified baseline evidence

All runs below completed successfully on main commit `36bf82c80629ee5ca7464e3c26750022c37b7ec4`:

- Doronium validation #2238: https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185545
- Doronium systems tests #190: https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185519
- Site Quality Gate #1112: https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185601
- ROCKEY Pages deployment #1294: https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185495
- Pages build/deployment #4021: https://github.com/Rockey-Jason/doldol-site/actions/runs/50460184318

The Academy was integrated with 18 lessons, six phases, a six-step lesson flow, and BOM/Takt/capacity/layout tools. Its learning progress is local to the browser and is intentionally separate from production saves and account progress.

## Overall release status

**Not release-complete.** The current web deployment and its listed CI workflows succeeded, but the specification still contains unresolved P0 conflicts and Partial systems. Do not report the overall v4.5.0 game as complete until every blocking item is closed with evidence.
