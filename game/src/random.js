// A small seeded generator (mulberry32) so one seed always builds the same star map:
// the same ?seed=N always plays the same expedition, and the screenshots are repeatable.
/** @returns a function that answers the next pseudo-random number in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from `rand`. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

/** Pick one entry of `list` from `rand`. */
export function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}
