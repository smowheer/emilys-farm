// Anatomy of every animal: clay for the soft body, crisp details for eyes,
// horns and beaks, and the numbers that shape how it moves. Animals face +z.
import { ballTemplate, latheTemplate } from "../scene/geometry.js";

const ball = ballTemplate(1);
const smoothBall = ballTemplate(2);
const cone = latheTemplate([[1, 0], [0.62, 0.5], [0, 1]], 8, true);
const mirror = (list) => list.flatMap((make) => [make(1), make(-1)]);

// Eyes with a lid that closes by scaling its own bone.
function eyes([x, y, z], r, lid, { turn = 0.35, bone = "head" } = {}) {
  const bones = {};
  const details = [];
  for (const side of [1, -1]) {
    const name = side > 0 ? "lidL" : "lidR";
    const c = [side * x, y, z];
    const out = [Math.sin(turn) * side, 0.05, Math.cos(turn)];
    const offset = (d, up = 0, across = 0) => [c[0] + out[0] * d + across, c[1] + out[1] * d + up, c[2] + out[2] * d];
    bones[name] = [bone, ...c];
    details.push(
      { bone, shape: smoothBall, color: "#ffffff", p: c, s: [r, r * 1.15, r] },
      { bone, shape: ball, color: "#2a1c18", p: offset(r * 0.3, -r * 0.04), s: [r * 0.86, r * 1.02, r * 0.86] },
      { bone, shape: ball, color: "#ffffff", p: offset(r * 0.98, r * 0.38, r * 0.2), s: r * 0.3 },
      { bone: name, shape: ball, color: lid, p: c, s: [r * 1.2, r * 1.3, r * 1.2] },
    );
  }
  return { bones, details };
}

function ear(name, [x, y, z], size, roll, outside, inside, pitch = 0) {
  return [1, -1].flatMap((side) => {
    const bone = name + (side > 0 ? "L" : "R");
    const reach = [side * (x + Math.cos(roll) * size[0] * 0.9), y + Math.sin(roll) * size[0] * 0.9, z];
    const r = [pitch, 0, side * roll];
    return [
      { bone, shape: ball, color: outside, p: reach, r, s: size },
      { bone, shape: ball, color: inside, p: [reach[0], reach[1], reach[2] + size[2] * 0.55], r, s: [size[0] * 0.72, size[1] * 0.62, size[2] * 0.7] },
    ];
  });
}

const earBones = ([x, y, z]) => ({ earL: ["head", x, y, z], earR: ["head", -x, y, z] });

// Four legs with knees and hooves.
function legs({ x, front, back, top, r, foot, color, sock = color, hoof, hoofSize = 1.25 }) {
  const bones = {};
  const clay = [];
  const details = [];
  const knee = top * 0.48;
  for (const [name, side, z] of [["fl", 1, front], ["fr", -1, front], ["bl", 1, back], ["br", -1, back]]) {
    bones[name] = ["body", side * x, top, z];
    bones[`${name}2`] = [name, side * x, knee, z];
    clay.push(
      { bone: name, a: [side * x, top, z], b: [side * x, knee, z], r: r * 1.35, r2: r, color, blend: 0.14 },
      { bone: `${name}2`, a: [side * x, knee, z], b: [side * x, foot + r * 0.6, z], r, r2: r * 0.95, color: sock, blend: 0.05 },
    );
    if (hoof) {
      details.push({
        bone: `${name}2`, color: hoof, p: [side * x, 0, z + r * 0.12],
        shape: latheTemplate([[1.08, 0], [1, 0.7], [0.8, 1], [0, 1]], 9),
        s: [r * hoofSize, foot + r * 0.35, r * hoofSize * 1.08],
      });
    }
  }
  return { bones, clay, details };
}

function assemble({ bones, clay = [], details = [], cell, paint, motion }, ...parts) {
  // Shortens the trunk up to the neck, for a stockier, friendlier build.
  const { short = 1 } = motion;
  const front = bones.neck[3];
  const squeeze = (z) => (z < front ? z * short : z - front * (1 - short));
  const stretch = (z) => (z < front * short ? z / short : z + front * (1 - short));
  const move = ([x, y, z]) => [x, y, squeeze(z)];
  const all = Object.assign({}, bones, ...parts.map((part) => part.bones ?? {}));
  return {
    cell, motion,
    paint: paint && ((x, y, z, color) => paint(x, y, stretch(z), color)),
    bones: Object.fromEntries(Object.entries(all).map(([name, [parent, ...at]]) => [name, [parent, ...move(at)]])),
    clay: [...clay, ...parts.flatMap((part) => part.clay ?? [])]
      .map((piece) => ({ ...piece, a: move(piece.a), b: move(piece.b ?? piece.a) })),
    details: [...details, ...parts.flatMap((part) => part.details ?? [])]
      .map((piece) => ({ ...piece, p: move(piece.p) })),
  };
}

const rgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => (c / 255) ** 2.2);
};
const blend = (a, b, t) => a.map((value, i) => value + (b[i] - value) * Math.min(1, Math.max(0, t)));

function cow({ coat, spots, muzzle = "#f5b3a4", seed = 0 }) {
  const eye = [0.27, 1.83, 1.42];
  const earAt = [0.36, 1.92, 1.06];
  const dark = rgb(spots);
  return assemble({
    cell: 0.085,
    bones: {
      body: [null, 0, 1.05, 0],
      neck: ["body", 0, 1.35, 0.72],
      head: ["neck", 0, 1.66, 1.05],
      jaw: ["head", 0, 1.45, 1.25],
      tail: ["body", 0, 1.5, -1.02],
      tail2: ["tail", 0, 1.02, -1.2],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 1.18, 0.55], b: [0, 1.16, -0.6], r: 0.56, r2: 0.58, squash: [1, 1, 1], color: coat, blend: 0.2 },
      { bone: "body", a: [0, 1.02, -0.05], r: 0.6, squash: [1.02, 0.95, 1.25], color: coat, blend: 0.2 },
      { bone: "body", a: [0, 0.66, -0.42], r: 0.21, color: muzzle, blend: 0.1 },
      { bone: "neck", a: [0, 1.36, 0.72], b: [0, 1.62, 1.02], r: 0.4, r2: 0.35, color: coat, blend: 0.22 },
      { bone: "head", a: [0, 1.8, 1.12], r: 0.41, squash: [1, 0.95, 0.95], color: coat, blend: 0.12 },
      { bone: "head", a: [0, 1.62, 1.46], r: 0.31, squash: [1.16, 0.82, 0.9], color: muzzle, blend: 0.1 },
      { bone: "jaw", a: [0, 1.45, 1.4], r: 0.22, squash: [1.2, 0.6, 1], color: muzzle, blend: 0.06 },
      { bone: "tail", a: [0, 1.5, -1.08], b: [0, 1.05, -1.2], r: 0.055, color: coat, blend: 0.1 },
      { bone: "tail2", a: [0, 1.05, -1.2], b: [0, 0.72, -1.22], r: 0.05, color: coat, blend: 0.04 },
      { bone: "tail2", a: [0, 0.66, -1.22], r: 0.13, squash: [0.9, 1.4, 0.9], color: spots, blend: 0.04 },
    ],
    details: [
      ...ear("ear", earAt, [0.24, 0.13, 0.07], -0.15, spots, muzzle),
      ...mirror([
        (s) => ({ bone: "head", shape: cone, color: ["#e9d8b0", "#fff8e4"], p: [s * 0.2, 2.1, 1.05], r: [0, 0, s * -0.5], s: [0.075, 0.27, 0.075] }),
        (s) => ({ bone: "head", shape: ball, color: "#b8655f", p: [s * 0.14, 1.7, 1.72], r: [0, s * 0.4, 0], s: [0.05, 0.065, 0.03] }),
      ]),
      { bone: "neck", shape: latheTemplate([[0.39, 0], [0.42, 0.04], [0.39, 0.09]], 16), color: "#d8392f", p: [0, 1.42, 0.86], r: [0.85, 0, 0] },
      { bone: "neck", shape: latheTemplate([[0.14, 0], [0.1, 0.13], [0.04, 0.18], [0, 0.18]], 10), color: ["#d99a1c", "#ffd84a"], p: [0, 1.06, 1.12] },
    ],
    paint(x, y, z, color) {
      if (y < 0.72 && Math.abs(x) < 0.23 && z < -0.15) return color;
      if (z > 1.24 && y < 1.74) return color;
      const n = Math.sin(x * 2.3 + seed) + Math.sin(y * 3.1 + z * 1.6 + seed * 2) + Math.sin(z * 3.7 - x + seed * 0.7);
      const face = z > 0.9 && y > 1.5 && Math.abs(x) > 0.15 ? 1 : 0;
      const patch = z > 0.9 && y > 1.4 ? face : (n - 0.35) * 9;
      return y < 0.5 ? color : blend(color, dark, patch);
    },
    motion: { gait: "walk", short: 0.68, head: 1.22, speed: 0.75, swing: 0.42, leg: 0.8, drop: 0.52, graze: [1.12, 0.5], radius: 1.35, chew: true, eat: 6, rest: 14 },
  }, eyes(eye, 0.1, spots, { turn: 0.5 }), legs({ x: 0.34, front: 0.55, back: -0.62, top: 0.84, r: 0.145, foot: 0.12, color: coat, hoof: "#4d3b33" }));
}

