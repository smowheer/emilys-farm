import * as THREE from "three";

const canvas = document.querySelector("#farm-canvas");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d5e5);
scene.fog = new THREE.Fog(0xa9d5e5, 115, 215);

const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 260);
const target = new THREE.Vector3(-4, 0, 0);
const cameraOffset = new THREE.Vector3(0, 31, 35);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const terrainWidth = 180;
const terrainDepth = 130;
const green = new THREE.Color();
const groundMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  map: createGrassTexture(),
});

function createGrassTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  let seed = 47;

  for (let i = 0; i < size * size; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const shade = 238 + (seed % 18);
    const offset = i * 4;
    data[offset] = shade;
    data[offset + 1] = shade;
    data[offset + 2] = shade;
    data[offset + 3] = 255;
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(terrainWidth / 5, terrainDepth / 5);
  texture.needsUpdate = true;
  return texture;
}

function terrainHeight(x, z) {
  return (
    0.2 * Math.sin(x * 0.13) +
    0.16 * Math.cos(z * 0.17) +
    0.12 * Math.sin((x + z) * 0.11)
  );
}

function createTerrain() {
  const geometry = new THREE.PlaneGeometry(terrainWidth, terrainDepth, 144, 104);
  const positions = geometry.attributes.position;
  const colors = [];

  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = -positions.getY(i);
    const variation =
      Math.sin(x * 0.31 + z * 0.09) * 0.035 +
      Math.cos(z * 0.38 - x * 0.12) * 0.025;
    positions.setZ(i, terrainHeight(x, z));
    green.setHSL(0.285 + variation, 0.48, 0.39 + variation);
    colors.push(green.r, green.g, green.b);
  }

  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();

  const ground = new THREE.Mesh(geometry, groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);
}

function material(color, roughness = 0.86) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addMesh(geometry, surface, parent = scene) {
  const mesh = new THREE.Mesh(geometry, surface);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, size, color, position, rotation = 0) {
  const box = addMesh(
    new THREE.BoxGeometry(...size),
    typeof color === "number" ? material(color) : color,
    parent,
  );
  box.position.set(...position);
  box.rotation.y = rotation;
  return box;
}

function addSphere(parent, size, color, position, detail = 2) {
  const sphere = addMesh(
    new THREE.IcosahedronGeometry(1, detail),
    typeof color === "number" ? material(color) : color,
    parent,
  );
  sphere.scale.set(...size);
  sphere.position.set(...position);
  return sphere;
}

function addCylinder(parent, top, bottom, height, color, position, segments = 10) {
  const cylinder = addMesh(
    new THREE.CylinderGeometry(top, bottom, height, segments),
    typeof color === "number" ? material(color) : color,
    parent,
  );
  cylinder.position.set(...position);
  return cylinder;
}

function placeAtGround(object, x, z, offset = 0) {
  object.position.set(x, terrainHeight(x, z) + offset, z);
  scene.add(object);
  return object;
}

function addLights() {
  scene.add(new THREE.HemisphereLight(0xe4f5ff, 0x667347, 1.4));

  const sun = new THREE.DirectionalLight(0xffedce, 2.25);
  sun.position.set(-22, 38, 27);
  sun.target.position.set(target.x, target.y, target.z);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);
  return sun;
}

