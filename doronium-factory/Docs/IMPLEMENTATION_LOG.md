# Doronium Factory — Implementation Log

- 작업일: 2026-11-03 (기본 구현)
- 최근 반복 점검: 2026-11-16
- Repository: `Rockey-Jason/doldol-site`
- Target: GitHub Pages / Three.js browser game
- Baseline: `도로늄 공장을 만드는 법.md` v4.5.0
- Architecture choice: existing web game retained (user-approved option A).

## 이전까지 존재하던 작업

- 192×160 world / 8 biomes / 5 underground levels / terrain chunks and instanced world props.
- Three.js WebGL renderer and fallback.
- 15 Doronium crystal IDs/models, 18 research nodes, 23 building definitions, 10 main quests, 7-stage Infinity process.
- ItemStack runtime, stable stack identifiers, split/merge, per-stack reservations, atomic recipe ingredient consumption.
- Data-reference/research-dependency validator.
- Machine power ratio, temperature/pressure ramp and safe band, condition wear, single completion buffer.
- Failure hazard/RNG/event journal foundation (not connected to live machine outcome profiles).
- Existing Playwright smoke/regression and Node test workflow.

## This pass — change set

1. Add Engineer Skill Tree runtime: five groups, 20 nodes, 15-point ceiling, unique milestone claims, prerequisite validation and save-state ledger.
2. Wire currently supported bonuses only: scan radius, manual mining repeat rate, explicitly opted-in recipe quality modifier, and 5% Storage/Warehouse currency installation-cost discount.
3. Add skill acquisition confirmation and in-game tree UI under Research.
4. Add versioned save envelope, checksum validation, temporary write/read-back, three rolling backups, latest-valid candidate recovery and future-schema protection.
5. Integrate local-save workflow with existing account-scoped local key and Supabase cloud row; preserve legacy keys.
6. Extend unit tests and Playwright for skill tree, confirmation, save recovery and overlay closure.
7. Correct outdated mine documentation: current static mine deposit table has no natural Doronium ores.

## Validation status

The corresponding commit/Actions/Pages run IDs and their results must be filled after the workflow completes. A source update is not proof of passing tests.

## Verified execution results