function pig() {
  const skin = "#ffb3ae";
  const deep = "#f58f8f";
  const earAt = [0.2, 1.24, 0.72];
  const curl = [[0, 0.88, -0.82], [0.09, 0.95, -0.9], [0.02, 1.04, -0.94], [-0.08, 0.96, -0.98], [0.02, 0.88, -1.03]];
  return assemble({
    cell: 0.07,
    bones: {
      body: [null, 0, 0.68, 0],
      neck: ["body", 0, 0.8, 0.45],
      head: ["neck", 0, 0.88, 0.62],
      jaw: ["head", 0, 0.72, 0.85],
      tail: ["body", 0, 0.88, -0.78],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 0.74, 0.32], b: [0, 0.74, -0.38], r: 0.47, r2: 0.48, squash: [1.05, 0.98, 1], color: skin, blend: 0.2 },
      { bone: "head", a: [0, 0.92, 0.72], r: 0.4, squash: [1.05, 0.98, 0.92], color: skin, blend: 0.2 },
      { bone: "head", a: [0, 0.82, 1], b: [0, 0.81, 1.14], r: 0.185, r2: 0.18, squash: [1.12, 0.92, 1], color: deep, blend: 0.08 },
      { bone: "jaw", a: [0, 0.68, 0.92], r: 0.15, squash: [1.3, 0.6, 1], color: skin, blend: 0.06 },
      ...mirror([(s) => ({ bone: "head", a: [s * 0.26, 0.8, 0.88], r: 0.13, color: "#ffa29f", blend: 0.14 })]),
      ...curl.slice(1).map((p, i) => ({ bone: "tail", a: curl[i], b: p, r: 0.042, r2: 0.036, color: deep, blend: 0.03 })),
    ],
    details: [
      ...mirror([
        (s) => ({ bone: `ear${s > 0 ? "L" : "R"}`, shape: cone, color: [skin, deep], p: [s * 0.22, 1.2, 0.74], r: [0.75, 0, s * -0.42], s: [0.17, 0.34, 0.075] }),
        (s) => ({ bone: "head", shape: ball, color: "#c9565c", p: [s * 0.075, 0.83, 1.31], s: [0.038, 0.062, 0.025] }),
      ]),
    ],
    paint: (x, y, z, color) => (y < 0.4 && y > 0.18 ? blend(color, rgb("#b98672"), (0.4 - y) * 1.8) : color),
    motion: { gait: "trot", short: 0.8, head: 1.2, speed: 0.85, swing: 0.5, leg: 0.48, drop: 0.3, graze: [0.5, 0.42], radius: 1, root: true, eat: 5, rest: 12, hop: 0.2, roll: true },
  }, eyes([0.19, 1.02, 0.99], 0.075, deep, { turn: 0.45 }), legs({ x: 0.27, front: 0.36, back: -0.4, top: 0.5, r: 0.115, foot: 0.09, color: skin, hoof: "#b0605c" }));
}

