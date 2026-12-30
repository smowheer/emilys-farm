import * as THREE from "three";
import { Batch, Pen, between, pick, random } from "./geometry.js";
import { barn, house, pens } from "./layout.js";
import { bush, flower, pumpkin } from "./plants.js";

const WHITE = ["#e9dfcb", "#fffaf0"];
const WOOD = ["#8a5a33", "#b9824e"];
const DARK_WOOD = ["#5f3c22", "#865a36"];
const STONE = ["#9b958a", "#cbc4b4"];

// The right half of a roof outline is a list of [x, y] points from the ridge
// down to the eaves. The left half mirrors it.
function heightUnder(outline, x) {
  const at = Math.abs(x);
  for (let i = 0; i < outline.length - 1; i += 1) {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[i + 1];
    if (at <= bx) return ay + ((by - ay) * (at - ax)) / (bx - ax);
  }
  return outline.at(-1)[1];
}

function shingles(pen, outline, depth, colors, { overhang = 0.45, tile = 0.62, row = 0.62 } = {}) {
  const long = depth + overhang * 2;
  for (const side of [1, -1]) {
    for (let i = 0; i < outline.length - 1; i += 1) {
      const [ax, ay] = outline[i];
      let [bx, by] = outline[i + 1];
      const angle = Math.atan2(by - ay, bx - ax);
      if (i === outline.length - 2) {
        bx += Math.cos(angle) * overhang;
        by += Math.sin(angle) * overhang;
      }
      const length = Math.hypot(bx - ax, by - ay);
      const tilt = [0, 0, side * angle];
      const up = 0.08;
      pen.box(length, 0.14, long, colors[0], [side * (ax + bx) / 2, (ay + by) / 2 + up, 0], tilt, { bevel: 0, jitter: 0 });
      const rows = Math.max(1, Math.round(length / row));
      const tiles = Math.round(long / tile);
      for (let r = 0; r < rows; r += 1) {
        const t = (r + 0.5) / rows;
        for (let k = 0; k < tiles; k += 1) {
          const shift = r % 2 ? 0.12 : -0.12;
          pen.box(
            (length / rows) * 1.12, 0.1, (long / tiles) * 0.94, pick(colors),
            [side * (ax + (bx - ax) * t), ay + (by - ay) * t + up + 0.12, -long / 2 + ((k + 0.5) * long) / tiles + shift],
            [0, 0, side * (angle + 0.07)],
            { bevel: 0, jitter: 0.09 },
          );
        }
      }
    }
  }
  const [, top] = outline[0];
  pen.box(0.42, 0.2, long + 0.2, colors[0], [0, top + 0.26, 0]);
}

// White boards that follow the gable edge.
function gableTrim(pen, outline, z, color = WHITE) {
  for (const side of [1, -1]) {
    for (let i = 0; i < outline.length - 1; i += 1) {
      const [ax, ay] = outline[i];
      const [bx, by] = outline[i + 1];
      pen.box(Math.hypot(bx - ax, by - ay) + 0.12, 0.3, 0.16, color, [side * (ax + bx) / 2, (ay + by) / 2 - 0.1, z], [0, 0, side * Math.atan2(by - ay, bx - ax)]);
    }
  }
}

function shell(pen, outline, depth, color) {
  const right = outline.map(([x, y]) => [x, y]);
  const w = outline.at(-1)[0];
  const points = [[-w, 0], [w, 0], ...right.slice().reverse(), ...right.slice(1).map(([x, y]) => [-x, y])];
  pen.prism(points, depth, color, [0, 0, 0], [0, 0, 0], { jitter: 0 });
}

function windowBox(pen, x, y, z, { w = 0.95, h = 1.05, turn = 0, shutter = null, blooms = null } = {}) {
  const at = pen.at(x, y, z, turn);
  at.box(w + 0.26, h + 0.26, 0.14, WHITE);
  at.box(w, h, 0.06, ["#5fb3d6", "#c9f0fb"], [0, 0, 0.07], [0, 0, 0], { bevel: 0 });
  at.box(0.08, h, 0.08, WHITE, [0, 0, 0.09]);
  at.box(w, 0.08, 0.08, WHITE, [0, 0.05, 0.09]);
  if (shutter) {
    for (const side of [1, -1]) {
      at.box(0.4, h + 0.2, 0.1, shutter, [side * (w / 2 + 0.36), 0, 0.03]);
      for (let i = 0; i < 4; i += 1) at.box(0.28, 0.06, 0.05, shutter, [side * (w / 2 + 0.36), -h * 0.36 + i * h * 0.24, 0.1]);
    }
  }
  if (blooms) {
    at.box(w + 0.4, 0.26, 0.34, WOOD, [0, -h / 2 - 0.2, 0.22]);
    for (let i = 0; i < 6; i += 1) {
      flower(at, blooms[i % blooms.length], { x: -w / 2 + (i * w) / 5, z: 0.24, y: -h / 2 - 0.08, h: 0.2, size: 0.15 });
    }
  }
}

