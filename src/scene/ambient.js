// Small life in the air and on the water: butterflies, bees, birds, chimney
// smoke, ripples and jumping fish.
import * as THREE from "three";
import { ballTemplate, latheTemplate, prismTemplate } from "./geometry.js";
import { FARM, WATER_LEVEL, curve, inside, isFree, plan, shoreDistance } from "./layout.js";
import { createRandom, farmSeed } from "./random.js";

const rand = createRandom(farmSeed + 4242);
const { barn, house, pond } = plan;
const range = (min, max) => min + rand() * (max - min);
const choose = (list) => list[Math.floor(rand() * list.length)];
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3();

function toGeometry({ pos, nor, idx }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geometry.setIndex(Array.from(idx));
  return geometry;
}

function instances(scene, geometry, material, count, shadow = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  scene.add(mesh);
  return mesh;
}

function place(mesh, index, x, y, z, turn, pitch, roll, sx, sy = sx, sz = sx) {
  matrix.compose(position.set(x, y, z), quaternion.setFromEuler(euler.set(pitch, turn, roll)), scale.set(sx, sy, sz));
  mesh.setMatrixAt(index, matrix);
}

function wingGeometry(points) {
  const shape = new THREE.BufferGeometry();
  const pos = points.flatMap(([x, z]) => [x, 0, z]);
  const index = [];
  for (let i = 1; i < points.length - 1; i += 1) index.push(0, i, i + 1);
  shape.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  shape.setAttribute("normal", new THREE.Float32BufferAttribute(points.flatMap(() => [0, 1, 0]), 3));
  shape.setIndex(index);
  return shape;
}

const flat = (color = "#ffffff") => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });

function createButterflies(scene) {
  const colors = ["#ff8a2b", "#ffd93b", "#6fb8ff", "#ff7fb5", "#ffffff", "#b98cff"];
  const wing = wingGeometry([[0, 0.05], [0.18, 0.3], [0.38, 0.24], [0.33, 0.02], [0.36, -0.2], [0.2, -0.28], [0, -0.08]]);
  const count = 44;
  const wings = instances(scene, wing, flat(), count * 2);
  const bodies = instances(scene, toGeometry(ballTemplate(0)), flat("#3a2a22"), count);
  const spots = [];
  while (spots.length < count) {
    const x = range(FARM.minX, FARM.maxX);
    const z = range(FARM.minZ, FARM.maxZ);
    if (isFree(x, z, 0.5)) spots.push([x, z]);
  }
  const all = spots.map(([x, z], i) => {
    const color = new THREE.Color(choose(colors));
    wings.setColorAt(i * 2, color);
    wings.setColorAt(i * 2 + 1, color);
    return { x, z, a: rand() * 9, b: range(0.25, 0.45), reach: range(1.6, 3.6), size: range(0.8, 1.15) };
  });
  return (time) => {
    all.forEach((f, i) => {
      const t = time * f.b + f.a;
      const path = (s) => [
        f.x + Math.sin(s) * f.reach + Math.sin(s * 2.7) * 0.8,
        f.z + Math.cos(s * 0.8) * f.reach + Math.cos(s * 3.1) * 0.7,
      ];
      const [x, z] = path(t);
      const [nx, nz] = path(t + 0.03);
      const turn = Math.atan2(nx - x, nz - z);
      const y = 1.1 + Math.sin(t * 2.3) * 0.45 + Math.sin(time * 9 + f.a) * 0.06;
      const beat = 0.35 + Math.sin(time * 17 + f.a * 5) * 0.85;
      place(wings, i * 2, x, y, z, turn, -0.2, beat, f.size);
      place(wings, i * 2 + 1, x, y, z, turn, -0.2, -beat, -f.size, f.size, f.size);
      place(bodies, i, x, y, z, turn, -0.2, 0, 0.035 * f.size, 0.035 * f.size, 0.17 * f.size);
    });
    wings.instanceMatrix.needsUpdate = true;
    bodies.instanceMatrix.needsUpdate = true;
  };
}