function sheep({ wool = "#fff6e4", face = "#4f3f3a" } = {}) {
  const earAt = [0.22, 1.24, 0.82];
  const curls = [];
  for (let i = 0; i < 46; i += 1) {
    const up = 1 - (2 * (i + 0.5)) / 46;
    const angle = i * 2.39996;
    const r = Math.sqrt(1 - up * up);
    curls.push({ bone: "body", a: [Math.cos(angle) * r * 0.42, 0.9 + up * 0.38, Math.sin(angle) * r * 0.62], r: 0.185, color: wool, blend: 0.035 });
  }
  const cap = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 7) * Math.PI * 2;
    cap.push({ bone: "head", a: i === 7 ? [0, 1.42, 0.74] : [Math.cos(angle) * 0.15, 1.35, 0.72 + Math.sin(angle) * 0.13], r: 0.12, color: wool, blend: 0.03 });
  }
  return assemble({
    cell: 0.07,
    bones: {
      body: [null, 0, 0.85, 0],
      neck: ["body", 0, 0.95, 0.5],
      head: ["neck", 0, 1.12, 0.74],
      jaw: ["head", 0, 0.98, 0.9],
      tail: ["body", 0, 0.98, -0.72],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 0.9, 0.2], b: [0, 0.9, -0.2], r: 0.44, color: wool, blend: 0.06 },
      ...curls,
      { bone: "neck", a: [0, 0.95, 0.52], b: [0, 1.1, 0.7], r: 0.24, r2: 0.2, color: face, blend: 0.05 },
      { bone: "head", a: [0, 1.2, 0.8], b: [0, 1.06, 1.06], r: 0.25, r2: 0.17, color: face, blend: 0.06 },
      { bone: "jaw", a: [0, 0.98, 1], r: 0.12, squash: [1.1, 0.6, 1.1], color: face, blend: 0.04 },
      ...cap,
      { bone: "tail", a: [0, 1, -0.76], b: [0, 0.84, -0.84], r: 0.13, r2: 0.1, color: wool, blend: 0.04 },
    ],
    details: [
      ...ear("ear", earAt, [0.17, 0.075, 0.05], -0.35, face, "#e8a49c"),
      ...mirror([(s) => ({ bone: "head", shape: ball, color: "#e8a49c", p: [s * 0.05, 1.08, 1.225], s: [0.03, 0.024, 0.02] })]),
    ],
    motion: { gait: "walk", short: 0.88, head: 1.2, speed: 0.7, swing: 0.42, leg: 0.52, drop: 0.36, graze: [1.15, 0.35], radius: 1, chew: true, eat: 6, rest: 12, hop: 0.4 },
  }, eyes([0.155, 1.23, 0.97], 0.075, "#6b5750", { turn: 0.6 }), legs({ x: 0.24, front: 0.34, back: -0.36, top: 0.56, r: 0.075, foot: 0.08, color: face, hoof: "#2f2522" }));
}

function goat({ coat = "#f3e6cf", mark = "#a8683a" } = {}) {
  const earAt = [0.17, 1.44, 0.72];
  const horn = (s) => [0, 1, 2].map((i) => ({
    bone: "head", shape: latheTemplate([[1, 0], [0.72, 1]], 7), color: ["#7d6a55", "#b09a7e"],
    p: [s * (0.1 + i * 0.035), 1.55 + i * 0.12, 0.68 - i * i * 0.05], r: [-0.25 - i * 0.45, 0, s * -0.25], s: [0.062 - i * 0.015, 0.15, 0.062 - i * 0.015],
  }));
  return assemble({
    cell: 0.065,
    bones: {
      body: [null, 0, 0.82, 0],
      neck: ["body", 0, 0.98, 0.42],
      head: ["neck", 0, 1.32, 0.68],
      jaw: ["head", 0, 1.18, 0.82],
      tail: ["body", 0, 1.08, -0.6],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 0.86, 0.34], b: [0, 0.88, -0.36], r: 0.33, r2: 0.34, squash: [1, 1.05, 1], color: coat, blend: 0.18 },
      { bone: "neck", a: [0, 0.98, 0.42], b: [0, 1.32, 0.66], r: 0.23, r2: 0.17, color: coat, blend: 0.18 },
      { bone: "head", a: [0, 1.42, 0.7], b: [0, 1.26, 1], r: 0.225, r2: 0.135, color: coat, blend: 0.08 },
      { bone: "jaw", a: [0, 1.17, 0.95], r: 0.1, squash: [1, 0.6, 1.2], color: coat, blend: 0.04 },
      { bone: "jaw", a: [0, 1.12, 0.94], b: [0, 0.92, 0.94], r: 0.065, r2: 0.02, color: "#fffaf0", blend: 0.03 },
      { bone: "tail", a: [0, 1.1, -0.62], b: [0, 1.28, -0.78], r: 0.08, r2: 0.05, color: mark, blend: 0.05 },
    ],
    details: [
      ...ear("ear", earAt, [0.2, 0.075, 0.045], -0.5, mark, "#f0b3a0"),
      ...horn(1), ...horn(-1),
      { bone: "head", shape: ball, color: "#5b4038", p: [0, 1.29, 1.13], s: [0.075, 0.045, 0.04] },
    ],
    paint(x, y, z, color) {
      const back = z < 0.28 && y > 0.5 ? (Math.sin(z * 5 + 1) * 0.12 + y - 0.86) * 12 : 0;
      const face = z > 0.5 && y > 1.2 && Math.abs(x) > 0.085 && y < 1.6 ? 1 : 0;
      return blend(color, rgb(mark), Math.max(back, face, (0.3 - y) * 6));
    },
    motion: { gait: "trot", short: 0.86, head: 1.2, speed: 0.95, swing: 0.5, leg: 0.6, drop: 0.36, graze: [1.35, 0.55], radius: 0.95, chew: true, eat: 5, rest: 9, hop: 0.55 },
  }, eyes([0.135, 1.44, 0.87], 0.07, mark, { turn: 0.6 }), legs({ x: 0.2, front: 0.32, back: -0.36, top: 0.64, r: 0.075, foot: 0.08, color: coat, hoof: "#4d3b33" }));
}

