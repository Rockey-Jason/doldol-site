# Doronium Factory Visual Asset Pipeline

## Compatibility
The game remains on Three.js 0.180.0. Blender GLB assets are optional visual assets only. Existing procedural models remain the fallback. Simulation, inventory, recipes, power, logistics, and saves are not moved into the visual asset layer.

## Blender build
Run Blender 5.2.5 from the repository root:
blender --background --factory-startup --python scripts/blender/build-doronium-factory-assets.py
python3 scripts/blender/validate-doronium-factory-glb.py doronium-factory/assets/models/machines

The pipeline creates 13 machine families, native Blender source, preview renders, and a manifest with catalogue IDs and animated part names. Models are original project assets with no third-party meshes.

## Runtime fallback
The machine GLB runtime caches model prototypes and clones per placement. If an asset is missing, offline, or invalid, the current procedural Three.js model remains visible. Game simulation remains authoritative.

## Quality gates
CI validates GLB 2.0 structure, meshes, normals, triangle topology, PBR factors, animation nodes/clips, manifest mappings, and the 10 MiB per-model limit. These checks do not replace physical desktop/mobile visual review or measured frame-time testing.
