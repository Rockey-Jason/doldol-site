# Asset pipeline

The browser game loads source assets from the repository, including the illustrated story storyboard SVG under `assets/story/`. World and machine presentation are assembled by `world3d.js` and CSS/DOM UI.

There is no checked-in native export pipeline or complete DCC source/automation manifest for PC/mobile packages. Do not describe procedural/runtime placeholders as final commissioned art. New assets should include source/licensing information, optimized web output, dimensions, and a visual smoke check.

## Premium procedural model library (2026-12-26)

`premium-asset-models.js` is the shared Three.js model layer for the player engineer, the Dori plush corgi, the meat-producing tree, world/cargo resource items and machine-detail enhancements. It uses repository-owned procedural geometry and physically based materials at runtime; it is not a set of externally commissioned or AI-generated GLB files.

The Dori model preserves the tan/white Pembroke plush identity and the four short legs/short tail. The meat tree is an independent multi-part asset with roots, bark, branches, layered foliage, fruit pods and a collection plinth. The player avatar has separate body, helmet, visor, workwear, utility equipment and articulated limbs. Resource items have dedicated silhouettes, including per-variant Doronium crystal geometry, fur spools, meat pods, ores, circuits, wires, ingots and packaging.

Machine embellishments use per-machine instanced detail batches to keep repeated fasteners, vents, rails and safety markings from creating an excessive draw-call count. Conveyor cargo uses a compact model profile, while inspected output and ground pickups use the fuller item model. The existing adaptive device governor still controls shadows, render scale and animation cadence; it does not change simulation data or save formats.

`story-cinematic-3d.js` builds the eight-scene Doronium origin prologue as a responsive Three.js cinematic. It reuses the same premium Dori, engineer, meat-tree and resource models for the origin, harvesting, first-crystal, logistics and Infinity Fusion chapters. The scene renderer is isolated from save state and simulation ticks, pauses when the story overlay closes, limits render cadence and pixel ratio on lower-power devices, and leaves the existing storyboard art as a fallback if WebGL or the Three.js module is unavailable. `story-cinematic-3d.test.mjs` validates the eight scene presets and the wiring back to the original story flow.

The external GLB asset loader and its legacy equipment pack remain separate. A future native DCC pipeline still needs source files, provenance/licensing records, optimized GLB/LOD exports, texture budgets, and visual review on desktop and physical mobile devices before any model is described as commissioned production art.
