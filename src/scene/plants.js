import { Pen, between, cardTemplate, latheTemplate, pick, random } from "./geometry.js";
import { FARM, groundHeight, inside, isFree, pathDistance, plan, shoreDistance } from "./layout.js";

const leafCard = cardTemplate(
  [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
  [0, 1, 2, 0, 2, 3],
  [0, 0, 1, 0, 1, 1, 0, 1],
);

function blades(count, spread, lean, wide, seedless = false) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + (seedless ? 0 : random());
    const x = Math.cos(angle) * spread * random();
    const z = Math.sin(angle) * spread * random();
    // Each blade turns its flat side towards the usual viewpoint.
    const h = 0.7 + random() * 0.3;
    pos.push(x - wide, 0, z + wide, x + wide, 0, z - wide);
    pos.push(x + Math.cos(angle) * lean, h, z + Math.sin(angle) * lean);
    idx.push(i * 3, i * 3 + 1, i * 3 + 2);
  }
  return cardTemplate(pos, idx);
}

const tufts = Array.from({ length: 6 }, () => blades(6, 0.22, 0.3, 0.05));
const stalks = Array.from({ length: 5 }, () => blades(6, 0.16, 0.22, 0.035));
const reeds = Array.from({ length: 4 }, () => blades(9, 0.35, 0.3, 0.045));
const longLeaves = blades(7, 0.05, 0.62, 0.07, true);

function flowerHead(petals) {
  const pos = [0, 0.05, 0];
  const idx = [];
  const n = petals * 2;
  for (let i = 0; i < n; i += 1) {
    const angle = (i / n) * Math.PI * 2;
    const r = i % 2 ? 0.45 : 1;
    pos.push(Math.cos(angle) * r, i % 2 ? 0 : 0.18, Math.sin(angle) * r);
    idx.push(0, ((i + 1) % n) + 1, i + 1);
  }
  return cardTemplate(pos, idx);
}
const blossom = flowerHead(5);
const daisy = flowerHead(9);

const detail = { bucket: "detail", ground: false };

export function tuft(pen, x, z, scale = 1, color = null) {
  const y = groundHeight(x, z);
  pen.at(x, y, z).put(
    "detail", pick(tufts), color ?? pick([["#6fab33", "#b0e05a"], ["#66a231", "#a3d650"], ["#78b338", "#c0e666"]]),
    [0, 0, 0], [0, 0, 0], [scale, 0.55 * scale, scale],
    { ground: false, sway: 0.1, swayFrom: y, jitter: 0.08 },
  );
}

export function flower(pen, color, { x = 0, z = 0, h = 0.42, size = 0.15, petals = 5, y = 0 } = {}) {
  const sway = { ...detail, sway: 0.1, swayFrom: y };
  pen.put("detail", tufts[0], ["#4d8a2c", "#7cba3f"], [x, y, z], [0, 0, 0], [0.55, h * 0.8, 0.55], sway);
  pen.put("detail", petals > 5 ? daisy : blossom, color, [x, y + h, z], [0.35, random() * 6, 0.35], size, { ...sway, jitter: 0.04 });
  pen.ball(size * 0.33, size * 0.25, size * 0.33, "#f7c531", [x, y + h + size * 0.12, z], [0, 0, 0], { ...sway, detail: 0 });
}