function farmhouse(pen) {
  const w = 3.5;
  const depth = 6.2;
  const outline = [[0, 6.3], [w, 3.7]];
  pen.box(w * 2 + 0.3, 0.6, depth + 0.3, STONE, [0, 0.25, 0]);
  shell(pen, outline, depth, "#f0d9a0");
  const board = 0.36;
  for (let y = 0.7; y < 6.1; y += board) {
    const half = y < 3.7 ? w : (w * (6.3 - y)) / 2.6;
    for (const side of [1, -1]) {
      pen.box(half * 2, board * 0.94, 0.12, ["#f3d998", "#ffedbd"], [0, y, side * (depth / 2 + 0.03)], [side * -0.1, 0, 0], { bevel: 0, jitter: 0.03 });
      if (y < 3.7) pen.box(0.12, board * 0.94, depth, ["#f3d998", "#ffedbd"], [side * (w + 0.03), y, 0], [0, 0, side * 0.1], { bevel: 0, jitter: 0.03 });
    }
  }
  for (const x of [w, -w]) for (const z of [depth / 2, -depth / 2]) pen.box(0.3, 3.6, 0.3, WHITE, [x, 1.9, z]);
  shingles(pen, outline, depth, ["#b5452f", "#cf5a3a", "#d96d48", "#c24f35"]);
  gableTrim(pen, outline, depth / 2 + 0.45);

  // Porch across the front.
  const front = depth / 2;
  pen.box(6.6, 0.4, 2, WOOD, [0, 0.3, front + 1]);
  for (let i = 0; i < 9; i += 1) pen.box(0.7, 0.08, 2.06, ["#b07a48", "#c99560"], [-2.94 + i * 0.735, 0.54, front + 1]);
  pen.box(1.8, 0.24, 0.5, STONE, [0, 0.14, front + 2.2]);
  for (const x of [-3.1, -1.15, 1.15, 3.1]) {
    pen.box(0.2, 2.3, 0.2, WHITE, [x, 1.65, front + 1.85]);
    for (const side of [1, -1]) pen.box(0.5, 0.1, 0.1, WHITE, [x + side * 0.2, 2.6, front + 1.85], [0, 0, side * 0.75]);
  }
  for (const side of [1, -1]) {
    pen.box(1.9, 0.12, 0.14, WHITE, [side * 2.12, 1.25, front + 1.85]);
    for (let i = 0; i < 6; i += 1) pen.box(0.1, 0.62, 0.08, WHITE, [side * (1.4 + i * 0.3), 0.9, front + 1.85]);
  }
  for (let k = 0; k < 11; k += 1) {
    for (let r = 0; r < 4; r += 1) {
      pen.box(0.62, 0.1, 0.66, pick(["#c24f35", "#d96d48", "#cf5a3a"]), [-3.3 + k * 0.66, 3.33 - r * 0.2, front + 0.3 + r * 0.56], [0.32, 0, 0], { bevel: 0, jitter: 0.08 });
    }
  }
  pen.box(7.1, 0.16, 2.5, "#8d3a28", [0, 2.95, front + 1.1], [0.32, 0, 0]);

  // Door, windows and chimney.
  pen.box(1.36, 2.3, 0.14, WHITE, [0, 1.65, front + 0.1]);
  pen.box(1.06, 2.05, 0.12, ["#2c7fa3", "#46a6c8"], [0, 1.58, front + 0.17]);
  pen.box(0.6, 0.6, 0.08, "#c9f0fb", [0, 2.12, front + 0.22]);
  pen.box(0.7, 0.6, 0.06, "#2c7fa3", [0, 1.15, front + 0.22]);
  pen.ball(0.07, 0.07, 0.07, "#ffd34d", [0.38, 1.55, front + 0.28]);
  const teal = ["#2f86a6", "#4fb0cc"];
  windowBox(pen, -2.1, 1.75, front + 0.08, { shutter: teal });
  windowBox(pen, 2.1, 1.75, front + 0.08, { shutter: teal });
  windowBox(pen, 0, 4.65, front + 0.1, { shutter: teal, h: 0.95, blooms: ["#ff5d73", "#ffd23d"] });
  windowBox(pen, w + 0.08, 2.1, 1.5, { turn: Math.PI / 2, shutter: teal, blooms: ["#ff86b6", "#ffffff"] });
  windowBox(pen, w + 0.08, 2.1, -1.5, { turn: Math.PI / 2, shutter: teal, blooms: ["#ffd23d", "#ff5d73"] });
  pen.box(1.1, 3.2, 1.1, ["#a5553f", "#c97a5d"], [1.9, 5.6, -1.3]);
  for (let y = 5.4; y < 7.1; y += 0.32) {
    for (const [x, z] of [[0.56, 0.2], [0.56, -0.28], [0.2, 0.56], [-0.28, 0.56]]) {
      pen.box(x > 0.5 ? 0.06 : 0.4, 0.2, z > 0.5 ? 0.06 : 0.4, "#dd9576", [1.9 + x, y + (z > 0 ? 0 : 0.14), -1.3 + z], [0, 0, 0], { bevel: 0, jitter: 0.12 });
    }
  }
  pen.box(1.4, 0.26, 1.4, STONE, [1.9, 7.2, -1.3]);

  // Rocking bench, flower tubs and a door mat.
  pen.box(1.3, 0.12, 0.5, ["#4f8f7a", "#6fb79c"], [2.1, 0.98, front + 0.55]);
  pen.box(1.3, 0.6, 0.1, ["#4f8f7a", "#6fb79c"], [2.1, 1.35, front + 0.32], [-0.15, 0, 0]);
  for (const x of [1.55, 2.65]) pen.box(0.1, 0.45, 0.45, "#3f7765", [x, 0.75, front + 0.55]);
  pen.box(1.1, 0.05, 0.6, "#c9583f", [0, 0.61, front + 0.65]);
  for (const x of [-1.5, 1.5]) tub(pen.at(x, 0, front + 2.45), pick([["#ff86b6", "#ffffff"], ["#ffd23d", "#ff7a4d"]]));
}

function tub(pen, colors) {
  pen.lathe([[0.3, 0], [0.42, 0.5], [0.46, 0.5], [0.46, 0.6], [0.34, 0.6], [0, 0.55]], ["#b0653f", "#d98a5c"], [0, 0, 0], [0, 0, 0], { segments: 9 });
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.4;
    flower(pen, colors[i % colors.length], { x: Math.cos(a) * 0.28, z: Math.sin(a) * 0.28, y: 0.5, h: 0.28 + random() * 0.15, size: 0.15 });
  }
}

