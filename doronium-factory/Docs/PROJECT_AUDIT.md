# Doronium Factory — Project Audit

- Audit date: 2026-11-16
- Repository: https://github.com/Rockey-Jason/doldol-site
- Live target: https://rockey-jason.github.io/doldol-site/doronium-factory/
- Target specification: `도로늄 공장을 만드는 법.md`, v4.5.0.
- User-approved target: preserve the existing browser game (A). Unity-only deliverables are adapted to Three.js/DOM/Node/Playwright equivalents.

## Runtime baseline

| Area | Current implementation | Status |
|---|---|---|
| Entry | `doronium-factory/index.html` | Implemented |
| Runtime | `factory.js`, ES module | Partial |
| Renderer | `world3d.js`, Three.js 0.180.0 WebGL, compatibility fallback | Partial |
| Terrain | `terrain-system.js`, 192×160 tile world, 8 biomes, 5 mine levels | Conflict with canonical 2048m×2048m coordinate world |
| Items | `simulation-core.js`, ItemStack, per-stack reservation, split/merge, metadata-preserving consumption and validation | Partial |
| Data validation | `game-data-validation.js` | Implemented for present static registries; not the complete spec registry |
| Production | `production-runtime.js` | Partial |
| Failure | `failure-runtime.js` | Partial; primitives and deterministic RNG exist, but no live machine profiles/outcomes are active |
| Skill | `skill-runtime.js` | Partial; 20-node graph/runtime and some live modifiers |
| Save | `save-store.js` | New checksum/backup/recovery layer; pending CI/runtime verification |
| Cloud | Supabase `dori_cloud_storage`, existing per-account key | Partial; schema compatibility checked in code, external session not exercised here |
| Tests | Node tests and Playwright WebGL regression | CI run #1125 succeeded: 47/47 Node tests, desktop/mobile-emulation WebGL, reservation regression and virtual soak; virtual soak is not wall-clock soak |

## Confirmed code facts

- Fixed simulation step constant: 0.1 seconds.
- Static Stage order contains 18 entries. Several stages are trace-only/no-op handlers; machine environment, quality, wear and progress are not yet separated into all 18 independent authoritative passes.
- Runtime schema v4 stores ItemStack records, reservation data, failure PRNG state and bounded failure event journal.
- ItemStack split/merge uses a 5000-item stack ceiling. Reservation quantity/allocation invariants are validated. Manual machine supply now records quality, purity and synthetic state from the exact consumed stacks rather than the aggregate inventory summary.
- Machine processing includes power ratio gating, temperature/pressure ramp and safety bands, condition wear and one-result completion buffer.
- Failure hazard calculation uses reference duration and exposure time. Actual grade outcomes are deliberately not applied without validated profiles.
- Main static data defines 15 legacy Doronium variants, 18 research records, 23 building definitions, 10 main campaign quests and seven Infinity stages. The 15 legacy variant IDs do **not** match the exact B9 canonical Infinity manifest; see `SPEC_GAP_MATRIX.md`.
- Current mine deposit list contains conventional mineral types (stone/copper/iron/coal/quartz/gold/diamond); it has no natural Doronium entries. Older prose claiming natural Doronium veins was incorrect.
- Local save key: `doronium_factory_infinite_industry_local_v1`; account suffix remains user-specific.
- Supabase table/key remain `dori_cloud_storage` / `doronium_factory_infinite_industry_v1`.
- Existing `worldVersion` migration logic is still in place. No global world-resize migration was made.

## Major gaps / conflicts

See `SPEC_GAP_MATRIX.md`. Highest-risk open items:
1. 192×160 tiles and legacy coordinate scale do not equal the 2048m×2048m spec world.
2. Fluid network baseline is now implemented (separate typed graph, finite extraction, pumps, pipes, valves, tanks, pressure/flow, powered heating/cooling/filter primitives and production gating); full chemical conversion, contaminant-source/refinement contracts and continuous fluid physics remain open.
3. Power uses aggregate generator/consumer totals, not isolated NetworkID topology and battery/transmission graph.
4. Conveyor logic is one-dimensional adjacency transfer, without full sorter/splitter/merger/loop policy and global ownership ledger.
5. Machine failure profiles/outcomes are not connected to live production.
6. Infinity stage power target units conflict with current power economy. The current legacy 15×100 input set is now transactionally reserved, locked, committed only on success, and returned on cancellation or machine loss; canonical ID migration and end-to-end reload/resume validation remain open.
7. Shipping contracts, packaging stages, Lore Archive and chapter music asset set are incomplete.
8. Engineer skills are partially wired; a node being purchasable does not imply every described bonus is active.