function addRoad(route = [
    [-31, -8],
    [-24, -4],
    [-16, -1],
    [-8, 1],
    [1, 1],
    [9, -1],
    [18, -4],
    [28, -5],
    [36, -3],
  ]) {
  const points = route.map(
    ([x, z]) => new THREE.Vector3(x, terrainHeight(x, z) + 0.035, z),
  );
  const path = new THREE.CatmullRomCurve3(points);
  const vertices = [];
  const indices = [];
  const segments = 120;
  const halfWidth = 0.72;

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const point = path.getPointAt(t);
    const tangent = path.getTangentAt(t);
    const sideX = -tangent.z;
    const sideZ = tangent.x;
    const leftX = point.x + sideX * halfWidth;
    const leftZ = point.z + sideZ * halfWidth;
    const rightX = point.x - sideX * halfWidth;
    const rightZ = point.z - sideZ * halfWidth;
    vertices.push(
      leftX,
      terrainHeight(leftX, leftZ) + 0.025,
      leftZ,
      rightX,
      terrainHeight(rightX, rightZ) + 0.025,
      rightZ,
    );

    if (i < segments) {
      const current = i * 2;
      const next = current + 2;
      indices.push(current, next, current + 1, current + 1, next, next + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const road = addMesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: 0xb18a5d,
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
  road.castShadow = false;
}

function addFence(fromX, fromZ, toX, toZ, postCount = 8) {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const length = Math.hypot(dx, dz);
  const rotation = Math.atan2(-dz, dx);
  const postMaterial = material(0x886546);
  const railMaterial = material(0xd4bb87);

  for (let i = 0; i <= postCount; i += 1) {
    const fraction = i / postCount;
    const x = fromX + dx * fraction;
    const z = fromZ + dz * fraction;
    const post = addCylinder(
      scene,
      0.1,
      0.13,
      0.95,
      postMaterial,
      [x, terrainHeight(x, z) + 0.47, z],
      7,
    );
    post.castShadow = true;

    if (i < postCount) {
      const segmentLength = length / postCount;
      const midpoint = fraction + 0.5 / postCount;
      const midX = fromX + dx * midpoint;
      const midZ = fromZ + dz * midpoint;
      for (const height of [0.35, 0.72]) {
        addBox(
          scene,
          [segmentLength + 0.08, 0.11, 0.12],
          railMaterial,
          [midX, terrainHeight(midX, midZ) + height, midZ],
          rotation,
        );
      }
    }
  }
}

function addTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  placeAtGround(tree, x, z);
  addCylinder(
    tree,
    0.25 * scale,
    0.38 * scale,
    2.2 * scale,
    0x806044,
    [0, 1.1 * scale, 0],
    8,
  );

  const leafColors = [0x477f4d, 0x568b50, 0x699653];
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const puff = addSphere(
      tree,
      [1.25 * scale, 1.15 * scale, 1.15 * scale],
      leafColors[i % leafColors.length],
      [
        Math.cos(angle) * 0.63 * scale,
        (2.55 + (i % 2) * 0.56) * scale,
        Math.sin(angle) * 0.63 * scale,
      ],
      1,
    );
    puff.castShadow = true;
  }
  addSphere(
    tree,
    [1.25 * scale, 1.2 * scale, 1.25 * scale],
    0x5e914e,
    [0, 3.25 * scale, 0],
    1,
  );
  return tree;
}

function addBarn(x = -14, z = -9, scale = 1) {
  const barn = new THREE.Group();
  placeAtGround(barn, x, z);

  const red = material(0xb95242);
  const darkRed = material(0x8e3f36);
  const cream = material(0xf1dfb3);
  const body = addBox(barn, [6.4, 4.2, 5.2], red, [0, 2.1, 0]);
  body.castShadow = true;

  const leftRoof = addBox(
    barn,
    [3.8, 0.3, 5.8],
    0x713d35,
    [-1.28, 4.95, 0],
  );
  leftRoof.rotation.z = 0.68;
  const rightRoof = addBox(
    barn,
    [3.8, 0.3, 5.8],
    0x713d35,
    [1.28, 4.95, 0],
  );
  rightRoof.rotation.z = -0.68;

  for (const side of [-1, 1]) {
    addBox(
      barn,
      [1.3, 2.5, 0.14],
      darkRed,
      [side * 0.68, 1.27, 2.68],
    );
    addBox(
      barn,
      [0.11, 2.5, 0.1],
      cream,
      [side * 0.68, 1.27, 2.78],
    );
  }
  addBox(barn, [2.8, 0.14, 0.12], cream, [0, 2.48, 2.78]);
  addBox(barn, [2.7, 0.11, 0.12], cream, [0, 0.2, 2.78]);
  addBox(barn, [0.78, 0.58, 0.12], 0xb9dce1, [-2.05, 3.18, 2.68]);
  addBox(barn, [0.09, 0.62, 0.1], cream, [-2.05, 3.18, 2.76]);
  addBox(barn, [0.82, 0.09, 0.1], cream, [-2.05, 3.18, 2.76]);

  const siloX = -4.25;
  addCylinder(barn, 1.08, 1.18, 4.3, 0xd7d3c4, [siloX, 2.15, -0.6], 14);
  addCylinder(barn, 0.01, 1.12, 0.9, 0x9d6652, [siloX, 4.72, -0.6], 14);
  barn.scale.setScalar(scale);
}

