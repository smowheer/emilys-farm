import * as THREE from "three";
import { enliven } from "../scene/materials.js";
import { WATER_LEVEL, groundHeight, inside, plan, pondDistance } from "../scene/layout.js";
import { createRandom, farmSeed } from "../scene/random.js";
import { createSkeleton, sculpt } from "./sculpt.js";
import { species } from "./species.js";

const rand = createRandom(farmSeed + 99);
const range = (min, max) => min + rand() * (max - min);
const TAU = Math.PI * 2;
const LEGS = ["fl", "fr", "bl", "br"];
// When each foot lifts, as a share of one stride.
const GAITS = {
  walk: [0.25, 0.75, 0, 0.5],
  trot: [0, 0.5, 0.5, 0],
  gallop: [0.55, 0.7, 0, 0.12],
  bird: [0, 0.5],
};

const models = new Map();
function modelOf(kind) {
  if (!models.has(kind)) {
    const model = species[kind]();
    models.set(kind, { ...model, geometry: sculpt(model) });
  }
  return models.get(kind);
}

const ease = (value, goal, rate, delta) => value + (goal - value) * (1 - Math.exp(-rate * delta));
const turnTo = (from, to) => ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

class Animal {
  constructor(scene, material, { kind, area, x, z, size = 1, baby = false, leader = null, gap = 1, avoid = [], home = null }) {
    const model = modelOf(kind);
    this.kind = kind;
    this.motion = model.motion;
    this.area = area;
    this.avoid = avoid;
    this.leader = leader;
    this.gap = gap;
    this.home = home;
    this.baby = baby;
    this.size = size * 1.18;
    this.x = x;
    this.z = z;
    this.heading = rand() * TAU;
    this.speed = 0;
    this.phase = rand();
    this.clock = rand() * 50;
    this.blinkAt = range(0.5, 4);
    this.earAt = range(1, 5);
    this.goal = null;
    this.action = "idle";
    this.left = range(0.5, 5);
    this.trick = null;
    this.trickAge = 0;
    // Every pose is a blend of these amounts, each easing to its goal.
    this.pose = { walk: 0, run: 0, graze: 0, lie: 0, sleep: 0, yaw: 0, nod: 0, dabble: 0 };
    this.want = { graze: 0, lie: 0, sleep: 0, yaw: 0, nod: 0, dabble: 0 };

    const { bones, list } = createSkeleton(model);
    this.bones = bones;
    this.mesh = new THREE.SkinnedMesh(model.geometry, material);
    this.mesh.add(bones.body);
    this.mesh.bind(new THREE.Skeleton(list));
    const sphere = model.geometry.boundingSphere;
    this.mesh.boundingSphere = new THREE.Sphere(sphere.center.clone(), sphere.radius * 1.35);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.scale.setScalar(this.size);
    this.headScale = model.motion.head * (baby ? 1.2 : 1);
    scene.add(this.mesh);
  }

