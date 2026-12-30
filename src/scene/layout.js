// The farm of this visit. Other scene files read positions from here, so that
// paths, fences, plants and animals stay clear of each other.
import { FARM, GROUND, createPlan, createQueries, curve, inside } from "./plan.js";
import { farmSeed } from "./random.js";

export { FARM, GROUND, curve, inside };
export const PAN = { minX: FARM.minX + 11, maxX: FARM.maxX - 11, minZ: FARM.minZ + 11, maxZ: FARM.maxZ - 10 };
export const WATER_LEVEL = -0.3;

export const plan = createPlan(farmSeed);
export const { pathDistance, pondDistance, shoreDistance, isFree } = createQueries(plan);

function smoothstep(from, to, value) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function groundHeight(x, z) {
  const outside = Math.max(FARM.minX - 5 - x, FARM.minZ - 5 - z, 0);
  const shore = shoreDistance(x, z);
  const hills = outside > 0
    ? (smoothstep(0, 40, outside) * 7 + Math.sin(x * 0.12) * Math.cos(z * 0.1) * smoothstep(0, 20, outside)) * smoothstep(1.5, 12, shore)
    : 0;
  return hills + (shore < 1 ? -1.1 * smoothstep(0.7, -1.6, shore) : 0);
}