export function bush(pen, size = 1, colors = ["#3f8f2f", "#93cf43"], bloom = null) {
  const sway = { sway: 0.012, swayFrom: 0 };
  for (const [x, z, s] of [[0, 0, 1], [0.62, 0.2, 0.7], [-0.6, 0.25, 0.74], [0.1, 0.5, 0.66]]) {
    pen.lump(0.72 * s * size, 0.68 * s * size, 0.72 * s * size, colors, [x * size, 0.42 * s * size, z * size], { detail: 1, ...sway });
  }
  puffLeaves(pen, [0, 0.38 * size, 0.12 * size], [1.08 * size, 0.72 * size, 0.9 * size], colors, 30, 0.55 * size, sway);
  if (bloom) {
    for (let i = 0; i < 16; i += 1) {
      const a = random() * Math.PI * 2;
      const up = between(0.25, 1);
      const r = Math.sqrt(1 - up * up) * 1.1;
      pen.put("detail", blossom, bloom, [Math.cos(a) * r * size * 1.1, (0.4 + up * 0.72) * size, (Math.sin(a) * r + 0.12) * size], [Math.sin(a) * r, 0, -Math.cos(a) * r], 0.17 * size, { ...detail, ...sway });
    }
  }
}

// Leaf cards scattered over an ellipsoid hide its smooth outline.
function puffLeaves(pen, center, radius, colors, count, size, options) {
  const m = pen.matrix.elements;
  const from = [
    m[0] * center[0] + m[4] * center[1] + m[8] * center[2] + m[12],
    m[1] * center[0] + m[5] * center[1] + m[9] * center[2] + m[13] - radius[1] * 0.5,
    m[2] * center[0] + m[6] * center[1] + m[10] * center[2] + m[14],
  ];
  for (let i = 0; i < count; i += 1) {
    const up = 1 - 1.75 * ((i + 0.5) / count);
    const angle = i * 2.39996 + random() * 0.5;
    const r = Math.sqrt(1 - up * up);
    const nx = Math.cos(angle) * r;
    const nz = Math.sin(angle) * r;
    const light = Math.max(0, up * 0.5 + 0.5);
    pen.put(
      "leaf", leafCard, mixHex(colors[0], colors[1], light),
      [center[0] + nx * radius[0] * 1.07, center[1] + up * radius[1] * 1.07, center[2] + nz * radius[2] * 1.07],
      [-Math.asin(up) + between(-0.35, 0.35), Math.atan2(nx, nz) + between(-0.35, 0.35), random() * 6],
      size * between(0.8, 1.2),
      { ground: false, jitter: 0.09, normalFrom: from, ...options },
    );
  }
}

const mixes = new Map();
function mixHex(a, b, t) {
  const step = Math.round(t * 8);
  const key = a + b + step;
  if (!mixes.has(key)) {
    const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const [x, y] = [parse(a), parse(b)];
    mixes.set(key, `#${x.map((v, i) => Math.round(v + ((y[i] - v) * step) / 8).toString(16).padStart(2, "0")).join("")}`);
  }
  return mixes.get(key);
}

const greens = [
  ["#2f7d2b", "#9ed545"],
  ["#2b7a33", "#7fc744"],
  ["#3f8a28", "#b7dc48"],
];

export function tree(pen, { size = 1, colors = pick(greens), fruit = null, leaves = 26 } = {}) {
  const bark = ["#6d4527", "#9a6a3e"];
  pen.lathe([[0.62, 0], [0.4, 0.3], [0.3, 1], [0.27, 2.4]], bark, [0, 0, 0], [0, 0, 0], { scale: size, segments: 8, smooth: true });
  pen.bar([0, 1.5 * size, 0], [0.8 * size, 2.7 * size, 0.2 * size], 0.13 * size, bark[0]);
  pen.bar([0, 1.4 * size, 0], [-0.75 * size, 2.6 * size, 0.3 * size], 0.13 * size, bark[0]);
  const puffs = [[0, 3.9, 0, 1.45]];
  const around = 5;
  const turn = random() * 6;
  for (let i = 0; i < around; i += 1) {
    const angle = turn + (i / around) * Math.PI * 2;
    puffs.push([Math.cos(angle) * 1.25, 2.75 + (i % 2) * 0.35, Math.sin(angle) * 1.25, between(1.02, 1.25)]);
  }
  for (const [x, y, z, r] of puffs) {
    const lift = (y - 2.4) / 2.2;
    const low = mixHex(colors[0], colors[1], lift * 0.35);
    const high = mixHex(colors[0], colors[1], 0.5 + lift * 0.5);
    const sway = { sway: 0.014, swayFrom: 1.5 * size };
    pen.lump(r * 0.95 * size, r * 0.84 * size, r * 0.95 * size, [low, high], [x * size, y * size, z * size], { detail: 1, ...sway });
    puffLeaves(pen, [x * size, y * size, z * size], [r * 1.02 * size, r * 0.9 * size, r * 1.02 * size], [low, high], leaves, 1.0 * size, sway);
    if (fruit) {
      for (let i = 0; i < 6; i += 1) {
        const a = random() * Math.PI * 2;
        const up = between(-0.35, 0.65);
        const reach = Math.sqrt(1 - up * up) * r * 1.12;
        pen.ball(0.17 * size, 0.18 * size, 0.17 * size, fruit, [(x + Math.cos(a) * reach) * size, (y + up * r) * size, (z + Math.sin(a) * reach) * size], [0, 0, 0], { ...sway, bucket: "detail" });
      }
    }
  }
}

