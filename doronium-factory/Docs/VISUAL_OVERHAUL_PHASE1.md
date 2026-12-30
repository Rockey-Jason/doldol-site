# Doronium Factory — Visual Overhaul / Phase 1

## Scope
Phase 1 improves the existing Three.js renderer only. It does not replace the game engine, simulation, save format, world layout, machine definitions, or production logic.

## Implemented
- Added a procedural equirectangular studio environment generated locally at runtime.
- Converted the environment to a PMREM reflection texture for more consistent metal, glass, and painted-surface response.
- Kept the environment independent of remote HDR downloads and external asset services.
- Refined the daylight balance by reducing broad ambient/fill intensity and adjusting ACES exposure.
- Improved directional shadow bias, normal bias, and map resolution.
- Kept real-time shadows gated behind the existing high-performance device tier; balanced/mobile tiers retain the lower-cost lighting path.
- Bumped the world3d.js module query version to avoid stale browser/PWA module caches.

## Constraints preserved
- Three.js 0.180.0 remains the renderer.
- Existing procedural and GLB model loading paths remain intact.
- Existing simulation and save data are untouched.
- Existing adaptive quality governor remains authoritative.

## Verification
Automated source-contract coverage is added to visual-design-contract.test.mjs. The repository CI workflow runs JavaScript syntax checks and the visual design contract suite. Browser rendering, GPU timing, and physical-device appearance still require a successful CI/browser run and hands-on device validation; this phase does not claim those results in advance.

## Next phase
Phase 2 should focus on Blender-authored GLB asset coverage, material authoring, animation rig conventions, LOD/collision companions, and asset licensing manifests.
