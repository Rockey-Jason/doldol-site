# Testing

The canonical workflow is `.github/workflows/doronium-factory-validation.yml`. It checks JavaScript syntax, required runtime contracts, Node unit/regression suites for catalog, simulation, fusion, data validation, production, failure, custody, systems, skills, saves, terrain and fluids, plus the browser smoke suite. The systems suite also checks that unmapped Doronium save IDs are surfaced without mutation.

For local focused checks, use Node 22 and the corresponding `node --test doronium-factory/<module>.test.mjs` command. The full browser smoke runner is `doronium-factory/e2e/factory-smoke.mjs` and uses Playwright.

CI success establishes automated checks only. It does not establish real-user account cloud sync, physical-device controls, native builds, a wall-clock soak, or large-world performance.