export function pine(pen, size = 1) {
  const colors = pick([["#1f6338", "#4fa04a"], ["#235f33", "#62a848"], ["#1c5a3c", "#439253"]]);
  pen.cylinder(0.28 * size, 0.2 * size, 1.2 * size, "#6d4a2e", [0, 0, 0], [0, 0, 0], { segments: 6 });
  for (let i = 0; i < 4; i += 1) {
    const r = (1.75 - i * 0.38) * size;
    pen.put("solid", latheTemplate([[1, 0], [0.55, 0.45], [0, 1.1]], 9), colors, [0, (0.75 + i * 1.02) * size, 0], [between(-0.05, 0.05), random() * 6, 0], [r, 1.75 * size, r], { sway: 0.01, swayFrom: 1, ground: false });
  }
}

const crops = {
  wheat(pen, x, z) {
    pen.put("detail", pick(stalks), ["#b98a2a", "#eec650"], [x, 0, z], [0, 0, 0], [1.3, 0.9, 1.3], { ground: false, sway: 0.16 });
    for (let i = 0; i < 3; i += 1) {
      pen.ball(0.065, 0.2, 0.065, ["#e0a92f", "#ffdf74"], [x + between(-0.22, 0.22), between(0.82, 1), z + between(-0.22, 0.22)], [between(-0.3, 0.3), 0, between(-0.3, 0.3)], { detail: 0, ground: false, sway: 0.16, bucket: i ? "detail" : "solid" });
    }
  },
  corn(pen, x, z) {
    pen.cylinder(0.05, 0.035, 1.8, ["#4f8f2c", "#8cc443"], [x, 0, z], [0, 0, 0], { segments: 5, sway: 0.05 });
    for (const y of [0.1, 0.6, 1.05]) {
      pen.put("detail", longLeaves, ["#418a2c", "#92cf48"], [x, y, z], [0, y * 5, 0], [0.9, 0.75, 0.9], { ground: false, sway: 0.05 });
    }
    pen.ball(0.1, 0.24, 0.1, ["#f0b323", "#ffe066"], [x + 0.13, 0.95, z + 0.13], [0.3, 0, -0.3], { sway: 0.05, ground: false });
    pen.ball(0.1, 0.24, 0.1, ["#f0b323", "#ffe066"], [x + 0.02, 1.25, z - 0.13], [-0.3, 0, 0], { sway: 0.05, ground: false });
  },
  carrot(pen, x, z) {
    pen.ball(0.15, 0.12, 0.15, "#f58220", [x, 0.13, z], [0, 0, 0], { ground: false });
    pen.put("detail", pick(tufts), ["#3f8f2c", "#8ed14a"], [x, 0.18, z], [0, 0, 0], [1.1, 0.55, 1.1], { ground: false, sway: 0.1 });
  },
  cabbage(pen, x, z) {
    pen.put("detail", flowerLeaf, ["#5a9e46", "#a9d873"], [x, 0.1, z], [0, random() * 6, 0], [0.48, 1.1, 0.48], { ground: false });
    pen.lump(0.27, 0.25, 0.27, ["#7fbb57", "#cdeb95"], [x, 0.3, z], { detail: 1, ground: false });
  },
  strawberry(pen, x, z) {
    pen.lump(0.32, 0.24, 0.32, ["#3c8a2e", "#7cc344"], [x, 0.22, z], { detail: 1, ground: false });
    for (let i = 0; i < 4; i += 1) {
      const a = random() * 6.3;
      pen.ball(0.085, 0.1, 0.085, "#ea2e35", [x + Math.cos(a) * 0.3, between(0.16, 0.36), z + Math.sin(a) * 0.3], [0, 0, 0], { detail: 0, ground: false, bucket: "detail" });
    }
    flower(pen, "#ffffff", { x: x + 0.12, z: z + 0.12, h: 0.45, size: 0.09 });
  },
  pumpkin(pen, x, z) {
    pumpkin(pen.at(x, 0.05, z, random() * 6, between(0.85, 1.15)));
    pen.put("detail", flowerLeaf, ["#3f8a30", "#86c44a"], [x + 0.35, 0.1, z + 0.1], [0, random() * 6, 0], [0.4, 0.8, 0.4], { ground: false });
  },
  sunflower(pen, x, z) {
    const h = between(1.45, 1.8);
    const sway = { ground: false, sway: 0.05 };
    pen.cylinder(0.045, 0.035, h, ["#4a8a2c", "#83bf42"], [x, 0, z], [0, 0, 0], { segments: 5, sway: 0.05 });
    pen.put("detail", longLeaves, ["#418a2c", "#8ccb48"], [x, 0.35, z], [0, 0, 0], [0.8, 0.8, 0.8], sway);
    pen.put("detail", daisy, ["#f7a81b", "#ffd83a"], [x, h, z + 0.05], [0.75, 0, -0.45], [0.4, 0.4, 0.4], sway);
    pen.ball(0.17, 0.07, 0.17, "#6b3d1d", [x + 0.03, h + 0.04, z + 0.09], [0.75, 0, -0.45], sway);
  },
};
const flowerLeaf = flowerHead(5);
const spacing = { wheat: 0.62, corn: 1, carrot: 0.86, cabbage: 1.1, strawberry: 1.05, pumpkin: 1.6, sunflower: 1.1 };

