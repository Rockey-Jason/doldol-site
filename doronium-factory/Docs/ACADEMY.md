# Doronium Factory Academy

## Purpose

The Academy teaches industrial engineering concepts through short lessons and interactive design exercises. It is an educational layer alongside the existing Three.js exploration and factory game; it does not replace the existing campaign, player progression, or production runtime.

## Curriculum

The curriculum contains 18 lessons in six phases:

1. Factory fundamentals: site selection, product BOM, process flow.
2. Plant design: factory layout, Takt Time and capacity, utilities.
3. Automation: conveyors and internal logistics, robotics and sensors, inventory.
4. Operations: workforce and ergonomics, quality and risk assessment, maintenance.
5. Smart factory: integrated controls, cost and contracts, MES and manufacturing KPIs.
6. Industrial innovation: digital twin, supply chain and circularity, modular mega-factory design.

Each lesson follows six learning steps: concept, real-world example, in-game practice, diagnosis, real-world application, and knowledge check. A correct knowledge-check answer records lesson completion. The task prompt remains visible as a field note.

## Interactive project tools

The first Academy project is a stationery-organizer assembly factory. Its workshop includes:

- BOM calculator for the base, side pieces, dividers, accessory pouch, and packing box.
- Takt Time and line-capacity calculator with editable cycle times and parallel station counts.
- An 8×6 conceptual floor-plan editor with receiving, raw-material storage, preparation, assembly, quality, packing, finished goods, shipping, and walkway zones.
- Layout checks for missing or duplicate required zones, cell overlaps, out-of-bounds placements, walkway minimum, and process-flow distance.
- JSON export of the current BOM, capacity assumptions, and layout review.

## Calculations and boundaries

Takt Time is calculated as available production minutes divided by customer demand. Station capacity is calculated from cycle time and parallel stations; line capacity is the minimum station capacity. The educational model does not automatically include setup loss, breaks, shift calendars, changeovers, yield loss, reliability, staffing limits, or all production constraints. Those must be measured and modeled for a real project.

The layout editor is a conceptual 8×6 grid, not a scaled architectural drawing. It does not calculate aisle widths, evacuation distances, fire-protection coverage, machine clearances, structural loading, electrical design, environmental permits, or legal compliance.

The Academy is not professional engineering advice and does not approve a real factory design. Real projects require site surveys, authoritative regulations, vendor specifications, qualified designers, and competent review by the relevant disciplines.

## Persistence and compatibility

Academy progress is stored separately in the browser under `doronium_factory_academy_v1`, with schema version 1. It does not write to the existing game's local/cloud save envelopes, Supabase table, save slots, inventory, money, research, or player state. At this stage, Academy learning records are local to that browser and are not synchronized between devices or accounts.

## Automated verification

`academy-core.test.mjs` validates the 18-lesson curriculum, Takt Time, BOM scaling, bottleneck and parallel capacity, and factory layout rules. The Playwright game smoke test checks that the Academy opens in the existing game, correct answers persist, calculators update, and the default floor plan passes its baseline review. Passing automation is necessary but does not replace physical-device or real-factory verification.
