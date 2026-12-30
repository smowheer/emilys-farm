export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Every visit gets its own farm. Opening the page with ?farm=123 shows farm
// number 123 again.
function chooseSeed() {
  const wanted = Number(new URLSearchParams(globalThis.location?.search ?? "").get("farm"));
  if (Number.isInteger(wanted) && wanted > 0) return wanted;
  return 1 + Math.floor(Math.random() * 999999);
}

export const farmSeed = chooseSeed();
