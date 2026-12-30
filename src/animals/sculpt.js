// Sculpts animals the way clay is modelled: rounded pieces are pressed
// together into one smooth skin, which then bends with a skeleton. All of it
// is original geometry made at load time; there are no downloaded models.
import * as THREE from "three";

const parse = (hex) => {
  const color = new THREE.Color(hex);
  return [color.r, color.g, color.b];
};

// Clay: a tapered capsule from a to b, optionally squashed per axis.
function prepare(clay) {
  const { a, b = a, r, r2 = r, squash = [1, 1, 1], blend = 0.12, bone, color } = clay;
  const axis = b.map((value, i) => (value - a[i]) / squash[i]);
  return {
    a, axis, r, r2, squash, blend, bone,
    length2: axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2 || 1e-9,
    color: parse(color),
    shrink: Math.min(...squash),
  };
}

function clayDistance(c, x, y, z) {
  const px = (x - c.a[0]) / c.squash[0];
  const py = (y - c.a[1]) / c.squash[1];
  const pz = (z - c.a[2]) / c.squash[2];
  const t = Math.min(1, Math.max(0, (px * c.axis[0] + py * c.axis[1] + pz * c.axis[2]) / c.length2));
  const d = Math.hypot(px - c.axis[0] * t, py - c.axis[1] * t, pz - c.axis[2] * t);
  return (d - (c.r + (c.r2 - c.r) * t)) * c.shrink;
}

function skinDistance(clays, x, y, z) {
  let d = 1e3;
  for (const c of clays) {
    const e = clayDistance(c, x, y, z);
    const h = Math.max(c.blend - Math.abs(d - e), 0) / c.blend;
    d = Math.min(d, e) - h * h * c.blend * 0.25;
  }
  return d;
}

// Extracts the skin with surface nets, skipping blocks far from the surface.
function extract(clays, cell) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const c of clays) {
    const reach = Math.max(c.r, c.r2);
    for (let k = 0; k < 3; k += 1) {
      const end = c.a[k] + c.axis[k] * c.squash[k];
      min[k] = Math.min(min[k], c.a[k] - reach * c.squash[k], end - reach * c.squash[k]);
      max[k] = Math.max(max[k], c.a[k] + reach * c.squash[k], end + reach * c.squash[k]);
    }
  }
  const pad = cell * 2 + 0.04;
  const block = 5;
  const size = min.map((value, k) => Math.ceil((max[k] - value + pad * 2) / cell / block) * block + 1);
  const origin = min.map((value) => value - pad);
  const [nx, ny, nz] = size;
  const at = (i, j, k) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz).fill(1);
  const half = (block * cell) / 2;
  const reach = Math.hypot(half, half, half) + cell;

  for (let bk = 0; bk < nz - 1; bk += block) {
    for (let bj = 0; bj < ny - 1; bj += block) {
      for (let bi = 0; bi < nx - 1; bi += block) {
        const x = origin[0] + bi * cell + half;
        const y = origin[1] + bj * cell + half;
        const z = origin[2] + bk * cell + half;
        const middle = skinDistance(clays, x, y, z);
        // Squashed pieces report short distances, so only trust the outside
        // when it is clearly far away, and the inside when it is deep.
        const near = Math.abs(middle) < reach * 1.05 + 0.03
          ? clays.filter((c) => clayDistance(c, x, y, z) < middle + reach * 2 + 0.3)
          : null;
        for (let k = bk; k <= bk + block; k += 1) {
          for (let j = bj; j <= bj + block; j += 1) {
            for (let i = bi; i <= bi + block; i += 1) {
              const index = at(i, j, k);
              if (!near) {
                if (field[index] === 1) field[index] = middle;
              } else {
                field[index] = skinDistance(near, origin[0] + i * cell, origin[1] + j * cell, origin[2] + k * cell);
              }
            }
          }
        }
      }
    }
  }

  const points = [];
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const corners = [];
  for (let k = 0; k < 2; k += 1) for (let j = 0; j < 2; j += 1) for (let i = 0; i < 2; i += 1) corners.push([i, j, k]);
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        let mask = 0;
        const v = corners.map(([a, b, c], n) => {
          const value = field[at(i + a, j + b, k + c)];
          if (value < 0) mask |= 1 << n;
          return value;
        });
        if (mask === 0 || mask === 255) continue;
        const sum = [0, 0, 0];
        let count = 0;
        for (let n = 0; n < 8; n += 1) {
          for (let axis = 0; axis < 3; axis += 1) {
            const m = n | (1 << axis);
            if (m === n || v[n] < 0 === v[m] < 0) continue;
            const t = v[n] / (v[n] - v[m]);
            for (let q = 0; q < 3; q += 1) sum[q] += corners[n][q] + (q === axis ? t : 0);
            count += 1;
          }
        }
        vertexOf[at(i, j, k)] = points.length / 3;
        points.push(
          origin[0] + (i + sum[0] / count) * cell,
          origin[1] + (j + sum[1] / count) * cell,
          origin[2] + (k + sum[2] / count) * cell,
        );
      }
    }
  }

  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const inside = field[at(i, j, k)] < 0;
        if (inside !== field[at(i + 1, j, k)] < 0) {
          quad(vertexOf[at(i, j - 1, k - 1)], vertexOf[at(i, j, k - 1)], vertexOf[at(i, j, k)], vertexOf[at(i, j - 1, k)], !inside);
        }
        if (inside !== field[at(i, j + 1, k)] < 0) {
          quad(vertexOf[at(i - 1, j, k - 1)], vertexOf[at(i - 1, j, k)], vertexOf[at(i, j, k)], vertexOf[at(i, j, k - 1)], !inside);
        }
        if (inside !== field[at(i, j, k + 1)] < 0) {
          quad(vertexOf[at(i - 1, j - 1, k)], vertexOf[at(i, j - 1, k)], vertexOf[at(i, j, k)], vertexOf[at(i - 1, j, k)], !inside);
        }
      }
    }
  }
  return { points, index };
}

