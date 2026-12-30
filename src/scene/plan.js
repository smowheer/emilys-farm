// Plans a new farm: where the roads, water, buildings, fields and pens go.
// The same seed always gives the same farm. Nothing here draws anything, so
// the rules can be tested without a browser.
import { createRandom } from "./random.js";

export const FARM = { minX: -74, maxX: 74, minZ: -64, maxZ: 64 };
export const GROUND = { minX: -128, maxX: 124, minZ: -124, maxZ: 116 };
const COLUMNS = 5;
const ROWS = 5;
// Free space between a road's centre line and the areas beside it.
const VERGE = 3.2;
const STREAM_STRIP = 7.6;

// Smallest width and depth in which each kind of area looks right.
const SIZES = {
  house: [25, 17.5],
  barn: [21, 16],
  mill: [24, 15.5],
  chickens: [16, 16.5],
  crops: [22.6, 15.2],
  pond: [22.5, 20.5],
  orchard: [17, 13],
  meadow: [19, 14],
  cows: [18, 13],
  pigs: [14, 12],
  sheep: [16, 12],
  goats: [16, 12],
  horses: [16, 13],
  grove: [12, 11],
};
// These face the camera, so their door leads to the road in front of them.
const FRONT_ROAD = new Set(["house", "barn", "mill"]);
// Shallow enough to share a cell with the stream.
const BESIDE_STREAM = new Set(["cows", "pigs", "sheep", "goats", "horses", "meadow", "grove"]);
const PENS = new Set(["cows", "pigs", "sheep", "goats", "horses", "chickens"]);

export function inside(area, x, z, margin = 0) {
  return x > area.minX - margin && x < area.maxX + margin && z > area.minZ - margin && z < area.maxZ + margin;
}

export function segmentDistance(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

export function lineDistance(line, x, z) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i += 1) {
    best = Math.min(best, segmentDistance(x, z, line[i], line[i + 1]));
  }
  return best;
}

// A Catmull-Rom curve through [x, z] points.
export function curve(points, stepsPerSpan = 8) {
  const result = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let s = 0; s < stepsPerSpan; s += 1) {
      const t = s / stepsPerSpan;
      result.push([0, 1].map((k) => 0.5 * (
        2 * p[1][k] +
        (p[2][k] - p[0][k]) * t +
        (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
        (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t
      )));
    }
  }
  result.push(points.at(-1));
  return result;
}

function tools(seed) {
  const random = createRandom(seed);
  const between = (min, max) => min + random() * (max - min);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const shuffle = (list) => {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  return { random, between, pick, shuffle };
}

// Hands out the cells of the grid. Many shufflings are tried, and the one
// that best keeps related places together wins.
function assignCells({ random, pick, shuffle }) {
  const pondColumn = pick([1, 2, 3]);
  const pondRow = pick([1, 2, 3]);
  const flow = pondColumn === 1 ? 1 : pondColumn === 3 ? -1 : pick([1, -1]);
  const strip = pick(["north", "south"]);
  const crossed = (c, r) => r === pondRow && (c - pondColumn) * flow > 0;

  const areas = ["house", "barn", "mill", "chickens", "crops", "crops", "cows", "pigs", "sheep", "goats", "horses", "orchard", "meadow", "grove", "grove", "grove"];
  const extras = ["crops", "crops", "orchard", "orchard", "meadow", "cows", "sheep", "horses", "goats", "pigs", "grove", "grove", "grove"];
  areas.push(...shuffle(extras).slice(0, COLUMNS * ROWS - 1 - areas.length));

  const cells = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLUMNS; c += 1) if (c !== pondColumn || r !== pondRow) cells.push([c, r]);
  }
  const apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const middle = [(COLUMNS - 1) / 2, (ROWS - 1) / 2];

  let best = null;
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const at = {};
    const free = shuffle(cells);
    const take = (type, fits) => {
      const i = free.findIndex((cell) => fits(cell));
      if (i < 0) return false;
      (at[type] ??= []).push(free.splice(i, 1)[0]);
      return true;
    };
    // Fill the pickiest areas first.
    const order = areas.slice().sort((a, b) => Number(BESIDE_STREAM.has(a)) - Number(BESIDE_STREAM.has(b)) || Number(FRONT_ROAD.has(b)) - Number(FRONT_ROAD.has(a)));
    const complete = order.every((type) => take(type, ([c, r]) => (
      (!FRONT_ROAD.has(type) || r < ROWS - 1) && (BESIDE_STREAM.has(type) || !crossed(c, r))
    )));
    if (!complete) continue;
    const [home] = at.house;
    const [barn] = at.barn;
    const pond = [pondColumn, pondRow];
    const nearest = (type, to) => Math.min(...at[type].map((cell) => apart(cell, to)));
    const cost =
      apart(home, barn) * 3 +
      apart(home, middle) * 1.6 +
      nearest("crops", home) * 1.4 +
      nearest("chickens", home) +
      nearest("cows", barn) * 1.4 +
      nearest("pigs", barn) * 0.7 +
      apart(home, pond) * 0.8 -
      at.grove.reduce((sum, cell) => sum + apart(cell, middle), 0) * 0.35 -
      apart(at.mill[0], middle) * 0.5 +
      random() * 4;
    if (!best || cost < best.cost) best = { cost, at };
  }
  const grid = Array.from({ length: ROWS }, () => new Array(COLUMNS).fill(null));
  for (const [type, places] of Object.entries(best.at)) for (const [c, r] of places) grid[r][c] = type;
  grid[pondRow][pondColumn] = "pond";
  return { grid, pondColumn, pondRow, flow, strip, crossed };
}