function horse({ coat = "#a85f32", mane = "#4a2a1c", sock = "#fff3e0" } = {}) {
  const earAt = [0.13, 2.5, 0.98];
  const crest = [];
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    crest.push({ bone: t > 0.62 ? "head" : "neck", a: [0.03 * (i % 2 ? 1 : -1), 1.62 + t * 0.9, 0.42 + t * 0.44], b: [0.12, 1.42 + t * 0.86, 0.42 + t * 0.4], r: 0.12, r2: 0.08, color: mane, blend: 0.03 });
  }
  return assemble({
    cell: 0.085,
    bones: {
      body: [null, 0, 1.28, 0],
      neck: ["body", 0, 1.45, 0.62],
      head: ["neck", 0, 2.2, 1],
      jaw: ["head", 0, 2.02, 1.2],
      tail: ["body", 0, 1.55, -0.88],
      tail2: ["tail", 0, 1.05, -1.12],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 1.32, 0.5], b: [0, 1.36, -0.55], r: 0.45, r2: 0.46, squash: [0.98, 1.02, 1], color: coat, blend: 0.2 },
      { bone: "neck", a: [0, 1.48, 0.62], b: [0, 2.2, 0.98], r: 0.36, r2: 0.235, squash: [0.85, 1, 1], color: coat, blend: 0.2 },
      { bone: "head", a: [0, 2.3, 1.04], b: [0, 1.98, 1.48], r: 0.27, r2: 0.18, color: coat, blend: 0.1 },
      { bone: "head", a: [0, 1.95, 1.52], r: 0.185, squash: [1.05, 0.9, 1], color: "#e8c4a4", blend: 0.08 },
      { bone: "jaw", a: [0, 1.9, 1.4], r: 0.14, squash: [1, 0.65, 1.3], color: coat, blend: 0.05 },
      ...crest,
      { bone: "head", a: [0, 2.52, 1.08], b: [0.04, 2.34, 1.3], r: 0.1, r2: 0.05, color: mane, blend: 0.03 },
      { bone: "tail", a: [0, 1.58, -0.94], b: [0, 1.1, -1.16], r: 0.09, r2: 0.15, color: mane, blend: 0.06 },
      { bone: "tail2", a: [0, 1.1, -1.16], b: [0, 0.55, -1.2], r: 0.15, r2: 0.05, color: mane, blend: 0.05 },
    ],
    details: [
      ...mirror([
        (s) => ({ bone: `ear${s > 0 ? "L" : "R"}`, shape: cone, color: [coat, mane], p: [s * 0.13, 2.48, 1], r: [0.05, 0, s * -0.18], s: [0.075, 0.27, 0.05] }),
        (s) => ({ bone: "head", shape: ball, color: "#6b4636", p: [s * 0.09, 1.98, 1.69], s: [0.035, 0.05, 0.025] }),
      ]),
    ],
    paint: (x, y, z, color) => (z > 1.1 && z < 1.6 && Math.abs(x) < 0.075 && y > 2.05 ? rgb("#fff6e6") : color),
    motion: { gait: "walk", short: 0.84, head: 1.2, speed: 1.15, swing: 0.45, leg: 1.05, drop: 0.72, graze: [1.55, 0.35], radius: 1.4, run: 3.1, eat: 6, rest: 6, hop: 0.35 },
  }, eyes([0.2, 2.3, 1.2], 0.085, coat, { turn: 0.8 }), legs({ x: 0.26, front: 0.5, back: -0.58, top: 1.06, r: 0.115, foot: 0.13, color: coat, sock, hoof: "#3d2c25", hoofSize: 1.35 }));
}