// model: { cell, bones: { name: [parent, x, y, z] }, clay: [...],
//          details: [{ bone, shape, color, p, r, s }], paint(x, y, z, color) }
export function sculpt(model) {
  const boneNames = Object.keys(model.bones);
  const boneIndex = Object.fromEntries(boneNames.map((name, i) => [name, i]));
  const clays = model.clay.map(prepare);
  clays.forEach((c) => { c.boneAt = boneIndex[c.bone]; });
  const { points, index } = extract(clays, model.cell);

  const position = points.slice();
  const normal = [];
  const color = [];
  const skinIndex = [];
  const skinWeight = [];
  const e = 0.012;

  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
    const n = [
      skinDistance(clays, x + e, y, z) - skinDistance(clays, x - e, y, z),
      skinDistance(clays, x, y + e, z) - skinDistance(clays, x, y - e, z),
      skinDistance(clays, x, y, z + e) - skinDistance(clays, x, y, z - e),
    ];
    const length = Math.hypot(...n) || 1;
    normal.push(n[0] / length, n[1] / length, n[2] / length);

    const distances = clays.map((c) => Math.max(clayDistance(c, x, y, z), -0.02));
    const nearest = Math.min(...distances);
    const weights = new Array(boneNames.length).fill(0);
    let mixed = [0, 0, 0];
    let total = 0;
    clays.forEach((c, k) => {
      const away = distances[k] - nearest;
      weights[c.boneAt] = Math.max(weights[c.boneAt], Math.exp(-away * 22));
      const w = Math.exp(-away * 60);
      for (let q = 0; q < 3; q += 1) mixed[q] += c.color[q] * w;
      total += w;
    });
    mixed = mixed.map((value) => value / total);
    if (model.paint) mixed = model.paint(x, y, z, mixed, n.map((value) => value / length)) ?? mixed;
    // Soft shade under the belly.
    const shade = 0.8 + 0.2 * Math.min(1, Math.max(0, n[1] / length + 0.9));
    color.push(mixed[0] * shade, mixed[1] * shade, mixed[2] * shade);

    const best = weights.map((w, k) => [w, k]).sort((p, q) => q[0] - p[0]).slice(0, 4);
    const sum = best.reduce((s, [w]) => s + w, 0);
    for (let k = 0; k < 4; k += 1) {
      skinIndex.push(best[k]?.[1] ?? 0);
      skinWeight.push((best[k]?.[0] ?? 0) / sum);
    }
  }

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  for (const { bone, shape, color: hex, p, r = [0, 0, 0], s = 1 } of model.details) {
    const scale = typeof s === "number" ? [s, s, s] : s;
    matrix.compose(new THREE.Vector3(...p), quaternion.setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...scale));
    nm.getNormalMatrix(matrix);
    const base = position.length / 3;
    const [low, high] = (Array.isArray(hex) ? hex : [hex, hex]).map(parse);
    for (let i = 0; i < shape.pos.length; i += 3) {
      v.set(shape.pos[i], shape.pos[i + 1], shape.pos[i + 2]);
      const t = (v.y - shape.minY) / shape.spanY;
      v.applyMatrix4(matrix);
      position.push(v.x, v.y, v.z);
      v.set(shape.nor[i], shape.nor[i + 1], shape.nor[i + 2]).applyMatrix3(nm).normalize();
      normal.push(v.x, v.y, v.z);
      color.push(...low.map((value, q) => value + (high[q] - value) * t));
      skinIndex.push(boneIndex[bone], 0, 0, 0);
      skinWeight.push(1, 0, 0, 0);
    }
    for (const i of shape.idx) index.push(base + i);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

// Bone positions in a model are given in the animal's own space.
export function createSkeleton(model) {
  const bones = {};
  const list = [];
  for (const [name, [parent, x, y, z]] of Object.entries(model.bones)) {
    const bone = new THREE.Bone();
    bone.name = name;
    bones[name] = bone;
    list.push(bone);
    if (parent) {
      const [, px, py, pz] = model.bones[parent];
      bone.position.set(x - px, y - py, z - pz);
      bones[parent].add(bone);
    } else {
      bone.position.set(x, y, z);
    }
    bone.userData.rest = bone.position.clone();
  }
  return { bones, list };
}