function bigBarn(pen) {
  const w = 4.4;
  const depth = 8.4;
  const outline = [[0, 8.2], [2.5, 7], [w, 4.2]];
  pen.box(w * 2 + 0.3, 0.6, depth + 0.3, STONE, [0, 0.2, 0]);
  shell(pen, outline, depth, "#a82c20");
  const plank = 0.44;
  const red = ["#b02a1f", "#dc4a34"];
  for (let x = -w + plank / 2; x < w; x += plank) {
    const h = Math.min(heightUnder(outline, x - plank / 2), heightUnder(outline, x + plank / 2)) - 0.45;
    for (const side of [1, -1]) pen.box(plank * 0.93, h, 0.14, red, [x, 0.45 + h / 2, side * (depth / 2 + 0.03)], [0, 0, 0], { bevel: 0, jitter: 0.07 });
  }
  for (let z = -depth / 2 + plank / 2; z < depth / 2; z += plank) {
    for (const side of [1, -1]) pen.box(0.14, 3.7, plank * 0.93, red, [side * (w + 0.03), 2.3, z], [0, 0, 0], { bevel: 0, jitter: 0.07 });
  }
  for (const x of [w, -w]) for (const z of [depth / 2, -depth / 2]) pen.box(0.36, 4.1, 0.36, WHITE, [x, 2.2, z]);
  shingles(pen, outline, depth, ["#51687a", "#5f7a8d", "#6d8a9d", "#58717f"], { overhang: 0.55, tile: 0.7, row: 0.68 });
  const front = depth / 2;
  gableTrim(pen, outline, front + 0.55);
  pen.box(w * 2, 0.24, 0.12, WHITE, [0, 4.15, front + 0.12]);

  // Double doors with white crosses, one of them standing open.
  pen.box(3.9, 3.5, 0.1, "#3b2118", [0, 1.95, front + 0.08]);
  const door = (at) => {
    for (let i = 0; i < 4; i += 1) at.box(0.44, 3.2, 0.12, ["#a32a1e", "#c93f2c"], [-0.68 + i * 0.45, 0, 0], [0, 0, 0], { bevel: 0.02 });
    for (const y of [-1.5, 0, 1.5]) at.box(1.84, 0.2, 0.08, WHITE, [0, y, 0.09]);
    for (const x of [-0.84, 0.84]) at.box(0.18, 3.2, 0.08, WHITE, [x, 0, 0.09]);
    for (const [y, tilt] of [[0.75, 0.72], [0.75, -0.72], [-0.75, 0.72], [-0.75, -0.72]]) at.box(2, 0.15, 0.06, WHITE, [0, y, 0.09], [0, 0, tilt]);
  };
  door(pen.at(-0.95, 1.9, front + 0.2));
  door(pen.at(2.5, 1.9, front + 0.75, -0.9));
  for (const side of [1, -1]) pen.box(0.22, 3.6, 0.16, WHITE, [side * 2, 2, front + 0.14]);
  pen.box(4.2, 0.24, 0.18, WHITE, [0, 3.8, front + 0.16]);
  hayHeap(pen.at(1, 0.3, front + 0.35), 0.7);

  // Hay loft with a hoist.
  pen.box(1.9, 1.8, 0.14, WHITE, [0, 5.75, front + 0.1]);
  pen.box(1.5, 1.45, 0.1, "#3b2118", [0, 5.72, front + 0.15]);
  hayHeap(pen.at(0, 5.05, front + 0.2), 0.55);
  pen.box(0.2, 0.2, 1.7, DARK_WOOD, [0, 7.3, front + 0.9]);
  pen.bar([0, 7.2, front + 1.5], [0, 6.2, front + 1.5], 0.03, "#d9bc83");
  pen.lathe([[0.12, 0], [0.18, 0.12], [0.12, 0.24]], "#5a5f66", [0, 6, front + 1.5]);
  windowBox(pen, 3.25, 5.05, front + 0.06, { w: 0.55, h: 0.6 });
  windowBox(pen, -3.25, 5.05, front + 0.06, { w: 0.55, h: 0.6 });
  windowBox(pen, w + 0.1, 2.6, 2.3, { turn: Math.PI / 2 });
  windowBox(pen, w + 0.1, 2.6, -0.2, { turn: Math.PI / 2 });
  windowBox(pen, w + 0.1, 2.6, -2.7, { turn: Math.PI / 2 });

  // Little tower on the ridge.
  pen.box(1.4, 1.2, 1.4, WHITE, [0, 8.75, 0]);
  for (const [x, z, turn] of [[0.72, 0, Math.PI / 2], [0, 0.72, 0]]) {
    for (let i = 0; i < 4; i += 1) pen.at(x, 8.5 + i * 0.2, z, turn).box(0.9, 0.1, 0.08, "#8fa3ad", [0, 0, 0], [0.4, 0, 0]);
  }
  pen.lathe([[1.25, 0], [0, 1.1]], ["#51687a", "#6d8a9d"], [0, 9.35, 0], [0, Math.PI / 4, 0], { segments: 4 });

  // Silo.
  const silo = pen.at(-6.4, 0, -1.6);
  silo.lathe([[1.75, 0], [1.75, 7.2]], ["#c9cdc9", "#f2f1e8"], [0, 0, 0], [0, 0, 0], { segments: 18 });
  for (let y = 0.5; y < 7.2; y += 0.95) silo.lathe([[1.75, 0], [1.82, 0.05], [1.82, 0.17], [1.75, 0.22]], "#8f9da3", [0, y, 0], [0, 0, 0], { segments: 18 });
  silo.lathe([[1.95, 0], [1.9, 0.15], [1.55, 0.95], [0.9, 1.5], [0, 1.75]], ["#c23a28", "#e8664a"], [0, 7.15, 0], [0, 0, 0], { segments: 18, smooth: true });
  silo.ball(0.16, 0.2, 0.16, "#ffd34d", [0, 9, 0]);
  for (const x of [-0.25, 0.25]) silo.box(0.07, 7, 0.07, "#7d8a90", [x, 3.6, 1.85]);
  for (let y = 0.5; y < 7; y += 0.5) silo.box(0.5, 0.06, 0.06, "#7d8a90", [0, y, 1.86]);
}

function hayHeap(pen, size) {
  const shades = ["#c98f2c", "#ffe183"];
  for (const [x, y, z, r] of [[0, 0.28, 0, 0.85], [0.62, 0.12, 0.2, 0.6], [-0.62, 0.1, 0.15, 0.62], [0.1, 0.1, 0.6, 0.6], [-0.1, 0.1, -0.5, 0.6]]) {
    pen.lump(r * size, r * 0.62 * size, r * size, shades, [x * size, y * size, z * size], { amount: 0.1, detail: 1 });
  }
  for (let i = 0; i < 80; i += 1) {
    const a = random() * 6.3;
    const up = random();
    const r = (1.15 - up * 0.95) * size;
    pen.box(0.05, 0.035, between(0.35, 0.6) * size, pick(["#f2c956", "#d9a23a", "#fff0a8", "#c98f2c"]),
      [Math.sin(a) * r, (0.08 + up * 0.7) * size, Math.cos(a) * r], [between(0.3, 1.1), a + between(-0.7, 0.7), 0], { bevel: 0, ground: false });
  }
}

export function hayBale(pen, round = false) {
  if (round) {
    pen.lathe([[0.7, 0], [0.8, 0.08], [0.8, 1.12], [0.7, 1.2], [0, 1.2]], ["#d8a63c", "#f6d168"], [0, 0.8, 0.6], [-Math.PI / 2, 0, 0], { segments: 16 });
    pen.lathe([[0.7, 0], [0, 0.01]], ["#c79332", "#ffe38a"], [0, 0.8, 0.61], [Math.PI / 2, 0, 0], { segments: 16 });
    for (const r of [0.55, 0.38, 0.2]) pen.lathe([[r, 0], [r - 0.07, 0.03], [r - 0.1, 0]], "#c4902f", [0, 0.8, 0.6], [Math.PI / 2, 0, 0], { segments: 14 });
    for (const z of [0.25, -0.3]) pen.lathe([[0.815, 0], [0.815, 0.07]], "#a8432f", [0, 0.8, z], [-Math.PI / 2, 0, 0], { segments: 16 });
    return;
  }
  pen.box(1.3, 0.7, 0.75, ["#d6a339", "#f8d66e"], [0, 0.35, 0], [0, 0, 0], { bevel: 0.1 });
  for (const x of [-0.35, 0.35]) pen.box(0.05, 0.73, 0.78, "#a8432f", [x, 0.35, 0]);
  for (let i = 0; i < 9; i += 1) pen.box(0.4, 0.03, 0.04, "#ffe792", [between(-0.6, 0.6), between(0.15, 0.7), 0.39], [0, 0, between(-0.5, 0.5)], { bevel: 0 });
}

