import * as THREE from "three";

const canvas = document.querySelector("#farm-canvas");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d5e5);
scene.fog = new THREE.Fog(0xa9d5e5, 76, 142);

const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 180);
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

const terrainWidth = 110;
const terrainDepth = 76;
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
  const geometry = new THREE.PlaneGeometry(terrainWidth, terrainDepth, 88, 62);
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
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
}

function addRoad() {
  const points = [
    [-31, -8],
    [-24, -4],
    [-16, -1],
    [-8, 1],
    [1, 1],
    [9, -1],
    [18, -4],
    [28, -5],
    [36, -3],
  ].map(([x, z]) => new THREE.Vector3(x, terrainHeight(x, z) + 0.035, z));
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
}

function addBarn() {
  const barn = new THREE.Group();
  const x = -14;
  const z = -9;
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

function addPond() {
  const x = -1;
  const z = 9;
  const shoreline = addMesh(
    new THREE.CircleGeometry(1, 48),
    material(0xb3a174),
  );
  shoreline.rotation.x = -Math.PI / 2;
  shoreline.scale.set(4.4, 3.1, 1);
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
  water.scale.set(4.05, 2.78, 1);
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
    ripple.position.set(x + dx, terrainHeight(x + dx, z + dz) + 0.07, z + dz);
    ripple.scale.set(1.25, 0.78, 1);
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

function addFieldRows() {
  const soil = material(0x987044);
  const crop = material(0x72974a);
  for (let row = 0; row < 5; row += 1) {
    const z = 17 + row * 1.35;
    addBox(
      scene,
      [11, 0.12, 0.42],
      soil,
      [2, terrainHeight(2, z) + 0.1, z],
    );
    for (let col = 0; col < 13; col += 1) {
      const x = -3 + col * 0.82;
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

  for (let i = 0; i < 34; i += 1) {
    const x = Math.sin(i * 83.1) * 35;
    const z = Math.cos(i * 17.7) * 23;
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
};

function addAnimal(kind, x, z, phase) {
  const root = new THREE.Group();
  scene.add(root);
  const body = new THREE.Group();
  body.position.y = kind === "chicken" ? 0.55 : 0.95;
  root.add(body);

  const legs = [];
  const legCount = kind === "chicken" ? 2 : 4;
  const legXs = kind === "chicken" ? [-0.23, 0.23] : [-0.42, 0.42, -0.42, 0.42];
  const legZs = kind === "chicken" ? [-0.08, -0.08] : [-0.34, -0.34, 0.34, 0.34];
  const legMaterial = kind === "chicken" ? animalMaterials.beak : animalMaterials.darkLeg;

  for (let i = 0; i < legCount; i += 1) {
    const pivot = new THREE.Group();
    pivot.position.set(legXs[i], kind === "chicken" ? 0.1 : 0.48, legZs[i]);
    root.add(pivot);
    addCylinder(
      pivot,
      kind === "chicken" ? 0.045 : 0.085,
      kind === "chicken" ? 0.055 : 0.11,
      kind === "chicken" ? 0.31 : 0.61,
      legMaterial,
      [0, kind === "chicken" ? -0.13 : -0.3, 0],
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
    x,
    z,
    phase,
    speed: kind === "chicken" ? 0.65 : 0.35,
    travel: kind === "chicken" ? 1.2 : 1.5,
  };
  root.scale.setScalar(kind === "chicken" ? 1.28 : 1.16);
  root.position.set(x, terrainHeight(x, z), z);
  return animal;
}

function populateFarm() {
  addRoad();
  addBarn();
  addCottage();
  addPond();
  addGarden();
  addFieldRows();
  addFence(-21, -13, -5, -13, 8);
  addFence(-21, -13, -21, -4, 5);
  addFence(-5, -13, -5, -4, 5);
  addRocks();
  addGroundDetails();

  [
    [-43, -20, 1.3],
    [-36, 4, 1.1],
    [-32, 23, 1.4],
    [-15, -22, 1.2],
    [0, -26, 1.5],
    [22, -24, 1.2],
    [39, -14, 1.4],
    [43, 4, 1.1],
    [38, 26, 1.5],
    [18, 29, 1.2],
    [-17, 27, 1.4],
  ].forEach(([x, z, scale]) => addTree(x, z, scale));

  return [
    addAnimal("cow", -15, 0, 0.4),
    addAnimal("pig", 8, 4, 1.7),
    addAnimal("sheep", -4, -5, 2.9),
    addAnimal("chicken", 17, -1, 4.1),
    addAnimal("chicken", 20, 1.2, 5.3),
  ];
}

addLights();
createTerrain();
const animals = populateFarm();

function updateCamera() {
  camera.position.copy(target).add(cameraOffset);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

updateCamera();

const portraitPhone = window.matchMedia("(orientation: portrait) and (max-width: 900px)");

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  updateAnimationLoop();
}

window.addEventListener("resize", resize);
window.visualViewport?.addEventListener("resize", resize);
portraitPhone.addEventListener("change", updateAnimationLoop);

let drag;
const right = new THREE.Vector3();
const screenUpOnGround = new THREE.Vector3();
const maxPanX = 22;
const maxPanZ = 12;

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
    animal.body.position.y =
      (animal.legs.length === 2 ? 0.55 : 0.95) +
      Math.abs(Math.sin(stride * 2)) * 0.045;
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
  const shouldAnimate = !document.hidden && !portraitPhone.matches;
  if (shouldAnimate === isAnimating) return;

  isAnimating = shouldAnimate;
  if (isAnimating) {
    animationFrame = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(animationFrame);
  }
}

document.addEventListener("visibilitychange", updateAnimationLoop);
updateAnimationLoop();
