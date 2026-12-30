import { Batch } from "./geometry.js";
import { createMaterials, shared } from "./materials.js";
import { createGround, createWater } from "./ground.js";
import { growPlants } from "./plants.js";
import { createAmbientLife } from "./ambient.js";
import { createHerd } from "../animals/herd.js";
import { buildFarm } from "./buildings.js";

export function createFarm(scene) {
  const materials = createMaterials();
  createGround(scene);
  createWater(scene);
  const batch = new Batch();
  growPlants(batch);
  const moveBuildings = buildFarm(batch, scene, materials);
  batch.build(scene, materials);

  const herd = createHerd(scene);
  const moveAmbientLife = createAmbientLife(scene, herd);

  return {
    herd,
    update(time, delta, target) {
      shared.uTime.value = time;
      moveBuildings(time);
      herd.update(delta, target);
      moveAmbientLife(time, delta);
    },
  };
}
