# DORONIUM FACTORY — BUG REGISTRY

Baseline: `faeedaa41d8095f04890125a9109cd0d723ccad9` (main, 2027-01-01)
Working branch: `codex/doronium-3g-g2-complete-runtime-20270102`
Status values: CONFIRMED / NEEDS REPRODUCTION / DOCUMENTED GAP / SPEC CONFLICT / EXTERNAL CI / MANUAL GATE / FIXED-TEST-PENDING / FIXED-VERIFIED.

| ID | Severity | Type | Area | Finding / reproduction | Required resolution | Status |
|---|---|---|---|---|---|---|
| DF-TICK-001 | P1 | Documented gap | Simulation tick orchestration | All 18 canonical stages now have explicit direct execution or a tested forward delegation (13 direct, five delegated). Machine-stage work remains grouped under `PRODUCTION_PROGRESS`, but the grouping is explicit and asserted. | Preserve strict preflight and delegation tests; track general event-record/replay separately under DF-REPLAY-001. | FIXED-VERIFIED |
| DF-REPLAY-001 | P1 | Documented gap | Whole-game replay | The browser regression has a deterministic fixed Dori-to-Doronium scenario using actual runtime helpers and saved RNG progression, but no general player-command recorder/replay across save/reload. | Capture canonical gameplay events and deterministic RNG state, then replay arbitrary supported command streams and compare authoritative state across reload. | DOCUMENTED GAP |
| DF-PHYS-001 | P2 | Confirmed API edge case | Rapier cargo timing | A direct 250ms engine delta is 15× 60Hz steps, but baseline accumulator was capped at eight steps; seven steps (~116.7ms) were discarded. Current animationFrame clamps input to 80ms, so this direct reproduction is not reachable through the ordinary main-loop path. | Retain bounded backlog, preserve eight-step/frame budget, expose overload dropped-time telemetry, add regression tests. | FIXED-VERIFIED |
| DF-SALES-001 | P1 | Confirmed defect | Physical sales intake | The ground-level intake helper used `Math.abs(y) <= height`, so a crate below the ground plane could be accepted when its negative Y magnitude remained within the intake height. | Require `0 <= y <= intakeHeight`; add a negative-Y regression case. | FIXED-VERIFIED |
| DF-OWN-001 | P1 | Documented gap | Global item ownership | Thirteen declared ItemStack domains now include a separate merger queue; a separate litre audit samples world sources, tanks and machine fluid buffers. The declared-location audit is not yet exhaustive for every live item. | Register every live storage boundary, prove exactly one current owner/StackID, and run cross-domain conservation plus fault-injection/save-resume tests. | DOCUMENTED GAP |
| DF-LOG-001 | P1 | Documented gap | Logistics | A fully occupied closed directed belt cycle now rotates atomically after every edge passes custody preflight. Arbitrary graph cycles, multi-source competition, sorter/distributor routing and large-network deadlocks remain incomplete. | Deterministic graph routing, split/merge competition, bounded queues, general cycle/deadlock detection and recovery tests. | DOCUMENTED GAP |
| DF-PWR-001 | P1 | Documented gap | Power | Full NetworkID/port topology, transmission loss and deterministic graph behavior incomplete. | Explicit network graph, port compatibility, battery and loss accounting tests. | DOCUMENTED GAP |
| DF-FLUID-001 | P1 | Documented gap | Fluids | Read-only litre ownership/conservation now covers world water/oil sources, tanks and whole/fractional machine buffers. The pipe runtime still has no per-edge pressure, temperature, contamination, leak or stored-volume state. | Directional per-port network with pressure/flow/contamination/leak/volume conservation, isolation and save-resume tests. | DOCUMENTED GAP |
| DF-DATA-001 | P0 | Spec conflict | Doronium IDs | Existing 15 IDs differ from the B9 canonical set; some historic IDs are ambiguous. | Freeze manifest, inventory all save fixtures, implement only proven versioned mappings; preserve unknown IDs. | SPEC CONFLICT |
| DF-WORLD-001 | P0 | Spec conflict | World geometry | Current 192×160 tile world differs from a historical 2048m×2048m target; no lossless migration is verified. | Preserve current world; resolve product decision before any world-scale conversion. | SPEC CONFLICT |
| DF-ECON-001 | P0 | Spec conflict | Power/Fusion economy | Fusion stage demand units conflict with current power economy. | Define canonical units and verify generator/output accounting before balancing. | SPEC CONFLICT |
| DF-MACH-001 | P1 | Documented gap | Machine failure | Per-machine failure profiles, residue/scrap and repair-material recipes incomplete. | Machine-family profile registry, deterministic RNG, fault/recovery/save-resume tests. | DOCUMENTED GAP |
| DF-SKILL-001 | P2 | Documented gap | Skills | Some purchased skill nodes do not yet apply all described live effects. | Map every node to an active subsystem and test effect plus persistence. | DOCUMENTED GAP |
| DF-BP-001 | P1 | Documented gap | Blueprints/building | Multi-tile footprint, port compatibility and atomic cancellation/refund incomplete. | Placement transaction and idempotent refund tests. | DOCUMENTED GAP |
| DF-CONTENT-001 | P2 | Documented gap | Campaign/content | Chapter model, Lore Archive, audio asset coverage and reward claim coverage incomplete. | Unified campaign requirements and idempotent RewardClaimID tests. | DOCUMENTED GAP |
| DF-ART-001 | P2 | Documented gap | 3D assets | Authored GLB coverage and visual acceptance are incomplete; procedural fallback is not equivalent to a complete authored asset library. | Validate all catalogue assets, LOD budgets, fallback and real GPU review. | DOCUMENTED GAP |
| DF-UX-001 | P2 | Documented gap | UI/accessibility | Full keyboard/screen-reader/focus/contrast/reduced-motion and mobile viewport coverage incomplete. | Automated accessibility contracts and PC/mobile screenshot plus device review. | DOCUMENTED GAP |
| DF-PERF-001 | P1 | Manual gate | Performance | CI cannot establish low-end PC sustained FPS, GPU memory or real 60-minute memory/thermal behavior. | Benchmark starter/mid/dense factory on actual hardware; record p50/p95/p99 and RAM/GPU metrics. | MANUAL GATE |
| DF-CLOUD-001 | P1 | Manual gate | Cloud saves | Authenticated live Supabase sync, cross-device conflict, offline/reconnect and RLS need real account testing. | Isolated test account, non-destructive fixtures, conflict and offline test matrix. | MANUAL GATE |
| DF-ANDROID-001 | P2 | External CI | PWA install | Main push-triggered PWA QA passed, but downstream workflow_run API 35 Android Chrome install job failed. | Inspect uploaded artifact, exact assertion and device state; rerun after targeted fix. | EXTERNAL CI |
| DF-WIDGET-001 | P2 | External CI | Android widgets | API 33 widget runtime job failed while API 35 matrix job passed. Not a Doronium Factory gameplay test. | Inspect artifact/log and isolate widget compatibility regression separately. | EXTERNAL CI |
| DF-PR-001 | P1 | Integration risk | Open PRs | PR #166 and #149 are substantially divergent from main; duplicate/stale changes must not be merged wholesale. | Compare exact file patches and tests; cherry-pick only verified non-duplicated changes. | NEEDS REPRODUCTION |