function addCottage() {
  const house = new THREE.Group();
  const x = 10;
  const z = -15;
  placeAtGround(house, x, z);

  addBox(house, [5.8, 3.8, 4.8], 0xe7c982, [0, 1.9, 0]);
  const leftRoof = addBox(house, [3.5, 0.28, 5.3], 0x8f4e3e, [-1.15, 4.3, 0]);
  leftRoof.rotation.z = 0.65;
  const rightRoof = addBox(house, [3.5, 0.28, 5.3], 0x8f4e3e, [1.15, 4.3, 0]);
  rightRoof.rotation.z = -0.65;

  addBox(house, [1, 2.2, 0.15], 0x805a43, [0.25, 1.1, 2.48]);
  addSphere(house, [0.06, 0.06, 0.06], 0xf2d789, [0.58, 1.15, 2.59], 1);
  for (const windowX of [-1.85, 1.75]) {
    addBox(house, [0.88, 0.82, 0.12], 0x9ed3dc, [windowX, 2.45, 2.48]);
    addBox(house, [0.08, 0.88, 0.1], 0xf8e7c2, [windowX, 2.45, 2.56]);
    addBox(house, [0.92, 0.08, 0.1], 0xf8e7c2, [windowX, 2.45, 2.56]);
  }
  addBox(house, [0.75, 1.65, 0.75], 0x9e5d48, [1.8, 5.05, -0.7]);
}

function addWindmill(x, z) {
  const mill = new THREE.Group();
  placeAtGround(mill, x, z);
  addCylinder(mill, 1.35, 1.9, 7.6, 0xe2d2ab, [0, 3.8, 0], 14);
  const roof = addMesh(
    new THREE.ConeGeometry(1.65, 1.5, 10),
    material(0x87513d),
    mill,
  );
  roof.position.set(0, 8.15, 0);

  const door = addBox(mill, [0.85, 1.55, 0.13], 0x795b43, [0, 0.8, 1.43]);
  door.castShadow = false;
  const sails = new THREE.Group();
  sails.position.set(0, 6.2, 1.48);
  mill.add(sails);
  addSphere(sails, [0.35, 0.35, 0.25], 0x806044, [0, 0, 0], 1);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2;
    const sail = addBox(
      sails,
      [0.3, 2.7, 0.12],
      0xf0e3c2,
      [Math.sin(angle) * 1.1, Math.cos(angle) * 1.1, 0],
    );
    sail.rotation.z = -angle;
  }
}

function addCoop(x, z) {
  const coop = new THREE.Group();
  placeAtGround(coop, x, z);
  addBox(coop, [5.1, 2.8, 4], 0xe7d59f, [0, 1.4, 0]);
  const leftRoof = addBox(coop, [3, 0.24, 4.5], 0x9b5544, [-1, 3.2, 0]);
  leftRoof.rotation.z = 0.62;
  const rightRoof = addBox(coop, [3, 0.24, 4.5], 0x9b5544, [1, 3.2, 0]);
  rightRoof.rotation.z = -0.62;
  addBox(coop, [1, 1.6, 0.14], 0x795b43, [0.55, 0.8, 2.06]);
  addBox(coop, [0.65, 0.5, 0.14], 0xa9d9dc, [-1.4, 1.75, 2.06]);
  addBox(coop, [0.1, 0.58, 0.08], 0xf2e5c4, [-1.4, 1.75, 2.15]);
}