function dog() {
  const coat = "#e0964a";
  const white = "#fff6e8";
  const earAt = [0.2, 0.98, 0.42];
  return assemble({
    cell: 0.05,
    bones: {
      body: [null, 0, 0.5, 0],
      neck: ["body", 0, 0.62, 0.28],
      head: ["neck", 0, 0.8, 0.42],
      jaw: ["head", 0, 0.72, 0.55],
      tail: ["body", 0, 0.62, -0.42],
      tail2: ["tail", 0, 0.82, -0.58],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 0.54, 0.24], b: [0, 0.53, -0.28], r: 0.24, r2: 0.22, color: coat, blend: 0.14 },
      { bone: "body", a: [0, 0.52, 0.36], r: 0.2, color: white, blend: 0.1 },
      { bone: "neck", a: [0, 0.62, 0.28], b: [0, 0.8, 0.4], r: 0.19, color: coat, blend: 0.12 },
      { bone: "head", a: [0, 0.92, 0.46], r: 0.27, squash: [1.05, 0.95, 0.95], color: coat, blend: 0.08 },
      { bone: "head", a: [0, 0.82, 0.66], b: [0, 0.81, 0.76], r: 0.135, r2: 0.12, squash: [1.1, 0.85, 1], color: white, blend: 0.06 },
      { bone: "jaw", a: [0, 0.72, 0.66], r: 0.09, squash: [1, 0.55, 1.2], color: white, blend: 0.03 },
      { bone: "tail", a: [0, 0.64, -0.44], b: [0, 0.82, -0.58], r: 0.075, color: coat, blend: 0.06 },
      { bone: "tail2", a: [0, 0.82, -0.58], b: [0, 1, -0.56], r: 0.08, r2: 0.05, color: white, blend: 0.04 },
    ],
    details: [
      ...mirror([(s) => ({ bone: `ear${s > 0 ? "L" : "R"}`, shape: ball, color: "#a35f28", p: [s * 0.29, 0.88, 0.44], r: [0, 0, s * 0.25], s: [0.07, 0.19, 0.12] })]),
      { bone: "head", shape: ball, color: "#33241f", p: [0, 0.89, 0.87], s: [0.07, 0.05, 0.045] },
      { bone: "jaw", shape: ball, color: "#ff7d8a", p: [0, 0.705, 0.76], r: [0.35, 0, 0], s: [0.055, 0.02, 0.1] },
      { bone: "neck", shape: latheTemplate([[0.2, 0], [0.225, 0.03], [0.2, 0.07]], 14), color: "#2f86c6", p: [0, 0.66, 0.31], r: [0.6, 0, 0] },
    ],
    motion: { gait: "trot", short: 0.9, head: 1.12, speed: 1.5, swing: 0.6, leg: 0.36, drop: 0.24, graze: [0.7, 0.4], radius: 0.7, run: 3, eat: 2, rest: 8, hop: 0.35, wag: true },
  }, eyes([0.115, 0.95, 0.68], 0.06, "#c47a35", { turn: 0.6 }), legs({ x: 0.15, front: 0.27, back: -0.3, top: 0.4, r: 0.07, foot: 0.02, color: coat, sock: white }));
}

function cat() {
  const coat = "#8d8f98";
  const earAt = [0.13, 0.72, 0.3];
  return assemble({
    cell: 0.042,
    bones: {
      body: [null, 0, 0.36, 0],
      neck: ["body", 0, 0.44, 0.2],
      head: ["neck", 0, 0.54, 0.3],
      jaw: ["head", 0, 0.48, 0.42],
      tail: ["body", 0, 0.44, -0.34],
      tail2: ["tail", 0, 0.66, -0.5],
      ...earBones(earAt),
    },
    clay: [
      { bone: "body", a: [0, 0.38, 0.17], b: [0, 0.38, -0.2], r: 0.16, r2: 0.17, color: coat, blend: 0.1 },
      { bone: "neck", a: [0, 0.44, 0.2], b: [0, 0.54, 0.28], r: 0.12, color: coat, blend: 0.08 },
      { bone: "head", a: [0, 0.6, 0.32], r: 0.19, squash: [1.12, 0.92, 0.92], color: coat, blend: 0.06 },
      { bone: "head", a: [0, 0.54, 0.47], r: 0.075, squash: [1.3, 0.8, 0.8], color: "#fff6e8", blend: 0.04 },
      { bone: "tail", a: [0, 0.45, -0.35], b: [0, 0.66, -0.5], r: 0.05, color: coat, blend: 0.05 },
      { bone: "tail2", a: [0, 0.66, -0.5], b: [0, 0.9, -0.46], r: 0.05, r2: 0.045, color: coat, blend: 0.03 },
    ],
    details: [
      ...mirror([
        (s) => ({ bone: `ear${s > 0 ? "L" : "R"}`, shape: cone, color: coat, p: [s * 0.13, 0.7, 0.31], r: [0, 0, s * -0.25], s: [0.075, 0.15, 0.04] }),
        (s) => ({ bone: `ear${s > 0 ? "L" : "R"}`, shape: cone, color: "#f3aeb0", p: [s * 0.13, 0.7, 0.335], r: [0, 0, s * -0.25], s: [0.045, 0.1, 0.03] }),
      ]),
      { bone: "head", shape: ball, color: "#ef8b93", p: [0, 0.575, 0.535], s: [0.025, 0.02, 0.02] },
    ],
    paint: (x, y, z, color) => (z < 0.55 && Math.sin((z * 1.1 + y * 0.5) * 34) > 0.45 && y > 0.4 ? blend(color, rgb("#5d5f69"), 0.8) : y < 0.13 ? rgb("#fff6e8") : color),
    motion: { gait: "walk", short: 0.95, head: 1.12, speed: 0.8, swing: 0.5, leg: 0.27, drop: 0.17, graze: [0.7, 0.3], radius: 0.5, eat: 1, rest: 30 },
  }, eyes([0.085, 0.63, 0.46], 0.048, "#7c7e87", { turn: 0.55 }), legs({ x: 0.09, front: 0.17, back: -0.2, top: 0.28, r: 0.047, foot: 0.015, color: coat }));
}

