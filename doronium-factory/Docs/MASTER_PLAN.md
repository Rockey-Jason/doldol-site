# DORONIUM FACTORY — Whole-Game Master Plan

- Plan baseline: 2026-12-19
- Repository: https://github.com/Rockey-Jason/doldol-site
- Canonical runtime: existing Three.js browser game in `doronium-factory/`
- Baseline main commit: `36bf82c80629ee5ca7464e3c26750022c37b7ec4`
- Status: **AUDIT COMPLETE · FULL SPECIFICATION NOT COMPLETE · IMPLEMENTATION PLAN APPROVED FOR SEQUENCED DELIVERY**
- This document governs future game work. `SPEC_GAP_MATRIX.md` remains the detailed evidence ledger; this plan is the ordered delivery contract.

## 1. Product objective and non-negotiable boundaries

Deliver a reliable, deep, visually polished, commercially credible single-player industrial exploration and factory-automation game. Its core loop remains:

**Explore → gather → prepare land → build → generate power → move materials → manufacture → store → research → expand → complete industrial objectives.**

The browser game is the canonical product. Preserve its identity, current Three.js/DOM architecture, public route, working game systems, and users' progress. This plan does not authorize a rewrite into Unity, an engine replacement, multiplayer, paid infrastructure, or native PC/mobile builds.

### Invariants

1. Preserve the existing local save key, account-scoped key, Supabase table/key, save slots 1–3, save schema v5, and all established world/quest/research/item fields unless a separately reviewed, versioned migration is proven necessary.
2. Never guess a Doronium ID, world scale, power unit, recipe, reward, quest order, or balance value.
3. Never delete an existing system to make a new implementation easier. Add adapters and migrations, retain rollback paths, and prove old behavior remains intact.
4. Simulation remains deterministic and renderer-independent. Rendering must never own authoritative inventory, production, rewards, or save decisions.
5. No decorative control may masquerade as a working feature. Every interactive control must perform a tested operation with loading, empty, error, success, and disabled states.
6. No phase is complete merely because code or a screen exists. Completion requires the phase exit criteria and linked automated/manual evidence.
7. The Academy is a separate educational layer. It must not grant production items, currency, research, or progression rewards unless a future approved game-design change explicitly defines the relationship.
8. The current single-player web product is not described as infinite-world, multiplayer, native, or console-ready.

## 2. Verified baseline on 2026-12-19

The source audit covers the complete `doronium-factory/` tree (63 tracked paths), the current runtime modules, project documents, and the latest merged CI/deployment evidence.

| Area | Verified baseline | Release meaning |
|---|---|---|
| Runtime | Three.js browser game; `factory.js` coordinates game state, UI, input, and tick execution; `world3d.js` owns rendering/camera/picking | Working foundation; coordinator responsibilities remain too concentrated |
| World | Deterministic generated 192×160 surface, 8 biomes, five underground levels, world generation v6 | Conflict with the referenced 2048m×2048m target; do not resize without approved migration |
| Simulation | 0.1-second fixed step; an 18-entry stage trace; several sub-operations still execute inside the machine/production handler instead of as independent global passes | Partial; trace order is not proof of 18 independent authoritative stages |
| Catalog | 294 resource entries, 273 total recipes (256 catalog recipes), 75 installable building definitions, 18 research records, 15 canonical in-game Doronium IDs | Registry exists; exact B9 manifest, legacy aliases, recipes, rewards, and save IDs need a single verified conformance contract |
| Items | ItemStack identities, per-stack quality/purity/synthetic metadata, reservations, split/merge limits, atomic reservation validation | Strong foundation; end-to-end ownership/provenance across every store and logistics path is incomplete |
| Production | Power gating, temperature/pressure ramps, wear, quality calculations, completion buffer, conveyor transfers | Partial; production and tick-stage logic are not yet cleanly separated into independently authoritative subsystems |
| Reliability | Deterministic failure RNG/hazard and live shared failure profile, repair flow | Partial; approved per-machine FailureProfile, residue/scrap outcomes, and repair-material recipes remain open |
| Networks | Regional power allocation, conveyors, pipe adjacency networks, pumps, tanks, valves | Partial; full power-port graph, sorter/splitter/merger/loop policies, and advanced fluid physics are not complete |
| Progression | 18 research nodes, 20 skill nodes, 10 main quests, seven-stage Infinity flow | Partial/conflict; some skill effects and story/chapter alignment are incomplete |
| Economy/logistics | Sales, three delivery routes, packaging, in-transit shipment persistence, arrival settlement, insurance and idempotent payout | Partial; broader contract rotation, multi-stage routes, market/economy balance and global material reconciliation remain open |
| Saving | Schema v5, three independent slots, checksum/read-back, three backups per slot, future-schema protection | Good code-level compatibility foundation; real authenticated cloud/cross-device behavior remains unverified |
| Academy | 18 industrial lessons, six phases, six learning steps, BOM/capacity/layout workshops, local browser progress | Integrated; local-only learning progress and conceptual floor plan are explicit limitations |
| Visuals/UI | Procedural 3D models, mobile touch HUD, story illustrations, responsive UI and reduced-motion support | Partial; final authored art/audio coverage, keyboard/screen-reader audit, and real-device UX are open |
| Platform | GitHub Pages web build, single-player | Web only; native PC/Steam/Deck/Android/iOS builds are separate goals |
| QA | Node suites, system regression suite, Playwright desktop WebGL + mobile emulation, 36,000 fixed-tick virtual-hour scenario | Automated suite passed; not a physical-device test or wall-clock 60-minute soak |