function coop(pen) {
  const outline = [[0, 4.5], [2.3, 2.9]];
  for (const x of [-1.7, 1.7]) for (const z of [-1.2, 1.2]) pen.box(0.28, 1, 0.28, DARK_WOOD, [x, 0.45, z]);
  const body = pen.at(0, 0.8, 0);
  const walls = outline.map(([x, y]) => [x * 0.87, y - 0.8]);
  shell(body, walls, 3.2, "#e2933c");
  for (let x = -1.8; x <= 1.81; x += 0.4) {
    const h = heightUnder(walls, Math.abs(x) + 0.2);
    for (const side of [1, -1]) body.box(0.37, h, 0.1, ["#dd8830", "#fbb75a"], [x, h / 2, side * 1.62], [0, 0, 0], { bevel: 0, jitter: 0.08 });
  }
  for (let z = -1.4; z <= 1.41; z += 0.4) for (const side of [1, -1]) body.box(0.1, 2.05, 0.37, ["#dd8830", "#fbb75a"], [side * 2.02, 1.03, z], [0, 0, 0], { bevel: 0, jitter: 0.08 });
  shingles(pen, outline, 3.2, ["#3f8f8a", "#54aaa2", "#68bdb2"], { overhang: 0.4, tile: 0.5, row: 0.5 });
  gableTrim(pen, outline, 1.95);
  body.lathe([[0.62, 0], [0.62, 0.1], [0, 0.1]], WHITE, [0, 0.72, 1.62], [Math.PI / 2, 0, 0], { segments: 16 });
  body.lathe([[0.48, 0], [0, 0.01]], "#3a2013", [0, 0.72, 1.73], [Math.PI / 2, 0, 0], { segments: 16 });
  const ramp = pen.at(0, 0.5, 2.6, [0.42, 0, 0]);
  ramp.box(0.95, 0.1, 2.3, WOOD);
  for (let i = 0; i < 6; i += 1) ramp.box(0.95, 0.07, 0.1, DARK_WOOD, [0, 0.08, -0.9 + i * 0.36]);
  windowBox(body, 2.08, 1.2, 0, { turn: Math.PI / 2, w: 0.8, h: 0.7 });
  // Nest boxes with eggs.
  for (let i = 0; i < 3; i += 1) {
    const nest = pen.at(3.4, 0, -1 + i * 1.1);
    nest.box(0.95, 0.5, 0.95, WOOD, [0, 0.3, 0]);
    nest.lathe([[0.4, 0], [0.42, 0.14], [0.25, 0.1], [0, 0.02]], ["#d9a53a", "#ffe07a"], [0, 0.52, 0], [0, 0, 0], { smooth: true });
    for (let e = 0; e < 3; e += 1) nest.ball(0.1, 0.13, 0.1, pick(["#fff6e6", "#f3cfa6"]), [Math.cos(e * 2.1) * 0.13, 0.65, Math.sin(e * 2.1) * 0.13]);
  }
}

function windmill(pen) {
  pen.lathe([[2.9, 0], [2.7, 1.5], [2.5, 1.6]], STONE, [0, 0, 0], [0, 0, 0], { segments: 12 });
  for (let i = 0; i < 40; i += 1) {
    const a = random() * 6.3;
    const y = between(0.2, 1.35);
    pen.at(Math.sin(a) * (2.86 - y * 0.13), y, Math.cos(a) * (2.86 - y * 0.13), a).box(between(0.4, 0.7), 0.28, 0.12, pick(["#aaa294", "#d8d0be", "#bdb5a5"]));
  }
  pen.lathe([[2.45, 0], [1.55, 7]], ["#efe2c4", "#fffaf0"], [0, 1.6, 0], [0, 0, 0], { segments: 12 });
  for (const y of [2.6, 5.2]) {
    const r = 2.45 - (y / 7) * 0.9 + 0.05;
    pen.lathe([[r, 0], [r - 0.04, 0.3]], "#c65a3b", [0, y + 1.6, 0], [0, 0, 0], { segments: 12 });
  }
  pen.lathe([[2.1, 0], [2, 0.2], [1.1, 1.3], [0, 2.1]], ["#a93f2b", "#de6a47"], [0, 8.5, 0], [0, 0, 0], { segments: 12, smooth: true });
  pen.ball(0.17, 0.25, 0.17, "#ffd34d", [0, 10.7, 0]);
  pen.lathe([[2.7, 0], [2.9, 0.18], [0, 0.2]], WOOD, [0, 3.5, 0], [0, 0, 0], { segments: 12 });
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    pen.box(0.1, 0.7, 0.1, WHITE, [Math.sin(a) * 2.75, 4, Math.cos(a) * 2.75]);
    const b = ((i + 0.5) / 12) * Math.PI * 2;
    pen.at(Math.sin(b) * 2.68, 4.32, Math.cos(b) * 2.68, b).box(1.45, 0.09, 0.09, WHITE);
  }
  const front = pen.at(0, 0, 0, Math.PI / 4);
  front.box(1.3, 2.2, 0.3, WHITE, [0, 1.1, 2.72], [-0.1, 0, 0]);
  front.box(1, 1.95, 0.3, ["#2c7fa3", "#46a6c8"], [0, 1.02, 2.8], [-0.1, 0, 0]);
  windowBox(front, 0, 5.6, 2.12, { w: 0.7, h: 0.8 });
  front.bar([0, 7.7, 1], [0, 7.7, 2.6], 0.2, DARK_WOOD);
}

function stall(pen) {
  for (const x of [-1.7, 1.7]) for (const z of [-0.9, 0.9]) pen.box(0.16, z > 0 ? 2.5 : 3.1, 0.16, WHITE, [x, z > 0 ? 1.25 : 1.55, z]);
  pen.box(3.7, 0.9, 0.9, WOOD, [0, 0.5, 0.65]);
  for (let i = 0; i < 9; i += 1) pen.box(0.37, 0.8, 0.08, pick([["#a26a3c", "#c98f59"], ["#96602f", "#bd834e"]]), [-1.6 + i * 0.4, 0.5, 1.12]);
  pen.box(3.9, 0.12, 1.15, ["#c08a55", "#dcab74"], [0, 1, 0.65]);
  for (let i = 0; i < 8; i += 1) {
    const color = i % 2 ? ["#fff6e6", "#ffffff"] : ["#d8392f", "#f4584a"];
    pen.box(0.52, 0.09, 2.7, color, [-1.82 + i * 0.52, 2.85, 0.15], [0.3, 0, 0], { jitter: 0.02 });
    pen.lathe([[0.26, 0], [0, 0.04]], color[1], [-1.82 + i * 0.52, 2.42, 1.46], [Math.PI / 2, 0, 0], { segments: 10, jitter: 0.02 });
  }
  const goods = ["#ea2e35", "#f58220", "#8fcf4a", "#ffd23d"];
  goods.forEach((color, i) => crate(pen.at(-1.4 + i * 0.93, 1.05, 0.7, 0, 0.72), color));
  crate(pen.at(-2.6, 0, 0.9, 0.3), "#f58220");
  crate(pen.at(2.7, 0, 0.7, -0.2), "#8fcf4a");
  crate(pen.at(2.6, 0, -0.6, 0.1), "#ea2e35");
  pumpkin(pen.at(-2.5, 0, 2));
  pumpkin(pen.at(-1.8, 0, 2.2, 1, 0.75));
}

export function crate(pen, fill) {
  for (const y of [0.13, 0.38]) {
    for (const side of [1, -1]) {
      pen.box(1.05, 0.2, 0.07, ["#b27c46", "#dba868"], [0, y, side * 0.4]);
      pen.box(0.07, 0.2, 0.8, ["#b27c46", "#dba868"], [side * 0.5, y, 0]);
    }
  }
  pen.box(1, 0.3, 0.76, "#5d3b22", [0, 0.17, 0]);
  if (!fill) return;
  for (let i = 0; i < 12; i += 1) pen.ball(0.15, 0.15, 0.15, fill, [-0.36 + (i % 4) * 0.24, between(0.4, 0.52), -0.25 + Math.floor(i / 4) * 0.25], [0, 0, 0], { ground: false, jitter: 0.12 });
}

export function barrel(pen, water = false) {
  pen.lathe([[0.38, 0], [0.5, 0.3], [0.5, 0.75], [0.4, 1.05], [0.33, 1.05], [0.33, 0.95], [0, 0.95]], ["#8a5a33", "#bd8450"], [0, 0, 0], [0, 0, 0], { segments: 11 });
  for (const [y, r] of [[0.2, 0.475], [0.78, 0.5]]) pen.lathe([[r, 0], [r + 0.02, 0.04], [r, 0.12]], "#5a5f66", [0, y, 0], [0, 0, 0], { segments: 11 });
  if (water) pen.lathe([[0.33, 0], [0, 0.01]], "#58c4e0", [0, 0.97, 0], [0, 0, 0], { ground: false });
}

