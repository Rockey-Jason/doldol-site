import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_LESSONS,
  ACADEMY_PHASES,
  ACADEMY_STEP_LABELS,
  BOM_COMPONENTS,
  DEFAULT_LAYOUT,
  DEFAULT_STATIONS,
  calculateTaktTime,
  calculateBatchBom,
  calculateProductionCapacity,
  evaluateFactoryLayout
} from "./academy-core.js";

test("academy curriculum contains 18 ordered lessons across six phases and six learning steps", () => {
  assert.equal(ACADEMY_LESSONS.length, 18);
  assert.equal(ACADEMY_PHASES.length, 6);
  assert.equal(ACADEMY_STEP_LABELS.length, 6);
  for (let phase = 1; phase <= 6; phase += 1) {
    assert.equal(ACADEMY_LESSONS.filter(lesson => lesson.phase === phase).length, 3);
  }
  for (const lesson of ACADEMY_LESSONS) {
    assert.ok(lesson.title && lesson.objective && lesson.concept && lesson.example);
    assert.ok(lesson.simulation && lesson.diagnosis && lesson.application && lesson.assignment);
    assert.equal(lesson.options.length, 4);
    assert.ok(lesson.answer >= 0 && lesson.answer < lesson.options.length);
  }
});

test("Takt time uses available production time divided by customer demand", () => {
  const result = calculateTaktTime(420, 140);
  assert.equal(result.minutesPerUnit, 3);
  assert.equal(result.secondsPerUnit, 180);
  assert.throws(() => calculateTaktTime(0, 140), RangeError);
  assert.throws(() => calculateTaktTime(420, -1), RangeError);
});

test("BOM scales every component by the production batch size", () => {
  const result = calculateBatchBom(140, BOM_COMPONENTS);
  assert.deepEqual(result.lines.map(row => [row.id, row.total]), [
    ["base", 140],
    ["side", 280],
    ["divider", 280],
    ["accessory", 140],
    ["box", 140]
  ]);
  assert.equal(result.totalParts, 980);
  assert.throws(() => calculateBatchBom(1.5), RangeError);
  assert.throws(() => calculateBatchBom(0), RangeError);
});

test("production capacity exposes the assembly bottleneck and tests parallel capacity", () => {
  const baseline = calculateProductionCapacity(420, 140, DEFAULT_STATIONS);
  assert.equal(baseline.taktMinutes, 3);
  assert.equal(baseline.lineCapacity, 105);
  assert.equal(baseline.bottleneck.name, "조립");
  assert.equal(baseline.meetsDemand, false);

  const improvedStations = DEFAULT_STATIONS.map(station =>
    station.id === "assembly" ? { ...station, parallel: 2 } : station
  );
  const improved = calculateProductionCapacity(420, 140, improvedStations);
  assert.equal(improved.lineCapacity, 210);
  assert.equal(improved.meetsDemand, true);
  assert.equal(improved.stations.find(station => station.id === "assembly").effectiveCycleMinutes, 2);
});

test("production capacity rejects invalid station settings", () => {
  assert.throws(() => calculateProductionCapacity(420, 140, []), TypeError);
  assert.throws(() => calculateProductionCapacity(420, 140, [
    { id: "broken", name: "고장 공정", cycleMinutes: 0, parallel: 1 }
  ]), RangeError);
  assert.throws(() => calculateProductionCapacity(420, 140, [
    { id: "broken", name: "고장 공정", cycleMinutes: 1, parallel: 0 }
  ]), RangeError);
});

test("default factory layout has required zones, a safety walkway and a short linear flow", () => {
  const result = evaluateFactoryLayout(DEFAULT_LAYOUT, 8, 6);
  assert.equal(result.valid, true);
  assert.equal(result.score, 100);
  assert.equal(result.flowDistance, 7);
  assert.equal(result.walkwayCount, 8);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.duplicated, []);
});

test("layout evaluator rejects missing zones, duplicates, overlaps and unsafe walkway count", () => {
  const missingZone = DEFAULT_LAYOUT.filter(cell => cell.zone !== "qc");
  assert.equal(evaluateFactoryLayout(missingZone).valid, false);
  assert.ok(evaluateFactoryLayout(missingZone).missing.includes("qc"));

  const duplicateZone = [...DEFAULT_LAYOUT, { zone: "qc", x: 7, y: 4 }];
  assert.equal(evaluateFactoryLayout(duplicateZone).valid, false);
  assert.ok(evaluateFactoryLayout(duplicateZone).duplicated.includes("qc"));

  const overlap = [...DEFAULT_LAYOUT, { zone: "raw", x: 1, y: 2 }];
  const overlapResult = evaluateFactoryLayout(overlap);
  assert.equal(overlapResult.valid, false);
  assert.ok(overlapResult.warnings.some(message => message.includes("겹쳐")));

  const unsafeWalkway = DEFAULT_LAYOUT.filter(cell => cell.zone !== "walkway").concat([
    { zone: "walkway", x: 0, y: 5 }
  ]);
  const walkwayResult = evaluateFactoryLayout(unsafeWalkway);
  assert.equal(walkwayResult.valid, false);
  assert.ok(walkwayResult.warnings.some(message => message.includes("안전 통로")));
});

test("layout evaluator reports invalid coordinates and unknown zones", () => {
  const result = evaluateFactoryLayout([
    ...DEFAULT_LAYOUT,
    { zone: "raw", x: 8, y: 2 },
    { zone: "mystery", x: 0, y: 0 }
  ]);
  assert.equal(result.valid, false);
  assert.ok(result.warnings.some(message => message.includes("범위를 벗어난")));
  assert.ok(result.warnings.some(message => message.includes("알 수 없는")));
});