  allowed(x, z) {
    if (this.motion.swim) {
      if (pondDistance(x, z) > -1.1) return false;
    } else if (!inside(this.area, x, z, -this.motion.radius * this.size)) {
      return false;
    }
    return !this.avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r + this.motion.radius * this.size * 0.6);
  }

  wander(reach = 7) {
    for (let i = 0; i < 12; i += 1) {
      const angle = this.heading + range(-1.9, 1.9);
      const far = range(2, reach);
      const x = this.x + Math.sin(angle) * far;
      const z = this.z + Math.cos(angle) * far;
      if (this.allowed(x, z)) {
        this.goal = [x, z];
        return true;
      }
    }
    // Boxed in: head for the middle.
    const cx = this.motion.swim ? plan.pond.x : (this.area.minX + this.area.maxX) / 2;
    const cz = this.motion.swim ? plan.pond.z + 1 : (this.area.minZ + this.area.maxZ) / 2;
    this.goal = [cx + range(-1.5, 1.5), cz + range(-1.5, 1.5)];
    return true;
  }

  choose() {
    const { motion, want } = this;
    Object.assign(want, { graze: 0, lie: 0, sleep: 0, yaw: 0, nod: 0, dabble: 0 });
    this.goal = null;
    this.running = false;
    const roll = rand();
    const getUp = this.action === "lie";
    if (!getUp && roll < 0.38) {
      this.action = "walk";
      this.left = 14;
      this.wander();
    } else if (roll < 0.7) {
      this.action = motion.swim ? "dabble" : "graze";
      this.left = motion.swim ? range(1.6, 3) : range(motion.eat * 0.6, motion.eat * 1.6);
      if (motion.swim) want.dabble = 1;
      else want.graze = 1;
    } else if (!getUp && !motion.swim && roll < 0.79) {
      this.action = "lie";
      this.left = range(motion.rest, motion.rest * 1.8);
      want.lie = 1;
      want.sleep = rand() < 0.6 ? 1 : 0;
    } else if (roll < 0.87 && motion.run) {
      this.action = "walk";
      this.running = true;
      this.left = 9;
      this.wander(14);
    } else if (roll < 0.94) {
      this.action = "trick";
      this.left = range(1.6, 2.4);
      this.trickAge = 0;
      const tricks = ["shake"];
      if (motion.gait === "bird") tricks.push("flap", "flap", "flap");
      if (motion.hop) tricks.push("hop", "hop");
      if (motion.roll) tricks.push("roll", "roll");
      this.trick = tricks[Math.floor(rand() * tricks.length)];
      if (this.trick === "roll") this.left = 3.4;
    } else {
      this.action = "idle";
      this.left = range(1.5, 4.5);
      want.yaw = range(-0.75, 0.75);
      want.nod = range(-0.15, 0.1);
    }
  }

  follow() {
    // Young ones trail their mother, and explore a little when she stops.
    const { leader } = this;
    const back = this.gap;
    const x = leader.x - Math.sin(leader.heading) * back + Math.cos(leader.heading) * (this.side ?? 0);
    const z = leader.z - Math.cos(leader.heading) * back - Math.sin(leader.heading) * (this.side ?? 0);
    const away = Math.hypot(x - this.x, z - this.z);
    if (away > (this.action === "walk" ? 0.35 : 1.3)) {
      if (this.action !== "walk") Object.assign(this.want, { graze: 0, lie: 0, sleep: 0, yaw: 0, dabble: 0 });
      this.action = "walk";
      this.goal = [x, z];
      this.running = away > 2.4;
      this.left = 2;
    } else if (this.action === "walk") {
      this.left = 0;
    }
  }

  update(delta, others) {
    const { motion, pose, want } = this;
    this.clock += delta;
    this.left -= delta;
    if (this.leader) this.follow();
    if (this.left <= 0) {
      this.trick = null;
      this.choose();
      if (this.leader && this.action === "walk") {
        this.action = "graze";
        this.goal = null;
        want.graze = this.motion.swim ? 0 : 1;
        this.left = range(1, 3);
      }
    }

    let wantSpeed = 0;
    if (this.goal && pose.lie < 0.08) {
      const dx = this.goal[0] - this.x;
      const dz = this.goal[1] - this.z;
      const away = Math.hypot(dx, dz);
      if (away < 0.3) {
        this.goal = null;
        if (!this.leader) this.left = Math.min(this.left, 0.2);
      } else {
        const off = turnTo(this.heading, Math.atan2(dx, dz));
        const rate = (this.running ? 2.6 : 1.7) * delta * (this.baby ? 1.8 : 1);
        this.heading += Math.max(-rate, Math.min(rate, off));
        const base = this.running && motion.run ? motion.run : motion.speed * (this.running ? 1.7 : 1);
        wantSpeed = base * Math.max(0.12, Math.cos(off)) * Math.min(1, away / 0.8 + 0.25);
        if (Math.cos(off) < 0) wantSpeed = 0.12 * motion.speed;
      }
    }
    this.speed = ease(this.speed, wantSpeed, 4, delta);
    let nx = this.x + Math.sin(this.heading) * this.speed * delta;
    let nz = this.z + Math.cos(this.heading) * this.speed * delta;
    for (const other of others) {
      if (other === this) continue;
      const dx = nx - other.x;
      const dz = nz - other.z;
      const room = (motion.radius * this.size + other.motion.radius * other.size) * 0.72;
      const d2 = dx * dx + dz * dz;
      if (d2 < room * room && d2 > 1e-6 && (this.speed > 0.05 || pose.lie < 0.5)) {
        const d = Math.sqrt(d2);
        const push = Math.min(0.6 * delta, room - d);
        nx += (dx / d) * push;
        nz += (dz / d) * push;
      }
    }
    if (this.leader || this.allowed(nx, nz)) {
      this.x = nx;
      this.z = nz;
    } else if (this.speed > 0.05 && !this.stuck) {
      this.stuck = true;
      this.wander();
      this.left = 5;
      this.x = nx;
      this.z = nz;
    } else {
      // Keep walking while turning back towards free ground.
      this.x = nx;
      this.z = nz;
    }
    if (this.speed < 0.05 || this.allowed(nx, nz)) this.stuck = false;

    const pace = this.speed / motion.speed;
    pose.walk = ease(pose.walk, Math.min(1, pace * 1.3), 8, delta);
    pose.run = ease(pose.run, motion.run && this.speed > motion.speed * 1.5 ? 1 : 0, 5, delta);
    for (const name in want) {
      pose[name] = ease(pose[name], want[name], name === "yaw" || name === "nod" ? 3.5 : name === "lie" ? 2.2 : 2.8, delta);
    }
    const stride = 4 * motion.swing * (1 + pose.run * 0.5) * motion.leg * this.size;
    this.phase = (this.phase + (this.speed * delta) / stride) % 1;
    if (this.trick) this.trickAge += delta;
  }

  // Turns the current blend into bone rotations.
  animate(delta) {
    const { bones: b, motion, pose, clock: t } = this;
    const isBird = motion.gait === "bird";
    const swim = motion.swim;
    const walk = pose.walk * (1 - pose.lie);
    const lie = pose.lie;
    const breathe = Math.sin(t * (pose.sleep > 0.5 ? 1.3 : 2.1));
    const beat = this.phase * TAU;
    let lift = 0;
    let pitch = 0;
    let bank = 0;
    let twist = 0;
    let flap = 0;
    let tuck = 0;
    let shake = 0;

    if (this.trick) {
      const age = this.trickAge;
      const fade = Math.min(1, age * 4, Math.max(0, this.left * 3));
      if (this.trick === "hop") {
        const hop = (age % 0.62) / 0.62;
        const active = age < 1.86 ? 1 : 0;
        lift = Math.sin(hop * Math.PI) * motion.hop * active;
        pitch = -Math.cos(hop * Math.PI) * 0.28 * active;
        tuck = Math.sin(hop * Math.PI) * active;
        flap = active * 0.8;
      } else if (this.trick === "flap") {
        flap = fade;
        pitch = -0.4 * fade;
        lift = Math.abs(Math.sin(t * 16)) * 0.05 * fade;
      } else if (this.trick === "shake") {
        shake = Math.sin(t * 34) * fade * Math.max(0, 1 - age * 0.6);
      } else if (this.trick === "roll") {
        // A happy roll on the back in the mud.
        const down = Math.sin(Math.min(1, age / 3.2) * Math.PI);
        bank = Math.min(1, down * 1.5) * 2.5 + Math.sin(t * 9) * 0.25 * down;
        lift = -0.05 * down;
        tuck = down * 0.7;
      }
    }

    const run = pose.run;
    const bob = isBird ? Math.abs(Math.sin(beat)) * 0.035 : Math.abs(Math.sin(beat * (motion.gait === "walk" ? 2 : 1))) * 0.03 * motion.leg;
    const gallop = Math.sin(beat) * run;
    const rest = b.body.userData.rest;
    b.body.position.y = rest.y + lift + bob * walk + Math.max(0, gallop) * 0.16 * motion.leg - lie * motion.drop + breathe * 0.006;
    b.body.position.x = isBird ? Math.sin(beat) * 0.03 * walk * (swim ? 0.3 : 1) : 0;
    b.body.rotation.set(
      pitch + gallop * 0.1 + (isBird ? 0 : 0.012 * Math.sin(beat * 2) * walk),
      twist,
      bank + shake * 0.09 + Math.sin(beat) * walk * (isBird ? (swim ? 0.03 : 0.11) : 0.025),
    );
    const swell = 1 + breathe * 0.012 * (1 + pose.sleep);
    b.body.scale.set(swell, 1, 1);

    // Legs: swing with bent knees, fold when lying down, tuck in the air.
    const gait = GAITS[motion.gait];
    LEGS.forEach((name, i) => {
      const leg = b[name];
      if (!leg) return;
      const front = i < 2;
      const offset = gait[i] * (1 - run) + (GAITS.gallop[i] ?? 0) * run;
      const cycle = (this.phase + offset) * TAU;
      const reach = motion.swing * (1 + run * 0.5) * walk;
      let upper = Math.sin(cycle) * reach;
      let lower = Math.max(0, -Math.cos(cycle)) * (0.75 + run * 0.6) * walk;
      const side = i % 2 ? -1 : 1;
      if (isBird) {
        upper += lie * 1.3;
        lower += lie * -1.5;
        if (swim) {
          upper = 0.5 + Math.sin(t * 5 + i * Math.PI) * 0.5 * (0.3 + walk);
          lower = 0.4;
        }
      } else {
        upper += lie * (front ? -1.25 : -1.15);
        lower += lie * (front ? 2.45 : 0.35);
        if (this.trick === "roll") upper += Math.sin(t * 11 + i * 2) * 0.4 * tuck;
      }
      upper += tuck * (front ? -0.7 : 0.6);
      lower += tuck * 0.9;
      leg.rotation.set(upper, 0, lie * side * (front ? 0.05 : 0.28));
      b[`${name}2`].rotation.x = lower;
    });

    // Head: graze and peck, look around, nod in step, sleep.
    let graze = pose.graze * (1 - lie);
    const [neckDown, headDown] = motion.graze;
    if (motion.peck) graze *= 0.62 + 0.38 * Math.max(0, Math.sin(t * 7) + 0.35 * Math.sin(t * 2.3)) ;
    if (motion.root) graze *= 0.9 + 0.12 * Math.sin(t * 6);
    const stepNod = isBird ? Math.sin(beat * 2) * 0.22 * walk : Math.sin(beat * 2) * 0.05 * walk;
    const doze = pose.sleep * lie;
    b.neck.rotation.set(
      graze * neckDown + stepNod + pose.nod * 0.5 + doze * (isBird ? 0.3 : 0.65) + breathe * 0.012 - run * 0.1 - pitch * 0.5,
      pose.yaw * 0.45 * (1 - graze) + doze * (isBird ? 1.1 : 0.55) + Math.sin(t * 0.9) * 0.18 * graze,
      0,
    );
    b.neck.position.z = b.neck.userData.rest.z + (isBird ? Math.sin(beat * 2) * 0.045 * walk : 0);
    b.head.rotation.set(
      graze * headDown + pose.nod - stepNod * 0.8 + doze * 0.25,
      pose.yaw * 0.55 * (1 - graze) + shake * 0.35,
      shake * 0.25 + Math.sin(t * 0.7) * 0.03,
    );
    b.head.scale.setScalar(this.headScale);
    const chewing = motion.chew && (graze > 0.5 || (lie > 0.6 && pose.sleep < 0.4) || this.action === "idle");
    const munch = chewing || motion.root ? Math.max(0, Math.sin(t * 8)) * (chewing ? 1 : graze) : 0;
    b.jaw.rotation.x = munch * 0.16 + (this.trick === "flap" ? 0.25 : 0) + (motion.wag ? 0.12 + 0.06 * Math.sin(t * 9) : 0);
    b.jaw.position.x = b.jaw.userData.rest.x + (chewing ? Math.cos(t * 8) * 0.025 * motion.leg : 0);

    // Ears flick now and then, and eyes blink.
    this.earAt -= delta;
    if (this.earAt < -0.45) this.earAt = range(0.8, 5);
    const flick = this.earAt < 0 ? Math.sin((this.earAt / -0.45) * Math.PI * 3) * 0.45 : 0;
    if (b.earL) {
      b.earL.rotation.set(run * -0.4, 0, flick + bob * 2 - doze * 0.25);
      b.earR.rotation.set(run * -0.4, 0, -flick * 0.5 - bob * 2 + doze * 0.25);
    }
    this.blinkAt -= delta;
    if (this.blinkAt < -0.16) this.blinkAt = rand() < 0.2 ? 0.12 : range(1.8, 5.5);
    const shut = Math.max(doze > 0.5 ? 1 : 0, this.blinkAt < 0 ? Math.sin((this.blinkAt / -0.16) * Math.PI) : 0);
    b.lidL.scale.setScalar(Math.max(0.02, shut));
    b.lidR.scale.setScalar(Math.max(0.02, shut));

    // Tail: lazy swish with sudden flicks, or an eager wag.
    const swish = motion.wag
      ? Math.sin(t * (this.action === "lie" ? 5 : 13)) * 0.6 * (1 - doze)
      : Math.sin(t * 1.9) * 0.22 + Math.max(0, Math.sin(t * 0.53) - 0.72) * Math.sin(t * 9) * 2.1;
    b.tail.rotation.set(isBird ? pose.dabble * -0.3 : -run * 0.7, isBird ? Math.sin(t * 15) * (0.06 + pose.dabble * 0.4) : 0, isBird ? 0 : swish);
    if (motion.wag) b.tail.rotation.set(0, swish, 0);
    if (b.tail2) b.tail2.rotation.set(-run * 0.4, 0, motion.wag ? swish * 0.4 : Math.sin(t * 1.9 - 0.9) * 0.3 + swish * 0.5);

    if (b.wingL) {
      const beatWing = flap * (0.9 + Math.sin(t * 26) * 0.75);
      const ruffle = Math.max(0, Math.sin(t * 0.7 + 2) - 0.93) * Math.sin(t * 24) * 3;
      b.wingL.rotation.z = beatWing + ruffle * 0.4;
      b.wingR.rotation.z = -beatWing - ruffle * 0.4;
    }

    const { mesh } = this;
    if (swim) {
      const dip = pose.dabble;
      mesh.position.set(this.x, WATER_LEVEL - 0.27 * this.size + Math.sin(t * 2.2) * 0.025, this.z);
      b.body.rotation.x += dip * 1.25;
      b.body.rotation.z += Math.sin(t * 1.7) * 0.04;
      b.neck.rotation.x += dip * 0.5;
    } else {
      mesh.position.set(this.x, groundHeight(this.x, this.z), this.z);
    }
    mesh.rotation.y = this.heading;
  }
}

