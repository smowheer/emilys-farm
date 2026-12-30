// Geometry templates and a batcher that bakes the whole static farm into a few
// large meshes. Thousands of planks, leaves and flowers then cost only a
// handful of draw calls, which is what keeps the scene smooth on phones.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const random = createRandom(20261230);
export const between = (min, max) => min + random() * (max - min);
export const pick = (list) => list[Math.floor(random() * list.length)];

export function smoothstep(from, to, value) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function template(pos, nor, idx, uv) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) {
    minY = Math.min(minY, pos[i]);
    maxY = Math.max(maxY, pos[i]);
  }
  return { pos, nor, idx, uv, minY, spanY: Math.max(maxY - minY, 1e-4) };
}

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

const AXES = [
  [0, 1, 2],
  [1, 2, 0],
  [2, 0, 1],
];

// A box whose edges are cut off. Faces share their vertices with the cut
// edges, so the edges shade as if they were rounded.
export function boxTemplate(w, h, d, bevel) {
  const half = [w / 2, h / 2, d / 2];
  const cut = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45);
  const pos = [];
  const nor = [];
  const idx = [];
  const at = new Map();

  for (const [n, u, v] of AXES) {
    for (const sign of [1, -1]) {
      const start = pos.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0];
        const normal = [0, 0, 0];
        p[n] = sign * half[n];
        p[u] = su * (half[u] - cut);
        p[v] = sv * (half[v] - cut);
        normal[n] = sign;
        const signs = [0, 0, 0];
        signs[n] = sign;
        signs[u] = su;
        signs[v] = sv;
        at.set(`${n}:${signs.join()}`, pos.length / 3);
        pos.push(...p);
        nor.push(...normal);
      }
      if (sign > 0) idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
      else idx.push(start, start + 2, start + 1, start, start + 3, start + 2);
    }
  }

  if (cut > 0) {
    const push = (a, b, c) => {
      // Wind each triangle so that it faces away from the centre.
      const p = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      const [A, B, C] = [p(a), p(b), p(c)];
      const e1 = B.map((value, i) => value - A[i]);
      const e2 = C.map((value, i) => value - A[i]);
      const cross = [
        e1[1] * e2[2] - e1[2] * e2[1],
        e1[2] * e2[0] - e1[0] * e2[2],
        e1[0] * e2[1] - e1[1] * e2[0],
      ];
      const outward =
        cross[0] * (nor[a * 3] + nor[b * 3] + nor[c * 3]) +
        cross[1] * (nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1]) +
        cross[2] * (nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2]);
      if (outward > 0) idx.push(a, b, c);
      else idx.push(a, c, b);
    };
    for (const [n, u, v] of AXES) {
      for (const sn of [1, -1]) {
        for (const su of [1, -1]) {
          const corner = (axis, sv) => {
            const signs = [0, 0, 0];
            signs[n] = sn;
            signs[u] = su;
            signs[v] = sv;
            return at.get(`${axis}:${signs.join()}`);
          };
          push(corner(n, -1), corner(n, 1), corner(u, 1));
          push(corner(n, -1), corner(u, 1), corner(u, -1));
        }
      }
    }
    for (const x of [1, -1]) {
      for (const y of [1, -1]) {
        for (const z of [1, -1]) {
          const signs = [x, y, z].join();
          push(at.get(`0:${signs}`), at.get(`1:${signs}`), at.get(`2:${signs}`));
        }
      }
    }
  }
  return template(pos, nor, idx);
}