function well(pen) {
  pen.lathe([[1.2, 0], [1.2, 0.95], [0.85, 0.95], [0.85, 0.5], [0, 0.5]], STONE, [0, 0, 0], [0, 0, 0], { segments: 14 });
  for (let r = 0; r < 3; r += 1) {
    for (let i = 0; i < 11; i += 1) {
      const a = ((i + (r % 2) * 0.5) / 11) * Math.PI * 2;
      pen.at(Math.sin(a) * 1.18, 0.18 + r * 0.31, Math.cos(a) * 1.18, a).box(0.6, 0.27, 0.14, pick(["#a9a294", "#d8d1c0", "#bfb7a8"]));
    }
  }
  pen.lathe([[0.85, 0], [0, 0.01]], "#3fa9cf", [0, 0.62, 0]);
  for (const x of [-1, 1]) pen.box(0.2, 2.6, 0.2, WOOD, [x, 1.6, 0]);
  shingles(pen, [[0, 3.6], [1.35, 2.7]], 1.6, ["#b5452f", "#cf5a3a", "#d96d48"], { overhang: 0.2, tile: 0.45, row: 0.4 });
  pen.bar([-1, 2.2, 0], [1, 2.2, 0], 0.1, DARK_WOOD);
  pen.bar([0, 2.2, 0], [0, 1.3, 0], 0.025, "#d9bc83");
  pen.lathe([[0.2, 0], [0.28, 0.4], [0.22, 0.38], [0, 0.3]], WOOD, [0, 0.95, 0]);
}

function tractor(pen) {
  const paint = ["#2f8f3c", "#57bd4d"];
  const wheel = (x, z, r, w) => {
    const side = Math.sign(x);
    const at = pen.at(x, r, z, [0, 0, (-side * Math.PI) / 2]);
    at.lathe([[r * 0.6, 0], [r * 0.95, 0], [r, w * 0.2], [r, w * 0.8], [r * 0.95, w], [r * 0.6, w], [r * 0.55, w * 0.75], [0, w * 0.8]], "#33363b", [0, 0, 0], [0, 0, 0], { segments: 18, ground: false });
    at.lathe([[r * 0.6, 0], [r * 0.5, 0.05], [r * 0.15, -0.02], [0, 0.08]], ["#e6a91d", "#ffd84a"], [0, w * 0.88, 0], [0, 0, 0], { segments: 14 });
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      at.at(Math.sin(a) * r, w / 2, Math.cos(a) * r, a).box(0.1, w * 0.95, 0.12, "#25272b", [0, 0, 0], [0, 0, 0.35], { bevel: 0, ground: false });
    }
  };
  for (const side of [1, -1]) {
    wheel(side * 0.72, -0.9, 0.95, 0.5);
    wheel(side * 0.62, 1.35, 0.55, 0.32);
    pen.box(0.62, 0.14, 1.7, paint, [side * 0.98, 1.98, -0.9]);
    pen.box(0.62, 0.7, 0.12, paint, [side * 0.98, 1.68, -0.05], [-0.25, 0, 0]);
  }
  pen.box(1, 0.95, 2.1, paint, [0, 1.25, 1], [0, 0, 0], { bevel: 0.16 });
  pen.box(0.86, 0.72, 0.1, "#ffd84a", [0, 1.22, 2.06]);
  for (let i = 0; i < 4; i += 1) pen.box(0.7, 0.07, 0.06, "#33363b", [0, 0.98 + i * 0.16, 2.12]);
  for (const x of [-0.36, 0.36]) pen.ball(0.15, 0.15, 0.1, "#fff7cf", [x, 1.6, 2.05]);
  pen.box(1.2, 0.5, 1.6, paint, [0, 0.95, -0.8]);
  pen.box(0.8, 0.16, 0.7, "#3b3f45", [0, 1.55, -1]);
  pen.box(0.8, 0.7, 0.14, "#3b3f45", [0, 1.9, -1.35], [-0.12, 0, 0]);
  pen.bar([0, 1.5, 0.1], [0, 2.05, -0.25], 0.04, "#33363b");
  pen.lathe([[0.28, 0], [0.33, 0.03], [0.28, 0.06], [0.24, 0.03]], "#33363b", [0, 2.05, -0.25], [-0.55, 0, 0]);
  pen.cylinder(0.07, 0.07, 1.1, "#5a5f66", [0.32, 1.65, 1.4]);
  for (const x of [-0.6, 0.6]) {
    for (const z of [-1.5, -0.15]) pen.box(0.08, 1.5, 0.08, "#33363b", [x, 2.55, z]);
  }
  pen.box(1.6, 0.12, 1.8, paint, [0, 3.32, -0.82]);
}

function scarecrow(pen) {
  pen.bar([0, 0, 0], [0, 2.2, 0], 0.07, DARK_WOOD);
  pen.bar([-1.1, 1.75, 0], [1.1, 1.75, 0], 0.06, DARK_WOOD);
  pen.lathe([[0.42, 0], [0.32, 0.9], [0.12, 1]], ["#3f6fb0", "#5f94d6"], [0, 0.95, 0], [0, 0, 0], { segments: 9 });
  for (const side of [1, -1]) {
    pen.bar([side * 0.2, 1.75, 0], [side * 0.95, 1.72, 0], 0.17, ["#cf4636", "#e9695a"]);
    for (let i = 0; i < 5; i += 1) pen.box(0.35, 0.03, 0.03, "#ffe07a", [side * 1.1, 1.7 + between(-0.08, 0.08), between(-0.08, 0.08)], [0, between(-0.4, 0.4), between(-0.5, 0.5)], { bevel: 0 });
  }
  pen.ball(0.33, 0.35, 0.33, ["#e0b878", "#f8d9a0"], [0, 2.3, 0], [0, 0, 0], { detail: 2 });
  const face = pen.at(0, 2.3, 0, 0.7);
  for (const x of [-0.12, 0.12]) face.ball(0.045, 0.06, 0.04, "#33261c", [x, 0.06, 0.32]);
  face.lathe([[0.06, 0], [0, 0.26]], "#f58220", [0, 0, 0.3], [Math.PI / 2, 0, 0], { segments: 6 });
  face.box(0.2, 0.03, 0.04, "#7a3d2a", [0, -0.13, 0.31]);
  pen.lathe([[0.7, 0], [0.68, 0.06], [0.33, 0.1], [0.24, 0.5], [0, 0.56]], ["#c99335", "#ecc262"], [0, 2.52, 0], [0.08, 0, 0.1], { segments: 12 });
  pen.lathe([[0.345, 0], [0.325, 0.1]], "#cf4636", [0, 2.62, 0], [0.08, 0, 0.1], { segments: 12 });
}

