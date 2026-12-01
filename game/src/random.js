// random.js — small seeded random number generator.
// The world, the wolves and the weather all draw from one seeded stream,
// so ?seed=1 always grows the same forest and the screenshots are stable.

/** Mulberry32: a tiny deterministic PRNG with a good spread for games. */
export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a string seed ("forest-7") down to a 32-bit number. */
export function hashSeedString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A random helper bound to one stream: range, pick, chance. */
export function makeDice(random) {
  return {
    range(min, max) {
      return min + random() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + random() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(random() * list.length)];
    },
    chance(p) {
      return random() < p;
    },
  };
}
