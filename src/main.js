import * as THREE from "three";
import { createFarm } from "./scene/farm.js";
import { PAN } from "./scene/layout.js";

const canvas = document.querySelector("#farm-canvas");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc56a);
scene.fog = new THREE.Fog(0xb9d98c, 75, 150);

const camera = new THREE.PerspectiveCamera(34, 1, 1, 220);
const target = new THREE.Vector3(0, 0, -4);
const cameraOffset = new THREE.Vector3();
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

function addLights() {
  scene.add(new THREE.HemisphereLight(0xe6f3ff, 0x9fae62, 1.75));
  const sun = new THREE.DirectionalLight(0xfff0cf, 2.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  return sun;
}

const sunLight = addLights();
const farm = createFarm(scene);

const viewDirection = new THREE.Vector3(1, 1.22, 1).normalize();
const sunDirection = new THREE.Vector3(-14, 40, 27).normalize();
const sunView = new THREE.Matrix4().lookAt(sunDirection, new THREE.Vector3(), camera.up);
const sunViewInverse = sunView.clone().invert();
const sunTarget = new THREE.Vector3();
let shadowTexel = 0.05;

function updateCamera() {
  camera.position.copy(target).add(cameraOffset);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  // Move the shadow map in whole texels, so that shadow edges do not shimmer.
  sunTarget.copy(target).applyMatrix4(sunViewInverse);
  sunTarget.x = Math.round(sunTarget.x / shadowTexel) * shadowTexel;
  sunTarget.y = Math.round(sunTarget.y / shadowTexel) * shadowTexel;
  sunTarget.applyMatrix4(sunView);
  sunLight.target.position.copy(sunTarget);
  sunLight.position.copy(sunTarget).addScaledVector(sunDirection, 70);
  sunLight.target.updateMatrixWorld();
}

// Fits the view to the screen shape: a narrow screen steps back, so that
// portrait shows about as much of the farm from side to side as is useful.
function frameView() {
  const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const distance = THREE.MathUtils.clamp(18 / (2 * slope * camera.aspect), 40, 66);
  cameraOffset.copy(viewDirection).multiplyScalar(distance);
  camera.updateProjectionMatrix();
  updateCamera();

  // Cover exactly the visible ground with the shadow map.
  const shadow = sunLight.shadow.camera;
  const bounds = new THREE.Box3();
  const corner = new THREE.Vector3();
  const base = target.clone().applyMatrix4(sunViewInverse);
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const height of [0, 6]) {
        corner.set(x, y, 0.5).unproject(camera).sub(camera.position);
        corner.multiplyScalar((height - camera.position.y) / corner.y).add(camera.position);
        bounds.expandByPoint(corner.applyMatrix4(sunViewInverse).sub(base));
      }
    }
  }
  shadow.left = bounds.min.x - 2;
  shadow.right = bounds.max.x + 2;
  shadow.bottom = bounds.min.y - 2;
  shadow.top = bounds.max.y + 2;
  shadow.near = 1;
  shadow.far = 150;
  shadow.updateProjectionMatrix();
  shadowTexel = (shadow.right - shadow.left) / sunLight.shadow.mapSize.x;
  updateCamera();
}

camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
frameView();

const portraitPhone = window.matchMedia("(orientation: portrait) and (max-width: 900px)");

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / Math.max(height, 1);
  frameView();
  renderer.setSize(width, height, false);
  updateAnimationLoop();
}

window.addEventListener("resize", resize);
window.visualViewport?.addEventListener("resize", resize);
portraitPhone.addEventListener("change", updateAnimationLoop);

let drag;
const right = new THREE.Vector3();
const screenUpOnGround = new THREE.Vector3();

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
  target.addScaledVector(screenUpOnGround, (deltaY * unitsPerPixel) / viewDirection.y);
  target.x = THREE.MathUtils.clamp(target.x, PAN.minX, PAN.maxX);
  target.z = THREE.MathUtils.clamp(target.z, PAN.minZ, PAN.maxZ);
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

let clock = 0;
let lastFrame = 0;
let slowFrames = 0;
let countedFrames = 0;
let frameCount = 0;

let everyOtherShadow = false;

// Phones that cannot keep up first draw shadows less often, and then lower
// the resolution step by step.
function keepSmooth(frameTime) {
  if (frameTime > 250) return;
  countedFrames += 1;
  if (frameTime > 24) slowFrames += 1;
  if (countedFrames < 90) return;
  const ratio = renderer.getPixelRatio();
  if (slowFrames > 45 && !everyOtherShadow) {
    everyOtherShadow = true;
    renderer.shadowMap.autoUpdate = false;
  } else if (slowFrames > 45 && ratio > 1) {
    renderer.setPixelRatio(Math.max(1, ratio - 0.25));
  }
  slowFrames = 0;
  countedFrames = 0;
}

function animate(timestamp) {
  if (!isAnimating) return;
  const delta = Math.min((timestamp - lastFrame) / 1000, 0.05);
  keepSmooth(timestamp - lastFrame);
  lastFrame = timestamp;
  clock += delta;
  farm.update(clock, delta, target);
  if (everyOtherShadow) renderer.shadowMap.needsUpdate = !(frameCount % 2);
  frameCount += 1;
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
    lastFrame = performance.now();
    animationFrame = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(animationFrame);
  }
}

document.addEventListener("visibilitychange", updateAnimationLoop);
updateAnimationLoop();

if (import.meta.env.DEV) {
  window.__farm = {
    view(x, z, distance) {
      target.set(x, 0, z);
      if (distance) cameraOffset.setLength(distance);
      updateCamera();
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, memory: renderer.info.memory }),
    farm,
  };
}