### Latest verified delivery evidence

All workflows below completed successfully on main commit `36bf82c80629ee5ca7464e3c26750022c37b7ec4`:

- [Doronium Factory validation #2238](https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185545) — static/runtime contracts and desktop/mobile-emulation browser regression.
- [Doronium Factory Systems Tests #190](https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185519) — system/persistence regression.
- [Dori Site Quality Gate #1112](https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185601) — repository quality checks.
- [ROCKEY Pages deployment #1294](https://github.com/Rockey-Jason/doldol-site/actions/runs/50460185495) — build and deploy pipeline.
- [GitHub Pages build/deployment #4021](https://github.com/Rockey-Jason/doldol-site/actions/runs/50460184318) — Pages deployment.

Passing CI proves the checked browser and Node scenarios, not the untested physical/account/long-session gates below.

## 3. P0 — Resolve authoritative specification conflicts before risky implementation

These are product/data decisions, not coding tasks. Preserve current behavior until each has a signed-off answer and test fixture.

### P0.1 — Establish the actual source of truth

The repository documents `도로늄 공장을 만드는 법.md` v4.5.0 as the target, but that named source document is not present in the current `main` tree. The exact requirements, diagrams, balancing tables, and item manifest therefore cannot be verified line-by-line from the repository today.

**Exit:** Commit the authoritative source specification, revision/date, asset references, and a traceable requirement ID list. Every later change cites a requirement ID or an explicit approved design decision.

### P0.2 — Canonical Doronium identity and save mapping

Publish one machine-readable canonical manifest covering all 15 IDs, Korean/English display names, model keys, item class, quality/purity constraints, synthetic policy, recipe inputs/outputs, natural/synthetic acquisition paths, Infinity eligibility, and deprecated aliases. The existing known aliases must be retained; unresolved legacy IDs must be preserved until a reviewed mapping exists.

**Exit:** 100% of catalog, recipes, models, drops, research, contracts, fusion stages, UI and save fixtures resolve through the same manifest. Migration is idempotent, quantity-preserving, metadata-preserving, reversible, and tested against synthetic legacy fixtures. Unknown IDs remain visible and untouched. No live user save is bulk-rewritten as part of tests.

### P0.3 — World dimensions and coordinate units

Resolve the conflict between the deployed 192×160 tile world and the referenced 2048m×2048m coordinate world. Define tile size, world origin, height/depth units, mine coordinate mapping, boundaries, generation seed compatibility, and how buildings/resources/waypoints/camera/quests migrate.

**Exit:** An approved mathematical transform and lossless-or-explicitly-lossy migration policy exist, with round-trip tests, collision/placement tests, deterministic generation fixtures, and old-save backups. Until then, preserve current world dimensions.

### P0.4 — Power and Infinity Fusion balance contract

Confirm whether generator/network values are kW, MW, or game-energy units; specify conversion, transmission loss, transformer ratios, battery charge/discharge, tick consumption, fusion-stage demand and fail-safe behavior. Current stage values and the wider game power economy must not be reconciled by guessing.

**Exit:** All equipment and fusion stages share one unit contract; energy in/out/loss is reconciled per tick; save/resume, brownout, shutdown and failure tests pass.

### P0.5 — Story, chapter, music and progression contract

Resolve the current ten-quest/five-chapter presentation against the target's chapter/act structure, and define all story reward IDs, unique claim keys, required events, cutscene order, language support, and the referenced chapter music asset list/licensing.

**Exit:** Every objective has a trigger, state transition, reward claim ID, save-resume behavior, failure/retry path, and licensed asset/source record.

## 4. Ordered delivery plan

Work proceeds through the gates below. A later phase cannot bypass an unmet dependency.

### Phase A — Product/specification lock and non-destructive audit

**Purpose:** Remove ambiguity before changing persistent or balance-critical data.

Deliverables:
- Canonical source specification and requirement traceability map.
- Decision register for IDs, world dimensions, power units, chapter structure, recipes, rewards and platform scope.
- Fresh code/data/save/asset/security/performance audit.
- Reproducible baseline test, screenshots and representative anonymized fixture saves.
- Risk ranking: data loss, item duplication/loss, progression soft-lock, simulation nondeterminism, network deadlock, performance regression, accessibility.

Exit criteria:
- Every P0 decision is approved or explicitly marked blocked.
- Every requirement has an owner, dependency, status, acceptance test, and rollback note.
- No production save or schema has been changed by the audit.

### Phase B — Authoritative simulation, domain transactions and data contracts

**Purpose:** Make every production outcome explainable, deterministic and testable.

Work:
1. Turn the current stage trace into explicit, documented execution contracts. Define inputs/outputs, preconditions, ordering, mutation ownership and failure behavior for every stage.
2. Separate per-tick global phases from per-machine process steps. Make power allocation, reservation resolution, machine process, temperature/pressure, wear, quality, failure, output commit, transport, metrics and save snapshot ordering explicit.
3. Enforce a single item ownership/quantity ledger across world nodes, player inventory, machine input/output, belts, storage, mine elevators, packaging and shipments.
4. Make every state-changing operation an atomic transaction: reserve → validate → commit or release. Add idempotent command/reward IDs and replay protection.
5. Validate item identity, owner, stack lineage, quantity, quality, purity, synthetic flag, packaging and location at every transfer.
6. Build invariant/property tests for no duplicate ownership, no negative quantity, no over-reservation, no reward duplication, and no partial commit on failure.

Exit criteria:
- All stage handlers have meaningful tests; missing handlers fail an explicit contract check instead of being silently counted as executed.
- A generated event sequence can be replayed deterministically to the same canonical state hash.
- All material transfers are accounted for; every difference is explained by a recipe transformation, explicit consumption, approved loss or output.
- Fault injection at each transaction boundary produces either a full commit or a full rollback.
- Existing v5 saves and slots 1–3 round-trip without loss.

### Phase C — Factory systems and machine reliability

**Purpose:** Complete the industrial simulation, not merely add more machines.

Work:
1. **Power:** Port-based graph with explicit NetworkID, connector compatibility, transformers, batteries, priorities, load shedding, black-start/recovery, and per-tick energy balance.
2. **Conveyors:** Directional port graph; finite throughput; item queue capacity; sorters, splitters, mergers, priority routing, loop/deadlock prevention, blocked-output backpressure, and deterministic scheduling.
3. **Fluids:** Directional branches, per-edge flow and pressure, pump curves, tank states, valve behavior, temperature/viscosity/contamination where supported by the specification, leaks/rupture only with defined gameplay outcomes, multiple fluids, and save/resume.
4. **Machines:** Per-machine profiles and operating envelopes; setup/active/paused/completing/blocked/failed/repairing states; recipe revision; input custody; output buffering; quality/purity; scrap/residue; maintenance and repair-material recipes.
5. **Factory controls:** Alarm history, machine details, network overlays, port previews, diagnostics, throughput and energy charts.

Exit criteria:
- Network conservation and deterministic reroute tests pass.
- A blocked downstream path cannot duplicate, delete, or over-consume goods.
- Power/fluid/conveyor state survives reload and pause/resume.
- Each machine family has a defined and tested operating/failure/repair profile.
- Representative small, medium and large factories pass automated simulation scenarios.

### Phase D — World, mining, construction and expansion

**Purpose:** Make exploration and construction feed the factory loop without breaking old worlds.

Work:
1. Resolve P0 coordinate mapping first.
2. Version deterministic world generation and resource placement; seed fixtures remain stable.
3. Connect geological depth, ore rarity, quality/purity, tool requirements, mining wear, extraction speed and transport costs to the approved data manifest.
4. Add construction blueprints with multi-tile footprints, port compatibility previews, terrain/height/clearance checks, required materials, atomic placement, cancel/refund idempotency, rotation and save persistence.
5. Add dismantle/relocate/repair behavior with clear material recovery rules.
6. Add region exploration goals, resource discovery and expansion pacing connected to the main campaign.

Exit criteria:
- Old-world fixtures migrate with documented coordinate and resource outcomes.
- Blueprint place/cancel/reload cannot duplicate refunds or partially install multi-tile buildings.
- Building collisions, port compatibility, world bounds and accessibility are covered in browser tests.
- Resource generation is deterministic for the same world-generation version and seed.

### Phase E — Progression, story, economy and Academy integration

**Purpose:** Give every system a coherent reason to exist and an understandable progression path.

Work:
1. Canonical quest/chapter/act graph with trigger state, unique reward claim, cutscene state, skip/resume support and archival history.
2. Connect all 20 skill nodes to real subsystem modifiers, or revise their wording/status so no unimplemented bonus is presented as active.
3. Reconcile market prices, recipe costs, machine installation, maintenance, shipping routes, insurance, contract rotation, delivery risks, and resource scarcity.
4. Add long-term goals and achievement rewards with unique claim IDs and anti-repeat farming.
5. Expand the Academy into guided practical projects that use the same authoritative formulas and catalog as the game. Keep educational progress separate from production inventory unless deliberately designed otherwise.
6. Add recovery paths for interrupted research, fusion, contract delivery, construction, and story events.

Exit criteria:
- Every visible unlock has a real effect and every claimed reward is idempotent.
- No main quest can soft-lock on unavailable content, migrated IDs or unregistered recipes.
- Economy simulations remain solvent/progressable through early, mid and late game without runaway inflation or impossible contracts.
- Academy examples match the production/runtime formulas and state their simplifications.

### Phase F — Visual quality, interaction, audio and accessibility

**Purpose:** Move from procedural/functional presentation to a polished, coherent product.

Work:
1. Full screen-by-screen UX audit: title/menu, HUD, build, factory, inventory, catalog, research, mission, Academy, modals, settings, loading, save states and error recovery.
2. Establish a consistent visual system (typography, spacing, surfaces, color, icon set, chart grammar, interaction states and responsive rules).
3. Replace only verified temporary/procedural presentation gaps with optimized, licensed, art-directed assets. Preserve existing approved character/art identity.
4. Add machine state animations, belt item motion, environmental effects and consistent sound design with volume controls and reduced-motion behavior.
5. Complete keyboard navigation, visible focus, touch target sizes, screen-reader names, high contrast, reduced motion, localization and readable long-text behavior.

Exit criteria:
- Every screen has PC/tablet/mobile layout snapshots and interaction tests.
- All controls are keyboard/touch accessible and all state changes are perceivable without color alone.
- Assets have source/license metadata, optimized dimensions/formats and visual regression evidence.
- Loading, empty, offline, save failure, blocked machine, insufficient material and recovery states are designed and tested.

### Phase G — Performance, reliability, security and release readiness

**Purpose:** Prove the game stays stable under realistic load and user conditions.

Work:
1. Establish named target device tiers and measurable frame-time, memory, load-time and interaction budgets.
2. Profile large factory fixtures, long conveyors, dense resource fields, multiple machine networks, large saves and mobile viewports.
3. Optimize only measured bottlenecks; keep simulation deterministic while rendering is adaptive.
4. Run wall-clock 60-minute soak on physical PC and physical Android/iOS devices where supported; measure memory growth, thermal throttling, frame-time percentiles and recovery.
5. Verify authenticated Supabase sync, slot isolation, cross-device conflicts, offline writes, retry behavior, account ownership and RLS using test accounts.
6. Run dependency/security checks, malformed-save fuzzing, storage corruption/fault injection, XSS/input validation review and privacy checks.
7. Rehearse deployment, cache invalidation, save-safe rollback, support diagnostics and a known-good recovery release.

Exit criteria:
- Agreed target performance thresholds pass on named physical devices.
- Physical wall-clock soak and save/cloud scenarios pass with recorded evidence.
- No unresolved P0 data-loss, identity, security or blocking gameplay defects.
- All automated workflows, build and deployment runs are successful on the exact release commit.
- Release notes, known limitations, rollback commit, asset licenses and operations checklist are complete.

## 5. Priority and dependency register

| Priority | Work item | Depends on | Why it is ordered here |
|---|---|---|---|
| P0 | Commit authoritative v4.5.0 source and requirement map | Product owner source | Without it, completeness cannot be judged |
| P0 | Canonical Doronium manifest + legacy ID mapping | P0 source | Prevents item/save/recipe/fusion identity corruption |
| P0 | World coordinate/unit decision | P0 source | Prevents world/save/building migration loss |
| P0 | Power/fusion unit and balance decision | P0 source | Prevents progression and energy economy breakage |
| P0 | Chapter/act/reward contract | P0 source | Prevents quest/reward migration and soft-locks |
| P1 | Authoritative tick and transaction contracts | P0 data contracts | Correctness foundation for all later systems |
| P1 | Global ownership/provenance ledger | P1 tick/transaction | Needed before complex logistics/automation |
| P1 | Power/conveyor/fluid topology | P1 ownership ledger | Networks depend on ownership and deterministic transaction semantics |
| P1 | Machine failure/repair profiles | P0 machine specification + P1 tick | Must not cause undefined item loss or inconsistent machine state |
| P2 | Blueprint/footprint/port construction | P1 networks + Phase D world rules | Needs stable placement and resource transactions |
| P2 | Campaign, skill and economy completion | P0 story/manifest + P1 ledger | Rewards and balance rely on stable data/state |
| P2 | UI/art/audio/accessibility completion | Stable interaction/data contracts | Avoid reworking screens while feature behavior is changing |
| P1 release gate | Large-factory profiling and physical-device soak | Stable systems | Validates actual end-user experience |
| P1 release gate | Cloud/account security and rollback rehearsal | Stable save contract | Protects live user data and operations |

## 6. Test and evidence contract

For each work item, add the smallest relevant tests before or alongside implementation, then run the complete game checks.

### Unit/property suites
- Registry/manifest validity, ID completeness, duplicate IDs, unknown reference diagnostics.
- Tick order, handler presence, deterministic replay, time-step invariance where expected.
- Inventory ownership, reservation, quantity conservation, quality/purity/synthetic lineage, transaction rollback.
- Power/flow/throughput conservation and deadlock/backpressure.
- Machine state transitions, temperature/pressure bands, wear, quality, failure and repair.
- Save migration, checksum, slot isolation, backup recovery, future-schema rejection.
- Quest, reward claim idempotency, skill prerequisites and effect application.

### Browser regression
- Title/new/continue/story and save-slot round-trip.
- World generation, exploration, mining, tools, collision, camera, survival and respawn.
- Construction preview/place/cancel/rotate/footprint/port.
- Production/quality/maintenance/failure/repair.
- Power/fluid/conveyor/storage/shipping/contract reload and delivery.
- Research, skills, quests, Academy and reward boundaries.
- Keyboard, pointer lock, touch, orientation, hidden-tab/blur and accessibility.
- Desktop WebGL, mobile-emulation WebGL, screenshot/console/error capture.

### Physical and operational validation
- Physical Windows PC at minimum/target/high tier.
- Physical Android/iOS only for platforms actually claimed as supported.
- Gamepad only if a gamepad control profile is shipped.
- Wall-clock soak distinct from virtual ticks.
- Real authenticated test accounts, cross-device save conflicts, offline/reconnect and RLS verification.
- Successful Pages deployment, cache version transition and rollback rehearsal.

## 7. Definition of done

A task can be marked **Implemented** only when:
- The requirement and acceptance criteria are linked.
- Existing feature and save compatibility have been audited.
- Code, tests, data, UI, error states and documentation are updated together.
- Relevant automated suites pass on the exact commit.
- No untested product behavior is described as complete.
- Production deployment and physical/manual gates are separately labelled as passed, failed, blocked or not tested.

The overall game can be called **fully complete** only when every P0 is resolved, all required implementation phases have passed their exit criteria, the release gate is successful, and no blocking `Partial` / `Conflict` / `Missing` item remains in the spec gap matrix.

## 8. Explicit non-goals until approved

- Do not rewrite the project in Unity or replace the current browser runtime.
- Do not claim infinite streamed world or multiplayer.
- Do not create paid servers or introduce recurring infrastructure cost.
- Do not perform a bulk migration of user saves during development.
- Do not award Academy lessons as game resources or currency.
- Do not create replacement Doronium IDs by guessing from names or appearance.
- Do not claim native PC/Steam/Deck/Android/iOS builds from a browser deployment.
