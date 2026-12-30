import * as THREE from "three";
import { createRandom } from "./random.js";
import { enliven, shared, CLOUDS } from "./materials.js";
import { FARM, GROUND, WATER_LEVEL, curve, groundHeight, inside, plan, shoreDistance } from "./layout.js";

const width = GROUND.maxX - GROUND.minX;
const depth = GROUND.maxZ - GROUND.minZ;

function paintTile(size, base, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = base;
  context.fillRect(0, 0, size, size);
  // Repeat every stroke around the edges so that the tile has no seams.
  paint((draw) => {
    for (const x of [-size, 0, size]) {
      for (const y of [-size, 0, size]) {
        context.save();
        context.translate(x, y);
        draw(context);
        context.restore();
      }
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function grassTile() {
  const rand = createRandom(3);
  return paintTile(512, "#86bf3c", (stroke) => {
    for (let i = 0; i < 1500; i += 1) {
      const x = rand() * 512;
      const y = rand() * 512;
      const length = 8 + rand() * 15;
      const lean = (rand() - 0.5) * 12;
      const color = ["#97cf48", "#7ab536", "#8fc843", "#74ae35", "#a4d852"][Math.floor(rand() * 5)];
      const alpha = 0.3 + rand() * 0.4;
      stroke((c) => {
        c.globalAlpha = alpha;
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x - 2.4, y);
        c.quadraticCurveTo(x + lean * 0.3, y - length * 0.6, x + lean, y - length);
        c.quadraticCurveTo(x + lean * 0.6, y - length * 0.4, x + 2.4, y);
        c.fill();
      });
    }
  });
}

function dirtTile() {
  const rand = createRandom(5);
  return paintTile(256, "#dcb57c", (stroke) => {
    for (let i = 0; i < 260; i += 1) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 1.5 + rand() * (i < 40 ? 22 : 5);
      const color = i < 40 ? ["#d3a96e", "#e5c18a"][i % 2] : ["#c39760", "#eccb98", "#cda06a"][i % 3];
      stroke((c) => {
        c.globalAlpha = i < 40 ? 0.3 : 0.6;
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
        c.fill();
      });
    }
  });
}

// Red marks paths, green marks bare soil, and blue marks mown grass.
function paintMask() {
  const scale = 5;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = depth * scale;
  const c = canvas.getContext("2d");
  c.fillStyle = "#000";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = "lighter";
  c.scale(scale, scale);
  c.translate(-GROUND.minX, -GROUND.minZ);
  c.lineCap = "round";
  c.lineJoin = "round";
  const steps = 6;
  const level = Math.floor(255 / steps);
  const red = `rgb(${level},0,0)`;
  const soil = `rgb(0,${level},0)`;
  const lawn = `rgb(0,0,${level})`;

  for (const path of plan.paths) {
    const line = curve(path.points, 6);
    for (let i = 0; i < steps; i += 1) {
      c.strokeStyle = red;
      c.lineWidth = path.width * 2 + 1.1 - i * 0.36;
      c.beginPath();
      line.forEach(([x, z], k) => (k ? c.lineTo(x, z) : c.moveTo(x, z)));
      c.stroke();
    }
  }
  const patch = (color, x, z, rx, rz, soft = 1.2) => {
    for (let i = 0; i < steps; i += 1) {
      const grow = soft * (0.5 - i / steps);
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, z, Math.max(0.1, rx + grow), Math.max(0.1, rz + grow), 0, 0, Math.PI * 2);
      c.fill();
    }
  };
  const field = (color, x, z, w, d) => {
    for (let i = 0; i < steps; i += 1) {
      const grow = 0.45 - i * 0.15;
      c.fillStyle = color;
      c.fillRect(x - w / 2 - grow, z - d / 2 - grow, w + grow * 2, d + grow * 2);
    }
  };
  for (const plot of plan.plots) field(soil, plot.x, plot.z, 6.4, 6.4);
  for (const { kind, x, z, rx, rz } of plan.patches) {
    if (kind === "pen") field(lawn, x, z, rx * 2, rz * 2);
    else patch({ dirt: red, soil, lawn }[kind], x, z, rx, rz);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export function createGround(scene) {
  const uniforms = {
    uGrass: { value: grassTile() },
    uDirt: { value: dirtTile() },
    uMask: { value: paintMask() },
  };
  const material = enliven(new THREE.MeshLambertMaterial(), {
    extend(shader) {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float shore;\nvarying float vShore;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShore = shore;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform sampler2D uGrass;
          uniform sampler2D uDirt;
          uniform sampler2D uMask;
          varying float vShore;`,
        )
        .replace(
          "#include <map_fragment>",
          `vec2 at = vFarm.xz;
          vec4 mask = texture2D(uMask, (at - vec2(${GROUND.minX.toFixed(1)}, ${GROUND.minZ.toFixed(1)})) / vec2(${width.toFixed(1)}, ${depth.toFixed(1)}));
          float fine = texture2D(uNoise, at * 0.16).r;
          float broad = texture2D(uNoise, at * 0.013).r;
          float mid = texture2D(uNoise, at * 0.045 + 0.4).r;
          vec3 grass = texture2D(uGrass, at * vec2(0.13, 0.13)).rgb;
          grass = mix(grass, texture2D(uGrass, at.yx * 0.071 + 0.3).rgb, 0.4);
          grass *= mix(vec3(0.80, 0.93, 0.86), vec3(1.14, 1.05, 0.86), smoothstep(0.3, 0.72, broad));
          grass *= 0.9 + 0.2 * mid;
          grass = mix(grass, grass * vec3(1.08, 1.04, 0.93), mask.b * 0.75);
          float wobble = (fine - 0.5) * 0.5;
          vec3 dirt = texture2D(uDirt, at * 0.17).rgb * (0.92 + 0.16 * mid);
          float path = mask.r + wobble;
          // A darker lip where the grass meets the path reads as painted depth.
          grass *= 1.0 - 0.26 * smoothstep(0.16, 0.44, path);
          vec3 ground = mix(grass, dirt * mix(0.8, 1.04, smoothstep(0.5, 0.95, path)), smoothstep(0.42, 0.5, path));
          float soil = mask.g + wobble * 0.7;
          ground = mix(ground, dirt * vec3(0.50, 0.40, 0.36), smoothstep(0.4, 0.52, soil));
          float bank = vShore + (fine - 0.5) * 1.1;
          ground = mix(ground, dirt * vec3(1.08, 1.03, 0.92), smoothstep(0.95, 0.7, bank));
          ground = mix(ground, dirt * vec3(0.62, 0.72, 0.68), smoothstep(0.15, -0.4, bank));
          diffuseColor.rgb = ground;`,
        );
    },
  });
  // Most of the farm is flat, so only tiles with hills or shores need detail.
  const tile = 28;
  for (let minX = GROUND.minX; minX < GROUND.maxX; minX += tile) {
    for (let minZ = GROUND.minZ; minZ < GROUND.maxZ; minZ += tile) {
      const middle = [minX + tile / 2, minZ + tile / 2];
      const flat =
        !inside(plan.water, ...middle, tile / 2 + 1) &&
        minX > FARM.minX - 5 && minZ > FARM.minZ - 5;
      const mesh = new THREE.Mesh(groundTile(minX, minZ, tile, flat ? 1 : 28), material);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
}

function groundTile(minX, minZ, tile, steps) {
  const geometry = new THREE.PlaneGeometry(tile, tile, steps, steps);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(minX + tile / 2, 0, minZ + tile / 2);
  if (steps === 1) {
    geometry.setAttribute("shore", new THREE.Float32BufferAttribute([6, 6, 6, 6], 1));
    return geometry;
  }
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const shore = new Float32Array(p.count);
  // Heights one step beyond the tile keep the shading seamless.
  const row = steps + 3;
  const size = tile / steps;
  const heights = new Float32Array(row * row);
  for (let j = 0; j < row; j += 1) {
    for (let i = 0; i < row; i += 1) heights[j * row + i] = groundHeight(minX + (i - 1) * size, minZ + (j - 1) * size);
  }
  const normal = new THREE.Vector3();
  for (let k = 0; k < p.count; k += 1) {
    const i = (k % (steps + 1)) + 1;
    const j = Math.floor(k / (steps + 1)) + 1;
    p.setY(k, heights[j * row + i]);
    normal.set(
      heights[j * row + i - 1] - heights[j * row + i + 1],
      size * 2,
      heights[(j - 1) * row + i] - heights[(j + 1) * row + i],
    ).normalize();
    n.setXYZ(k, normal.x, normal.y, normal.z);
    shore[k] = Math.min(6, shoreDistance(p.getX(k), p.getZ(k)));
  }
  geometry.setAttribute("shore", new THREE.BufferAttribute(shore, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export function createWater(scene) {
  const { minX, maxX, minZ, maxZ } = plan.water;
  const step = 0.7;
  const positions = [];
  const shores = [];
  const index = [];
  const seen = new Map();
  const vertex = (i, j) => {
    const key = i * 1000 + j;
    if (!seen.has(key)) {
      const x = minX + i * step;
      const z = minZ + j * step;
      seen.set(key, positions.length / 3);
      positions.push(x, WATER_LEVEL, z);
      shores.push(shoreDistance(x, z));
    }
    return seen.get(key);
  };
  for (let i = 0; i < (maxX - minX) / step; i += 1) {
    for (let j = 0; j < (maxZ - minZ) / step; j += 1) {
      const x = minX + (i + 0.5) * step;
      const z = minZ + (j + 0.5) * step;
      if (shoreDistance(x, z) > 1.4) continue;
      const [a, b, c, d] = [vertex(i, j), vertex(i, j + 1), vertex(i + 1, j + 1), vertex(i + 1, j)];
      index.push(a, b, c, a, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("shore", new THREE.Float32BufferAttribute(shores, 1));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, uPond: { value: plan.pond.x }, uFlow: { value: plan.stream.flow } },
    vertexShader: `
      attribute float shore;
      varying float vShore;
      varying vec2 vAt;
      void main() {
        vShore = shore;
        vAt = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uPond;
      uniform float uFlow;
      uniform sampler2D uNoise;
      varying float vShore;
      varying vec2 vAt;
      ${CLOUDS}
      void main() {
        float flow = uFlow * smoothstep(7.0, 13.0, (vAt.x - uPond) * uFlow);
        vec2 drift = vec2(uTime * -0.05 * flow, uTime * 0.012);
        float a = texture2D(uNoise, vAt * vec2(0.075, 0.11) + drift).r;
        float b = texture2D(uNoise, vAt * vec2(0.10, 0.085) - drift.yx * 1.4 + 0.37 + vec2(drift.x, 0.0)).r;
        float depth = smoothstep(0.1, -4.5, vShore + (a - 0.5) * 1.6);
        vec3 color = mix(vec3(0.21, 0.72, 0.74), vec3(0.045, 0.38, 0.62), depth);
        // Bright wavy lines where the two ripple layers cross.
        float lines = 1.0 - smoothstep(0.0, 0.035, abs(a - b));
        color += lines * vec3(0.16, 0.24, 0.24);
        float lap = vShore + 0.13 * sin(uTime * 1.3 + vAt.x * 1.1 + vAt.y * 0.8) + (b - 0.5) * 0.5;
        color = mix(color, vec3(0.86, 0.97, 0.95), smoothstep(-0.42, -0.3, lap) * 0.8);
        float glint = smoothstep(0.80, 0.86, texture2D(uNoise, vAt * 0.31 + uTime * 0.03).r * 0.6 + a * 0.5);
        color += glint * 0.6;
        gl_FragColor = vec4(color * cloudShade(vAt), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

}
