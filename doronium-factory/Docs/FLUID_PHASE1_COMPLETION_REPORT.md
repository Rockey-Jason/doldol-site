# PROJECT INFINITY — Global PHASE 1: Complete Fluid System

- Project: Doronium Factory / PROJECT INFINITY
- Roadmap stage: Global PHASE 1 — Complete Fluid System
- Work branch: project-infinity/phase1-fluid-networks-20261129
- Pull request: #54
- Status when authored: implementation and regression scenarios added; CI pending
- Release boundary: this work is not merged to main or deployed to GitHub Pages

## 1. Roadmap acceptance criteria

The roadmap requires seven fluid types; independent compatible networks; pipes, pumps, valves, tanks, filters, coolers, heaters and distributors; pressure and flow calculations; facility consumption; finite storage; production reduction under shortage; pipe damage and leakage; pump failure and stopped flow; no infinite generation or fluid teleportation; and accurate shared-network supply/consumption accounting.

## 2. Implemented gameplay behavior

### Fluid types and typed network graph
The seven supported types are water, coolant, steam, fuel, chemical solution, liquid doronium and special coolant. Ten installable facilities are available: pipe, pump, valve, tank, filter, cooler, heater, distributor, boiler and condenser. Only physically adjacent compatible ports connect. Unlike fluid types remain separated, and closed valves isolate their downstream side.

### Finite supply and consumption
Water and fuel pumps draw only from mapped finite world sources. Other fluid types can be supplied by moving their matching inventory fluid items into tanks or by finite process output buffers. Tanks accept and return inventory in 10L increments while respecting capacity. Production machines receive only the volume delivered by the network; shortages reduce production progress rather than generating missing fluid.

### Shared distribution and capacity
Consumer priority tiers remain ordered. At the same priority, consumers share the finite supply proportionally to their demand. Pipe flow ratings and condition constrain network throughput; pipe pressure ratings constrain operation. The new automated shared-network scenario checks that a 20L source is delivered as 5L and 15L to two consumers with demand of 10L and 30L, without duplication.

### Damage, leakage, pump failure and repair
Pipes wear under pressure and actual use. Condition reduces service flow; damage and overpressure can cause bounded leaks. A broken pipe cannot maintain downstream delivery. Leak volume removes proportional contaminant mass from the circulating stock and is recorded separately from filter capture.

Pumps accumulate wear only while actually extracting fluid. At zero condition they enter BROKEN state and stop extracting from the finite source. The facility inspector offers repairs: one iron plate and one wire for a pipe; three iron plates and two wire for a pump. Automated scenarios verify failure, stopped flow, repair and resumed operation.

### Filtration and temperature
Filter media remains finite and only captures contaminant mass when powered. Heaters and coolers operate only while fluid is moving, respect the facility's thermal throughput limit and the existing 80% power gate, and are directional (heater heats; cooler cools). Tank temperature blends old and incoming fluid by volume. Converter output temperature is retained when fluid enters downstream networks.

### Phase conversion and fluid preservation
The existing boiler and condenser use finite input/output buffers. The boiler converts water to steam; the condenser returns 95% equivalent volume as water and records conversion loss. Non-empty tanks and converters cannot be demolished, preventing silent deletion of stored fluid.

### Save and diagnostics
Fluid runtime state advances to schema version 4 without changing the existing save keys. Save validation checks pump/pipe ratings, thermal facility configuration and fluid network loss fields. The fluid UI includes pressure, throughput, storage, contamination, filter status, distributor count, damaged/leaking/broken pipe and pump counts, and cumulative leak/contaminant-loss summaries.

## 3. Automated regression coverage added

Five new unit tests cover:
1. Proportional sharing through a distributor with exact finite-source accounting.
2. Pump wear, breakdown, stopped extraction, repair and restored delivery.
3. Damaged pipe leakage, bounded downstream delivery, contaminant mass reconciliation and repair.
4. Heater/cooler throughput limits and no temperature work without fluid movement.
5. Invalid pump, pipe and thermal configuration rejection during save validation.

A new browser scenario exercises shared supply, pump failure/recovery, pipe leak accounting, thermal throughput and demolition protection for a filled tank. Existing quality/filter and boiler/condenser scenarios remain part of the suite.

## 4. Explicit physical-model boundary

This is a deterministic, litre-based industrial gameplay simulation. It models finite-volume transfer, graph connectivity, pressure/flow ratings, storage, shared allocation, equipment wear, leakage, contaminant mass accounting, throughput-limited thermal handling and buffer-limited phase conversion. It is not continuous CFD and does not implement accurate gas compressibility, steam expansion/latent heat, phase equilibrium, or a complete chemical reaction kinetics solver.

## 5. Release and verification boundary

The implementation is authored on PR #54. CI must pass for the resulting commit before claiming automated verification. The feature branch must still be merged into main and the Pages deployment separately verified before claiming that the live site has received this update. Overall PROJECT INFINITY Phases 2–6 and unrelated v4.5.0 gaps remain separate development work.