function beehive(pen, color) {
  for (const x of [-0.35, 0.35]) for (const z of [-0.3, 0.3]) pen.box(0.1, 0.4, 0.1, DARK_WOOD, [x, 0.2, z]);
  pen.box(1, 0.55, 0.9, color, [0, 0.65, 0]);
  pen.box(0.95, 0.45, 0.85, WHITE, [0, 1.15, 0]);
  pen.box(1.2, 0.14, 1.1, ["#7d8a90", "#b9c4c8"], [0, 1.45, 0]);
  pen.box(0.5, 0.08, 0.06, "#3a2013", [0, 0.46, 0.46]);
  pen.box(0.7, 0.06, 0.25, WOOD, [0, 0.38, 0.55]);
}

function laundry(pen) {
  for (const x of [-2.4, 2.4]) {
    pen.bar([x, 0, 0], [x, 2.3, 0], 0.08, WOOD);
    pen.box(0.1, 0.1, 0.9, WOOD, [x, 2.2, 0]);
  }
  pen.bar([-2.4, 2.18, 0], [2.4, 2.18, 0], 0.018, "#f4ead2");
  const cloths = [[-1.7, 0.9, 1.2, "#ffffff"], [-0.65, 0.75, 0.85, "#ff8d7b"], [0.35, 0.9, 1.3, "#8fd0ee"], [1.45, 0.95, 1.1, "#ffe08a"]];
  for (const [x, w, h, color] of cloths) {
    for (let i = 0; i < 4; i += 1) {
      pen.box(w, h / 4 + 0.01, 0.05, color, [x, 2.15 - (i + 0.5) * (h / 4), 0], [0, 0, 0], { bevel: 0, sway: 0.13, swayFrom: 2.15, hang: true, jitter: 0 });
    }
    for (const side of [1, -1]) pen.box(0.05, 0.16, 0.08, "#c98f59", [x + side * w * 0.38, 2.18, 0]);
  }
}

function wheelbarrow(pen, fill) {
  pen.prism([[-0.35, 0], [0.45, 0], [0.75, 0.5], [-0.55, 0.5]], 0.8, ["#3a86b5", "#63b4db"], [0, 0.4, 0]);
  pen.box(1.15, 0.05, 0.68, "#6d4526", [0.1, 0.9, 0]);
  for (const z of [-0.32, 0.32]) {
    pen.bar([0.6, 0.35, z], [-1.25, 0.75, z], 0.045, WOOD);
    pen.bar([-0.4, 0.45, z], [-0.5, 0, z], 0.04, DARK_WOOD);
  }
  pen.lathe([[0.27, 0], [0.3, 0.05], [0.27, 0.12], [0, 0.12]], "#33363b", [0.85, 0.3, -0.06], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i += 1) flower(pen, fill[i % fill.length], { x: between(-0.35, 0.55), z: between(-0.28, 0.28), y: 0.9, h: between(0.18, 0.34), size: 0.15 });
}

export function fence(pen, points, { style = "rail", gap = 2 } = {}) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const turn = Math.atan2(-(bz - az), bx - ax);
    if (style === "picket") {
      const count = Math.round(length / 0.36);
      const at = pen.at((ax + bx) / 2, 0, (az + bz) / 2, turn);
      for (const y of [0.32, 0.72]) at.box(length, 0.1, 0.07, WHITE, [0, y, 0]);
      for (let k = 0; k <= count; k += 1) {
        at.prism([[-0.11, 0], [0.11, 0], [0.11, 0.9], [0, 1.08], [-0.11, 0.9]], 0.07, WHITE, [-length / 2 + (k * length) / count, 0.02, 0.06], [0, 0, 0], { jitter: 0.03 });
      }
      continue;
    }
    const count = Math.max(1, Math.round(length / gap));
    const step = length / count;
    for (let k = 0; k <= count; k += 1) {
      if (k === count && i < points.length - 2) continue;
      const t = k / count;
      const post = pen.at(ax + (bx - ax) * t, 0, az + (bz - az) * t, turn + between(-0.1, 0.1));
      post.lathe([[0.15, 0], [0.14, 1.15], [0.08, 1.25], [0, 1.25]], ["#8a5a33", "#c48d57"], [0, 0, 0], [0, 0, between(-0.03, 0.03)], { segments: 8 });
      if (k === count) continue;
      const rail = pen.at(ax + (bx - ax) * (t + 0.5 / count), 0, az + (bz - az) * (t + 0.5 / count), turn);
      for (const y of [0.45, 0.88]) {
        rail.box(step + 0.16, 0.16, 0.09, ["#a87343", "#d9a56b"], [0, y, 0.12], [0, 0, between(-0.025, 0.025)], { bevel: 0, jitter: 0.1 });
      }
    }
  }
}

function penFence(pen, { minX, minZ, maxX, maxZ }, gate) {
  const [side, from, to] = gate;
  const corners = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ], [minX, minZ]];
  ["north", "east", "south", "west"].forEach((name, i) => {
    const a = corners[i];
    const b = corners[i + 1];
    if (name !== side) {
      fence(pen, [a, b]);
      return;
    }
    const lerp = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    fence(pen, [a, lerp(from)]);
    fence(pen, [lerp(to), b]);
    // A closed gate with a diagonal brace.
    const [p, q] = [lerp(from), lerp(to)];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const at = pen.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(-(q[1] - p[1]), q[0] - p[0]));
    for (const y of [0.3, 0.6, 0.9]) at.box(length - 0.3, 0.13, 0.08, WHITE, [0, y, 0.05]);
    for (const x of [-1, 1]) at.box(0.14, 0.95, 0.1, WHITE, [x * (length / 2 - 0.2), 0.6, 0.05]);
    at.box(Math.hypot(length - 0.5, 0.6), 0.12, 0.06, WHITE, [0, 0.6, 0.11], [0, 0, Math.atan2(0.6, length - 0.5)]);
  });
}

function trough(pen, fill) {
  pen.box(2.4, 0.5, 0.12, WOOD, [0, 0.4, 0.42], [0.12, 0, 0]);
  pen.box(2.4, 0.5, 0.12, WOOD, [0, 0.4, -0.42], [-0.12, 0, 0]);
  for (const x of [-1.15, 1.15]) pen.box(0.12, 0.6, 0.95, DARK_WOOD, [x, 0.38, 0]);
  pen.box(2.3, 0.36, 0.76, fill, [0, 0.34, 0]);
}

function bridge(pen) {
  // Along the path, which crosses the stream here.
  const span = 7;
  const boards = 17;
  const rise = (t) => 0.1 + Math.sin(t * Math.PI) * 0.75;
  for (let i = 0; i < boards; i += 1) {
    const t = (i + 0.5) / boards;
    pen.box(2.7, 0.14, (span / boards) * 0.9, ["#a87343", "#d3a067"], [0, rise(t), -span / 2 + t * span], [-Math.cos(t * Math.PI) * 0.32, 0, 0], { jitter: 0.1, ground: false });
  }
  for (const side of [1, -1]) {
    let last = null;
    for (let i = 0; i <= 5; i += 1) {
      const t = i / 5;
      const p = [side * 1.32, rise(t), -span / 2 + t * span];
      pen.box(0.18, 1.1, 0.18, WHITE, [p[0], p[1] + 0.5, p[2]]);
      pen.ball(0.13, 0.13, 0.13, "#ffd34d", [p[0], p[1] + 1.12, p[2]]);
      if (last) {
        for (const y of [0.45, 0.9]) pen.bar([last[0], last[1] + y, last[2]], [p[0], p[1] + y, p[2]], 0.06, WHITE);
        pen.bar([last[0], last[1] - 0.12, last[2]], [p[0], p[1] - 0.12, p[2]], 0.14, DARK_WOOD);
      }
      last = p;
    }
  }
}