function createBees(scene) {
  const gardens = plan.meadows;
  const count = gardens.length * 12;
  const bodies = instances(scene, toGeometry(ballTemplate(1)), flat("#ffc21f"), count);
  const stripes = instances(scene, toGeometry(latheTemplate([[1.04, -0.5], [1.04, 0.5]], 7)), flat("#3a2a1c"), count);
  const wings = instances(scene, toGeometry(ballTemplate(0)), flat("#f4fbff"), count);
  const all = Array.from({ length: count }, (_, i) => {
    const { bees, flowers } = gardens[i % gardens.length];
    return {
      home: [bees.x + ((i % 3) - 1) * 2.1, bees.z],
      a: rand() * 40,
      x: range(flowers.minX, flowers.maxX),
      z: range(flowers.minZ, flowers.maxZ),
      pace: range(0.1, 0.16),
    };
  });
  return (time) => {
    all.forEach((bee, i) => {
      const at = (s) => {
        const trip = (Math.sin(s * bee.pace * 6.28 + bee.a) + 1) / 2;
        const go = trip * trip * (3 - 2 * trip);
        return [
          bee.home[0] + 0.3 + (bee.x - bee.home[0]) * go + Math.sin(s * 3.1 + bee.a) * 0.3,
          0.75 + Math.sin(go * Math.PI) * 0.9 + Math.sin(s * 5 + bee.a) * 0.1,
          bee.home[1] + 0.7 + (bee.z - bee.home[1]) * go + Math.cos(s * 2.7 + bee.a) * 0.3,
        ];
      };
      const [x, y, z] = at(time);
      const [nx, , nz] = at(time + 0.05);
      const turn = Math.atan2(nx - x, nz - z);
      place(bodies, i, x, y, z, turn, 0, 0, 0.085, 0.085, 0.13);
      place(stripes, i, x, y, z, turn, Math.PI / 2, 0, 0.085, 0.06, 0.085);
      place(wings, i, x, y + 0.09, z, turn, 0, Math.sin(time * 60 + i) * 0.4, 0.15, 0.015, 0.06);
    });
    for (const mesh of [bodies, stripes, wings]) mesh.instanceMatrix.needsUpdate = true;
  };
}

function createBirds(scene) {
  const count = 7;
  const start = rand() * 12;
  const wing = wingGeometry([[0, 0.18], [0.55, 0.22], [1.15, -0.12], [0.55, -0.12], [0, -0.16]]);
  const wings = instances(scene, wing, flat("#f7fbff"), count * 2, true);
  const bodies = instances(scene, toGeometry(ballTemplate(1)), flat("#ffffff"), count, true);
  return (time) => {
    // The flock crosses the farm on a wide loop.
    const t = time * 0.066;
    for (let i = 0; i < count; i += 1) {
      const row = Math.ceil(i / 2);
      const s = t - row * 0.022;
      const loop = (k) => [Math.sin(k + start) * 60, Math.sin((k + start) * 1.5 + 0.8) * 48];
      const [x, z] = loop(s);
      const [nx, nz] = loop(s + 0.01);
      const turn = Math.atan2(nx - x, nz - z);
      const side = (i % 2 ? 1 : -1) * row * 1.1;
      const px = x + Math.cos(turn) * side;
      const pz = z - Math.sin(turn) * side;
      const y = 11.5 + Math.sin(time * 0.7 + i) * 0.4;
      const glide = Math.max(0, Math.sin(time * 0.5 + row * 0.3));
      const beat = Math.sin(time * 9 - row) * 0.6 * (1 - glide * 0.85) + 0.12;
      place(wings, i * 2, px, y, pz, turn, 0, beat, 1);
      place(wings, i * 2 + 1, px, y, pz, turn, 0, -beat, -1, 1, 1);
      place(bodies, i, px, y, pz, turn, 0, 0, 0.16, 0.14, 0.42);
    }
    wings.instanceMatrix.needsUpdate = true;
    bodies.instanceMatrix.needsUpdate = true;
  };
}

