import * as THREE from "three";
import { createRandom } from "./geometry.js";

// Shared by every material, so wind and drifting clouds stay in step.
export const shared = {
  uTime: { value: 0 },
  uNoise: { value: createNoiseTexture() },
};

function createNoiseTexture() {
  const size = 128;
  const rand = createRandom(7);
  const values = new Float32Array(size * size);
  for (const [cells, weight] of [[4, 0.5], [8, 0.28], [16, 0.14], [32, 0.08]]) {
    const grid = Array.from({ length: cells * cells }, rand);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const gx = (x / size) * cells;
        const gy = (y / size) * cells;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = (gx - x0) ** 2 * (3 - 2 * (gx - x0));
        const fy = (gy - y0) ** 2 * (3 - 2 * (gy - y0));
        const g = (i, j) => grid[(j % cells) * cells + (i % cells)];
        values[y * size + x] +=
          weight *
          ((g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) +
            (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy);
      }
    }
  }
  const data = new Uint8Array(size * size * 4);
  values.forEach((value, i) => {
    data.fill(Math.round(Math.min(1, Math.max(0, (value - 0.5) * 1.5 + 0.5)) * 255), i * 4, i * 4 + 4);
  });
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const CLOUDS = `
  float cloudShade(vec2 p) {
    float c = texture2D(uNoise, p * 0.0075 + uTime * vec2(0.0045, 0.0028)).r;
    return mix(1.04, 0.8, smoothstep(0.54, 0.68, c));
  }
`;

// Adds wind, cloud shadows and an optional soft light around the outline.
export function enliven(material, { wind = false, keepNormals = false, rim = 0, extend } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vFarm;
        ${wind ? "attribute float sway;" : ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${wind ? `
        float gust = uTime * 1.7 - position.x * 0.32 - position.z * 0.21;
        float push = sin(gust) + 0.45 * sin(gust * 2.7 + position.z) + 0.5;
        transformed.x += push * sway;
        transformed.z += (cos(gust * 0.8) * 0.5 + 0.2) * sway;` : ""}`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vFarm = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform sampler2D uNoise;
        varying vec3 vFarm;
        ${CLOUDS}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb *= cloudShade(vFarm.xz);`,
      );
    if (keepNormals) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;",
      );
    }
    if (rim) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float edge = 1.0 - max(0.0, dot(normal, normalize(vViewPosition)));
        outgoingLight += diffuseColor.rgb * edge * edge * edge * ${rim.toFixed(2)};
        #include <opaque_fragment>`,
      );
    }
    extend?.(shader);
  };
  material.customProgramCacheKey = () => `${wind}${keepNormals}${rim}${extend ?? ""}`;
  return material;
}

function createLeafTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const rand = createRandom(11);
  const leaf = (x, y, angle, length, shade) => {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(length * 0.5, -length * 0.42, length, 0);
    context.quadraticCurveTo(length * 0.5, length * 0.42, 0, 0);
    context.fillStyle = `rgb(${shade},${shade},${shade})`;
    context.fill();
    context.strokeStyle = `rgba(255,255,255,0.35)`;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(length * 0.1, 0);
    context.lineTo(length * 0.85, 0);
    context.stroke();
    context.restore();
  };
  for (let i = 0; i < 70; i += 1) {
    const t = i / 70;
    const angle = rand() * Math.PI * 2;
    const r = (1 - t) * 74 + rand() * 12;
    leaf(
      size / 2 + Math.cos(angle) * r,
      size / 2 + Math.sin(angle) * r,
      angle + (rand() - 0.5) * 1.3,
      34 + rand() * 14,
      Math.round(165 + t * 65 + rand() * 25),
    );
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createMaterials() {
  const leaves = createLeafTexture();
  return {
    solid: enliven(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: true }),
    detail: enliven(
      new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      { wind: true, keepNormals: true },
    ),
    leaf: enliven(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        map: leaves,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
      }),
      { wind: true, keepNormals: true },
    ),
  };
}