// Spins an outline of [radius, height] points, listed from bottom to top.
export function latheTemplate(profile, segments = 12, smooth = false) {
  const key = `lathe:${profile.join(";")}:${segments}:${smooth}`;
  return cached(key, () => {
    const pos = [];
    const nor = [];
    const idx = [];
    const normals = [];
    for (let i = 0; i < profile.length - 1; i += 1) {
      const dr = profile[i + 1][0] - profile[i][0];
      const dy = profile[i + 1][1] - profile[i][1];
      const length = Math.hypot(dr, dy) || 1;
      normals.push([dy / length, -dr / length]);
    }
    const normalAt = (segment, point) => {
      if (!smooth) return normals[segment];
      const a = normals[Math.max(0, point - 1)];
      const b = normals[Math.min(normals.length - 1, point)];
      const sum = [a[0] + b[0], a[1] + b[1]];
      const length = Math.hypot(...sum) || 1;
      return [sum[0] / length, sum[1] / length];
    };
    for (let i = 0; i < profile.length - 1; i += 1) {
      const start = pos.length / 3;
      for (const point of [i, i + 1]) {
        const [r, y] = profile[point];
        const [nr, ny] = normalAt(i, point);
        for (let s = 0; s <= segments; s += 1) {
          const angle = (s / segments) * Math.PI * 2;
          pos.push(Math.sin(angle) * r, y, Math.cos(angle) * r);
          nor.push(Math.sin(angle) * nr, ny, Math.cos(angle) * nr);
        }
      }
      for (let s = 0; s < segments; s += 1) {
        const a = start + s;
        const b = a + segments + 1;
        if (profile[i][0] > 0) idx.push(a, a + 1, b);
        if (profile[i + 1][0] > 0) idx.push(a + 1, b + 1, b);
        else if (profile[i][0] > 0) idx.push(a + 1, b + 1, b);
      }
    }
    return template(pos, nor, idx);
  });
}

function fromBuffer(geometry) {
  geometry.deleteAttribute("uv");
  geometry.deleteAttribute("normal");
  const merged = mergeVertices(geometry, 1e-4);
  merged.computeVertexNormals();
  return template(
    Array.from(merged.attributes.position.array),
    Array.from(merged.attributes.normal.array),
    Array.from(merged.index.array),
  );
}

export function ballTemplate(detail = 1) {
  return cached(`ball:${detail}`, () => fromBuffer(new THREE.IcosahedronGeometry(1, detail)));
}

// A ball with soft lumps, used for bushes, tree crowns and stones.
export function lumpTemplate(variant = 0, amount = 0.14, detail = 2) {
  return cached(`lump:${variant}:${amount}:${detail}`, () => {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const p = geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i).normalize();
      const n =
        Math.sin(v.x * 4.1 + variant * 1.7) * Math.cos(v.y * 3.7 + variant) +
        Math.sin(v.z * 5.3 + variant * 2.3 + v.x * 2) * 0.7;
      v.multiplyScalar(1 + n * amount);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    return fromBuffer(geometry);
  });
}

// Extrudes a convex outline of [x, y] points (counter-clockwise) along z.
export function prismTemplate(points, depth) {
  const pos = [];
  const nor = [];
  const idx = [];
  const n = points.length;
  for (const side of [1, -1]) {
    const start = pos.length / 3;
    for (const [x, y] of points) {
      pos.push(x, y, (side * depth) / 2);
      nor.push(0, 0, side);
    }
    for (let i = 1; i < n - 1; i += 1) {
      if (side > 0) idx.push(start, start + i, start + i + 1);
      else idx.push(start, start + i + 1, start + i);
    }
  }
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / length;
    const ny = -(b[0] - a[0]) / length;
    const start = pos.length / 3;
    pos.push(a[0], a[1], depth / 2, b[0], b[1], depth / 2, b[0], b[1], -depth / 2, a[0], a[1], -depth / 2);
    for (let k = 0; k < 4; k += 1) nor.push(nx, ny, 0);
    idx.push(start, start + 2, start + 1, start, start + 3, start + 2);
  }
  return template(pos, nor, idx);
}

// Raw triangles that all shade like the ground below them.
export function cardTemplate(pos, idx, uv, normal = [0, 1, 0]) {
  const nor = [];
  for (let i = 0; i < pos.length; i += 3) nor.push(...normal);
  return template(pos, nor, idx, uv);
}

const CELL = 18;
const swatches = new Map();
function swatch(hex) {
  if (!swatches.has(hex)) {
    const color = new THREE.Color(hex);
    swatches.set(hex, [color.r, color.g, color.b]);
  }
  return swatches.get(hex);
}

class Buffer {
  constructor(Type, size) {
    this.array = new Type(size);
    this.length = 0;
  }

  reserve(extra) {
    if (this.length + extra <= this.array.length) return;
    const grown = new this.array.constructor(Math.max(this.array.length * 2, this.length + extra));
    grown.set(this.array.subarray(0, this.length));
    this.array = grown;
  }

  done() {
    return this.array.slice(0, this.length);
  }
}