function shareOut({ random }, minimums, total) {
  const spare = total - minimums.reduce((a, b) => a + b, 0);
  const shares = minimums.map(() => 0.35 + random());
  const sum = shares.reduce((a, b) => a + b, 0);
  return minimums.map((min, i) => min + (Math.max(0, spare) * shares[i]) / sum);
}

// Starts from a full street grid and removes stretches at random, as long as
// every place stays reachable and the roads stay in one piece.
function thinRoads({ shuffle, between }, cells) {
  const { grid, crossed, strip } = cells;
  const edges = new Map();
  for (let line = 0; line < ROWS - 1; line += 1) {
    for (let c = 0; c < COLUMNS; c += 1) {
      const ends = [];
      if (c > 0) ends.push(`${c - 1},${line}`);
      if (c < COLUMNS - 1) ends.push(`${c},${line}`);
      edges.set(`h${line},${c}`, ends);
    }
  }
  for (let line = 0; line < COLUMNS - 1; line += 1) {
    for (let r = 0; r < ROWS; r += 1) {
      const ends = [];
      if (r > 0) ends.push(`${line},${r - 1}`);
      if (r < ROWS - 1) ends.push(`${line},${r}`);
      edges.set(`v${line},${r}`, ends);
    }
  }
  const sidesOf = (c, r) => {
    const sides = [];
    if (r > 0 && !(crossed(c, r) && strip === "north")) sides.push(["north", `h${r - 1},${c}`]);
    if (r < ROWS - 1 && !(crossed(c, r) && strip === "south")) sides.push(["south", `h${r},${c}`]);
    if (c > 0) sides.push(["west", `v${c - 1},${r}`]);
    if (c < COLUMNS - 1) sides.push(["east", `v${c},${r}`]);
    return sides;
  };
  const required = new Set();
  const { pondColumn, pondRow, flow } = cells;
  // At least one road crosses the stream, so there is always a bridge.
  required.add(`v${flow > 0 ? pondColumn : pondColumn - 1},${pondRow}`);
  const served = [];
  grid.forEach((row, r) => row.forEach((type, c) => {
    if (FRONT_ROAD.has(type)) required.add(`h${r},${c}`);
    else if (type !== "grove" && type !== "pond") served.push(sidesOf(c, r).map(([, edge]) => edge));
  }));

  const sound = () => {
    if (!served.every((sides) => sides.some((edge) => edges.has(edge)))) return false;
    const links = new Map();
    for (const ends of edges.values()) {
      for (const node of ends) {
        if (!links.has(node)) links.set(node, new Set());
        ends.forEach((other) => links.get(node).add(other));
      }
    }
    const [start] = links.keys();
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) for (const next of links.get(queue.pop())) if (!seen.has(next)) { seen.add(next); queue.push(next); }
    return seen.size === links.size;
  };
  const remove = (key) => {
    if (required.has(key)) return false;
    const ends = edges.get(key);
    edges.delete(key);
    if (sound()) return true;
    edges.set(key, ends);
    return false;
  };
  const goal = Math.round(between(21, 27));
  for (const key of shuffle([...edges.keys()])) if (edges.size > goal) remove(key);
  // Trim stubs that lead nowhere.
  for (let changed = true; changed;) {
    changed = false;
    const degree = {};
    for (const ends of edges.values()) for (const node of ends) degree[node] = (degree[node] ?? 0) + 1;
    for (const [key, ends] of [...edges]) {
      if (ends.length === 2 && ends.some((node) => degree[node] === 1) && remove(key)) {
        changed = true;
        break;
      }
    }
  }
  return { edges, sidesOf };
}