function addPond(x = -1, z = 9, scale = 1) {
  const shoreline = addMesh(
    new THREE.CircleGeometry(1, 48),
    material(0xb3a174),
  );
  shoreline.rotation.x = -Math.PI / 2;
  shoreline.scale.set(4.4 * scale, 3.1 * scale, 1);
  placeAtGround(shoreline, x, z, 0.015);

  const water = addMesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshStandardMaterial({
      color: 0x63b9c5,
      roughness: 0.3,
      metalness: 0.06,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.scale.set(4.05 * scale, 2.78 * scale, 1);
  placeAtGround(water, x, z, 0.04);

  for (const [dx, dz, radius] of [
    [-0.9, -0.55, 0.72],
    [1.15, 0.65, 0.45],
  ]) {
    const ripple = addMesh(
      new THREE.TorusGeometry(radius, 0.035, 6, 32),
      material(0xc7e9dc, 0.45),
    );
    ripple.rotation.x = Math.PI / 2;
    ripple.position.set(
      x + dx * scale,
      terrainHeight(x + dx * scale, z + dz * scale) + 0.07,
      z + dz * scale,
    );
    ripple.scale.set(1.25 * scale, 0.78 * scale, 1);
    ripple.castShadow = false;
  }
}

function addGarden() {
  const centerX = 25;
  const centerZ = 7;
  const soil = material(0x9a6f45);
  const leaf = material(0x548247);
  const vegetable = material(0xc76c45);

  addFence(20, 2, 30, 2, 5);
  addFence(30, 2, 30, 12, 5);
  addFence(30, 12, 20, 12, 5);
  addFence(20, 12, 20, 2, 5);

  for (let row = 0; row < 4; row += 1) {
    const z = centerZ - 2.5 + row * 1.65;
    addBox(
      scene,
      [7.6, 0.18, 0.75],
      soil,
      [centerX, terrainHeight(centerX, z) + 0.12, z],
    );
    for (let col = 0; col < 7; col += 1) {
      const x = centerX - 2.8 + col * 0.93;
      addCylinder(
        scene,
        0.035,
        0.045,
        0.46,
        leaf,
        [x, terrainHeight(x, z) + 0.43, z],
        6,
      );
      addSphere(
        scene,
        [0.24, 0.2, 0.22],
        row % 2 === 0 ? vegetable : 0xe0b44f,
        [x, terrainHeight(x, z) + 0.62, z + 0.05],
        1,
      );
    }
  }
}

function addFieldRows(centerX = 2, baseZ = 17, rowCount = 5, columnCount = 13, rowSpacing = 1.35) {
  const soil = material(0x987044);
  const crop = material(0x72974a);
  const startX = centerX - ((columnCount - 1) * 0.82) / 2;
  const fieldWidth = (columnCount - 1) * 0.82 + 0.9;
  for (let row = 0; row < rowCount; row += 1) {
    const z = baseZ + row * rowSpacing;
    addBox(
      scene,
      [fieldWidth, 0.12, 0.42],
      soil,
      [centerX, terrainHeight(centerX, z) + 0.1, z],
    );
    for (let col = 0; col < columnCount; col += 1) {
      const x = startX + col * 0.82;
      addCylinder(
        scene,
        0.025,
        0.04,
        0.65,
        crop,
        [x, terrainHeight(x, z) + 0.36, z],
        5,
      );
    }
  }
}

function addRocks() {
  for (const [x, z, size] of [
    [-33, 2, 1],
    [34, 15, 0.9],
    [-11, 25, 1.1],
    [35, -19, 1.25],
    [-82, -4, 1.4],
    [74, 46, 1.3],
    [71, -47, 1.1],
  ]) {
    const rock = addSphere(
      scene,
      [size, size * 0.72, size * 0.78],
      0x9b9b81,
      [x, terrainHeight(x, z) + size * 0.3, z],
      1,
    );
    rock.rotation.y = x * 0.4;
  }
}

function addGroundDetails() {
  const grass = material(0x6a9c54);
  const flowerColors = [0xe8c86b, 0xe3a49b, 0xf0e9ca];

  for (let i = 0; i < 110; i += 1) {
    const x = Math.sin(i * 83.1) * 76;
    const z = Math.cos(i * 17.7) * 52;
    if ((x > 18 && z > 0) || (x > 20 && z < -10)) continue;
    const stem = addCylinder(
      scene,
      0.025,
      0.035,
      0.36,
      grass,
      [x, terrainHeight(x, z) + 0.18, z],
      5,
    );
    stem.castShadow = false;
    addSphere(
      scene,
      [0.13, 0.1, 0.13],
      flowerColors[i % flowerColors.length],
      [x, terrainHeight(x, z) + 0.39, z],
      1,
    ).castShadow = false;
  }
}

function addOrchard() {
  const fruits = [material(0xc95f48), material(0xe4b84f), material(0x8caa55)];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const x = -74 + column * 6.5;
      const z = 8 + row * 7;
      const scale = 0.78 + ((row + column) % 3) * 0.08;
      const tree = addTree(x, z, scale);
      for (let fruit = 0; fruit < 4; fruit += 1) {
        const angle = (fruit / 4) * Math.PI * 2 + (row % 2) * 0.6;
        addSphere(
          tree,
          [0.16 * scale, 0.16 * scale, 0.16 * scale],
          fruits[(row + column + fruit) % fruits.length],
          [
            Math.cos(angle) * 0.95 * scale,
            (2.65 + (fruit % 2) * 0.45) * scale,
            Math.sin(angle) * 0.95 * scale,
          ],
          1,
        ).castShadow = false;
      }
    }
  }
}

