/*!
 * LearningSpace deterministic RNG helpers — `Lab` namespace.
 *
 *   Lab.rng(seed) -> {next(), int(lo, hi), normal(mean?, std?), choice(arr), shuffle(arr)}
 *       mulberry32 stream. `int` is inclusive lo / exclusive hi; `shuffle` is a
 *       Fisher–Yates permutation returning a NEW array; `normal` is Box–Muller.
 *   Lab.hashSeed(string) -> uint32   FNV-1a 32-bit, used to turn strings into seeds.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  /** FNV-1a 32-bit hash of a string, returned as an unsigned 32-bit integer. */
  function hashSeed(str) {
    const text = String(str);
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  }

  /** Create a deterministic mulberry32 generator; numeric or string seeds are accepted. */
  function rng(seed) {
    let state = typeof seed === 'number' && Number.isFinite(seed)
      ? (seed >>> 0)
      : hashSeed(seed === undefined ? 'learningspace' : String(seed));
    let spare = null;

    /** Uniform float in [0, 1). */
    function next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    /** Uniform integer: lo inclusive, hi exclusive. */
    function int(lo, hi) {
      const low = Math.ceil(lo);
      const high = Math.floor(hi);
      if (!(high > low)) return low;
      return low + Math.floor(next() * (high - low));
    }

    /** Normal deviate via Box–Muller; the second value of each pair is cached. */
    function normal(mean, std) {
      const mu = mean === undefined ? 0 : mean;
      const sigma = std === undefined ? 1 : std;
      if (spare !== null) {
        const cached = spare;
        spare = null;
        return mu + sigma * cached;
      }
      let u = 0;
      while (u === 0) u = next();
      const v = next();
      const magnitude = Math.sqrt(-2 * Math.log(u));
      spare = magnitude * Math.sin(2 * Math.PI * v);
      return mu + sigma * magnitude * Math.cos(2 * Math.PI * v);
    }

    /** Pick a random element; returns undefined for an empty array. */
    function choice(arr) {
      if (!arr || arr.length === 0) return undefined;
      return arr[Math.floor(next() * arr.length)];
    }

    /** Fisher–Yates shuffle; returns a new array and leaves the input untouched. */
    function shuffle(arr) {
      const out = Array.prototype.slice.call(arr || []);
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    }

    return {next: next, int: int, normal: normal, choice: choice, shuffle: shuffle};
  }

  Lab.rng = rng;
  Lab.hashSeed = hashSeed;

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