function crossing([ax, az], [bx, bz], [cx, cz], [dx, dz]) {
  const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
  if (Math.abs(d) < 1e-9) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d;
  const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? [ax + (bx - ax) * t, az + (bz - az) * t] : null;
}

const STYLES = {
  house: [
    { roof: ["#b5452f", "#cf5a3a", "#d96d48", "#c24f35"], under: "#8d3a28", wall: ["#f3d998", "#ffedbd"], accent: ["#2f86a6", "#4fb0cc"] },
    { roof: ["#3f7f93", "#4f97ab", "#5ca9bb", "#478a9d"], under: "#2f6272", wall: ["#f6ecd8", "#fffaf0"], accent: ["#d0563a", "#ee7a58"] },
    { roof: ["#6f4a7d", "#83598f", "#9169a0", "#7a5286"], under: "#543661", wall: ["#f7d9c9", "#ffeee2"], accent: ["#5b9a4c", "#7fbf66"] },
    { roof: ["#4c8a4c", "#5e9f58", "#6eb064", "#549452"], under: "#386a3a", wall: ["#f4e3a1", "#fff3c4"], accent: ["#c9503c", "#ea7257"] },
    { roof: ["#8a5a3a", "#a06c47", "#b27c53", "#956340"], under: "#684028", wall: ["#c4dfe6", "#e4f3f5"], accent: ["#e0a02c", "#f8c552"] },
  ],
  barn: [
    { wall: ["#b02a1f", "#dc4a34"], body: "#a82c20", door: ["#a32a1e", "#c93f2c"], roof: ["#51687a", "#5f7a8d", "#6d8a9d", "#58717f"] },
    { wall: ["#a8452a", "#d2683f"], body: "#9a3e26", door: ["#8f3a22", "#b95533"], roof: ["#4d5f4c", "#5e735a", "#6b8266", "#556a53"] },
    { wall: ["#2f6f86", "#4a97ae"], body: "#2b667b", door: ["#285f73", "#3f859b"], roof: ["#8d4a38", "#a35a45", "#b26750", "#97513e"] },
    { wall: ["#b02a1f", "#dc4a34"], body: "#a82c20", door: ["#a32a1e", "#c93f2c"], roof: ["#8a6a4c", "#9d7b5a", "#ad8a67", "#937250"] },
  ],
  coop: [
    { wall: ["#dd8830", "#fbb75a"], body: "#e2933c", roof: ["#3f8f8a", "#54aaa2", "#68bdb2"] },
    { wall: ["#5f9fc4", "#8cc6e2"], body: "#68a7ca", roof: ["#c24f35", "#d96d48", "#e58160"] },
    { wall: ["#e6c14a", "#fbe07a"], body: "#e4c355", roof: ["#7a5286", "#9169a0", "#a27bb0"] },
  ],
  mill: [["#a93f2b", "#de6a47"], ["#3f7f93", "#5ca9bb"], ["#4c8a4c", "#6eb064"], ["#6f4a7d", "#9169a0"]],
  stall: [["#d8392f", "#f4584a"], ["#2f86c6", "#5aaee4"], ["#3f9a45", "#66bf62"], ["#e08a1e", "#fbb046"]],
  silo: [["#c23a28", "#e8664a"], ["#3f7f93", "#5ca9bb"], ["#d99a1c", "#f7c94a"]],
};