const animalMaterials = {
  cream: material(0xf4eee0),
  charcoal: material(0x4c4942),
  pink: material(0xeaa496),
  pigPink: material(0xf2b7a5),
  brown: material(0x725742),
  gold: material(0xe5bd66),
  beak: material(0xe49d48),
  red: material(0xc85f4d),
  darkLeg: material(0x655b4f),
  horse: material(0x82563b),
  mane: material(0x49392f),
  goat: material(0x9a7758),
  duck: material(0x8d8750),
};

function addAnimal(kind, x, z, phase) {
  const root = new THREE.Group();
  scene.add(root);
  const isBird = kind === "chicken" || kind === "duck";
  const bodyHeight = isBird ? 0.55 : kind === "horse" ? 1.18 : 0.95;
  const body = new THREE.Group();
  body.position.y = bodyHeight;
  root.add(body);

  const legs = [];
  const legHeight = isBird ? 0.31 : kind === "horse" ? 0.82 : 0.61;
  const legPivotHeight = isBird ? 0.1 : kind === "horse" ? 0.63 : 0.48;
  const legCount = isBird ? 2 : 4;
  const legXs = isBird ? [-0.23, 0.23] : [-0.42, 0.42, -0.42, 0.42];
  const legZs = isBird ? [-0.08, -0.08] : [-0.34, -0.34, 0.34, 0.34];
  const legMaterial = isBird
    ? animalMaterials.beak
    : kind === "horse"
      ? animalMaterials.mane
      : animalMaterials.darkLeg;

  for (let i = 0; i < legCount; i += 1) {
    const pivot = new THREE.Group();
    pivot.position.set(legXs[i], legPivotHeight, legZs[i]);
    root.add(pivot);
    addCylinder(
      pivot,
      isBird ? 0.045 : 0.085,
      isBird ? 0.055 : 0.11,
      legHeight,
      legMaterial,
      [0, -legHeight / 2, 0],
      7,
    );
    legs.push(pivot);
  }

  if (kind === "cow") {
    addSphere(body, [0.96, 0.62, 0.72], animalMaterials.cream, [0, 0, 0]);
    addSphere(body, [0.36, 0.3, 0.055], animalMaterials.charcoal, [-0.48, 0.14, 0.66], 1);
    addSphere(body, [0.28, 0.24, 0.06], animalMaterials.charcoal, [0.42, -0.17, 0.68], 1);
    addSphere(body, [0.43, 0.42, 0.42], animalMaterials.cream, [0, 0.15, 0.67]);
    addSphere(body, [0.36, 0.2, 0.19], animalMaterials.pink, [0, -0.04, 1.02]);
    addSphere(body, [0.11, 0.08, 0.05], 0x463c37, [-0.14, 0.22, 1.01], 1);
    addSphere(body, [0.11, 0.08, 0.05], 0x463c37, [0.14, 0.22, 1.01], 1);
    for (const side of [-1, 1]) {
      addSphere(body, [0.22, 0.12, 0.22], animalMaterials.pink, [side * 0.49, 0.16, 0.6], 1);
      const horn = addMesh(
        new THREE.ConeGeometry(0.11, 0.33, 7),
        material(0xe7d8b8),
        body,
      );
      horn.position.set(side * 0.22, 0.57, 0.57);
    }
  } else if (kind === "pig") {
    addSphere(body, [0.8, 0.55, 0.62], animalMaterials.pigPink, [0, 0, 0]);
    addSphere(body, [0.44, 0.42, 0.41], animalMaterials.pigPink, [0, 0.1, 0.56]);
    addSphere(body, [0.34, 0.23, 0.18], animalMaterials.pink, [0, -0.06, 0.91]);
    addSphere(body, [0.045, 0.08, 0.025], 0x9d665b, [-0.11, -0.05, 1.07], 1);
    addSphere(body, [0.045, 0.08, 0.025], 0x9d665b, [0.11, -0.05, 1.07], 1);
    for (const side of [-1, 1]) {
      const ear = addMesh(
        new THREE.ConeGeometry(0.2, 0.48, 7),
        animalMaterials.pigPink,
        body,
      );
      ear.position.set(side * 0.28, 0.48, 0.55);
      ear.rotation.z = side * -0.4;
      addSphere(body, [0.09, 0.075, 0.045], 0x513f38, [side * 0.17, 0.2, 0.91], 1);
    }
    const tail = addMesh(
      new THREE.TorusGeometry(0.15, 0.04, 7, 14),
      animalMaterials.pigPink,
      body,
    );
    tail.position.set(0, 0.18, -0.65);
  } else if (kind === "goat") {
    addSphere(body, [0.82, 0.55, 0.68], animalMaterials.goat, [0, 0, 0]);
    addSphere(body, [0.34, 0.37, 0.36], animalMaterials.brown, [0, 0.26, 0.56]);
    addSphere(body, [0.22, 0.22, 0.18], animalMaterials.cream, [0, 0.08, 0.86]);
    addSphere(body, [0.07, 0.08, 0.04], 0x332d28, [-0.14, 0.38, 0.84], 1);
    addSphere(body, [0.07, 0.08, 0.04], 0x332d28, [0.14, 0.38, 0.84], 1);
    for (const side of [-1, 1]) {
      const horn = addMesh(
        new THREE.ConeGeometry(0.1, 0.48, 7),
        material(0xe0d4b8),
        body,
      );
      horn.position.set(side * 0.19, 0.7, 0.48);
      horn.rotation.z = side * -0.2;
      addSphere(body, [0.28, 0.1, 0.13], animalMaterials.goat, [side * 0.39, 0.27, 0.52], 1);
    }
    addSphere(body, [0.11, 0.16, 0.12], animalMaterials.brown, [0, -0.22, 0.7], 1);
  } else if (kind === "horse") {
    addSphere(body, [1.02, 0.58, 0.72], animalMaterials.horse, [0, 0, 0]);
    const neck = addSphere(body, [0.34, 0.68, 0.36], animalMaterials.horse, [0, 0.48, 0.48]);
    neck.rotation.x = -0.25;
    addSphere(body, [0.36, 0.41, 0.34], animalMaterials.horse, [0, 0.9, 0.72]);
    addSphere(body, [0.27, 0.2, 0.25], 0xc28b69, [0, 0.69, 1]);
    for (const side of [-1, 1]) {
      addSphere(body, [0.07, 0.07, 0.04], 0x302a25, [side * 0.17, 0.96, 0.98], 1);
      const ear = addMesh(
        new THREE.ConeGeometry(0.12, 0.42, 7),
        animalMaterials.horse,
        body,
      );
      ear.position.set(side * 0.19, 1.3, 0.64);
      ear.rotation.z = side * -0.18;
      addSphere(body, [0.16, 0.27, 0.18], animalMaterials.mane, [side * 0.22, 0.51, 0.55], 1);
    }
    const tail = addMesh(
      new THREE.ConeGeometry(0.19, 0.8, 8),
      animalMaterials.mane,
      body,
    );
    tail.position.set(0, -0.02, -0.72);
    tail.rotation.x = -0.28;
  } else if (kind === "sheep") {
    const woolPositions = [
      [0, 0, 0],
      [-0.48, -0.04, 0.08],
      [0.48, -0.04, 0.08],
      [-0.22, 0.36, 0.12],
      [0.22, 0.36, 0.12],
      [-0.3, -0.32, 0.12],
      [0.3, -0.32, 0.12],
      [0, 0.1, -0.42],
    ];
    for (const position of woolPositions) {
      addSphere(
        body,
        [0.48, 0.43, 0.47],
        position[0] === 0 && position[1] === 0 ? 0xf7f0dd : 0xf2ead4,
        position,
        1,
      );
    }
    addSphere(body, [0.34, 0.36, 0.36], animalMaterials.brown, [0, 0.09, 0.58]);
    addSphere(body, [0.075, 0.07, 0.035], 0x302d29, [-0.13, 0.17, 0.87], 1);
    addSphere(body, [0.075, 0.07, 0.035], 0x302d29, [0.13, 0.17, 0.87], 1);
    addSphere(body, [0.11, 0.09, 0.07], animalMaterials.pink, [0, -0.1, 0.9], 1);
  } else if (kind === "duck") {
    addSphere(body, [0.46, 0.43, 0.58], animalMaterials.duck, [0, 0, 0]);
    addSphere(body, [0.28, 0.28, 0.29], 0xaaa05f, [0, 0.3, 0.4]);
    addSphere(body, [0.23, 0.15, 0.2], animalMaterials.beak, [0, 0.2, 0.66], 1);
    addSphere(body, [0.055, 0.065, 0.04], 0x332d28, [-0.11, 0.35, 0.64], 1);
    addSphere(body, [0.055, 0.065, 0.04], 0x332d28, [0.11, 0.35, 0.64], 1);
    for (const side of [-1, 1]) {
      addSphere(body, [0.29, 0.12, 0.28], 0x716d45, [side * 0.34, 0.02, -0.02], 1);
    }
  } else {
    addSphere(body, [0.42, 0.46, 0.5], animalMaterials.gold, [0, 0, 0]);
    addSphere(body, [0.29, 0.3, 0.28], 0xf0d17e, [0, 0.34, 0.31]);
    addSphere(body, [0.055, 0.07, 0.04], 0x38342e, [-0.11, 0.39, 0.54], 1);
    addSphere(body, [0.055, 0.07, 0.04], 0x38342e, [0.11, 0.39, 0.54], 1);
    const beak = addMesh(new THREE.ConeGeometry(0.12, 0.27, 6), animalMaterials.beak, body);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.28, 0.64);
    const comb = addMesh(new THREE.ConeGeometry(0.1, 0.25, 6), animalMaterials.red, body);
    comb.position.set(0, 0.63, 0.27);
    for (const side of [-1, 1]) {
      addSphere(body, [0.29, 0.12, 0.24], 0xd2a84f, [side * 0.34, 0.02, -0.02], 1);
    }
  }

  const animal = {
    root,
    body,
    legs,
    bodyHeight,
    x,
    z,
    phase,
    speed: isBird ? 0.65 : kind === "horse" ? 0.26 : 0.35,
    travel: isBird ? 1.2 : 1.5,
  };
  root.scale.setScalar(
    kind === "horse" ? 1.2 : kind === "goat" || kind === "duck" ? 1.1 : isBird ? 1.28 : 1.16,
  );
  root.position.set(x, terrainHeight(x, z), z);
  return animal;
}

