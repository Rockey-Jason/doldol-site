# DORONIUM FACTORY — ULTIMATE INFINITE INDUSTRY AUDIT

- Audit started: 2027-01-01
- Repository: https://github.com/Rockey-Jason/doldol-site
- Canonical branch at audit start: `main`
- Baseline commit: `faeedaa41d8095f04890125a9109cd0d723ccad9`
- Working branch: `codex/doronium-3g-g1-clean-20270102`
- Runtime target: existing Three.js / Rapier browser game in `doronium-factory/`
- Product boundary: preserve deployed browser game, current save keys, schema compatibility and existing player data. Do not replace it with Unity/Godot or rewrite canonical IDs without a versioned, proven migration.

## 1. Repository and release baseline

Verified:
- Repository is accessible and the linked GitHub integration has push/admin permissions.
- Default branch is `main`.
- A dedicated feature branch was created from the exact main baseline above.
- Main commit `faeedaa41d8095f04890125a9109cd0d723ccad9` contains the physical cargo sales and cloud-startup recovery integration.
- The latest main push workflows observed at audit time:
  - Doronium Factory validation: success.
  - Doronium Factory Systems Tests: success.
  - Dori Site Quality Gate: success.
  - GitHub Pages deployment: success.
  - PWA Cross-Browser Install QA (push): success.
  - Android app build: success.
- Separate downstream workflow_run checks failed:
  - PWA Android Chrome install job on API 35.
  - Android widget runtime test on API 33; API 35 matrix job passed.
  These are not evidence that the Doronium game validation failed. They remain separate release/automation issues and require artifact/log-level diagnosis.

## 2. Existing open work and integration risks

- PR #166 (physical parcel-style sales) remains open on a branch that is 77 commits ahead and 2 behind main. Main already contains a separately integrated physical-sales commit. Do not merge the stale PR blindly; compare behavior and patches first to avoid duplicate or conflicting implementations.
- PR #165 (cloud-startup recovery) is closed and its integration commit is present in main.
- PR #149 (logistics transactions, canonical manifest, power/fluid branches and Blender LOD) is open and substantially divergent from main (58 commits ahead, 78 behind at audit). Treat as an evidence source, not a merge candidate; cherry-pick or reimplement only after file-level review and tests.
- Other relevant legacy factory PRs are also highly divergent: #128 (295 ahead / 101 behind), #117 (162 / 118), #106 (45 / 127), #100 (12 / 132), #56 (16 / 278), #54 (139 / 337), #50 (18 / 426), and older #11/#10/#9 branches are hundreds of commits behind. Their code must be mined selectively; never merge whole branches into current main.
- PR #153 and #154 are open visual pipeline work. Their physical-device/GPU acceptance remains distinct from CI.
- Older factory PRs also remain open. They must be classified as superseded, partially integrated, or still valuable before any merge.

## 3. Current product/engineering truth

The active game is a browser-based Three.js application with Rapier 3D cargo physics and a fallback cargo solver. It has established simulation, item stacks, reservations, production, catalogues, save slots, local/cloud storage, industrial plots, Dori resource sources, meat-tree drops, warehouses, pallets, delivery, sales, campaign, research and procedural visual systems.

The existence of a module is not proof that the corresponding whole-game feature is complete. Current main documentation explicitly records the following as partial, conflicting, or not physically verified:
- Full global ownership/provenance across every inventory, machine, belt, warehouse, packaging, pallet and shipment domain.
- Complete network-ID/port-based power topology and transmission accounting.
- Complete conveyor sorter/splitter/merger, loops, backpressure, deadlock and routing policies.
- Complete fluid pressure/temperature/contamination/leak/branch/multi-fluid simulation.
- Per-machine failure profiles, grade-specific residue/scrap and repair-material recipes.
- Full skill effect integration and blueprint footprint/port/atomic refund behavior.
- Canonical Doronium ID conflict and safe save migration.
- World coordinate/size conflict; current 192×160 tile world must not be resized without a proven migration.
- Fusion/power unit conflict.
- Complete authored 3D asset coverage and visual acceptance.
- Physical Android/iOS, low-end PC, gamepad, authenticated cloud conflict and wall-clock soak evidence.

## 4. Sixteen development domains

Status reflects source/docs evidence at audit start, not an assertion of completion.