export function createPlan(seed) {
  const kit = tools(seed);
  const { random, between, pick, shuffle } = kit;
  const cells = assignCells(kit);
  const { grid, pondColumn, pondRow, flow, strip, crossed } = cells;
  const { edges, sidesOf } = thinRoads(kit, cells);

  // Road lines and the cells between them.
  const widths = shareOut(kit, grid[0].map((_, c) => Math.max(...grid.map((row) => SIZES[row[c]][0]))), FARM.maxX - FARM.minX - VERGE * 2 * (COLUMNS - 1));
  const depths = shareOut(kit, grid.map((row, r) => Math.max(...row.map((type, c) => SIZES[type][1] + (crossed(c, r) ? STREAM_STRIP : 0)))), FARM.maxZ - FARM.minZ - VERGE * 2 * (ROWS - 1));
  const lineX = [];
  const lineZ = [];
  const cellX = [];
  const cellZ = [];
  for (let c = 0, x = FARM.minX; c < COLUMNS; c += 1) {
    cellX.push([x, x + widths[c]]);
    x += widths[c] + VERGE;
    lineX.push(x);
    x += VERGE;
  }
  for (let r = 0, z = FARM.minZ; r < ROWS; r += 1) {
    cellZ.push([z, z + depths[r]]);
    z += depths[r] + VERGE;
    lineZ.push(z);
    z += VERGE;
  }

  const plan = {
    seed, paths: [], plots: [], pens: [], bridges: [], orchards: [], meadows: [], groves: [],
    lamps: [], patches: [], keepClear: [],
    style: Object.fromEntries(Object.entries(STYLES).map(([name, options]) => [name, pick(options)])),
  };

  // Water: a pond, and a stream that leaves it for the edge of the world.
  const [px0, px1] = cellX[pondColumn];
  const [pz0, pz1] = cellZ[pondRow];
  const pond = {
    rx: Math.min(between(8.6, 10.6), (px1 - px0) / 2 - 1.2),
    rz: Math.min(between(6.6, 8), (pz1 - pz0) / 2 - 1.6),
    waves: [random() * 6.28, random() * 6.28, random() * 6.28],
  };
  pond.x = (px0 + px1) / 2;
  pond.z = (pz0 + pz1) / 2;
  const stripZ = strip === "north" ? pz0 + 2.9 : pz1 - 2.9;
  const exit = flow > 0 ? GROUND.maxX : GROUND.minX;
  // In the forest it bends away from the road that runs beside it.
  const bend = strip === "north" ? 1 : -1;
  const streamPoints = [[pond.x + flow * pond.rx * 0.45, pond.z]];
  const pondEdge = flow > 0 ? px1 : px0;
  for (let x = pondEdge + flow * 1.5; (exit - x) * flow > 8; x += flow * between(9, 13)) {
    const wild = Math.max(0, (x - (flow > 0 ? FARM.maxX : FARM.minX)) * flow);
    streamPoints.push([x, stripZ + between(-0.9, 0.9) + bend * Math.min(4.5, wild * 0.2)]);
  }
  streamPoints.push([exit, stripZ + bend * 5]);
  const stream = { width: 1.6, flow, line: curve(streamPoints, 8) };
  Object.assign(plan, { pond, stream });
  const streamZ = stream.line.map(([, z]) => z);
  plan.water = {
    minX: (flow > 0 ? pond.x - pond.rx : GROUND.minX) - 3,
    maxX: (flow > 0 ? GROUND.maxX : pond.x + pond.rx) + 3,
    minZ: Math.min(pond.z - pond.rz * 1.15, ...streamZ) - 4,
    maxZ: Math.max(pond.z + pond.rz * 1.15, ...streamZ) + 4,
  };
  const queries = createQueries(plan);

  // Roads: unbroken stretches of one line become one winding curve.
  const node = {};
  for (let c = 0; c < COLUMNS - 1; c += 1) {
    for (let r = 0; r < ROWS - 1; r += 1) node[`${c},${r}`] = [lineX[c] + between(-0.6, 0.6), lineZ[r] + between(-0.6, 0.6)];
  }
  const roads = [];
  const layRoads = (kind, lines, count, pointAt, middle, out) => {
    for (let line = 0; line < lines; line += 1) {
      let points = null;
      const main = kind === "h" ? 1.4 : 1.2;
      for (let i = 0; i <= count; i += 1) {
        if (i < count && edges.has(`${kind}${line},${i}`)) {
          if (!points) points = i === 0 ? out(line, -1) : [pointAt(line, i - 1)];
          points.push(middle(line, i));
          if (i < count - 1) points.push(pointAt(line, i));
          else points.push(...out(line, 1));
        } else if (points) {
          roads.push({ kind, line, width: main, points });
          points = null;
        }
      }
    }
  };
  const halfway = ([a, b]) => (a + b) / 2;
  layRoads("h", ROWS - 1, COLUMNS, (line, c) => node[`${c},${line}`],
    (line, c) => [halfway(cellX[c]), lineZ[line] + between(-0.7, 0.7)],
    (line, way) => {
      const z = lineZ[line];
      const drift = between(-2.5, 2.5);
      return way < 0 ? [[GROUND.minX, z + drift], [FARM.minX - 20, z + drift * 0.4]] : [[FARM.maxX + 20, z + drift * 0.4], [GROUND.maxX, z + drift]];
    });
  layRoads("v", COLUMNS - 1, ROWS, (line, r) => node[`${line},${r}`],
    (line, r) => [lineX[line] + between(-0.7, 0.7), halfway(cellZ[r])],
    (line, way) => {
      const x = lineX[line];
      const drift = between(-6, 6);
      return way < 0 ? [[x + drift, GROUND.minZ], [x + drift * 0.4, FARM.minZ - 20]] : [[x + drift * 0.4, FARM.maxZ + 20], [x + drift, GROUND.maxZ]];
    });
  plan.paths.push(...roads);
  const roadLines = roads.map((road) => ({ ...road, curve: curve(road.points, 8) }));

  // A bridge wherever a road meets the stream.
  for (const road of roadLines) {
    for (let i = 0; i < road.curve.length - 1; i += 1) {
      for (let k = 0; k < stream.line.length - 1; k += 1) {
        const at = crossing(road.curve[i], road.curve[i + 1], stream.line[k], stream.line[k + 1]);
        if (!at) continue;
        const [a, b] = [road.curve[i], road.curve[i + 1]];
        plan.bridges.push({ x: at[0], z: at[1], turn: Math.atan2(b[0] - a[0], b[1] - a[1]) });
      }
    }
  }

  const patch = (kind, x, z, rx, rz) => plan.patches.push({ kind, x, z, rx, rz });
  const clear = (minX, minZ, maxX, maxZ) => plan.keepClear.push({ minX, minZ, maxX, maxZ });
  const spur = (width, ...points) => plan.paths.push({ kind: "spur", width, points });
  const addPlot = (x, z, crop) => {
    plan.plots.push({ x, z, crop });
    clear(x - 3.5, z - 3.5, x + 3.5, z + 3.5);
  };
  const cropBag = [];
  const nextCrop = (from = ["wheat", "wheat", "corn", "corn", "carrot", "cabbage", "strawberry", "sunflower", "pumpkin"]) => {
    if (!cropBag.length) cropBag.push(...shuffle(from));
    return cropBag.pop();
  };

  const areas = {
    house({ minX, minZ, maxX, maxZ }, c, r) {
      // The market stall stands beside the garden, at the road.
      const spare = maxX - minX - 25;
      const stallRight = random() < 0.5;
      const x = stallRight ? minX + 9.6 + random() * spare * 0.5 : maxX - 8.6 - random() * spare * 0.5;
      const z = maxZ - 8.6 - random() * Math.min(3, maxZ - minZ - 17.5);
      plan.house = { x, z, roadZ: lineZ[r] };
      plan.stall = { x: stallRight ? maxX - 3.4 : minX + 3.4, z: maxZ - 1.7 };
      clear(x - 9.6, z - 6.6, x + 8.6, z + 8.2);
      clear(plan.stall.x - 3.4, plan.stall.z - 1.6, plan.stall.x + 3.4, maxZ + 1);
      patch("dirt", plan.stall.x, plan.stall.z + 1.4, 3.6, 1.9);
      patch("lawn", x - 0.5, z + 0.8, 9, 7);
      spur(1, [x + 1, z + 5.9], [x + 1.1, lineZ[r]]);
    },
    barn({ minX, minZ, maxX, maxZ }, c, r) {
      const x = between(minX + 10.2, maxX - 9.6);
      const z = maxZ - 10.4 - random() * Math.min(2.5, Math.max(0, maxZ - minZ - 16));
      plan.barn = { x, z, tractor: random() < 0.75 ? 1 : 0 };
      clear(x - 10.4, z - 5.6, x + 9.8, maxZ);
      patch("dirt", x, z + 8, 6.2, 2.7);
      spur(1.6, [x, z + 7], [x + 0.3, lineZ[r]]);
    },
    mill({ minX, minZ, maxX, maxZ }, c, r) {
      const right = random() < 0.5;
      const x = right ? maxX - 4.4 : minX + 4.4;
      const z = maxZ - 5.6;
      plan.mill = { x, z };
      clear(x - 3.6, z - 3.6, x + 4, z + 4);
      patch("dirt", x + 1.5, z + 1.9, 3.4, 2.4);
      spur(1.1, [x + 1.7, z + 2.2], [x + 1.5, lineZ[r]]);
      const first = right ? maxX - 9.2 - 11.1 : minX + 9.2 + 3.7;
      const rows = maxZ - minZ > 15.4 ? 2 : 1;
      for (let i = 0; i < 2; i += 1) {
        for (let k = 0; k < rows; k += 1) {
          if (k && random() < 0.35) continue;
          addPlot(first + i * 7.4, minZ + 3.7 + k * 7.4, random() < 0.75 ? "wheat" : nextCrop());
        }
      }
    },
    crops({ minX, minZ, maxX, maxZ }) {
      const across = Math.min(3, Math.floor((maxX - minX + 0.4) / 7.4));
      const deep = Math.min(3, Math.floor((maxZ - minZ + 0.4) / 7.4));
      const x0 = between(minX, maxX - across * 7.4 + 0.4) + 3.5;
      const z0 = between(minZ, maxZ - deep * 7.4 + 0.4) + 3.5;
      const skip = random() < 0.4 ? Math.floor(random() * across * deep) : -1;
      for (let i = 0; i < across * deep; i += 1) {
        if (i !== skip) addPlot(x0 + (i % across) * 7.4, z0 + Math.floor(i / across) * 7.4, nextCrop());
      }
      plan.scarecrows ??= [];
      plan.scarecrows.push([x0 + 3.7 + Math.floor(random() * (across - 1)) * 7.4, z0 + 3.7]);
    },
    orchard({ minX, minZ, maxX, maxZ }) {
      const across = Math.min(4, Math.floor((maxX - minX - 4) / 5.4) + 1);
      const deep = Math.min(4, Math.floor((maxZ - minZ - 4) / 5.6) + 1);
      const x0 = (minX + maxX) / 2 - ((across - 1) * 5.4) / 2;
      const z0 = (minZ + maxZ) / 2 - ((deep - 1) * 5.6) / 2;
      const rows = [];
      const order = shuffle(["apple", "orange", "lemon", "cherry"]);
      for (let k = 0; k < deep; k += 1) {
        rows.push({ fruit: order[k], trees: Array.from({ length: across }, (_, i) => [x0 + i * 5.4 + between(-0.4, 0.4), z0 + k * 5.6 + between(-0.4, 0.4)]) });
      }
      const area = { minX: x0 - 2.6, minZ: z0 - 2.6, maxX: x0 + (across - 1) * 5.4 + 2.6, maxZ: z0 + (deep - 1) * 5.6 + 2.6 };
      plan.orchards.push({ ...area, rows, crates: [[x0 + 2.7, z0 + 2.8], [x0 + 2.7 + 5.4, z0 + 2.8]] });
    },
    meadow({ minX, minZ, maxX, maxZ }) {
      const flip = random() < 0.5;
      const beesX = flip ? maxX - 5.2 : minX + 5.2;
      const otherX = flip ? minX + 4.4 : maxX - 4.4;
      const parts = shuffle(["pumpkins", "picnic", "laundry", "well"]);
      const meadow = {
        bees: { x: beesX, z: minZ + 1.6 },
        flowers: { minX: beesX - 4.6, maxX: beesX + 4.6, minZ: minZ + 3.8, maxZ: minZ + 8.2 },
        [parts[0]]: [otherX, minZ + 3],
        [parts[1]]: [otherX, maxZ - 3],
      };
      plan.meadows.push(meadow);
      clear(beesX - 5, minZ, beesX + 5, minZ + 8.6);
      clear(otherX - 4.2, minZ, otherX + 4.2, minZ + 6);
      clear(otherX - 4.2, maxZ - 6, otherX + 4.2, maxZ);
    },
    grove(area) {
      plan.groves.push(area);
    },
    pond() {},
  };

  const buildPen = (type, area, c, r) => {
    const most = { cows: [23, 17], pigs: [16, 13.5], sheep: [21, 16], goats: [22, 16], horses: [22, 18], chickens: [17.5, 17.5] }[type];
    const least = SIZES[type];
    const w = Math.min(area.maxX - area.minX, between(least[0], most[0]));
    const d = Math.min(area.maxZ - area.minZ, between(least[1], most[1]));
    const minX = between(area.minX, area.maxX - w);
    const minZ = between(area.minZ, area.maxZ - d);
    const pen = { type, minX, minZ, maxX: minX + w, maxZ: minZ + d, avoid: [] };

    // The gate opens towards a road, and a small path joins the two.
    const [side] = pick(sidesOf(c, r).filter(([, key]) => edges.has(key)));
    const alongX = side === "north" || side === "south";
    const length = alongX ? w : d;
    const at = between(0.36, 0.64);
    const half = 1.35 / length;
    // Fences run clockwise from the north-west corner.
    const turned = side === "south" || side === "west";
    pen.gate = [side, (turned ? 1 - at : at) - half, (turned ? 1 - at : at) + half];
    const gx = minX + w * at;
    const gz = minZ + d * at;
    if (side === "north") spur(0.9, [gx, pen.minZ - 0.1], [gx, lineZ[r - 1]]);
    if (side === "south") spur(0.9, [gx, pen.maxZ + 0.1], [gx, lineZ[r]]);
    if (side === "west") spur(0.9, [pen.minX - 0.1, gz], [lineX[c - 1], gz]);
    if (side === "east") spur(0.9, [pen.maxX + 0.1, gz], [lineX[c], gz]);

    const { maxX, maxZ } = pen;
    if (type === "chickens") {
      pen.coop = { x: (minX + maxX) / 2, z: minZ + 6.6 };
      pen.avoid.push([pen.coop.x, pen.coop.z, 2.6], [pen.coop.x + 3.4, pen.coop.z, 1.6], [pen.coop.x, pen.coop.z + 3, 0.9]);
      patch("dirt", pen.coop.x, pen.coop.z + 4, 3.4, 2.6);
    } else {
      const flip = random() < 0.5;
      pen.trough = { x: flip ? minX + 2.8 : maxX - 2.8, z: minZ + 1.5, food: type === "pigs" };
      pen.avoid.push([pen.trough.x, pen.trough.z, 1.5]);
      patch("soil", pen.trough.x, pen.trough.z + 1.1, 1.8, 1.2);
      if (type !== "pigs" && type !== "goats") {
        pen.hay = { x: flip ? maxX - 2 : minX + 2, z: maxZ - 1.9 };
        pen.avoid.push([pen.hay.x, pen.hay.z, 1.4]);
      }
      if (type === "pigs") {
        pen.mud = { x: (minX + maxX) / 2 + between(-1, 1), z: (minZ + maxZ) / 2 + 1.2 };
        patch("soil", pen.mud.x, pen.mud.z, 3.3, 2.6);
      }
      if (type === "goats") {
        pen.stumps = { x: (minX + maxX) / 2 + between(-2, 2), z: minZ + 3.6 };
        if (Math.abs(pen.stumps.x - pen.trough.x) < 4.6) pen.stumps.x = pen.trough.x + (flip ? 4.6 : -4.6);
        pen.avoid.push([pen.stumps.x, pen.stumps.z, 2.6]);
        patch("dirt", pen.stumps.x, pen.stumps.z, 3, 1.7);
      }
    }
    patch("pen", (minX + maxX) / 2, (minZ + maxZ) / 2, w / 2, d / 2);
    plan.pens.push(pen);
  };

  grid.forEach((row, r) => row.forEach((type, c) => {
    const area = { minX: cellX[c][0], maxX: cellX[c][1], minZ: cellZ[r][0], maxZ: cellZ[r][1] };
    if (crossed(c, r)) {
      if (strip === "north") area.minZ += STREAM_STRIP;
      else area.maxZ -= STREAM_STRIP;
    }
    if (PENS.has(type)) buildPen(type, area, c, r);
    else areas[type](area, c, r);
  }));

  // Jetty on the far shore, where the viewer can see it, with a boat beside it.
  const jettyX = pond.x - flow * pond.rx * 0.35;
  let jettyZ = pond.z;
  while (queries.pondDistance(jettyX, jettyZ) < 0.5) jettyZ -= 0.1;
  plan.jetty = { x: jettyX, z: jettyZ };
  const boat = { x: jettyX + 2.6 * flow, z: jettyZ + 2.4, turn: between(0.7, 1.4) };
  while (queries.pondDistance(boat.x, boat.z) > -1.9 && boat.z < pond.z) boat.z += 0.1;
  plan.boat = boat;
  plan.lilies = [];
  for (let i = 0; i < 400 && plan.lilies.length < 5; i += 1) {
    const x = pond.x + between(-1, 1) * pond.rx;
    const z = pond.z + between(-1, 1) * pond.rz;
    const d = queries.pondDistance(x, z);
    if (d > -1.7 || d < -3 || queries.shoreDistance(x, z) > -1.7) continue;
    if (Math.hypot(x - plan.boat.x, z - plan.boat.z) < 3.4 || Math.abs(x - jettyX) < 2) continue;
    if (plan.lilies.every(([lx, lz]) => Math.hypot(lx - x, lz - z) > 3.4)) plan.lilies.push([x, z]);
  }

  // The name sign spans a road that runs towards the viewer, close to home.
  let sign = null;
  for (const road of roadLines) {
    if (road.kind !== "v") continue;
    for (let i = 1; i < road.curve.length - 1; i += 1) {
      const [x, z] = road.curve[i];
      if (!inside(FARM, x, z, -4)) continue;
      const others = plan.paths.filter((path) => path.points !== road.points);
      if (others.some((path) => lineDistance(curve(path.points, 4), x, z) < 5.4) || queries.shoreDistance(x, z) < 4.5) continue;
      const away = Math.hypot(x - plan.house.x, z - (plan.house.z + 12));
      if (!sign || away < sign.away) {
        const [a, b] = [road.curve[i - 1], road.curve[i + 1]];
        sign = { x, z, away, turn: Math.atan2(b[0] - a[0], b[1] - a[1]) };
      }
    }
  }
  plan.sign = sign;

  for (const [x, z] of Object.values(node)) {
    const at = [x - 2.5, z - 2.5];
    const touching = plan.paths.some((path) => path.kind !== "spur" && lineDistance(path.points, x, z) < 1);
    if (touching && queries.pathDistance(...at) > 0.35 && queries.shoreDistance(...at) > 1 && plan.lamps.length < 9) plan.lamps.push(at);
  }

  // Trees on open ground, but not where they would hide a building.
  const views = [[plan.house, 9], [plan.barn, 10], [plan.mill, 6], [plan.stall, 5], ...plan.pens.filter((pen) => pen.coop).map((pen) => [pen.coop, 6])];
  const hides = (x, z) => views.some(([place, reach]) => {
    const dx = x - place.x;
    const dz = z - place.z;
    const towards = (dx + dz) * Math.SQRT1_2;
    const aside = Math.abs(dx - dz) * Math.SQRT1_2;
    return towards > 0 && towards < reach + 5 && aside < 5.5;
  });
  const penned = (x, z, margin) => plan.pens.some((pen) => inside(pen, x, z, margin)) || plan.orchards.some((area) => inside(area, x, z, margin));
  plan.trees = [];
  const plant = (count, area, gap) => {
    for (let i = 0; i < count; i += 1) {
      const x = between(area.minX, area.maxX);
      const z = between(area.minZ, area.maxZ);
      if (!queries.isFree(x, z, 1.9) || penned(x, z, 2.3) || hides(x, z)) continue;
      if (plan.sign && Math.hypot(x - plan.sign.x, z - plan.sign.z) < 5) continue;
      if (plan.trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < gap)) continue;
      plan.trees.push([x, z, between(0.8, 1.25)]);
    }
  };
  for (const area of plan.groves) plant(16, area, 4.6);
  plant(170, FARM, 6.5);

  // Open on the house, with the barn in view when it is close by.
  const near = Math.hypot(plan.barn.x - plan.house.x, plan.barn.z - plan.house.z) < 34;
  plan.start = near
    ? { x: (plan.house.x + plan.barn.x) / 2 + 2, z: (plan.house.z + plan.barn.z) / 2 + 11 }
    : { x: plan.house.x + 3, z: plan.house.z + 10 };
  plan.start.x = Math.min(FARM.maxX - 12, Math.max(FARM.minX + 12, plan.start.x));
  plan.start.z = Math.min(FARM.maxZ - 12, Math.max(FARM.minZ + 12, plan.start.z));
  return plan;
}

