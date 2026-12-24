# Doronium Factory — Industrial Visual Redesign

- Work branch: `feature/doronium-industrial-visual-overhaul`
- Baseline: `main` at `44b4b0824218cfdec667c5c9e361919ffa81c3e0`
- Scope: additive visual overhaul; no simulation, inventory, recipe, save-schema or account-storage changes.

## Implemented in this pass

### Visual system
- Added `industrial-visual-upgrade.css` as an additive layer after the base and Academy stylesheets.
- Applied a consistent deep-navy, steel, cyan and warm-metal palette to the HUD, control room, construction cards, inventory, operation cards, network diagnostics, estate expansion and modal surfaces.
- Increased key labels and supporting copy where the existing component structure allowed it, while preserving the project's Hancom Malrang Malrang regular-only typography rule.
- Rebuilt the seven navigation tabs as a seven-column row; the prior five-column definition forced the seven buttons into an unsuitable grid.
- Added explicit mobile and narrow-screen rules, visible keyboard focus, and reduced-motion overrides.
- Updated the in-game branding and default region copy to identify the industrial estate rather than the retired planetary-survival framing.
- Corrected the strategic-view camera switch so it selects the orthographic map camera (instead of the third-person camera), consistently centers on the 8×8 plot estate, uses a tighter 900-unit camera distance / 600-unit map span, and reduces fog only in strategic view so plot boundaries and production assets remain readable.

### 3D industrial presentation
- Balanced the ambient, key and fill lighting and adjusted the fog color/density for a clearer industrial campus view.
- Added painted center markings to the service-yard haul roads in a single line batch to avoid dozens of new draw calls.
- Added four estate-perimeter beacons, with supplementary point lights restricted to high-end device profiles.
- Added four service-yard lamp structures; their supplementary point lights are also device-gated.
- Kept all four core resource HUD metrics available on touch-size layouts by compacting the metric cards rather than hiding the power and technology indicators.
- Added a collection plinth, service ring and supports around the meat-growing tree so it reads as a dedicated production supplier rather than generic scenery.

## Preserved
- 8×8 purchasable plot grid and multiple floors.
- Central starter plots, Dori supplier, meat-growing tree and service-yard destinations.
- Existing building IDs, recipes, resource IDs, quality/purity/provenance, inventory, packaging and shipping systems.
- Existing renderer, adaptive performance governor, camera modes, pointer controls and save keys.
- No production data or player saves were edited.

## Verification status
- A focused visual-design contract test was added for stylesheet loading, all seven tabs, accessibility/responsive rules and the new 3D scene elements.
- JavaScript syntax and the complete existing factory regression suite are delegated to the repository's Doronium Factory validation workflow.
- Browser screenshots and the actual CI result must be reviewed before merging.
- The CSS layer and procedural 3D additions are a meaningful visual upgrade, not a claim that all procedural models have become bespoke commissioned art assets.
- Physical Android/iOS testing and a real low-end hardware performance pass remain release checks.

## Next acceptance gate
1. Confirm the Doronium Factory validation workflow passes on this branch.
2. Inspect desktop and mobile-emulation screenshots at overview and close-up scale.
3. Confirm seven-panel navigation remains readable at narrow widths.
4. Check draw calls, frame-time percentiles and GPU memory with the new yard details enabled.
5. Only then propose merging to `main`; do not deploy from the feature branch.
