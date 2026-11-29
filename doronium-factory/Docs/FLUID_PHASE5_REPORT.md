# Doronium Factory — Fluid Phase 5 Technical Report

Date: 2026-11-29
Branch: `project-infinity/phase1-fluid-networks-20261129`
Status: Implemented baseline; final CI verification pending

## Implemented

- Added installable industrial steam boiler and steam condenser facilities to the existing typed fluid graph.
- Boiler uses a finite water input buffer, heats toward 100°C and produces steam to a separate finite output buffer.
- Condenser cools toward 80°C, returns 95% of input steam-equivalent litres as water and records a 5% conversion loss.
- Converter output buffers are finite source ports on the correct downstream fluid graph; they do not create fluid independently of a buffer.
- Input/output impurity is tracked as contaminant mass (mg) and retained through phase-change conversion.
- Existing pipe pressure and rated-flow limits continue to constrain downstream delivery.
- Converter buffers and conversion totals are persisted and validated. Non-empty converters cannot be demolished, preventing fractional-litre fluid loss.
- UI exposes conversion input/output networks, process temperature, buffers, converted volume and losses.

## Tests added

- Boiler waits for target temperature before conversion.
- Condenser yields 95% and records the remaining 5% loss.
- Impurity mass passes through the phase-change process.
- Power below 80% and full output buffers pause conversion without destroying inputs.
- Process output is consumed only by the connected downstream network and its finite buffer is reduced exactly.
- Invalid converter buffer and production-ledger save state is rejected.
- Playwright scenario assembles a finite water source, boiler, three steam pipes, condenser, water return pipe and recovery tank for 500 fixed ticks.

## Model boundary

This is a game-equivalent litre model with deterministic temperature ramps. It does not model physical steam expansion, latent heat, gas compressibility, phase-equilibrium curves, CFD or a complete multi-stage chemical processing plant.

## Release conditions

The Phase 5 commit must pass the required unit/static and desktop/mobile-emulation browser checks. This report does not claim production deployment. PR #54 must be merged to `main`, and the actual Pages deployment must be verified separately.
