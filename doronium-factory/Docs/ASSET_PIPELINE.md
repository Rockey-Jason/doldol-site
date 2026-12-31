# Doronium Factory Visual Asset Pipeline

## Compatibility
The game remains on Three.js 0.180.0. Blender GLB assets are a visual layer only: they do not own inventory, recipes, energy, logistics, collision, ownership, or save state. The 49 existing dedicated catalogue machine IDs resolve to 13 Blender-authored model families. The existing wiremill, storage, and base conveyor implementations retain their current renderer path.

## Blender build
Run Blender 5.2.5 from the repository root:

```bash
blender --background --factory-startup --python scripts/blender/build-doronium-factory-assets.py
python3 scripts/blender/validate-doronium-factory-glb.py doronium-factory/assets/models/machines
```

The pipeline creates 13 machine families, a native Blender source project, per-family preview renders, and a manifest containing catalogue mappings, object names, animation targets, texture sets, and file sizes. The model set includes compressor, furnace, refinery, sorter, merger, distributor, packager, conveyor, elevator, generator, battery, fusion, and miner. All geometry and textures are generated as original project assets; no third-party meshes are included.

## PBR materials
Steel, navy enamel, graphite, conveyor rubber, brass, and refractory ceramic receive generated albedo, roughness, and tangent-space normal maps. Blender packs these textures into the GLB files. Glass transmission and the Doronium crystal's emissive strength are preserved as glTF material extensions. The factory environment also uses generated concrete and brushed-metal texture maps in the Three.js renderer.

## Environment lighting and post-processing
The high-quality tier builds a procedural linear-float equirectangular HDR industrial light stage and prefilters it with Three.js PMREM for physically based metal and glass reflections. Devices without float-texture/PMREM support keep the existing CanvasTexture environment. Optional Unreal Bloom is lazy-loaded only for the high graphics tier, followed by OutputPass; lower tiers and import failures retain the direct ACES renderer. Outdoor yard asphalt has a generated aggregate surface, while all exterior concrete pads and walkways reuse the interior factory concrete material. The harbor, loading shop and mine entrance retain their original positions and interactions but now include additional structural detailing.

## Runtime, animation, and LOD
The runtime loader validates GLB 2.0, caches one family prototype, and shares its immutable GPU geometry and material resources across placed instances. Blender-authored translation, rotation, and scale channels are converted to Three.js keyframe tracks and played with an `AnimationMixer` while the corresponding machine is operating. Machines stop at their base pose when paused or not operating.

On capable devices, close machines use the detailed GLB. At increasing camera distances the renderer switches to the existing procedural machine model. Low-end devices use the procedural model without downloading the GLB. Missing, invalid, or offline assets also retain the procedural model. Simulation remains authoritative.

The service worker caches successfully requested same-origin factory GLB files after their first download, so previously used machine families can be available offline.

## Quality gates
CI validates GLB 2.0 headers/chunks, mesh topology, positions/normals/UVs, embedded albedo/metallic-roughness/normal textures, PBR factors, animation target nodes and keyframe accessors, catalogue mappings, manifest consistency, and the 10 MiB per-model budget. Node tests exercise catalogue resolution, PBR extension decoding, animation track construction, LOD selection, malformed GLB rejection, and safe fallback. Playwright runs the existing gameplay regression and a generated-asset pass that imports all 13 families in WebGL and checks their meshes, materials, bounds, and native animation mixers.

Automated browser emulation does not replace visual review on a desktop GPU or measurements on a physical mobile phone. FPS targets are budgets, not measured claims; record frame-time, GPU, memory, and sustained-heat behavior on the target devices before final release.