export function pumpkin(pen, size = 0.42) {
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    pen.ball(size * 0.62, size * 0.72, size * 0.62, ["#d9601a", "#ff9a2e"], [Math.cos(a) * size * 0.45, size * 0.68, Math.sin(a) * size * 0.45], [0, 0, 0], { ground: false });
  }
  pen.cylinder(0.05, 0.035, size * 0.5, "#5c7f33", [0, size * 1.2, 0], [0.2, 0, 0.2], { segments: 5, ground: false });
}

function plant(pen, plot) {
  const field = pen.at(plot.x, 0, plot.z);
  const gap = spacing[plot.crop];
  const rows = Math.floor(6 / Math.max(gap, 0.85));
  const rowGap = 6 / rows;
  for (let row = 0; row < rows; row += 1) {
    const z = -3 + rowGap * (row + 0.5);
    field.box(6.1, 0.3, rowGap * 0.72, ["#6d4526", "#96653a"], [0, 0.02, z], [0, 0, 0], { bevel: 0.13, ground: false });
    const lines = plot.crop === "wheat" ? [-0.2, 0.25] : [0];
    for (const line of lines) {
      const count = Math.floor(6 / gap);
      for (let i = 0; i < count; i += 1) {
        crops[plot.crop](
          field.at(0, 0.14, 0),
          -3 + (6 / count) * (i + 0.5) + between(-0.07, 0.07),
          z + line + between(-0.05, 0.05),
        );
      }
    }
  }
}