export function createHerd(scene) {
  const material = enliven(new THREE.MeshLambertMaterial({ vertexColors: true }), { rim: 0.35 });
  const groups = [];
  const all = [];

  const group = (area, avoid, members) => {
    const animals = [];
    for (const [kind, x, z, extra = {}] of members) {
      const { with: mother, ...rest } = extra;
      const animal = new Animal(scene, material, {
        kind, area, avoid, x, z, ...rest,
        leader: mother === undefined ? null : animals[mother],
      });
      animal.side = extra.side;
      animal.animate(0);
      animals.push(animal);
      all.push(animal);
    }
    groups.push(animals);
  };
  const young = (mother, gap, size, side = 0) => ({ with: mother, gap, size, side, baby: true });
  const count = (min, max) => Math.floor(range(min, max + 1));
  const some = (list) => list[Math.floor(rand() * list.length)];

  // Adults find free spots of their own, and young ones start by their mother.
  const fill = (area, adults, families, free) => {
    const members = [];
    const spots = [];
    for (const kind of adults) {
      let x = 0;
      let z = 0;
      for (let i = 0; i < 80; i += 1) {
        x = range(area.minX + 1.8, area.maxX - 1.8);
        z = range(area.minZ + 1.8, area.maxZ - 1.8);
        if (free(x, z) && spots.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > Math.max(1.4, 3.4 - i * 0.03))) break;
      }
      spots.push([x, z]);
      members.push([kind, x, z, { size: { rooster: 1.18, duck: 1.05, mallard: 1.05 }[kind] ?? 1 }]);
    }
    families.forEach(({ kind, size, gap, step = 0, young: litter }, mother) => {
      for (let i = 0; i < litter; i += 1) {
        const side = step ? (i % 2 ? 0.3 : -0.3) * size * 1.4 : i % 2 ? -gap * 0.9 : gap * 0.9;
        members.push([kind, spots[mother][0] + side, spots[mother][1] - 0.4 * (i + 1), young(mother, gap + i * step, size, side)]);
      }
    });
    return members;
  };
  const times = (n, make) => Array.from({ length: n }, make);

  for (const pen of plan.pens) {
    const free = (x, z) => !pen.avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r + 1.3);
    const room = (pen.maxX - pen.minX) * (pen.maxZ - pen.minZ) > 270 ? 1 : 0;
    let adults;
    let families;
    if (pen.type === "cows") {
      adults = times(count(3, 4) + room, () => some(["cow", "brownCow"]));
      families = times(count(1, 2), (_, i) => ({ kind: adults[i], size: 0.55, gap: 1.3, young: 1 }));
    } else if (pen.type === "pigs") {
      adults = times(count(2, 3), () => "pig");
      families = [{ kind: "pig", size: 0.47, gap: 1.1, step: 0.5, young: count(2, 5) }];
    } else if (pen.type === "sheep") {
      adults = times(count(4, 5) + room, () => (rand() < 0.28 ? "darkSheep" : "sheep"));
      families = times(count(1, 3), (_, i) => ({ kind: adults[i], size: 0.55, gap: 1, young: 1 }));
    } else if (pen.type === "goats") {
      adults = times(count(3, 4), () => "goat");
      families = times(count(1, 2), () => ({ kind: "goat", size: 0.58, gap: 1, young: 1 }));
    } else if (pen.type === "horses") {
      adults = times(count(2, 3), () => some(["horse", "paleHorse"]));
      families = [{ kind: adults[0], size: 0.6, gap: 1.5, young: count(0, 1) }];
    } else {
      adults = [some(["hen", "brownHen"]), "rooster", ...times(count(3, 5), () => some(["hen", "brownHen"]))];
      families = [{ kind: "chick", size: 0.42, gap: 0.6, step: 0.38, young: count(3, 6) }];
    }
    group(pen, pen.avoid, fill(pen, adults, families, free));
  }

  const { pond, boat, jetty, house } = plan;
  const afloat = [[boat.x, boat.z, 1.5], [jetty.x, jetty.z + 1.5, 1], [jetty.x, jetty.z + 3.3, 1]];
  const surface = { minX: pond.x - pond.rx, maxX: pond.x + pond.rx, minZ: pond.z - pond.rz, maxZ: pond.z + pond.rz };
  group(null, afloat, fill(
    surface,
    ["duck", ...times(count(2, 4), () => some(["duck", "mallard", "mallard"]))],
    [{ kind: "duckling", size: 0.46, gap: 0.95, step: 0.52, young: count(3, 6) }],
    (x, z) => pondDistance(x, z) < -1.8 && !afloat.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r + 1),
  ));
  const street = { minX: house.x - 6, maxX: house.x + 7, minZ: house.z + 8.1, maxZ: house.roadZ + 1.4 };
  group(street, [[house.x + 3, house.z + 8.8, 0.3]], [["dog", house.x - 1, house.roadZ, { size: 1.15 }]]);
  group({ minX: house.x - 8.8, maxX: house.x - 1.4, minZ: house.z + 1.3, maxZ: house.z + 7.1 }, [[house.x - 6.6, house.z + 5.1, 1.4], [house.x - 4.6, house.z + 3.5, 0.8]], [["cat", house.x - 3.4, house.z + 6.1, { size: 1.3 }]]);

  return {
    all,
    update(delta, target) {
      for (const animals of groups) for (const animal of animals) animal.update(delta, animals);
      for (const animal of all) {
        // Animals outside the view keep wandering but need no skeleton work.
        if (Math.abs(animal.x - target.x) + Math.abs(animal.z - target.z) < 62) animal.animate(delta);
      }
    },
  };
}