- Final source commit under test: `f39aa3f869195cdd9137f209beb0a1ed155614cc`.
- Doronium validation workflow: run [41589409673](https://github.com/Rockey-Jason/doldol-site/actions/runs/41589409673) — **success**.
- Node/static validation job — **success**, all **40/40** unit tests passed; JavaScript syntax and required runtime-contract checks passed.
- Playwright browser regression job — **success**:
  - Desktop WebGL renderer and mobile-emulation WebGL renderer initialized.
  - Static scene rebuild/render budget and crystal preview checks passed.
  - 20-node / 5-group skill tree, confirmation-based skill purchase and one-point accounting passed.
  - Survival eat/drink controls, underground mining, tool guard, standard/adaptive conveyor placement checks passed.
  - Belt cargo visuals, engineer path-to-machine interaction, low-power pause and input preservation passed.
  - Virtual hour: 36,000 fixed 0.1-second ticks; simulation time advanced 3,600 seconds; 296 iron plates produced and delivered to inventory; ore-equivalent ledger balance 50,000 and coal-equivalent ledger balance 30,000 preserved.
  - Mobile viewport 390×844: touch movement pad visible and engineer moved from (72,52) to (73,52).
  - No uncaught browser JavaScript errors; desktop and mobile screenshots uploaded as workflow artifact 13209621174.
- GitHub Pages build/deployment:
  - Pages build run [41589409085](https://github.com/Rockey-Jason/doldol-site/actions/runs/41589409085) — **success**.
  - ROCKEY Pages deployment run [41589409592](https://github.com/Rockey-Jason/doldol-site/actions/runs/41589409592) — **success**.
- This is CI automation evidence. The virtual one-hour simulation is not a real wall-clock 60-minute device soak; mobile verification is browser emulation, not physical Android/iOS hardware.
- The overall v4.5.0 spec status remains **Partial/Conflict**, as listed in `SPEC_GAP_MATRIX.md`. Passing these checks does not imply that fluid networks, power topology, full shipping contracts, live failure profiles, every skill effect, all story/music assets, or the conflicting canonical world/power scales are complete.


## 2026-11-16 — iterative audit / implementation cycles

1. **Infinity Fusion custody** — added per-stack reservations for the existing 15 variants (100 each), quality/purity/synthetic eligibility checks, atomic 1,500-item commit after all seven stages, and release on abort, missing equipment, or invalid reservations.
2. **Player recovery flow** — added stage progress and manual "퓨전 중단 · 원료 반환" action; verified cancellation, restart, and machine-loss recovery.
3. **Reservation bypass audit** — made inventory sales, machine supply, eating/drinking, Dori tree harvest, automated Dori farms, construction materials, foundation materials, research costs, Infinity core installation and coal-generator fuel honor available (unreserved) quantities. Successful spend is now required before currency, building, production or survival effects are granted.
4. **Per-stack provenance** — manual machine supply now transfers metadata from the exact stacks consumed, not the legacy aggregate inventory metadata.
5. **Regression coverage** — added Node tests for reservation accounting and browser tests for Fusion custody/recovery, blocked sales and machine supply, survival/harvest/farm, construction, coal fuel, and quality/purity provenance.

### Verification for this pass

- Code head tested: 6eeafc918065b87a0f7007254f05a6c4a0501573.
- GitHub Actions run [#1125](https://github.com/Rockey-Jason/doldol-site/actions/runs/43893004656) — **both jobs succeeded**.
- Node/static validation — **47/47 unit tests passed**, JavaScript syntax checks and required runtime-contract checks passed.
- Playwright browser regression — **passed** with desktop WebGL and mobile-emulation WebGL; virtual 1-hour test executed exactly **36,000 fixed 0.1-second ticks**, produced 296 iron plates, and preserved ore-equivalent 50,000 and coal-equivalent 30,000 ledger balances.
- Browser regression also passed Fusion cancel/restart/machine-loss recovery, locked-resource sale/supply/consumption/construction/fuel guards, and consumed-stack quality/purity provenance checks.
- Mobile-emulation viewport 390×844 showed the touch pad and verified engineer movement. This remains emulation rather than a physical Android/iOS test.
- This run does not represent a wall-clock 60-minute device soak. The overall v4.5.0 project remains Partial/Conflict as documented below.

## Known remaining scope

See `SPEC_GAP_MATRIX.md`. Overall v4.5.0 Gate remains Partial/Conflict while FluidNetwork, contract shipping, full FailureProfiles/outcomes, power topology, blueprints, all skill effect integrations, Lore/story audio, canonical Infinity power units and real-hardware soak checks remain incomplete.


## 2026-11-29 — PROJECT INFINITY Phase 1 & Phase 2

- Work branch: `project-infinity/phase1-fluid-networks-20261129`.
- Verified source commit: `495c2e9ea94bdfae471e287e8793f22947e8fe3d`.
- CI: [GitHub Actions run #46230882057](https://github.com/Rockey-Jason/doldol-site/actions/runs/46230882057) — `validate-web-game` success; `browser-regression` success.
- Node/static checks: JavaScript syntax validation passed for factory/runtime/mine/renderer/E2E modules; **73/73** unit tests passed across mine system, fluid runtime and existing factory systems.
- Browser regression:
  - Desktop WebGL renderer and mobile-emulation WebGL renderer initialized.
  - Audit confirmed **8 fluid infrastructure facility types** and **5 independent mine instances**.
  - Mine migration, independent generated deposit records, per-mine manual mining statistics, mine-scoped elevator buffer isolation and underground reticle/Use mining assertions passed.
  - Fluid UI, finite pump-source extraction, tank headroom/capacity and fluid-state validation assertions passed.
  - Existing construction, mining, machine, resource, Fusion and inventory safety checks remained green.
  - Virtual soak executed **36,000 fixed simulation ticks** and produced **296 iron plates**, with production ledger consistency assertions preserved.
  - Mobile-emulation viewport **390×844** verified touch HUD/movement. This is browser emulation, not a physical device test.
- Fluid implementation performance: full fluid source/network validation was moved out of the per-tick path and is performed before persistence; runtime ticks calculate flow/pressure/supply only.
- Save compatibility: existing local storage key, cloud key/table and save envelope/checksum/backup design are retained. World data migrates to `worldVersion: 6`; old mine deposits and level-only elevator buffers are assigned to the legacy player's nearest/primary mine, while additional mines remain independently generated.
- No production deployment occurred in this branch. GitHub Pages deploys from `main`; merge and post-deployment verification remain pending.
- Physical Android/iOS, low-end physical PC, thermal/memory soak and real wall-clock 60-minute tests remain unverified.

### Explicitly incomplete after this pass

- Fluid behavior is a deterministic game model, not continuous fluid dynamics. Full steam/condensation, chemical conversion networks, contamination-source/refinement contracts and broad process recipe integration remain open.
- Full logistics contracts/rail freight, power NetworkID battery/transmission topology, canonical Infinity power/ID alignment and other pre-existing v4.5 conflict gates remain open.


## 2026-11-29 — PROJECT INFINITY Phase 3: advanced logistics

- Branch: project-infinity/phase1-fluid-networks-20261129.
- Runtime: logistics-runtime.js; regression suite: logistics-runtime.test.mjs.
- Sorter: selectable item ID, resource category, minimum quality and minimum purity. Accepted payloads use the forward port; rejected payloads use the side/reject port.
- Merger: bounded FIFO with maximum 24 packets and 5,000 item units. Packet quality, purity, synthetic provenance and stack reference are retained.
- Distributor: checks adjacent port acceptance/occupancy and chooses the next available port with a persisted round-robin cursor.
- Shipping center: product + batch-size contract; only contract-matching products enter a bounded FIFO shipment queue. A batch enters timed transit after the exact contract amount is accumulated; payout is applied only after transit completes.
- Freight throughput: later cargo may queue while another shipment is in transit. On arrival, the next batch is loaded on the next powered logistics step. Payloads larger than the remaining batch are split; unused units and metadata remain in the queue for the next batch.
- Machine feed: warehouse or belt_only. Belt-only machines do not auto-pull inventory or expose manual warehouse supply; only the local conveyor input buffer can satisfy recipe demand and provenance checks.
- Power and pause: powered logistics devices require the normal 80% threshold and reject new cargo during brownout or global automation pause.
- Safety: save validation covers sorter rules, merger and shipment queue packet/unit limits, contract item identity, shipment progress, transit manifest and feed mode. Demolition returns buffered output/input/merger/shipment queue cargo; a shipping center with an active in-transit manifest cannot be demolished.
- Verification run #46233071157: validate-web-game and browser-regression both passed; Node 85/85; Playwright desktop and mobile-emulation WebGL passed; virtual 36,000-tick stress produced 296 iron plates with ledger reconciliation.
- The website-wide runtime polish quality check was also corrected to assert the current factory controller cache tag (factory.js?v=73) and passed in run #46233071182.

### Phase 3 limitations

This phase implements deterministic game-level conveyors/facility logistics and timed freight contracts. It does not yet render freight vehicles or solve road/rail routes in the 3D world. Multiple freight hubs, dynamic external market demand/pricing, full Stack ownership-ledger coverage of every transport route and physical device throughput/soak testing remain future work.


## 2026-11-29 — PROJECT INFINITY Phase 4: fluid quality and rated flow

- Runtime: `fluid-runtime.js` schema version 2; old fluid save envelopes and world-version identifiers remain unchanged.
- Source quality: new worlds seed deterministic contamination values on finite water/oil nodes. Legacy source nodes without this optional field remain 0ppm.
- Mass accounting: source-pump extraction, tank withdrawal, pipe leakage and tank filling are reconciled as actual transferred litres. Contaminant mass is tracked in mg (ppm represented as mg/L) and reported as the transferred network concentration.
- Filtration: filters run only at the existing 80% power threshold. Each filter has persisted media capacity/load, efficiency, rated liquid throughput and maximum capture rate. Exhausted media stops filtering rather than producing unbounded purification.
- Replacement: a spent filter can be reset only through the exported replacement API; the in-game action atomically consumes two coal and one wire before replacing the media.
- Rated flow: each pipe defaults to 120 L/s and may be adjusted from 0 to 1,000 L/s in the inspector. The slowest pipe in a connected network constrains delivery, leakage and tank fill. Unused source inventory is not extracted when the pipe is flow-limited.
- Tanks: retained and incoming contamination is mixed by mass; manually transferring clean inventory fluid dilutes the tank's existing contamination without inventing additional stock.
- Validation: checks source/tank ppm, filter media bounds/ratings, pipe throughput bounds and network contamination. Regression tests cover finite source extraction, priority delivery, media exhaustion/replacement, power cutoff, tank concentration, invalid save state and browser integration.
- UI: fluid network cards show contamination ppm, captured mg and exhausted/total filter count; filter and pipe inspectors expose replacement and throughput controls.
- Verification: Phase 4 commit `1f61bbd1ab97682b96e37a47b788e881a4155acb` — factory validation runs [#46237369035](https://github.com/Rockey-Jason/doldol-site/actions/runs/46237369035) and [#46237374476](https://github.com/Rockey-Jason/doldol-site/actions/runs/46237374476) both succeeded; Phase 3–4 Systems Tests [#46237374467](https://github.com/Rockey-Jason/doldol-site/actions/runs/46237374467) and Dori Site Quality Gate [#46237374480](https://github.com/Rockey-Jason/doldol-site/actions/runs/46237374480) succeeded. The six commit checks were all green.

### Phase 4 limitations

This is a deterministic game-level quality and throughput approximation, not a continuous fluid solver. It does not yet simulate vapor/liquid transitions, condensation, gas compressibility or a complete chemical conversion graph. Legacy saves are preserved; old water/oil sources without contamination metadata are treated as clean until their source records are explicitly migrated.


## 2026-11-29 — PROJECT INFINITY Fluid Phase 5: steam generation and condensation

- Runtime: `fluid-runtime.js` schema version 3. This is an additive fluid-state extension; save-envelope and `worldVersion` identifiers remain unchanged.
- New facility types: `fluidBoiler` and `fluidCondenser`; total installable fluid facilities: 10, plus the fluid-consuming chemical reactor.
- Boiler: finite water input buffer, 100°C thermal target, 12 L/s rated input, 10 L/s process limit and finite steam output buffer. The input is only consumed after the target temperature is reached.
- Condenser: finite steam input buffer, 80°C target, 10 L/s rated input and 9 L/s process limit. It returns 95% of converted steam-equivalent litres as water and records the remaining 5% as explicit conversion loss.
- Network integration: converter output buffers register as finite source ports on the output fluid type's existing graph. Pumps, process buffers and tank stock are drawn only for actually delivered or stored volumes; downstream pipe throughput/pressure limits still apply.
- Contaminant mass: input ppm is converted into mg on receipt, retained during heating/cooling, then emitted with the output fluid. Downstream filter/tank handling uses the same contaminant-mass accounting.
- Power and automation: both converters require at least 80% power. Global factory automation pause prevents converter input and processing while preserving output-buffer cargo for downstream handling.
- Output handling: a converter with any remaining input or output buffer cannot be demolished; this prevents fractional-litre fluid loss. The inspector exposes input/output networks, temperatures, buffer volumes, converted totals and loss totals.
- Validation: persistently checks input/output buffer capacities, contaminant mass bounds, process temperature and conversion ledgers.
- Regression: unit tests cover boiler conditioning and conversion, 95% condenser yield, 5% loss, impurity carry-through, brownout pause, output-full pause, downstream network delivery and save validation. Browser E2E builds a complete finite water→boiler→steam pipes→condenser→water return-tank scenario over 500 fixed ticks.
- Verification status: CI on the new Phase 5 commit is required before release approval.

### Fluid Phase 5 limitations

The phase-change model uses deterministic game-equivalent litres and fixed-step thermal ramps. It does not calculate actual steam volume expansion, latent heat, gas compressibility, two-phase equilibrium, CFD or a complete multi-stage chemical plant network. The converter model must not be described as a physically accurate steam simulator.


## 2026-11-29 — PROJECT INFINITY Global PHASE 1: Fluid System completion work

- Roadmap stage: Global PHASE 1 — Complete Fluid System. This numbering is distinct from the internal Fluid Phase 4/5 milestones recorded earlier.
- Advanced the fluid runtime state to schema version 4 while retaining the existing game and cloud save keys.
- Added per-pipe local pressure/rating checks, flow capacity reduced by condition, pressure/flow wear, bounded leakage and persistent pipe diagnostics.
- Added pump operating wear, a persisted BROKEN state that blocks further extraction, and a repair API.
- Added repair actions and material costs in the facility inspector: pipe = one iron plate + one wire; pump = three iron plates + two wire.
- Limited heater/cooler operation to real network throughput, configured device throughput and the existing 80% power gate; heaters only heat and coolers only cool.
- Blended tank temperature by stored and incoming fluid volume and carried converter output temperature into downstream networks.
- Added leak contaminant mass accounting separately from filter capture and cumulative network-loss diagnostics.
- Added pump, pipe and thermal configuration validation, plus global fluid validation in the E2E audit.
- Prevented demolition of non-empty tanks as well as non-empty boiler/condenser buffers.
- Expanded unit and browser regression coverage for shared distributor supply, pump breakdown/repair, pipe leak volume and contaminant mass, thermal throughput limits and fluid-preserving demolition.
- Updated factory runtime import/cache versions and fluid diagnostics UI.
- CI state for the resulting commit must be checked before this phase is called verified. The previous Fluid Phase 5 CI run does not verify these new changes.
- Model boundary: deterministic litre-based gameplay flow, not continuous CFD, exact steam expansion/compressibility, or a complete chemical kinetics solver.


## 2026-11-29 — PROJECT INFINITY Global PHASE 2: Mine Exploration

- Expanded each of the five independent mines across five saved underground levels while preserving the existing mine IDs and per-mine progress.
- Added deterministic per-cell geology for the complete 40×24 grid of every level: granite, limestone, basalt, shale and sandstone with depth and hardness.
- Added irregular cave branches and natural chambers, with access corridors connecting generated chambers to the main tunnel network.
- Added underground water pools and stream/still water cells on each depth level.
- Replaced newly generated exposed-floor mineral spawns with hidden, clustered deposits embedded in rock. Vein groups retain a stable per-mine ID, length and one-cell/two-cell (narrow/wide) width classification.
- Added a scanner tool and Mine control panel. Scanning discovers vein locations only; it does not expose or move ore.
- Added adjacency- and hardness-limited cell excavation. Only successful excavation changes the tunnel map and exposes the deposit; hand mining is blocked until a deposit is discovered and exposed.
- Added mine-local excavator, drill, crusher, sorter and hauler runtime with finite output buffers, processing times, quality/purity metadata and 80% power gate.
- Mine equipment consumes the remaining global factory generation budget; a power deficit pauses mine equipment rather than running it for free.
- Added a mine-specific transport buffer and connected sorted cargo to the existing mine/level elevator inventory without mixing different mines.
- Registered the additional mine ore IDs in the factory warehouse resource registry.
- Updated world version to 7; migration preserves old mined amounts and old exposed deposits while adding newly generated hidden veins and mine-specific equipment/storage defaults.
- Added mine summary telemetry and updated WebGL visuals for geological wall strata, concealed/discovered ore indicators, underground water and installed mine machines.
- Added mine runtime tests for hidden deposits, scan-versus-expose behavior, excavation access/hardness, narrow/wide veins, cavern access, equipment chain throughput, low-power pauses, mine isolation and legacy save migration.
- Added browser regression coverage for five-mine state, geology/water generation, scanner discovery, excavation, drill→crusher→sorter→hauler processing and mine-specific elevator delivery.
- Verification state for the final revision must be read from the CI run associated with the latest PR head. Earlier runs caught missing test fixture imports and hard-rock excavation expectations, which were subsequently corrected.
- Model boundary: deterministic tile-grid geology and mine operations. Continuous rock mechanics, geophysical sensor simulation and underground hydrology CFD are not represented.