function lily(pen, x, z) {
  const y = -0.27;
  const disc = latheTemplate([[1, 0], [0, 0.02]], 9);
  for (let i = 0; i < 4; i += 1) {
    const s = between(0.32, 0.58);
    pen.put("detail", disc, ["#3f9a45", "#6cc255"], [x + between(-1, 1), y, z + between(-0.9, 0.9)], [0, random() * 6, 0], [s, 1, s], { ground: false });
  }
  pen.put("detail", daisy, ["#f27fb0", "#ffe3ef"], [x, y + 0.06, z], [0, 0, 0], [0.3, 0.9, 0.3], { ground: false });
  pen.put("detail", daisy, ["#f799c0", "#fff2f7"], [x, y + 0.12, z], [0, 0.4, 0], [0.19, 0.9, 0.19], { ground: false });
}

function scatter(count, area, accept, place) {
  for (let i = 0; i < count; i += 1) {
    const x = between(area.minX, area.maxX);
    const z = between(area.minZ, area.maxZ);
    if (accept(x, z)) place(x, z);
  }
}

const inPen = (x, z, margin = 0.6) => plan.pens.some((pen) => inside(pen, x, z, margin));

function forest(pen) {
  const placed = [];
  const area = { minX: FARM.minX - 44, maxX: FARM.maxX + 28, minZ: FARM.minZ - 44, maxZ: FARM.maxZ + 28 };
  scatter(6800, area, (x, z) => {
    if (inside(FARM, x, z, 2.5) || x + z < FARM.minX + FARM.minZ - 40 || x + z > FARM.maxX + FARM.maxZ + 22) return false;
    if (pathDistance(x, z) < 1.8 || shoreDistance(x, z) < 2) return false;
    return !placed.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 14);
  }, (x, z) => {
    placed.push([x, z]);
    const spot = pen.at(x, groundHeight(x, z) - 0.1, z, random() * 6);
    if (random() < 0.55) pine(spot, between(0.95, 1.5));
    else tree(spot, { size: between(0.85, 1.2), leaves: x > FARM.maxX || z > FARM.maxZ ? 20 : 9 });
  });
}