class Chunk {
  constructor(withUv) {
    this.pos = new Buffer(Float32Array, 6000);
    this.nor = new Buffer(Int8Array, 8000);
    this.col = new Buffer(Uint16Array, 8000);
    this.sway = new Buffer(Float32Array, 2000);
    this.idx = new Buffer(Uint32Array, 9000);
    this.uv = withUv ? new Buffer(Float32Array, 4000) : null;
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    const vertices = this.pos.length / 3;
    geometry.setAttribute("position", new THREE.BufferAttribute(this.pos.done(), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(this.nor.done(), 4, true));
    geometry.setAttribute("color", new THREE.BufferAttribute(this.col.done(), 4, true));
    geometry.setAttribute("sway", new THREE.BufferAttribute(this.sway.done(), 1));
    if (this.uv) geometry.setAttribute("uv", new THREE.BufferAttribute(this.uv.done(), 2));
    const index = this.idx.done();
    geometry.setIndex(
      new THREE.BufferAttribute(vertices < 65536 ? Uint16Array.from(index) : index, 1),
    );
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const normalMatrix = new THREE.Matrix3();

export class Batch {
  constructor() {
    this.chunks = new Map();
  }

  // color: a hex number, or [bottom, top] for a painted gradient.
  add(bucket, shape, matrix, color, cellKey, options) {
    const key = `${bucket}|${cellKey}`;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = new Chunk(bucket === "leaf");
      this.chunks.set(key, chunk);
    }
    const { sway = 0, swayFrom = 0, hang = false, jitter = 0.05, ground = true, normalFrom } = options;
    const low = swatch(Array.isArray(color) ? color[0] : color);
    const high = swatch(Array.isArray(color) ? color[1] : color);
    const tint = 1 + (random() - 0.5) * 2 * jitter;
    const m = matrix.elements;
    const n = normalMatrix.getNormalMatrix(matrix).elements;
    const { pos, nor, idx, uv } = shape;
    const count = pos.length / 3;
    const base = chunk.pos.length / 3;

    chunk.pos.reserve(count * 3);
    chunk.nor.reserve(count * 4);
    chunk.col.reserve(count * 4);
    chunk.sway.reserve(count);
    chunk.idx.reserve(idx.length);

    for (let i = 0; i < count; i += 1) {
      const x = pos[i * 3];
      const y = pos[i * 3 + 1];
      const z = pos[i * 3 + 2];
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      let nx;
      let ny;
      let nz;
      if (normalFrom) {
        nx = wx - normalFrom[0];
        ny = wy - normalFrom[1];
        nz = wz - normalFrom[2];
      } else {
        const ax = nor[i * 3];
        const ay = nor[i * 3 + 1];
        const az = nor[i * 3 + 2];
        nx = n[0] * ax + n[3] * ay + n[6] * az;
        ny = n[1] * ax + n[4] * ay + n[7] * az;
        nz = n[2] * ax + n[5] * ay + n[8] * az;
      }
      const inverse = 127 / (Math.hypot(nx, ny, nz) || 1);
      const p = chunk.pos;
      p.array[p.length] = wx;
      p.array[p.length + 1] = wy;
      p.array[p.length + 2] = wz;
      p.length += 3;
      const q = chunk.nor;
      q.array[q.length] = nx * inverse;
      q.array[q.length + 1] = ny * inverse;
      q.array[q.length + 2] = nz * inverse;
      q.length += 4;
      const t = (y - shape.minY) / shape.spanY;
      // Darken what stands close to the ground, as if painted with soft shade.
      const shade = tint * (ground ? 0.7 + 0.3 * smoothstep(-0.1, 1.1, wy) : 1) * 65535;
      const c = chunk.col;
      for (let k = 0; k < 3; k += 1) {
        c.array[c.length + k] = Math.min(65535, (low[k] + (high[k] - low[k]) * t) * shade);
      }
      c.array[c.length + 3] = 65535;
      c.length += 4;
      chunk.sway.array[chunk.sway.length] =
        sway * Math.max(0, hang ? swayFrom - wy : wy - swayFrom);
      chunk.sway.length += 1;
    }
    for (let i = 0; i < idx.length; i += 1) chunk.idx.array[chunk.idx.length + i] = base + idx[i];
    chunk.idx.length += idx.length;
    if (chunk.uv) {
      chunk.uv.reserve(uv.length);
      chunk.uv.array.set(uv, chunk.uv.length);
      chunk.uv.length += uv.length;
    }
  }

  build(parent, materials) {
    const meshes = [];
    for (const [key, chunk] of this.chunks) {
      const bucket = key.split("|")[0];
      const mesh = new THREE.Mesh(chunk.geometry(), materials[bucket]);
      mesh.castShadow = bucket !== "detail";
      mesh.receiveShadow = true;
      parent.add(mesh);
      meshes.push(mesh);
    }
    this.chunks.clear();
    return meshes;
  }
}

const scratch = new THREE.Matrix4();
const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const size = new THREE.Vector3();

function compose(p, r, s) {
  position.set(...p);
  quaternion.setFromEuler(euler.set(r[0], r[1], r[2]));
  if (typeof s === "number") size.setScalar(s);
  else size.set(...s);
  return new THREE.Matrix4().compose(position, quaternion, size);
}

const ZERO = [0, 0, 0];

// Draws shapes into a batch, relative to a place on the farm.
export class Pen {
  constructor(batch, matrix = new THREE.Matrix4(), cellKey = null) {
    this.batch = batch;
    this.matrix = matrix;
    this.cellKey = cellKey;
  }

  at(x, y, z, turn = 0, scale = 1) {
    const matrix = this.matrix.clone().multiply(
      compose([x, y, z], Array.isArray(turn) ? turn : [0, turn, 0], scale),
    );
    const cellKey =
      this.cellKey ??
      `${Math.floor(matrix.elements[12] / CELL)},${Math.floor(matrix.elements[14] / CELL)}`;
    return new Pen(this.batch, matrix, cellKey);
  }

  put(bucket, shape, color, p = ZERO, r = ZERO, s = 1, options = {}) {
    scratch.multiplyMatrices(this.matrix, compose(p, r, s));
    this.batch.add(bucket, shape, scratch, color, this.cellKey ?? "all", options);
    return this;
  }

  box(w, h, d, color, p = ZERO, r = ZERO, options = {}) {
    // Rounding is invisible on thin boards, and costs four times the triangles.
    const thin = Math.min(w, h, d);
    const bevel = options.bevel ?? (thin < 0.13 ? 0 : Math.min(0.07, thin * 0.3));
    return this.put(options.bucket ?? "solid", boxTemplate(w, h, d, bevel), color, p, r, 1, options);
  }

  // Stands on p, unlike the box, which is centred on it.
  cylinder(bottom, top, h, color, p = ZERO, r = ZERO, options = {}) {
    const edge = Math.min(0.06, top * 0.3, h * 0.3);
    const shape = latheTemplate(
      [[bottom, 0], [top, h - edge], [Math.max(top - edge, 0.001), h], [0, h]],
      options.segments ?? 10,
    );
    return this.put(options.bucket ?? "solid", shape, color, p, r, 1, options);
  }

  ball(sx, sy, sz, color, p = ZERO, r = ZERO, options = {}) {
    return this.put(options.bucket ?? "solid", ballTemplate(options.detail ?? 1), color, p, r, [sx, sy, sz], options);
  }

  lump(sx, sy, sz, color, p = ZERO, options = {}) {
    const shape = lumpTemplate(options.variant ?? Math.floor(random() * 5), options.amount ?? 0.12, options.detail ?? 2);
    return this.put(options.bucket ?? "solid", shape, color, p, [0, random() * 6, 0], [sx, sy, sz], options);
  }

  lathe(profile, color, p = ZERO, r = ZERO, options = {}) {
    return this.put(
      options.bucket ?? "solid",
      latheTemplate(profile, options.segments ?? 12, options.smooth),
      color, p, r, options.scale ?? 1, options,
    );
  }

  prism(points, depth, color, p = ZERO, r = ZERO, options = {}) {
    return this.put(options.bucket ?? "solid", prismTemplate(points, depth), color, p, r, 1, options);
  }

  // A round bar between two points.
  bar(from, to, radius, color, options = {}) {
    const direction = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const length = direction.length();
    const angles = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
    );
    return this.cylinder(radius, options.end ?? radius, length, color, from, [angles.x, angles.y, angles.z], {
      segments: 7,
      ...options,
    });
  }
}