function jetty(pen) {
  for (let i = 0; i < 9; i += 1) pen.box(1.5, 0.12, 0.42, ["#a87343", "#d3a067"], [0, 0.2, i * 0.47], [0, 0, 0], { jitter: 0.1, ground: false });
  for (const z of [0.4, 2, 3.7]) for (const x of [-0.72, 0.72]) pen.cylinder(0.11, 0.11, 1.5, DARK_WOOD, [x, -0.9, z], [0, 0, 0], { segments: 7, ground: false });
}

function rowboat(pen) {
  const outside = ["#c8452f", "#e96a4d"];
  const ribs = [-1.45, -0.9, 0, 0.8, 1.35];
  const widths = [0.35, 0.62, 0.72, 0.58, 0.12];
  for (let i = 0; i < ribs.length - 1; i += 1) {
    for (const side of [1, -1]) {
      pen.bar([side * widths[i], 0.32, ribs[i]], [side * widths[i + 1], 0.32, ribs[i + 1]], 0.07, WHITE);
      pen.bar([side * widths[i] * 0.85, 0.12, ribs[i]], [side * widths[i + 1] * 0.85, 0.12, ribs[i + 1]], 0.17, outside, { ground: false });
    }
  }
  pen.box(1.15, 0.08, 1.9, "#8a5a33", [0, 0.05, -0.15], [0, 0, 0], { ground: false });
  for (const z of [-0.8, 0.25]) pen.box(1.25, 0.08, 0.32, ["#b9824e", "#dcab74"], [0, 0.28, z], [0, 0, 0], { ground: false });
  pen.bar([-0.9, 0.42, 0.7], [0.75, 0.38, -0.7], 0.035, "#dcab74");
}

function lamp(pen) {
  pen.lathe([[0.2, 0], [0.12, 0.2], [0.07, 0.3], [0.07, 2.4]], "#3d4a4f", [0, 0, 0], [0, 0, 0], { segments: 8 });
  pen.box(0.34, 0.46, 0.34, ["#ffd86b", "#fff4c2"], [0, 2.65, 0], [0, 0, 0], { ground: false });
  for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) pen.box(0.05, 0.5, 0.05, "#3d4a4f", [x, 2.65, z]);
  pen.lathe([[0.34, 0], [0, 0.3]], "#3d4a4f", [0, 2.88, 0], [0, Math.PI / 4, 0], { segments: 4 });
}

function mailbox(pen) {
  pen.box(0.14, 1.1, 0.14, WHITE, [0, 0.55, 0]);
  pen.box(0.42, 0.36, 0.72, ["#2f86a6", "#4fb0cc"], [0, 1.25, 0], [0, 0, 0], { bevel: 0.14 });
  pen.box(0.05, 0.4, 0.08, "#e23b30", [0.25, 1.45, -0.1]);
  pen.box(0.05, 0.14, 0.24, "#e23b30", [0.25, 1.6, -0.02]);
}

function nameSign(pen, scene) {
  for (const x of [-2.5, 2.5]) {
    pen.lathe([[0.26, 0], [0.22, 3.6], [0.12, 3.75], [0, 3.75]], WOOD, [x, 0, 0], [0, 0, 0], { segments: 9 });
    bush(pen.at(x, 0, 0.35, 0, 0.5), 1, ["#3f8f2f", "#93cf43"], "#ff86b6");
  }
  pen.box(5.4, 1.25, 0.2, ["#a26a3c", "#cf9560"], [0, 3.05, 0], [0, 0, 0], { bevel: 0.08 });
  for (const y of [2.42, 3.68]) pen.box(5.6, 0.16, 0.3, DARK_WOOD, [0, y, 0]);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  context.font = "bold 76px Georgia, 'Noto Serif', serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 14;
  context.strokeStyle = "#6b3d1d";
  context.strokeText("Emily's Farm", 256, 58, 490);
  context.fillStyle = "#fff3cf";
  context.fillText("Emily's Farm", 256, 58, 490);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 1.09),
    new THREE.MeshLambertMaterial({ map: texture, transparent: true }),
  );
  label.position.set(0, 3.05, 0.13);
  label.applyMatrix4(pen.matrix);
  scene.add(label);
}

// Small moving parts are baked on their own so that they can turn.
function movingPart(scene, materials, draw) {
  const batch = new Batch();
  draw(new Pen(batch, undefined, "all"));
  const [mesh] = batch.build(scene, materials);
  return mesh;
}

