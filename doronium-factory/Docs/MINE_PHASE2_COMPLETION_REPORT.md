# PROJECT INFINITY — Global PHASE 2: Mine Exploration

- Project: Doronium Factory / PROJECT INFINITY
- Stage: Global PHASE 2 — Mine Exploration
- Branch: project-infinity/phase1-fluid-networks-20261129
- Pull request: #54 (base: main)
- Status when authored: implementation and regression scenarios added; latest CI verification pending

## 1. Scope

This phase expands the existing five independently persisted mines and five depth levels per mine. It adds hidden ore exploration, geology, natural underground water, excavation, mine-local processing machinery and the logistics route to the existing mine elevator.

## 2. Underground world

- Every mine is generated from its own deterministic seed.
- Every depth stores a 40×24 geology grid with granite, limestone, basalt, shale and sandstone, including hardness and depth.
- Main tunnels, branches and irregular natural chambers are generated separately per level. Natural chambers receive access galleries connected to the main network.
- Each level includes still-water or stream-style underground water cells and pools.
- Ore deposits are clustered inside solid rock. New deposits are undiscovered and unexposed. Vein cells share a mine/level-specific ID and a narrow one-cell or wide two-cell classification.
- Terrain, deposits, equipment, local transport, statistics and saved progress remain mine/level-specific.

## 3. Exploration and excavation

### Scanner
- The scanner is available through the hotbar and Mine panel; keyboard shortcut 6 selects it.
- A scan marks nearby hidden vein cells as discovered.
- Discovery does not change the tunnel map, expose ore, reduce ore quantity or create inventory items.
- Discovered ore is represented by an underground location marker until excavation opens the rock cell.

### Excavation
- Manual excavation requires the pickaxe and an adjacent open tunnel cell.
- Rock hardness is checked against tool strength. The mine excavator uses a higher strength rating for harder material.
- On success, one rock cell is added to the tunnel map and the deposit in that exact cell becomes exposed.
- Hand-mining actions reject undiscovered or still-buried deposits.

## 4. Mine equipment and production

Five dedicated machine types are stored in each mine level:

1. Underground excavator — opens discovered adjacent ore cells.
2. Ore drill — mines exposed ore into a finite raw buffer.
3. Crusher — consumes raw drill output and produces crushed packets.
4. Ore sorter — consumes crushed packets and preserves/improves quality and purity metadata.
5. Mine hauler — moves sorted packets into that level's mine-local transport buffer.

Equipment has fixed process cycles, power requirements and finite buffers. If the spare factory power supply is below the operating threshold, mine machinery pauses.

## 5. Logistics and saving

- Mine-local transport stock is separate for each mine and level.
- The Mine panel can transfer cargo to the selected mine's existing elevator buffer.
- The transfer retains the registered item ID and quality/purity values.
- World version advances to 7. Old mine records, existing ore quantities and saved exposed tunnel deposits remain intact.
- Old saves are merged with new geology/water/defaults and hidden veins are backfilled where they do not conflict with existing tunnels.
- Warehouse resource registration covers all ore types used by the mine deposit generator.

## 6. Tests added

- Per-mine/per-level deterministic generation, five strata, full-grid geology and underground water.
- Every generated cave chamber is reachable from the entrance tunnel.
- Both narrow and wide veins exist, remain inside rock and do not occupy open tunnel cells.
- Scanner discovery does not expose the deposit or move inventory.
- Excavation checks bounds, access adjacency and hardness.
- Drill → crusher → sorter → hauler produces sorted cargo without infinite stock generation.
- Mine equipment pauses below the 80% power gate and the excavator opens a discovered adjacent vein.
- Legacy migration retains existing mined amounts and adds new hidden deposits.
- Browser E2E opens the mine management panel, exercises discovery/excavation, processes ore through all four machines, moves cargo to the elevator and checks that other mines remain untouched.

## 7. Simulation limits

The system is deterministic and grid-based. It does not simulate continuous geological stress, real 3D rock fracture, geophysical survey wave propagation, actual groundwater hydraulics, or field-calibrated mine engineering. Geological strata, cave shapes, vein sizes and water states are game simulation data.

## 8. Release boundary

This change is on PR #54 and has not been merged to main or deployed to GitHub Pages. The gate should be marked verified only when the latest commit's unit, static validation, site quality and browser regression jobs all pass.