| # | Domain | Initial status | Main acceptance evidence |
|---|---|---|---|
| 01 | Player controls and camera | Partial | keyboard, pointer, touch, collision, focus-loss and camera regression |
| 02 | Physical cargo and Rapier | Partial | actual Rapier backend, carry/drop/throw, contact, persistence, slow-frame recovery |
| 03 | Global item ownership/custody | Partial | conservation, unique owner, atomic transfer, rollback and provenance |
| 04 | Production and machine runtime | Partial | recipes, buffers, power gates, metadata, restart and fault injection |
| 05 | Conveyor/logistics networks | Partial | split/merge/sort/loop/backpressure/deadlock and deterministic routing |
| 06 | Power network | Partial | isolated network graph, ports, batteries, loss and overload |
| 07 | Fluid network | Partial | directional flow, pressure, temperature, contamination, leaks and conservation |
| 08 | Storage, pallets and blueprints | Partial | capacity, placement, port fit, atomic cancel/refund and reload |
| 09 | Sales, contracts and shipping | Partial | physical intake, package-stage correctness, receipt idempotency and cargo provenance |
| 10 | Doronium catalogue and fusion | Conflict | canonical 15-ID manifest, versioned migration, recipe/model parity and energy units |
| 11 | World, plots and outdoor suppliers | Conflict/Partial | 8×8 plot rules, six starter plots, safe world migration, collision and service-yard access |
| 12 | Campaign, research and skills | Partial | mission state, unique reward claims, complete live skill effects and save migration |
| 13 | 3D art, animation and audio | Partial | authored asset coverage, PBR/LOD budgets, animation correctness and visual review |
| 14 | UI/UX and accessibility | Partial | PC/mobile layouts, keyboard focus, contrast, reduced motion and error/empty/loading states |
| 15 | Performance and stability | Partial | frame-time, CPU/GPU/RAM, memory, dense-scene and wall-clock soak evidence |
| 16 | Security, CI, deployment and operations | Partial | dependency audit, save fault injection, CI, live route, rollback and supported-device evidence |

## 5. Twelve delivery gates

1. G0 — Repository, branch, PR, workflow and document audit.
2. G1 — Requirements traceability, architecture decisions and save/data safety plan.
3. G2 — Simulation core, deterministic tick, item identity and ownership invariants.
4. G3 — Player controls, Rapier cargo and physics correctness.
5. G4 — Production, recipes, machine buffers and maintenance.
6. G5 — Logistics, storage, conveyor graph and custody transactions.
7. G6 — Power and fluid network correctness.
8. G7 — Physical sales, packaging, contracts and shipping economy.
9. G8 — Campaign, research, skills, progression and content balance.
10. G9 — Visuals, UI, animation, audio and accessibility.
11. G10 — Full regression, security, performance and real-device acceptance.
12. G11 — Release candidate, deployment, live verification and rollback rehearsal.

A gate advances only with exact-commit evidence. CI/browser emulation is not physical-device evidence; virtual ticks are not a wall-clock soak.

## 6. First confirmed code-level defect

### DF-PHYS-001 — Rapier frame-stall time is discarded too aggressively
- Severity: P1 (physics correctness and perceived cargo quality).
- File: `rapier-cargo-runtime.js`.
- Baseline behavior: the accumulator was capped at `RAPIER_CARGO_STEP * RAPIER_MAX_SUBSTEPS` before the frame processed its maximum eight 60Hz steps.
- API-level reproduction: one direct 250ms engine delta represents 15 fixed physics steps. The old cap retained only eight steps and discarded about 116.7ms.
- Production call-path qualification: the current `animationFrame()` clamps `rawFrameMs` to 80ms before calling `advanceCargoPhysics()`, so the direct 250ms reproduction is not reachable through the ordinary current animation-frame path. This is defensive API hardening, not proof of an observed live-player slowdown.
- Correction: retain up to 0.5 seconds of bounded physics debt; keep the per-frame eight-step CPU budget; process retained debt over following frames; expose any time discarded after the bounded backlog saturates in runtime diagnostics.
- Regression tests: a 250ms stall must process eight steps, retain seven, then consume those seven on a zero-delta follow-up; sustained overload must keep backlog bounded and report discarded time.
- Rollback: revert only the accumulator/diagnostic change; no save schema or persistent game data changes.

### DF-SALES-001 — Below-ground cargo could satisfy the sales-intake vertical test
- Severity: P1 (sale correctness / physical-world integrity).
- File: `physical-sales-runtime.js`.
- Baseline defect: the intake helper used `Math.abs(y) <= height`, which accepted negative Y values even though the sales intake is on the ground plane. A crate below the floor but still within the absolute vertical threshold could be classified as inside the intake.
- Correction: require `0 <= y <= PHYSICAL_SALES_INTAKE_HEIGHT` and add a negative-Y regression case.
- Save compatibility: no schema or persisted state changes.
- Status: FIXED-TEST-PENDING until the exact branch validation and browser regression complete.

## 7. Bug register discipline

Every discovered issue must have an ID, severity, affected subsystem, exact reproduction, evidence, root cause, correction, regression test, exact tested commit and status. Separate:
- confirmed defects,
- suspected defects requiring reproduction,
- documented incomplete features,
- product/spec conflicts,
- external release/CI failures,
- physical-device/manual verification gates.

Do not claim the bug universe is exhausted. The audit expands through source inspection, static checks, tests, browser scenarios, save fixtures, fault injection and real-device testing.

## 8. Change safety and branch policy

- Work only on `codex/doronium-ultimate-infinite-industry-20270101` until reviewed.
- Never push experimental changes to main.
- Do not merge old PRs wholesale.
- Preserve schema v5 and existing storage keys unless a separate migration is designed, backed up, tested and reviewed.
- Do not guess canonical ID mappings, world scaling, or energy conversions.
- Keep Three.js and Rapier as the approved browser runtime.
- Never mark code complete solely because it compiles or a UI element exists.


## 3G gate handoff

The former twelve delivery gates are consolidated into three. The new G1 branch is based directly on main and contains only the audit/plan/contract/test changes required by former G0–G1. Unmerged simulation and runtime experiments remain isolated for new G2; this G1 deployment does not release partial G2 code.