export function buildFarm(batch, scene, materials) {
  const pen = new Pen(batch);
  const home = pen.at(house.x, 0, house.z);
  farmhouse(home);
  bigBarn(pen.at(barn.x, 0, barn.z));
  coop(pen.at(37, 0, -18.4));
  windmill(pen.at(38, 0, -36.4, 0, [0.9, 1.2, 0.9]));
  stall(pen.at(-4.8, 0, -2.5, 0.05));
  well(pen.at(-17.6, 0, -11.4, 0.4));
  tractor(pen.at(19.6, 0, -10.6, 0.5));
  scarecrow(pen.at(-10.2, 0, 13.7, 0.5));
  laundry(pen.at(-18, 0, -17.5, 0.9));
  nameSign(pen.at(1.6, 0, 23, 0.35), scene);
  bridge(pen.at(33.2, 0, 23.4, 0.35));
  jetty(pen.at(12, 0, 20.1, -0.1));
  rowboat(pen.at(14.6, -0.3, 23.2, 1.1));

  // Farmhouse garden.
  fence(pen, [[-11.4, -8.6], [-20.4, -8.6], [-20.4, -21], [-16, -22.6]], { style: "picket" });
  fence(pen, [[-8.6, -8.6], [-2.6, -8.6], [-2.6, -21], [-6, -22.6]], { style: "picket" });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i += 1) {
      const x = side < 0 ? -12.4 - i * 0.72 : -7.8 + i * 0.46;
      flower(pen.at(x, 0, -9.3), pick(["#ff5d73", "#ffd23d", "#ff86b6", "#ffffff", "#b38cff"]), { h: between(0.4, 0.65), size: 0.2, petals: pick([5, 9]) });
    }
  }
  for (const [x, z, bloom] of [[-15.6, -13, "#ff86b6"], [-6.4, -13.4, "#ffffff"], [-6.2, -16, "#ff6f61"], [-6.3, -18.6, "#ffd23d"], [-3.6, -10.2, "#c79bff"]]) bush(pen.at(x, 0, z), 0.75, undefined, bloom);
  for (let i = 0; i < 4; i += 1) pen.lump(0.48, 0.08, 0.4, STONE, [-10.2 + (i % 2) * 0.35, 0.03, -11.6 + i * 0.95]);
  mailbox(pen.at(-8, 0, -7.5));
  lamp(pen.at(-12.4, 0, -7.4));
  lamp(pen.at(4.2, 0, -7.6));
  lamp(pen.at(28, 0, -7.2));
  lamp(pen.at(-29.6, 0, -7.2));
  wheelbarrow(pen.at(-5.2, 0, -10.8, 0.6), ["#ff86b6", "#ffd23d", "#ffffff"]);

  // Barnyard clutter.
  for (const [x, y, z, turn] of [[5.4, 0, -13, 0.1], [5.5, 0, -11.9, -0.05], [5.45, 0.7, -12.5, 0.2], [17.7, 0, -14.4, 1.5], [17.8, 0, -16, 1.6], [17.7, 0.7, -15.2, 1.5]]) hayBale(pen.at(x, y, z, turn));
  hayBale(pen.at(3.2, 0, -14.6, 0.5), true);
  hayBale(pen.at(2.4, 0, -17, 0.9), true);
  barrel(pen.at(7.1, 0, -12.6), true);
  barrel(pen.at(17.2, 0, -13));
  crate(pen.at(15.7, 0, -12.8, 0.4), "#f58220");
  crate(pen.at(7.4, 0, -11.2, -0.3), "#ffd23d");
  for (const [x, z] of [[8.6, -12.9], [9.1, -12.5], [8.5, -12.2]]) {
    pen.at(x, 0, z).lathe([[0.26, 0], [0.26, 0.6], [0.15, 0.8], [0.15, 0.95], [0.21, 1], [0, 1.06]], ["#a7b4ba", "#eef4f6"], [0, 0, 0], [0, 0, 0], { segments: 10 });
  }

  penFence(pen, pens.cows, ["north", 0.42, 0.55]);
  penFence(pen, pens.pigs, ["west", 0.4, 0.62]);
  penFence(pen, pens.sheep, ["east", 0.4, 0.58]);
  penFence(pen, pens.chickens, ["south", 0.42, 0.56]);
  penFence(pen, pens.horses, ["west", 0.45, 0.6]);
  penFence(pen, pens.goats, ["east", 0.55, 0.68]);
  trough(pen.at(24, 0, 1.4), "#58c4e0");
  hayHeap(pen.at(8.6, 0, 13.4), 1.15);
  trough(pen.at(35.2, 0, 0.2, 0.1), "#c98f4a");
  trough(pen.at(-34.5, 0, 0.3), "#58c4e0");
  hayHeap(pen.at(-49, 0, 12), 1);
  trough(pen.at(42, 0, 28.6), "#58c4e0");
  hayHeap(pen.at(53, 0, 43), 1.15);
  hayBale(pen.at(-38, 0, -13, 0.4), true);
  for (const [x, z, h] of [[-46.6, -28.6, 0.7], [-45, -28.6, 1.3], [-43.4, -28.6, 0.7]]) {
    pen.at(x, 0, z).cylinder(0.8, 0.75, h, ["#8a5a33", "#c08a55"], [0, 0, 0], [0, 0, 0], { segments: 12 });
    pen.at(x, h, z).lathe([[0.62, 0], [0, 0.02]], "#e6bd84", [0, 0, 0], [0, 0, 0], { ground: false });
  }

  // Bee garden, pumpkin patch and picnic by the lower path.
  ["#ffd23d", "#8fd0ee", "#ffa3c4"].forEach((color, i) => beehive(pen.at(-22.6 + i * 2.1, 0, 27, 0.4), color));
  for (let i = 0; i < 60; i += 1) flower(pen.at(between(-24, -15), 0, between(29, 33)), pick(["#b38cff", "#ffffff", "#ff86b6"]), { h: between(0.35, 0.6), size: 0.16, petals: 9 });
  for (let i = 0; i < 16; i += 1) pumpkin(pen.at(between(-24, -14), 0, between(36, 41.5), random() * 6, between(0.8, 1.5)));
  pen.at(-8, 0, 36, 0.3).box(3.2, 0.05, 2.6, "#f4584a", [0, 0.06, 0], [0, 0, 0], { bevel: 0 });
  for (let i = 0; i < 4; i += 1) {
    pen.at(-8, 0, 36, 0.3).box(0.3, 0.05, 2.6, "#fff6e6", [-1.2 + i * 0.8, 0.075, 0], [0, 0, 0], { bevel: 0 });
    pen.at(-8, 0, 36, 0.3).box(3.2, 0.05, 0.3, "#ffd9cf", [0, 0.08, -0.97 + i * 0.65], [0, 0, 0], { bevel: 0 });
  }
  crate(pen.at(-8.6, 0.08, 35.7, 0.6, 0.75), "#ea2e35");
  pumpkin(pen.at(-7, 0.08, 36.5, 0, 0.6));
  wheelbarrow(pen.at(-25, 0, 21.6, 0.9), ["#ff7a4d", "#ffd23d"]);
  crate(pen.at(-31.2, 0, 24.6, 0.3), "#ea2e35");
  crate(pen.at(-31, 0, 30.6, -0.2), "#ff9d1f");
  hayBale(pen.at(29.5, 0, -36, 0.7), true);
  hayBale(pen.at(44, 0, -35.8, 1.9), true);
  hayBale(pen.at(46, 0, -36.6, 0.3), true);

  const sails = movingPart(scene, materials, (part) => {
    part.ball(0.42, 0.42, 0.3, "#ffd34d");
    for (let i = 0; i < 4; i += 1) {
      const arm = part.at(0, 0, 0, [0, 0, (i * Math.PI) / 2 + 0.3]);
      arm.box(0.18, 5, 0.14, DARK_WOOD, [0, 2.6, 0], [0, 0, 0], { ground: false });
      arm.box(1.15, 3.7, 0.05, ["#fff0d2", "#ffffff"], [0.62, 3.1, -0.03], [0, 0.18, 0], { ground: false });
      for (let k = 0; k < 7; k += 1) arm.box(1.25, 0.08, 0.1, WOOD, [0.62, 1.35 + k * 0.6, 0.03], [0, 0.18, 0], { ground: false });
    }
  });
  const turn = Math.PI / 4;
  sails.position.set(38 + Math.sin(turn) * 2.5, 9.25, -36.4 + Math.cos(turn) * 2.5);
  sails.rotation.order = "YXZ";
  sails.rotation.y = turn;

  const vane = movingPart(scene, materials, (part) => {
    part.box(0.05, 1, 0.05, "#3d4a4f", [0, 0.4, 0]);
    part.box(1.2, 0.07, 0.05, "#3d4a4f", [0, 0.55, 0]);
    part.prism([[0, -0.2], [0.35, 0], [0, 0.2]], 0.06, "#ffd34d", [0.6, 0.55, 0], [0, 0, 0], { ground: false });
    part.ball(0.28, 0.22, 0.08, "#ffd34d", [0, 1.02, 0], [0, 0, 0], { ground: false });
    part.ball(0.13, 0.14, 0.08, "#ffd34d", [0.25, 1.25, 0], [0, 0, 0], { ground: false });
    part.prism([[0, 0], [0.1, 0.3], [-0.25, 0.35]], 0.07, "#ffd34d", [-0.2, 1.05, 0], [0, 0, 0], { ground: false });
  });
  vane.position.set(barn.x, 10.3, barn.z);

  return (time) => {
    sails.rotation.z = -time * 0.55;
    vane.rotation.y = 0.6 + Math.sin(time * 0.4) * 0.5 + Math.sin(time * 1.1) * 0.12;
  };
}
