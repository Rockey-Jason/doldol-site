# Testing

The canonical workflow is `.github/workflows/doronium-factory-validation.yml`. It checks JavaScript syntax, required runtime contracts, Node unit/regression suites for catalog, simulation, fusion, data validation, production, failure, custody, systems, skills, saves, terrain and fluids, plus the browser smoke suite. The systems suite checks unmapped Doronium IDs are surfaced without mutation, and the save-store suite checks slot-key compatibility, future-schema reporting, and read-only slot inspection. The Playwright smoke test saves progress in two slots, switches between them, verifies independent restoration, and confirms the selected slot remains active after reload. It also dispatches a delivery contract, reloads while the shipment is in transit, and verifies one reward at arrival. The delivery runtime suite checks all route risk values, deterministic cargo loss, insurance fees and compensation, insufficient funds, and duplicate settlement.

For local focused checks, use Node 22 and the corresponding `node --test doronium-factory/<module>.test.mjs` command. The full browser smoke runner is `doronium-factory/e2e/factory-smoke.mjs` and uses Playwright.

CI success establishes automated checks only. It does not establish real-user account cloud sync, physical-device controls, native builds, a wall-clock soak, or large-world performance.
