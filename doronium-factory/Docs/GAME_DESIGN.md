# Doronium Factory — Game Design

- Direction revision: 2026-12-23
- This document supersedes the previous survival-first core loop.

## Product pillars

1. **Industrial estate:** a bounded 8×8 factory plot grid, individually purchasable expansion and a designed service yard.
2. **Dori supply chain:** Dori provides fur; a separate meat-growing tree produces Dori Meat. Both are industrial ingredients, not food for the player.
3. **Factory automation:** manufacture Doronium through machines, power, conveyors, storage, packaging and harbor shipping.
4. **Industrial progression:** research, skills and campaign objectives unlock more capable production and culminate in Infinity Fusion.
5. **Readable operations:** machine state, bottlenecks, item quality, purity, reservations, logistics and delivery status must be inspectable.

## Core player loop

**Acquire supplier materials → enchant/combine → compress/refine → generate power → move materials → manufacture → store → package 1/2/3 → ship → research → purchase more plots → scale the factory → Infinity Fusion.**

## Estate rules

- Grid size: 8×8 plots.
- Initial ownership: central four plots.
- Expansion: one plot purchase per action, persisted in the industrial save state.
- Construction: one machine/building per available owned plot cell; no surface flatten/foundation prerequisite.
- Supplier and logistics destinations live in the surrounding service yard.
- The mine remains a bounded industrial-material source, not a general survival progression loop.

## Dori resource rules

- Dori interaction yields Dori Fur with non-synthetic provenance.
- Meat tree interaction yields Dori Meat with non-synthetic provenance and a cooldown.
- Neither source consumes water.
- Dori Meat and Dori Fur are industrial materials only. There is no eat/drink action or survival-stat effect.

## Systems that remain

Recipe production, quality/purity/synthetic flags, stack identity and reservations, power allocation, conveyors, storage, fluids as industrial process materials, machine wear/maintenance, research, skills, three-tier packaging, shipment records and seven-stage Infinity Fusion remain part of the industrial simulation where the existing implementations support them.

## Systems retired from active play

Player health, hunger, thirst, eating, drinking, starvation/dehydration damage, open-wilderness survival, surface terrain flattening and foundation placement are not active gameplay systems. Old menu labels, buttons, build-preview states, tutorial text and mission prerequisites tied to those systems must not be reintroduced.

## Technical constraints

- The current Three.js/DOM/Node browser architecture remains the canonical product.
- The simulation is authoritative; rendering must not mutate inventory, rewards, machine production or saves.
- Save migration must retain compatible inventory/quality/reservation data and must not claim compatibility for unknown canonical Doronium IDs.
- Desktop and mobile browsers remain supported. Native builds and multiplayer are future work, not delivered functionality.

## 2026-12-24 — South-perimeter starter frontage
- Fresh estates begin with six contiguous owned plots along the south perimeter (grid x=1..6, z=7), not the center.
- The main gate is centered on that six-plot frontage; the default player spawn is immediately inside it.
- All other plots remain individually purchasable and physically enclosed by unlock walls.
- Legacy saves retain central ownership, buildings, player position and producer history. Existing central-start saves also receive a narrow two-plot access spine to the perimeter gate.

## 2026-12-24 — Daylight industrial visual system
- WebGL scene uses a bright daylight sky/fog model, neutral hemisphere fill, warm directional sunlight and a galvanized-steel, white-coat, industrial-blue, graphite and safety-yellow material palette.
- Added a six-plot concrete production floor with painted walkways, loading apron, safety bollards and perimeter-facing loading frontage.
- Added a portal-frame steel production hall with gable roof, skylight ribbons, ventilators, service lighting, four-color utility pipe rack, two detailed stainless process tanks and a pump skid.
- Added machine skids, adjustable feet, service control panels, indicator lamps, ventilation louvers and drive-motor detail to industrial machinery.
- Plugin-generated GLB assets are not included in this release: fal Hunyuan 3D submissions were rejected before generation because the connected account had exhausted its credits; no generation cost was incurred. Current models are native procedural Three.js geometry.

## 2026-12-24 — Interior-first opening view
- Fresh games spawn at the south-perimeter entrance angled down the internal production aisle toward the tanks and processing equipment.
- The first-person camera preserves the existing player spawn but faces along the hall; service pipes are routed above head height to keep the sightline clear. The tool/forearm rig remains small and low in frame.
- Saved player positions and legacy save orientations are preserved.

## 2026-12-24 — Imported industrial equipment assets
- Added a compact glTF 2.0 model pack with separate stainless process-tank, enclosed production-cell and carton-packaging conveyor families.
- The game loads two imported instances (one production cell and one packaging line) asynchronously. The existing detailed native stainless tanks remain in place, while imported production and packaging models use native Three.js fallback groups until loading succeeds.
- The locally authored GLB uses metallic/roughness PBR materials. It is not represented as generated by Runway, fal or Leonardo plugins.
- Plugin-generated 3D assets remain a separate pending enhancement because the connected Runway workspace currently has no mesh access and previous fal/Leonardo submissions were blocked before producing files.


## 2026-12-25 — Timed meat-tree floor drops and physical collection
- The meat tree schedules one non-synthetic doriMeat fruit every 60 in-game seconds.
- Fruit appears as a visible, animated 3D ground object on a free tile adjacent to the tree. The saved schedule is deterministic, blocked placements retry after five seconds, and no more than eight floor drops are held at once.
- Players collect a nearby fruit with the E interaction or by selecting its tile in the strategic map. The world object is removed only after a successful proximity check and collection transaction.
- Floor-drop IDs, quantities, quality, purity, and the producer schedule survive save hydration. The item enters the inventory with a custody event linking the exact ground drop to inventory.
- Powered Dori harvesters now collect the same physical drop into their machine output buffer instead of bypassing the world-drop loop.
- The 3D fruit model is locally authored PBR geometry with glossy meat lobes, marbling, leaf and stem details, and a subtle floor halo; it reuses shared geometry/material resources for repeated drops.