// Questions about a planned farm: how far from a path, from the shore, and
// whether a spot is free.
export function createQueries(plan) {
  const { pond, stream, water } = plan;
  let lines = null;

  const pathDistance = (x, z) => {
    if (lines?.length !== plan.paths.length) {
      lines = plan.paths.map((path) => {
        const line = curve(path.points, 6);
        const xs = line.map((p) => p[0]);
        const zs = line.map((p) => p[1]);
        return { width: path.width, line, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
      });
    }
    let best = 12;
    for (const path of lines) {
      if (inside(path, x, z, best + path.width)) best = Math.min(best, lineDistance(path.line, x, z) - path.width);
    }
    return best;
  };

  const pondDistance = (x, z) => {
    const dx = (x - pond.x) / pond.rx;
    const dz = (z - pond.z) / pond.rz;
    const angle = Math.atan2(dz, dx);
    const [a, b, c] = pond.waves;
    const radius = 1 + 0.06 * Math.sin(angle * 2 + a) + 0.06 * Math.sin(angle * 3 + b) + 0.035 * Math.sin(angle * 5 + c);
    return (Math.hypot(dx, dz) - radius) * Math.min(pond.rx, pond.rz);
  };

  // Negative in the water, positive on land.
  const shoreDistance = (x, z) => {
    if (!inside(water, x, z, 12)) return 12;
    const inPond = pondDistance(x, z);
    const wave = 0.3 * Math.sin(x * 0.7) + 0.2 * Math.sin(x * 0.31 + z);
    const inStream = lineDistance(stream.line, x, z) - stream.width - wave;
    const k = 1.6;
    const h = Math.max(k - Math.abs(inPond - inStream), 0) / k;
    return Math.min(inPond, inStream) - (h * h * k) / 4;
  };

  const isFree = (x, z, margin = 0.4) => (
    !plan.keepClear.some((area) => inside(area, x, z, margin)) &&
    pathDistance(x, z) > margin &&
    shoreDistance(x, z) > margin + 0.4
  );
  return { pathDistance, pondDistance, shoreDistance, isFree };
}
