# Technology stack

- Delivery: static browser application within the ROCKEY GitHub Pages site.
- Rendering: Three.js WebGL runtime in `world3d.js`, with DOM/CSS interface.
- Code: native JavaScript ES modules; the game directory has no independent package manifest.
- Data/runtime modules: local ES modules for catalog, simulation, production, terrain, fluids, failure, skills, fusion, custody, and saves.
- Automated runtime: Node.js 22 checks and Playwright browser smoke coverage in GitHub Actions.

The game is not currently a Unity build. The separate Unity directory is not the deployed canonical project. Native packaging and engine migration require a separate, measured vertical-slice decision.