// Two legs, wings and a short neck. Works for hens, chicks and ducks.
function bird({ body, wing, belly = body, headColor = body, neckRing, beak, legColor, duck = false, comb = true, tail = null }) {
  const headY = duck ? 1.02 : 1;
  const headZ = duck ? 0.42 : 0.34;
  const top = duck ? 0.3 : 0.36;
  const bones = {
    body: [null, 0, 0.5, 0],
    neck: ["body", 0, 0.66, 0.22],
    head: ["neck", 0, headY - 0.1, headZ - 0.02],
    jaw: ["head", 0, headY - 0.04, headZ + 0.16],
    tail: ["body", 0, 0.62, -0.32],
    wingL: ["body", 0.27, 0.66, 0.12],
    wingR: ["body", -0.27, 0.66, 0.12],
  };
  const details = [];
  for (const [name, s] of [["fl", 1], ["fr", -1]]) {
    bones[name] = ["body", s * 0.13, top, 0];
    bones[`${name}2`] = [name, s * 0.13, top * 0.5, 0];
    details.push({ bone: name, shape: latheTemplate([[1, 0], [1, 1]], 6), color: legColor, p: [s * 0.13, top * 0.5, 0], s: [0.032, top * 0.6, 0.032] });
    details.push({ bone: `${name}2`, shape: latheTemplate([[1, 0], [1, 1]], 6), color: legColor, p: [s * 0.13, 0.02, 0], s: [0.028, top * 0.5, 0.028] });
    if (duck) details.push({ bone: `${name}2`, shape: ball, color: legColor, p: [s * 0.13, 0.025, 0.07], s: [0.1, 0.025, 0.13] });
    else for (const turn of [-0.55, 0, 0.55]) details.push({ bone: `${name}2`, shape: ball, color: legColor, p: [s * 0.13 + Math.sin(turn) * 0.07, 0.022, Math.cos(turn) * 0.07], r: [0, turn, 0], s: [0.022, 0.02, 0.09] });
  }
  const clay = [
    { bone: "body", a: [0, 0.52, 0.06], r: 0.32, squash: [0.92, 0.92, 1.12], color: body, blend: 0.14 },
    { bone: "body", a: [0, 0.46, 0.14], r: 0.26, squash: [0.95, 0.9, 1], color: belly, blend: 0.1 },
    { bone: "neck", a: [0, 0.64, 0.2], b: [0, headY - 0.1, headZ - 0.03], r: duck ? 0.15 : 0.19, r2: duck ? 0.115 : 0.14, color: neckRing ?? headColor, blend: 0.12 },
    { bone: "head", a: [0, headY, headZ], r: duck ? 0.19 : 0.175, color: headColor, blend: 0.05 },
    { bone: "tail", a: [0, 0.6, -0.24], b: [0, duck ? 0.68 : 0.82, duck ? -0.46 : -0.42], r: 0.15, r2: duck ? 0.04 : 0.09, squash: [1.1, 0.9, 1], color: tail ?? body, blend: 0.1 },
  ];
  for (const [bone, s] of [["wingL", 1], ["wingR", -1]]) {
    details.push(
      { bone, shape: smoothBall, color: wing, p: [s * 0.3, 0.55, 0], r: [0.25, 0, s * 0.12], s: [0.065, 0.18, 0.27] },
      { bone, shape: ball, color: wing, p: [s * 0.31, 0.5, -0.17], r: [0.35, 0, s * 0.12], s: [0.05, 0.1, 0.18] },
    );
  }
  if (duck) {
    details.push(
      { bone: "head", shape: ball, color: beak, p: [0, headY - 0.03, headZ + 0.24], r: [0.12, 0, 0], s: [0.095, 0.035, 0.14] },
      { bone: "jaw", shape: ball, color: beak, p: [0, headY - 0.065, headZ + 0.21], r: [0.12, 0, 0], s: [0.08, 0.025, 0.12] },
    );
  } else {
    details.push(
      { bone: "head", shape: cone, color: beak, p: [0, headY - 0.02, headZ + 0.14], r: [Math.PI / 2 + 0.15, 0, 0], s: [0.06, 0.16, 0.05] },
      { bone: "jaw", shape: cone, color: beak, p: [0, headY - 0.055, headZ + 0.13], r: [Math.PI / 2 + 0.2, 0, 0], s: [0.045, 0.1, 0.025] },
    );
  }
  if (comb && !duck) {
    details.push(
      ...[[0.1, 0.07], [0.01, 0.085], [-0.09, 0.065]].map(([z, r]) => ({ bone: "head", shape: ball, color: "#e62e2e", p: [0, headY + 0.17, headZ + z], s: [0.03, r, r * 0.75] })),
      ...mirror([(s) => ({ bone: "jaw", shape: ball, color: "#e62e2e", p: [s * 0.035, headY - 0.15, headZ + 0.15], s: [0.03, 0.065, 0.035] })]),
    );
  }
  if (tail && !duck) {
    for (let i = 0; i < 7; i += 1) {
      const a = (i - 3) * 0.2;
      details.push({ bone: "tail", shape: ball, color: i % 2 ? tail : "#1f7a6b", p: [a * 0.35, 0.95 + (i % 2) * 0.05, -0.55 - Math.abs(a) * 0.1], r: [-0.55 - (i % 3) * 0.2, 0, -a], s: [0.045, 0.3, 0.09] });
    }
  }
  const look = eyes(duck ? [0.115, headY + 0.045, headZ + 0.1] : [0.105, headY + 0.035, headZ + 0.09], duck ? 0.05 : 0.048, headColor, { turn: 0.75 });
  return assemble({
    cell: 0.054, bones, clay, details,
    motion: duck
      ? { gait: "bird", short: 1, head: 1.12, speed: 0.75, swing: 0.5, leg: 0.3, drop: 0.24, graze: [1.3, 0.4], radius: 0.7, swim: true, eat: 3, rest: 10 }
      : { gait: "bird", short: 1, head: 1.12, speed: 0.9, swing: 0.65, leg: 0.34, drop: 0.28, graze: [1.35, 0.25], radius: 0.65, peck: true, eat: 3, rest: 10, hop: 0.25 },
  }, look);
}