function populateFarm() {
  addRoad();
  addRoad([[-29, -5], [-37, -12], [-45, -20], [-52, -30]]);
  addRoad([[30, -3], [39, -8], [48, -16], [58, -25]]);
  addRoad([[13, -2.3], [22, 10], [31, 24], [41, 39]]);
  addBarn();
  addBarn(-53, -33, 0.78);
  addCottage();
  addWindmill(58, -27);
  addCoop(42, -23);
  addPond();
  addPond(42, 42, 1.35);
  addGarden();
  addFieldRows();
  addFieldRows(-53, -18, 6, 9, 1.4);
  addFieldRows(52, 26, 8, 11, 1.35);
  addFence(-21, -13, -5, -13, 8);
  addFence(-21, -13, -21, -4, 5);
  addFence(-5, -13, -5, -4, 5);
  addFence(-68, -51, -30, -51, 14);
  addFence(-68, -51, -68, -28, 8);
  addFence(-30, -51, -30, -28, 8);
  addFence(-68, -28, -30, -28, 14);
  addFence(31, -2, 52, -2, 8);
  addFence(52, -2, 52, 15, 7);
  addFence(52, 15, 31, 15, 8);
  addFence(31, 15, 31, -2, 7);
  addRocks();
  addGroundDetails();
  addOrchard();

  [
    [-82, -40, 1.2],
    [-76, -3, 1.1],
    [-41, -56, 1.4],
    [-43, -20, 1.3],
    [-36, 4, 1.1],
    [-32, 23, 1.4],
    [-15, -22, 1.2],
    [0, -26, 1.5],
    [22, -24, 1.2],
    [39, -14, 1.4],
    [43, 4, 1.1],
    [38, 26, 1.5],
    [45, 54, 1.2],
    [64, 16, 1.4],
    [77, -1, 1.3],
    [71, -39, 1.5],
    [29, 58, 1.3],
    [-16, 56, 1.4],
    [-17, 27, 1.4],
  ].forEach(([x, z, scale]) => addTree(x, z, scale));

  return [
    ["cow", -15, 0],
    ["cow", -20, 2],
    ["cow", 36, 4],
    ["cow", 40, 7],
    ["pig", 8, 4],
    ["pig", 5, 8],
    ["pig", -44, 12],
    ["sheep", -4, -5],
    ["sheep", -7, -7],
    ["sheep", -50, -37],
    ["sheep", -47, -39],
    ["chicken", 17, -1],
    ["chicken", 20, 1.2],
    ["chicken", 23, 3],
    ["chicken", 39, -22],
    ["chicken", 42, -20],
    ["goat", -60, -37],
    ["goat", -56, -34],
    ["goat", -52, -39],
    ["horse", -38, -44],
    ["horse", -33, -42],
    ["duck", 37, 39],
    ["duck", 41, 42],
    ["duck", 45, 39],
    ["duck", 47, 43],
  ].map(([kind, x, z], index) => addAnimal(kind, x, z, index * 1.37));
}