## 2026-11-16 re-audit — changes verified

- Infinity Fusion no longer deducts its 1,500 inputs at the start. It reserves each of the 15 existing variants at 100 per variant, validates every allocated stack's quality, purity and synthetic flag, and commits the full reservation only after all seven stages finish.
- The Fusion detail panel displays stage progress and offers **퓨전 중단 · 원료 반환** for new reserved jobs. Cancelling, losing the machine, or failing reservation validation releases the held inputs. A player can restart the process after cancellation.
- Reservation-aware spending now protects manual machine supply, direct sale, food/water consumption, Dori tree harvest, automated Dori farms, construction, foundation placement, research, core installation, and coal-generator fuel.
- takeItemDetailed carries metadata from the actually consumed stacks into manually supplied machine buffers; a reserved high-grade stack can no longer contaminate the metadata of a different free stack.
- E2E regression coverage verifies reserved materials cannot be sold, supplied, eaten, harvested, used for construction, or burned as fuel. It also verifies exact per-stack quality/purity transfer.
- Latest verified code commit: 6eeafc918065b87a0f7007254f05a6c4a0501573. Validation run [#1125](https://github.com/Rockey-Jason/doldol-site/actions/runs/43893004656) passed both jobs.

## Verification boundaries

- GitHub source audit is not a substitute for opening the live game on multiple real devices.
- Playwright's mobile profile is emulation, not an actual Android/iOS test.
- The virtual one-hour test executes 36,000 fixed simulation ticks; it does not observe the app for a real wall-clock hour.
- CI and Pages deployment results must be recorded from their actual workflow runs.
- No Unity project/build is part of the approved browser-game target.


## 2026-11-29 — PROJECT INFINITY Phase 1–2 re-audit

### Current implementation verified on branch `project-infinity/phase1-fluid-networks-20261129`

- Latest verified source commit: `495c2e9ea94bdfae471e287e8793f22947e8fe3d`.
- GitHub Actions run [46230882057](https://github.com/Rockey-Jason/doldol-site/actions/runs/46230882057) — both `validate-web-game` and `browser-regression` succeeded.
- Node/static job: all **73/73** Node unit tests passed, including new fluid-runtime and mine-system suites, existing data/runtime/save tests, and syntax checks.
- Browser regression: desktop and mobile-emulation Three.js WebGL renderer initialized; assertions for five mine instances, legacy mine migration, independent ore state, per-mine extraction statistics, per-mine elevator buffers, mine reticle/harvest, fluid dashboard, finite tank/source accounting and factory systems passed.
- Virtual stress loop ran **36,000 fixed simulation ticks** and produced **296 iron plates**, with existing production ledger assertions preserved. This is a virtual simulation run, not a wall-clock 60-minute device soak.
- Mobile viewport regression used 390×844 browser emulation; it is not a physical Android/iOS test.

### Phase 1 — Fluid network

- New renderer-independent `fluid-runtime.js`: seven fluid types, deterministic connected networks, source/pump flow, priority allocation, pressure drop, consumer minimum pressure, finite tanks, valve isolation, pipe wear/leak, thermal state and filter primitives.
- Eight placeable fluid infrastructure facilities and one example fluid-reactor production facility integrated into `BUILDINGS`.
- Dedicated fluid construction category, management tab and machine inspector controls added.
- Simulation calls the fluid resolver once per canonical 0.1-second tick after power allocation. Fluid recipe production is throttled by actual delivered fraction and halts when no fluid is delivered.
- Save path validates mine registry, fluid facilities, source quantities and network data before snapshot persistence. Existing local key, cloud key/table and save-envelope/checksum mechanism remain unchanged.
- Performance safeguard: full fluid/world validation is not repeated on each simulation tick; authoritative validation runs before persistence.

### Phase 2 — Independent mine exploration

- New `mine-system.js` and tests generate five named mine instances from world seed + mine ID.
- Each mine independently owns five levels of tunnel topology, branches, mineral locations and quantities; deposits include mine ID, level, coordinates, seed and depth.
- Mine entry/exit, current mine ID/level, tunnel collision/pathing, renderer rebuild identity, mining, automated miner selection and statistics are connected to the active mine.
- Mine-specific stats store per-resource mined quantities, total mined count and last extraction simulation time.
- Mine elevator buffers use `mineID:level` keys, with a mine selector in the equipment inspector. Legacy level-only buffers migrate to the legacy player's nearest/primary mine.
- Legacy mine registry absence in older saves migrates prior deposits into one mine; other mine instances retain their independent generated deposits. Legacy mine-aware buildings lacking an ID are assigned by nearest entrance during migration.
- Save `worldVersion` is now 6. Existing account/cloud storage keys and save envelope format remain unchanged.

### Known limitations retained deliberately

- Pressure and flow are game-level deterministic approximations based on grid connectivity, path distance and per-fluid resistance; they are not a continuous computational-fluid-dynamics solver.
- Direct world extraction currently covers water and crude-oil/fuel source nodes. Other fluid types can be staged through finite inventory-to-tank transfer; full material conversion, steam generation/condensation, chemical process chains and contamination sources/refinement are not complete.
- The filter, heater and cooler currently expose runtime primitives; a full catalog of contaminant sources, filter cartridges and all recipe temperature compatibility contracts is still required.
- Mine worlds are independently generated within the existing finite 40×24 underground dimensions and 5 levels; this does not resolve the separate canonical 2048m×2048m surface-world scale conflict.
- Actual Android/iOS, low-end physical PC, thermal/memory soak and wall-clock one-hour tests remain Not Verifiable from GitHub CI.
- Production, shipping contracts, global power topology/batteries/transmission and canonical Infinity manifest/power units remain separate Partial/Conflict gates.


## 2026-11-29 — PROJECT INFINITY Phase 3 re-audit: Advanced logistics

### Implemented baseline

- New `logistics-runtime.js` and `logistics-runtime.test.mjs` provide deterministic, renderer-independent logistics payload, FIFO queue, sorting, routing, freight and persistence-validation primitives.
- The existing sorter now supports exact item ID, resource category, minimum quality and minimum purity rules. A matching packet uses its forward outlet; rejected material uses the alternate reject outlet.
- The merger retains a bounded FIFO queue of up to **24 packets / 5,000 item units**, preserving each packet's quality, purity, synthetic provenance and source stack reference.
- The distributor checks all adjacent output ports and chooses an available port using a persisted round-robin cursor. Occupied or non-accepting exits are skipped.
- The shipping center uses a selected product and batch-size contract. Incoming matching packets enter a bounded FIFO backlog; wrong products are rejected. A completed batch enters timed transit, and payout occurs only on arrival.
- Oversized belt packets are split against the remaining contract capacity. The exact batch is sent and the remainder stays queued for a future batch; no cargo is dropped.
- Freight can queue while another batch is in transit. Once arrival is resolved, the next FIFO batch is loaded during the same powered logistics tick.
- Recipe machines can use `warehouse` or `belt_only` input mode. Belt-only recipes draw only from their own conveyor input buffers; inventory auto-pull and manual warehouse supply are disabled. Provenance checks use the actual feed source.
- Logistics buildings obey the 80% powered-operation threshold and factory automation pause. Cargo cannot be accepted while the equipment is unpowered or globally paused.
- Save-time validation covers sorter settings, merger packet/unit limits, shipment queue contents/product identity, shipment progress, in-transit product/quantity/time and machine feed mode. Deconstruction returns queued/output/input cargo; an in-transit shipping building cannot be removed.

### Verification

- Latest verified code commit: `634f08bbd0ffb6b356ef7799184dc207225ab77e`.
- GitHub Actions [run #46233071157](https://github.com/Rockey-Jason/doldol-site/actions/runs/46233071157) — both `validate-web-game` and `browser-regression` succeeded.
- Node suite: **85/85 passed** (logistics tests 35–46, plus fluid, mine, inventory, factory, Fusion, simulation and save suites).
- Browser regression initialized desktop and mobile-emulation WebGL; verified logistics, fluid, five independent mines, migration, resource accounting and all retained factory E2E assertions.
- Virtual soak: **36,000** fixed ticks, **296** iron plates produced, production ledger/inventory reconciliation preserved. Mobile viewport 390×844 remains browser emulation, not physical hardware.

### Phase 3 boundary

This is a game-level deterministic facility-to-facility logistics and timed freight contract baseline. There are no rendered trucks/trains, physical road/rail routefinding, external freight hubs, dynamic market demand or continuous multi-city shipping simulation in this pass. The broader contract shipping, rail freight and industrial logistics scope should remain Partial until those elements are implemented and tested.