## Verified bounded fixes

- DF-PHYS-001: bounded Rapier backlog retention and dropped-time telemetry passed focused tests and full Playwright WebGL/interaction regression on commit `8e68a0ffa78ff3f7942f3d2f2f3cab328aa349f9` (validation run [#53250132482](https://github.com/Rockey-Jason/doldol-site/actions/runs/53250132482)).
- DF-SALES-001: negative-Y cargo rejection at the ground-level sales intake passed the same exact-commit browser regression and focused tests.
- DF-TICK-001: all 18 tick stages have strict direct/delegated coverage (13 direct, five delegated) and passed exact-commit validation.
- These are bounded fix closures, not a statement that the entire G2 gate is complete.

## Closure rule

A bug is FIXED-VERIFIED only when the exact fix commit passes the focused regression, relevant broader regression, and required runtime evidence. A code edit, green unrelated workflow, or untested deployment is not closure evidence.


## 3G release boundary note

The clean G1 branch is based on main and does not include any unmerged G2 runtime patch. Earlier G2 prototype fixes/statuses refer only to the separate unmerged branch `codex/doronium-g2-simulation-invariants-20270102`; they are not live-main fixes and must not be marked FIXED-VERIFIED or included in the G1 deployment. New G2 must re-audit and rerun their regression tests before selective integration.


## 2027-01-02 — New G2 selective integration

- New G2 work is isolated on `codex/doronium-3g-g2-complete-runtime-20270102`; no G2 runtime work is being merged directly into main.
- `DF-PHYS-001` bounded Rapier backlog retention and dropped-time telemetry passed exact new-G2 validation on commit `8e68a0ffa78ff3f7942f3d2f2f3cab328aa349f9` (run #53250132482).
- `DF-SALES-001` negative-Y cargo rejection passed the same exact new-G2 Playwright regression.
- `DF-OWN-001` remains a system-wide documented gap. The conservation audit and stronger rollback reporting are present in the branch, but all live storage/production/cargo/packaging/shipping domains are not yet proven to have exactly one owner.
- The live 18-stage coordinator now uses strict preflight with 13 direct handlers and five explicit forward delegations to the production coordinator; a fixed real-game Dori-to-Doronium replay fixture checks deterministic state/RNG/cargo results. A general arbitrary-player-command replay remains a blocker.
- No unresolved Doronium canonical IDs, world dimensions, or power/Fusion unit conversions are remapped or guessed.


## 2027-01-02 — Latest G2 implementation slice

- `MERGER_QUEUE` is a dedicated ownership audit domain matching the custody-journal owner ID.
- Fluid machine-buffer audits validate whole-litre input and fractional remainder independently; values cannot cancel across components to hide a negative input.
- Fully occupied closed directed conveyor cycles rotate atomically only after every edge passes custody preflight. A denied edge leaves the ring unchanged.
- Broader ownership, power, fluid, logistics, physical-device and whole-game replay requirements remain open; these bounded fixes do not close G2.


Latest partial exact-commit evidence (8e68a0f): Doronium validation #53250132482, systems tests #53250132510, site quality #53250132492 and PWA cross-browser install QA #53250132486 all succeeded. The PWA Android Chrome install job was skipped for the PR event. Later fluid-buffer edge-case hardening is being validated at the current branch head. G2 remains in progress; no merge or production deployment occurred.