export const species = {
  cow: () => cow({ coat: "#fffaf0", spots: "#3b3230" }),
  brownCow: () => cow({ coat: "#fff3df", spots: "#a8602f", seed: 2.4 }),
  pig,
  sheep: () => sheep(),
  darkSheep: () => sheep({ wool: "#8a6f5c", face: "#f0dcc2" }),
  goat: () => goat(),
  horse: () => horse(),
  paleHorse: () => horse({ coat: "#e2ad66", mane: "#fff3d6" }),
  hen: () => bird({ body: "#fffdf5", wing: ["#e8dfcd", "#ffffff"], beak: "#ffb02e", legColor: "#f09a26" }),
  brownHen: () => bird({ body: "#c8703a", wing: ["#8f4520", "#d98348"], belly: "#e09a5a", headColor: "#d98348", beak: "#ffb02e", legColor: "#f09a26" }),
  rooster: () => bird({ body: "#a63e22", wing: ["#5a2415", "#c25a2c"], belly: "#7a2c1a", headColor: "#f0a02c", neckRing: "#f0a02c", beak: "#ffd23d", legColor: "#f0b32e", tail: "#214f6e" }),
  chick: () => bird({ body: "#ffd93b", wing: ["#f5b81f", "#ffe36b"], beak: "#ff9a2e", legColor: "#ff9a2e", comb: false }),
  duck: () => bird({ body: "#fffdf5", wing: ["#e3dccb", "#ffffff"], beak: "#ff9a1f", legColor: "#ff8c1a", duck: true }),
  mallard: () => bird({ body: "#b9a893", wing: ["#7d6a57", "#cdbda6"], belly: "#8a5236", headColor: "#1f8a55", neckRing: "#1f8a55", beak: "#ffc93d", legColor: "#ff8c1a", duck: true }),
  duckling: () => bird({ body: "#ffdf4f", wing: ["#eeb92c", "#ffe980"], beak: "#ff9a1f", legColor: "#ff8c1a", duck: true }),
  dog,
  cat,
};
