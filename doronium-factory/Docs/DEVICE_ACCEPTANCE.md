# Doronium Factory — physical device acceptance plan

- Prepared: 2026-12-28
- Scope: current browser/PWA release on Windows PC and Samsung Galaxy
- Status: hardware verification is **pending**. CI desktop and mobile Playwright contexts are emulation only.

## Before testing

1. Open the deployed game from the Dori Games list, not a local file URL.
2. Record browser and OS versions, device model, display resolution, device-pixel ratio, memory, GPU/renderer, network state and game build/hash.
3. Start with a fresh disposable browser profile or save slot. Do not delete or overwrite the user's only real save while testing migrations.
4. Capture the in-game performance panel and browser console before and after a 20–30 minute session.

## Windows PC acceptance

| Area | Test | Pass condition |
|---|---|---|
| Launch | Open game in current Edge and Chrome | Title menu renders; cursor visible; New Game, Continue and settings controls work |
| Input | Keyboard movement, jump, mouse look, Escape | No lost keys; pointer lock only after the player explicitly clicks the world; Escape releases it |
| 3D/physics | Carry, rotate, drop, throw and recover cargo | One crate remains one crate; no stuck/duplicated object; player/world collision remains stable |
| Simulation | Operate generator, relay poles, machines and conveyor loop | Power and cargo ownership remain consistent; occupied loops recover atomically |
| Persistence | Save, reload, continue; inspect second and third save slots | Progress, machine buffers, fluid pressure, custody IDs and inventory survive reload |
| Reliability | Run production for 30 minutes with browser console open | No uncaught exception, runaway memory growth, broken machine state or unexplained item balance delta |

## Samsung Galaxy acceptance

| Area | Test | Pass condition |
|---|---|---|
| Install/launch | Install the Dori site PWA from Samsung Internet or supported Chrome | PWA opens from home screen and game route stays in scope |
| Layout | Portrait, landscape, split-screen and screen keyboard | No clipped primary controls; touch HUD and movement pad remain reachable |
| Touch | Walk, jump, interact, pick up, rotate, drop and throw a crate | Touch targets respond once; gestures do not scroll/zoom the game unexpectedly |
| Performance | Compare automatic tier and lowest supported graphics tier | Stable input, no persistent black canvas, no severe thermal throttling |
| Lifecycle | Switch apps, lock/unlock screen, return after backgrounding | Simulation does not jump unexpectedly; inputs are released on blur/visibility change |
| Persistence | Save, close browser, reopen PWA and continue | Local save recovers; cloud sync state is clearly distinguished from local save state |
| Long run | Run a 20–30 minute production session | No crash, reload loop, excessive heat warning or progressive memory degradation |

## Capture template

Record one row per run:
- Date/time and tester:
- Device / OS / browser:
- Game URL and deployed commit:
- Display / device-pixel ratio:
- WebGL renderer / performance tier:
- Scenario and duration:
- FPS range / memory before and after:
- Console errors / screenshot or recording:
- Save slot used / local and cloud sync state:
- Pass/fail and reproducible steps:

A Playwright viewport emulation cannot be entered as a physical Galaxy pass. Physical acceptance remains open until the same scenarios are run on the actual Windows PC and Samsung phone and the evidence is attached to the release.
