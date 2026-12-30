// Plans many farms and checks that each one makes sense.
import assert from "node:assert/strict";
import test from "node:test";
import { FARM, createPlan, createQueries, curve, inside, lineDistance } from "../src/scene/plan.js";

const FARMS = Number(process.env.FARMS ?? 400);
const farms = Array.from({ length: FARMS }, (_, i) => {
  const plan = createPlan(i + 1);
  return { plan, ...createQueries(plan) };
});
const each = (check) => farms.forEach((farm) => check(farm, `farm ${farm.plan.seed}`));

function* edgeOf(area, step = 0.7) {
  for (let x = area.minX; x <= area.maxX; x += step) yield* [[x, area.minZ], [x, area.maxZ]];
  for (let z = area.minZ; z <= area.maxZ; z += step) yield* [[area.minX, z], [area.maxX, z]];
}
const around = ({ x, z }, left, top, right, bottom) => ({ minX: x - left, minZ: z - top, maxX: x + right, maxZ: z + bottom });

function solidAreas(plan) {
  return [
    ["house", around(plan.house, 9.4, 6.1, 8.4, 7.9)],
    ["barn", around(plan.barn, 9.6, 5, 8.6, 7)],
    ["mill", around(plan.mill, 2.8, 2.8, 2.8, 2.8)],
    ["stall", around(plan.stall, 3.1, 1.2, 3.1, 1.6)],
    ...plan.pens.map((pen) => [pen.type, pen]),
    ...plan.plots.map((plot) => [`plot of ${plot.crop}`, around(plot, 3.2, 3.2, 3.2, 3.2)]),
    ...plan.orchards.map((area) => ["orchard", area]),
  ];
}

test("the same number gives the same farm, and other numbers give others", () => {
  assert.deepEqual(createPlan(77), createPlan(77));
  assert.ok(new Set(farms.map(({ plan }) => `${Math.round(plan.house.x)},${Math.round(plan.barn.x)},${Math.round(plan.pond.x)},${Math.round(plan.mill.z)}`)).size > FARMS * 0.95);
});

test("every farm has all its main places", () => each(({ plan }, name) => {
  for (const place of ["house", "barn", "mill", "stall", "pond", "jetty", "sign"]) assert.ok(plan[place], `${name} has no ${place}`);
  for (const type of ["cows", "pigs", "sheep", "goats", "horses", "chickens"]) assert.ok(plan.pens.some((pen) => pen.type === type), `${name} has no ${type}`);
  assert.ok(plan.plots.length >= 8, `${name} has few fields`);
  assert.ok(plan.trees.length >= 20, `${name} has ${plan.trees.length} trees`);
}));

test("places do not overlap and stay on the farm", () => each(({ plan }, name) => {
  const areas = solidAreas(plan);
  areas.forEach(([a, p], i) => {
    assert.ok(p.minX >= FARM.minX - 0.7 && p.maxX <= FARM.maxX + 0.7 && p.minZ >= FARM.minZ - 0.7 && p.maxZ <= FARM.maxZ + 0.7, `${name}: ${a} leaves the farm`);
    for (const [b, q] of areas.slice(i + 1)) {
      assert.ok(p.maxX <= q.minX || q.maxX <= p.minX || p.maxZ <= q.minZ || q.maxZ <= p.minZ, `${name}: ${a} overlaps ${b}`);
    }
  });
}));

test("nothing is built on roads or in water", () => each(({ plan, shoreDistance }, name) => {
  const roads = plan.paths.filter((path) => path.kind !== "spur").map((path) => ({ width: path.width, line: curve(path.points, 6) }));
  for (const [kind, area] of solidAreas(plan)) {
    for (const [x, z] of edgeOf(area)) {
      assert.ok(shoreDistance(x, z) > 0.3, `${name}: ${kind} touches water`);
      for (const road of roads) assert.ok(lineDistance(road.line, x, z) > road.width * 0.95, `${name}: ${kind} touches a road`);
    }
  }
}));

test("all roads and paths join up", () => each(({ plan }, name) => {
  const lines = plan.paths.map((path) => curve(path.points, 6));
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const from = lines[queue.pop()];
    lines.forEach((line, i) => {
      if (seen.has(i)) return;
      const touching = [line[0], line.at(-1)].some(([x, z]) => lineDistance(from, x, z) < 1.7) ||
        [from[0], from.at(-1)].some(([x, z]) => lineDistance(line, x, z) < 1.7) ||
        line.some(([x, z]) => lineDistance(from, x, z) < 1);
      if (touching) {
        seen.add(i);
        queue.push(i);
      }
    });
  }
  assert.equal(seen.size, lines.length, `${name}: a path is cut off`);
}));

test("paths cross water only on bridges", () => each(({ plan, shoreDistance }, name) => {
  assert.ok(plan.bridges.length > 0, `${name} has no bridge`);
  for (const path of plan.paths) {
    for (const [x, z] of curve(path.points, 24)) {
      if (shoreDistance(x, z) > 0.2) continue;
      assert.ok(plan.bridges.some((bridge) => Math.hypot(bridge.x - x, bridge.z - z) < 3.6), `${name}: a path runs into water`);
    }
  }
}));

test("the boat floats, and trees stand on open ground", () => each(({ plan, shoreDistance, pathDistance }, name) => {
  assert.ok(shoreDistance(plan.boat.x, plan.boat.z) < -1, `${name}: the boat is ashore`);
  for (const [x, z] of plan.trees) {
    assert.ok(shoreDistance(x, z) > 1.5 && pathDistance(x, z) > 1, `${name}: a tree blocks a path or stands in water`);
    assert.ok(!solidAreas(plan).some(([, area]) => inside(area, x, z, 0.8)), `${name}: a tree stands in a field or pen`);
  }
}));