const sunLight = addLights();
createTerrain();
const animals = populateFarm();

function updateCamera() {
  camera.position.copy(target).add(cameraOffset);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  sunLight.position.set(target.x - 22, target.y + 38, target.z + 27);
  sunLight.target.position.copy(target);
  sunLight.target.updateMatrixWorld();
}

updateCamera();

const baseHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
// Half the visible width per unit of distance; keeps upright phones from
// seeing only a thin strip of the farm.
const minHalfWidth = 0.25;

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / Math.max(height, 1);
  camera.fov = THREE.MathUtils.radToDeg(
    2 * Math.atan(Math.max(baseHalfFov, minHalfWidth / camera.aspect)),
  );
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  updateAnimationLoop();
}

window.addEventListener("resize", resize);
window.visualViewport?.addEventListener("resize", resize);

let drag;
const right = new THREE.Vector3();
const screenUpOnGround = new THREE.Vector3();
const maxPanX = 60;
const maxPanZ = 40;

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  drag = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("is-dragging");
});

canvas.addEventListener("pointermove", (event) => {
  if (!drag) return;

  const deltaX = event.clientX - drag.x;
  const deltaY = event.clientY - drag.y;
  drag = { x: event.clientX, y: event.clientY };

  right.setFromMatrixColumn(camera.matrixWorld, 0);
  right.y = 0;
  right.normalize();
  screenUpOnGround.setFromMatrixColumn(camera.matrixWorld, 1);
  screenUpOnGround.y = 0;
  screenUpOnGround.normalize();

  const distance = camera.position.distanceTo(target);
  const unitsPerPixel =
    (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) /
    window.innerHeight;
  target.addScaledVector(right, -deltaX * unitsPerPixel);
  target.addScaledVector(screenUpOnGround, deltaY * unitsPerPixel);
  target.x = THREE.MathUtils.clamp(target.x, -maxPanX, maxPanX);
  target.z = THREE.MathUtils.clamp(target.z, -maxPanZ, maxPanZ);
  updateCamera();
});

