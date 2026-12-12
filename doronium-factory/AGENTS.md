# Doronium Factory agent guide

## Product boundary
- The canonical game is the browser build in this directory, deployed as part of the ROCKEY static site.
- Preserve the existing Three.js/DOM implementation and save compatibility. Do not replace it with the separate Unity snapshot.
- Treat `Docs/PROJECT_AUDIT.md`, `Docs/SPEC_GAP_MATRIX.md`, and `Docs/SAVE_COMPATIBILITY_REPORT.md` as the current source of truth for verified behavior and known gaps.

## Change rules
- Keep changes on a feature branch and review the complete diff before proposing merge.
- Preserve legacy save fields and storage keys. Any schema change needs a migration, backup/rollback notes, and regression coverage.
- Do not silently convert the Doronium IDs or world coordinate scale. Those mappings are unresolved product decisions.
- Avoid adding paid infrastructure, changing production data, or deploying from a feature branch.
- Keep simulation logic renderer independent where existing runtime modules allow it.

## Validation
- The canonical automated checks are in `.github/workflows/doronium-factory-validation.yml`.
- Run the module Node tests and browser smoke checks for changes that affect runtime behavior.
- Record actual results. Playwright mobile emulation and virtual ticks do not count as physical-device or wall-clock soak tests.