function createSmoke(scene) {
  const count = 9;
  const puffs = instances(scene, toGeometry(ballTemplate(2)), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#8f9499", transparent: true, opacity: 0.5, depthWrite: false }), count);
  return (time) => {
    for (let i = 0; i < count; i += 1) {
      const age = (time * 0.13 + i / count) % 1;
      const size = (0.25 + age * 0.75) * Math.min(1, age * 8) * Math.min(1, (1 - age) * 2.5);
      place(puffs, i, house.x + 1.9 + age * age * 3.4 + Math.sin(time * 0.8 + i * 2) * 0.2 * age, 7.4 + age * 4.6, house.z - 1.3 + age * 0.8, i, 0, 0, size);
    }
    puffs.instanceMatrix.needsUpdate = true;
  };
}

function createRipples(scene, swimmers) {
  const count = swimmers.length * 2 + 3;
  const ring = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
  const rings = instances(scene, ring, new THREE.MeshBasicMaterial({ color: "#e8fbff", transparent: true, opacity: 0.5, depthWrite: false }), count);
  const state = Array.from({ length: count }, (_, i) => ({ age: (i % 2) / 2, x: 0, z: -999, top: 1 }));

  const fish = instances(scene, toGeometry(ballTemplate(1)), flat("#ff8a3c"), 1);
  const fin = instances(scene, toGeometry(prismTemplate([[0, 0], [0.5, 0.45], [0.5, -0.45]], 0.1)), flat("#ff6a2a"), 1);
  const leap = { wait: 3, age: 2, x: 0, z: 0, turn: 0 };

  return (time, delta) => {
    state.forEach((r, i) => {
      if (i < swimmers.length * 2) {
        const duck = swimmers[i >> 1];
        r.age += delta * 0.5;
        if (r.age >= 1) {
          r.age -= 1;
          r.x = duck.x;
          r.z = duck.z;
          r.top = duck.size * (duck.speed > 0.1 || duck.pose.dabble > 0.3 ? 1.25 : 0.75);
        }
      } else {
        r.age += delta * 0.7;
      }
      const wide = r.age < 1 ? r.top * (0.3 + r.age) * Math.min(1, (1 - r.age) * 4) : 0;
      place(rings, i, r.x, WATER_LEVEL + 0.02, r.z, 0, 0, 0, wide, 1, wide);
    });
    rings.instanceMatrix.needsUpdate = true;

    leap.wait -= delta;
    if (leap.wait < 0) {
      leap.wait = range(4, 9);
      leap.age = 0;
      leap.x = pond.x + range(-3.6, 3.6);
      leap.z = pond.z + range(-1.5, 2.6);
      leap.turn = rand() * 6.28;
      Object.assign(state[count - 1], { age: 0, x: leap.x, z: leap.z, top: 1.3 });
    }
    const before = leap.age;
    leap.age += delta / 0.95;
    const t = leap.age;
    const x = leap.x + Math.sin(leap.turn) * t * 2;
    const z = leap.z + Math.cos(leap.turn) * t * 2;
    if (before < 1 && t >= 1) Object.assign(state[count - 2], { age: 0, x, z, top: 1.6 });
    const size = t < 1 ? 1 : 0;
    const y = WATER_LEVEL - 0.25 + Math.sin(Math.min(1, t) * Math.PI) * 1.7;
    const pitch = -Math.cos(Math.min(1, t) * Math.PI) * 1.1;
    place(fish, 0, x, y, z, leap.turn, pitch, 0, 0.13 * size, 0.2 * size, 0.38 * size);
    const back = Math.cos(pitch) * 0.33;
    place(fin, 0, x - Math.sin(leap.turn) * back, y + Math.sin(pitch) * 0.33, z - Math.cos(leap.turn) * back, leap.turn + Math.PI / 2 + Math.sin(time * 30) * 0.4, 0, 0, 0.55 * size);
    fish.instanceMatrix.needsUpdate = true;
    fin.instanceMatrix.needsUpdate = true;
  };
}

// Sparrows hop about on paths and roofs, pecking.
function createSparrows(scene) {
  const spots = [[barn.x + 0.4, barn.z + 2.6, 8.5], [barn.x, barn.z + 3.6, 8.5], [house.x, house.z + 0.6, 6.55], [barn.x + 1, barn.z + 9.9, 0], [barn.x + 3, barn.z + 9, 0]];
  const roads = plan.paths.filter((path) => path.kind !== "spur").map((path) => curve(path.points, 6));
  for (let i = 0; i < 300 && spots.length < 20; i += 1) {
    const [x, z] = choose(choose(roads));
    if (inside(FARM, x, z) && shoreDistance(x, z) > 2) spots.push([x, z, 0]);
  }
  const bodies = instances(scene, toGeometry(ballTemplate(1)), flat("#a8703f"), spots.length, true);
  const heads = instances(scene, toGeometry(ballTemplate(1)), flat("#7d4a26"), spots.length);
  const beaks = instances(scene, toGeometry(latheTemplate([[1, 0], [0, 1]], 5)), flat("#ffb02e"), spots.length);
  const tails = instances(scene, toGeometry(ballTemplate(0)), flat("#6a3f22"), spots.length);
  const all = spots.map(([x, z, y]) => ({ x, z, y, ox: x, oz: z, turn: rand() * 6, hop: 1, wait: range(0, 3), a: rand() * 9 }));
  return (time, delta) => {
    all.forEach((s, i) => {
      s.wait -= delta;
      if (s.wait < 0) {
        s.wait = rand() < 0.6 ? 0.3 : range(1, 3.5);
        s.hop = 0;
        const homeward = Math.atan2(s.ox - s.x, s.oz - s.z);
        s.turn = Math.hypot(s.ox - s.x, s.oz - s.z) > (s.y ? 0.25 : 1.4) ? homeward : s.turn + range(-1.2, 1.2);
      }
      if (s.hop < 1) {
        s.hop = Math.min(1, s.hop + delta * 5);
        const step = s.y ? 0.15 : 1.4;
        s.x += Math.sin(s.turn) * delta * step;
        s.z += Math.cos(s.turn) * delta * step;
      }
      const y = s.y + 0.17 + Math.sin(s.hop * Math.PI) * 0.16;
      const peck = Math.max(0, Math.sin(time * 6 + s.a) * (Math.sin(time * 0.9 + s.a) > 0.2 ? 1 : 0));
      const [fx, fz] = [Math.sin(s.turn), Math.cos(s.turn)];
      place(bodies, i, s.x, y, s.z, s.turn, -0.3 + peck * 0.6, 0, 0.12, 0.12, 0.17);
      const reach = 0.14 + peck * 0.05;
      const hy = y + 0.13 - peck * 0.17;
      place(heads, i, s.x + fx * reach, hy, s.z + fz * reach, s.turn, 0, 0, 0.09);
      place(beaks, i, s.x + fx * (reach + 0.07), hy, s.z + fz * (reach + 0.07), s.turn, Math.PI / 2 + peck * 0.7, 0, 0.035, 0.08, 0.035);
      place(tails, i, s.x - fx * 0.2, y + 0.05 + peck * 0.08, s.z - fz * 0.2, s.turn, 0.35, 0, 0.05, 0.02, 0.14);
    });
    for (const mesh of [bodies, heads, beaks, tails]) mesh.instanceMatrix.needsUpdate = true;
  };
}

export function createAmbientLife(scene, herd) {
  const updates = [
    createButterflies(scene),
    createBees(scene),
    createBirds(scene),
    createSmoke(scene),
    createSparrows(scene),
    createRipples(scene, herd.all.filter((animal) => animal.motion.swim)),
  ];
  return (time, delta) => updates.forEach((update) => update(time, delta));
}
