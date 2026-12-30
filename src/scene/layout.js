// Where everything on the farm is. Other scene files read positions from here
// so that paths, fences, plants and animals stay clear of each other.
import { smoothstep } from "./geometry.js";

export const GROUND = { minX: -112, maxX: 104, minZ: -108, maxZ: 96 };
export const FARM = { minX: -54, maxX: 56, minZ: -47, maxZ: 47 };
export const PAN = { minX: -44, maxX: 46, minZ: -36, maxZ: 38 };
export const WATER_LEVEL = -0.3;

export const paths = [
  { width: 1.5, points: [[-112, -9], [-80, -5], [-56, -6], [-40, -5], [-20, -4.6], [0, -5], [14, -4.4], [30, -5.2], [44, -4.6], [60, -8], [104, -14]] },
  { width: 1.25, points: [[1.5, -5], [2, 6], [1, 16], [2.6, 25], [-0.5, 34], [-1, 48], [4, 96]] },
  { width: 1.2, points: [[30, -5], [30.2, 6], [30, 15], [33.4, 23.6], [36, 30], [33, 40], [31, 60]] },
  { width: 1.1, points: [[-27.5, -5], [-28, 6], [-27.4, 17], [-28.5, 26], [-26.5, 38], [-27, 60]] },
  { width: 1.1, points: [[26, -5], [25.4, -16], [27, -27], [36, -32], [41, -36]] },
  { width: 1.0, points: [[-10, -5], [-10, -10.6]] },
  { width: 1.6, points: [[12, -5], [12, -11.5]] },
  { width: 0.9, points: [[-23.5, -5], [-24, -20], [-22, -34], [-26, -50]] },
  { width: 0.9, points: [[-28, 18], [-39, 17.4], [-55, 19], [-112, 22]] },
];

export const pond = { x: 17, z: 28, rx: 10, rz: 7.6 };
export const stream = {
  width: 1.7,
  points: [[22, 28], [28, 26], [34, 23], [43, 20], [55, 19.5], [72, 15], [104, 12]],
};

// Fields of six by six units, one crop each.
export const plots = [
  { x: -21.4, z: 2.6, crop: "wheat" },
  { x: -14, z: 2.6, crop: "corn" },
  { x: -6.6, z: 2.6, crop: "carrot" },
  { x: -21.4, z: 10, crop: "cabbage" },
  { x: -14, z: 10, crop: "wheat" },
  { x: -6.6, z: 10, crop: "strawberry" },
  { x: -21.4, z: 17.4, crop: "corn" },
  { x: -14, z: 17.4, crop: "sunflower" },
  { x: -6.6, z: 17.4, crop: "pumpkin" },
  { x: 33, z: -40, crop: "wheat" },
  { x: 40.4, z: -42.4, crop: "wheat" },
  { x: 47.8, z: -42, crop: "corn" },
  { x: 51, z: -20, crop: "wheat" },
  { x: 51, z: -12.6, crop: "sunflower" },
];

export const pens = {
  cows: { minX: 6, minZ: 0, maxX: 27, maxZ: 15.5 },
  pigs: { minX: 33, minZ: -1.5, maxX: 47, maxZ: 11.5 },
  sheep: { minX: -51, minZ: -1.5, maxX: -31.5, maxZ: 14 },
  chickens: { minX: 29.5, minZ: -26, maxX: 45, maxZ: -9.5 },
  horses: { minX: 39, minZ: 27, maxX: 55, maxZ: 45 },
  goats: { minX: -51, minZ: -32, maxX: -28.5, maxZ: -10.5 },
};

export const house = { x: -11, z: -16.5 };
export const barn = { x: 12, z: -18.5 };

// Areas that random plants must leave free.
export const keepClear = [
  ...plots.map((plot) => ({ minX: plot.x - 3.5, maxX: plot.x + 3.5, minZ: plot.z - 3.5, maxZ: plot.z + 3.5 })),
  { minX: -20.5, maxX: -2.5, minZ: -23, maxZ: -8.6 },
  { minX: 1, maxX: 22.5, minZ: -27, maxZ: -7.5 },
  { minX: 32, maxX: 40, minZ: -21, maxZ: -13 },
  { minX: -25, maxX: -3, minZ: 24, maxZ: 42 },
  { minX: 33.5, maxX: 42, minZ: -39, maxZ: -31 },
  { minX: -4, maxX: 4, minZ: -8.6, maxZ: -1.5 },
  { minX: 36.5, maxX: 43.5, minZ: 4, maxZ: 10.5 },
];

export function inside(area, x, z, margin = 0) {
  return x > area.minX - margin && x < area.maxX + margin && z > area.minZ - margin && z < area.maxZ + margin;
}

export function segmentDistance(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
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

const pathLines = paths.map((path) => ({ width: path.width, line: curve(path.points, 6) }));
const streamLine = curve(stream.points, 8);

function lineDistance(line, x, z) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i += 1) {
    best = Math.min(best, segmentDistance(x, z, line[i], line[i + 1]));
  }
  return best;
}

export function pathDistance(x, z) {
  let best = Infinity;
  for (const { width, line } of pathLines) best = Math.min(best, lineDistance(line, x, z) - width);
  return best;
}

// Distance to the shore: negative in the water, positive on land.
export function shoreDistance(x, z) {
  const dx = (x - pond.x) / pond.rx;
  const dz = (z - pond.z) / pond.rz;
  const angle = Math.atan2(dz, dx);
  const radius = 1 + 0.07 * Math.sin(angle * 3 + 0.6) + 0.045 * Math.sin(angle * 5 + 2);
  const inPond = (Math.hypot(dx, dz) - radius) * Math.min(pond.rx, pond.rz);
  if (inPond > 40 && x < 0) return inPond;
  const wave = 0.3 * Math.sin(x * 0.7) + 0.2 * Math.sin(x * 0.31 + z);
  const inStream = x > pond.x ? lineDistance(streamLine, x, z) - stream.width - wave : Infinity;
  const k = 1.6;
  const h = Math.max(k - Math.abs(inPond - inStream), 0) / k;
  return Math.min(inPond, inStream) - (h * h * k) / 4;
}

export function groundHeight(x, z) {
  const outside = Math.max(FARM.minX - 5 - x, FARM.minZ - 5 - z, 0);
  const hills = outside > 0 ? smoothstep(0, 40, outside) * 7 + Math.sin(x * 0.12) * Math.cos(z * 0.1) * smoothstep(0, 20, outside) : 0;
  const shore = x > 0 && z > 5 ? shoreDistance(x, z) : 10;
  return hills + (shore < 1 ? -1.1 * smoothstep(0.7, -1.6, shore) : 0);
}

export function isFree(x, z, margin = 0.4) {
  return (
    !keepClear.some((area) => inside(area, x, z, margin)) &&
    pathDistance(x, z) > margin &&
    shoreDistance(x, z) > margin + 0.4
  );
}