function endDrag(event) {
  drag = undefined;
  canvas.classList.remove("is-dragging");
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("contextmenu", (event) => event.preventDefault());

function animate(timestamp) {
  if (!isAnimating) return;
  const time = timestamp / 1000;
  for (const animal of animals) {
    const stride = time * animal.speed + animal.phase;
    animal.root.position.x = animal.x + Math.sin(stride) * animal.travel;
    animal.root.position.z = animal.z + Math.sin(stride * 0.7) * animal.travel * 0.5;
    animal.root.position.y = terrainHeight(animal.root.position.x, animal.root.position.z);
    animal.root.rotation.y = Math.cos(stride) * 0.18;
    animal.body.position.y = animal.bodyHeight + Math.abs(Math.sin(stride * 2)) * 0.045;
    animal.legs.forEach((leg, index) => {
      leg.rotation.x = Math.sin(stride * 3 + index * Math.PI) * 0.14;
    });
  }
  renderer.render(scene, camera);
  animationFrame = requestAnimationFrame(animate);
}

let animationFrame;
let isAnimating = false;

function updateAnimationLoop() {
  const shouldAnimate = !document.hidden;
  if (shouldAnimate === isAnimating) return;

  isAnimating = shouldAnimate;
  if (isAnimating) {
    animationFrame = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(animationFrame);
  }
}

document.addEventListener("visibilitychange", updateAnimationLoop);
resize();