export function growPlants(batch) {
  const pen = new Pen(batch);
  plan.plots.forEach((plot) => plant(pen, plot));

  const fruits = { apple: "#e23127", orange: "#ff9d1f", lemon: "#f4d02c", cherry: "#c2183f" };
  for (const orchard of plan.orchards) {
    orchard.rows.forEach(({ fruit, trees }, row) => trees.forEach(([x, z]) => {
      tree(pen.at(x, 0, z, random() * 6), { size: between(0.78, 0.9), colors: greens[(row + 1) % 3], fruit: fruits[fruit], leaves: 22 });
    }));
  }

  // Now and then one of the trees is in blossom.
  const blossoms = [["#dc7aa4", "#ffd9e8"], ["#e79bb4", "#fff0f4"]];
  const blossoming = pick([0, 0.12, 0.3]);
  for (const [x, z, size] of plan.trees) {
    tree(pen.at(x, groundHeight(x, z), z, random() * 6), { size, colors: random() < blossoming ? pick(blossoms) : pick(greens) });
  }
  forest(pen);

  // Hedges and flowering bushes.
  const blooms = ["#ff8fc0", "#ffffff", "#ffd23d", "#ff6f61", "#c79bff"];
  scatter(380, FARM, (x, z) => isFree(x, z, 1.1) && !inPen(x, z, 1.2) && !plan.orchards.some((area) => inside(area, x, z)), (x, z) => {
    bush(pen.at(x, 0, z, random() * 6), between(0.6, 1.05), pick([["#3f8f2f", "#93cf43"], ["#2f7f35", "#6fbf45"]]), random() < 0.6 ? pick(blooms) : null);
  });

  // Drifts of meadow flowers, each in one colour.
  scatter(480, FARM, (x, z) => isFree(x, z, 0.8), (x, z) => {
    const color = pick(["#ffffff", "#ffe14a", "#ff86b6", "#b38cff", "#ff7a4d", "#6fb4ff"]);
    const petals = pick([5, 9]);
    const count = inPen(x, z) ? 2 : 5 + Math.floor(random() * 5);
    for (let i = 0; i < count; i += 1) {
      const fx = x + between(-1.3, 1.3);
      const fz = z + between(-1.3, 1.3);
      if (isFree(fx, fz, 0.2)) flower(pen.at(fx, groundHeight(fx, fz), fz), color, { h: between(0.28, 0.5), size: between(0.12, 0.18), petals });
    }
  });

  const under = ({ x, z }, w, d) => ({ minX: x - w, maxX: x + w, minZ: z - d, maxZ: z + d });
  const buildings = [under(plan.house, 3.8, 5.2), under(plan.barn, 4.6, 4.4), under(plan.mill, 2.4, 2.4)];
  scatter(11000, { minX: FARM.minX - 8, maxX: FARM.maxX + 8, minZ: FARM.minZ - 8, maxZ: FARM.maxZ + 8 }, (x, z) => (
    pathDistance(x, z) > 0.05 && shoreDistance(x, z) > 0.8 &&
    !plan.plots.some((plot) => Math.abs(plot.x - x) < 3.5 && Math.abs(plot.z - z) < 3.5) &&
    !buildings.some((area) => inside(area, x, z)) &&
    !plan.patches.some((patch) => (patch.kind === "dirt" || patch.kind === "soil") && Math.hypot((x - patch.x) / (patch.rx + 0.3), (z - patch.z) / (patch.rz + 0.3)) < 1)
  ), (x, z) => tuft(pen, x, z, between(0.6, 1.2)));

  // Reeds, stones and water lilies along the shore.
  const { water } = plan;
  const banks = { minX: Math.max(water.minX, FARM.minX - 14), maxX: Math.min(water.maxX, FARM.maxX + 14), minZ: water.minZ, maxZ: water.maxZ };
  scatter(Math.round((banks.maxX - banks.minX) * (banks.maxZ - banks.minZ) * 1.14), banks, (x, z) => {
    const d = shoreDistance(x, z);
    return d > -0.35 && d < 0.85 && pathDistance(x, z) > 0.8;
  }, (x, z) => {
    const y = groundHeight(x, z);
    const kind = random();
    if (kind < 0.3) {
      const g = between(0.18, 0.5);
      pen.at(x, y, z).lump(g, g * 0.7, g * 0.85, pick([["#8b8f8a", "#c9cbbf"], ["#94897a", "#d6c9b2"]]), [0, g * 0.25, 0], { detail: 1, ground: false });
    } else if (kind < 0.55) {
      const spot = pen.at(x, y, z);
      spot.put("detail", pick(reeds), ["#4c8f36", "#a5cf52"], [0, 0, 0], [0, 0, 0], [1, between(0.9, 1.6), 1], { ground: false, sway: 0.1, swayFrom: y });
      if (random() < 0.5) {
        const sway = { ground: false, sway: 0.1, swayFrom: y };
        spot.cylinder(0.03, 0.02, 1.3, "#6f9a3c", [0, 0, 0], [0, 0, -0.06], { segments: 5, ...sway });
        spot.ball(0.07, 0.2, 0.07, "#7a4a25", [0.08, 1.35, 0], [0, 0, -0.06], sway);
      }
    }
  });
  for (const [x, z] of plan.lilies) lily(pen, x, z);

  scatter(110, FARM, (x, z) => isFree(x, z, 0.5), (x, z) => {
    const g = between(0.15, 0.42);
    pen.at(x, 0, z).lump(g, g * 0.65, g * 0.8, ["#8f8f86", "#cfcdbf"], [0, g * 0.25, 0], { detail: 1 });
  });
}
