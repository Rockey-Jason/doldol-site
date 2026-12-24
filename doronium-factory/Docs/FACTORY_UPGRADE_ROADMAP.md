# Doronium Factory — Industrial Gameplay Upgrade Roadmap

**Status:** Phase 1 implemented in code; pending automated validation and deployment.

## 1. Lessons from established factory games

### Factorio — gates are part of the perimeter system
Factorio treats gates as usable sections of a wall network rather than decorative props. Players and vehicles use explicit gate openings, and nearby movement can drive automatic opening. Doronium applies the core engineering lesson: the same saved gate state drives both the animated door and the collision rules. Proximity automation is a later phase.
Reference: https://wiki.factorio.com/Gate

### Satisfactory — modular construction language
Satisfactory uses consistent foundations, walls, doors, corners, and wall openings so production spaces remain readable and expandable. Doronium applies consistent plot boundaries and a shared service spine; future wall pieces should reuse the same grid and collision model.
Reference: https://satisfactory.wiki.gg/wiki/Walls

### Dyson Sphere Program — expansion connected to logistics scale
Dyson Sphere Program grows from a compact production footprint into a large grid-based logistics and production network. At that scale, transport, storage, and throughput become central systems. Doronium should make every acquired plot useful for production and make logistics visibility a priority after the estate foundation is stable.
References: https://store.steampowered.com/app/1366540/Dyson_Sphere_Program/ and https://steamcommunity.com/games/1366540/announcements/detail/3108049428799984287

## 2. Phase 1 — large plots, locked walls, and an interactive gate

The estate remains an 8×8 grid (64 horizontal plots), with vertical floors still supported. One plot matches the previous entire factory footprint.

- Each plot is 8×8 of the former world tiles. At 32m per tile, one plot is 256m × 256m — 64 times the old single-tile plot area.
- Every unowned plot has a perimeter wall. Wall signs show “잠금” and the exact calculated unlock price.
- In strategic map mode, hovering an actual wall displays its plot label and calculated price. Clicking the wall reuses the existing plot-purchase function, balance check, debit, ownership state, and save pipeline.
- A two-tile-wide central service spine connects the starter production core to the south entrance without granting access to any locked plot interior.
- A double-leaf gate is a real interaction target. Its saved open/closed state drives both its animation and collision permissions.
- Keyboard movement, click-to-move pathfinding, locked-plot access, and the gate use one access policy.
- Legacy saves map old owned plots to the new grid; existing machine and player locations are explicitly preserved as owned, and service buildings are moved outside the perimeter.

**Acceptance checks**
1. Closed walls and locked plot boundaries cannot be walked through.
2. The closed gate blocks the service spine; opening it permits passage, and closing it blocks the route again.
3. Hovering a locked wall shows “잠금” and a price below it.
4. Clicking the wall buys precisely that plot and deducts the in-game price.
5. Existing machine placements, production data, and owned plots survive save conversion.
6. The grid stays 8×8 and each plot measures 256m × 256m.

## 3. Phase 2 — logistics visibility and throughput

- Add optional overlays for conveyor direction, belt occupancy, machine input/output, and blocked transfer points derived from the live simulation.
- Add a route inspector that follows connected belts and identifies the exact machine, belt, or buffer where an item is waiting.
- Add per-plot production summaries for input demand, output rate, buffer fill, and power draw.
- Distinguish insufficient inputs, full outputs, missing power, and blocked routes.
- Keep overlays optional and adapt detail to device performance; do not display simulated statuses that do not exist in the underlying state.

**Acceptance:** every indicator is derived from live data, and each blockage is traceable to a real simulation entity.

## 4. Phase 3 — repeatable construction

- Add blueprints for selected owned plots.
- Add modular wall, corner, gate, floor, and service-road pieces.
- Add machine groups with shared names, selection, and summaries.
- Validate plot ownership, footprints, collisions, power, and logistics before blueprint placement.
- Add placement preview and undo for the latest construction operation.

**Acceptance:** a blueprint recreates the same layout and cannot place assets on locked land or overlap invalid footprints.

## 5. Phase 4 — automation and estate operations

- Add manual, proximity, schedule, and logic-signal gate policies.
- Add access rules by plot or facility group.
- Add maintenance and energy costs only when those costs are actually modelled by the simulation.
- Add delivery staging and dispatch lanes connected to real shipping contracts.
- Add an expansion preview for currency, plot ownership, route capacity, and power needs.

**Acceptance:** every policy has deterministic rules, a visible status, save compatibility, and an end-to-end test.

## 6. Quality gates and rollout

1. Validate plot geometry, ownership migration, wall-hover purchase, door interaction, and player collision.
2. Run desktop and mobile browser regression; separately test physical Android/iOS devices before claiming device-level verification.
3. Measure draw calls, instance counts, frame time, and long-session stability across multiple floors.
4. Merge only after the repository test and browser regression workflows pass.
5. Verify the deployed Pages build after merge.
