/*!
 * LearningSpace DSA prefix sums — `Lab.dsa.prefix`.
 *
 * UMD-lite, DOM-free. 1-D and 2-D prefix sums, range sums, difference arrays
 * for range updates, and counting subarrays with a given sum. Ranges are
 * half-open [lo, hi); the 2-D rectangle is [r1, r2) x [c1, c2).
 *
 *   prefixSums(a) -> P            P[0] = 0, P[i + 1] = P[i] + a[i]
 *   rangeSum(P, lo, hi) -> number P[hi] - P[lo]
 *   prefix2D(grid) -> P           (R + 1) x (C + 1)
 *   rectSum(P, r1, c1, r2, c2) -> number
 *   difference(a) -> d            length n + 1; d[0] = a[0], d[i] = a[i] - a[i-1], d[n] = -a[n-1]
 *   fromDifference(d) -> a        length d.length - 1
 *   applyRange(d, lo, hi, delta) -> new d       d[lo] += delta, d[hi] -= delta
 *   countSubarraysSumK(a, k) -> {count, pairs}  pairs are prefix indices [i, j], i < j
 *   prefixFrames(a) -> frames     {P, i, value, running, message}
 *   differenceFrames(a, updates) -> frames
 *       {d, values, lo, hi, delta, message}; the last frame's values are the updated array
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function prefixSums(a) {
    const P = [0];
    for (let i = 0; i < a.length; i += 1) P.push(P[i] + a[i]);
    return P;
  }

  function rangeSum(P, lo, hi) {
    return P[hi] - P[lo];
  }

  function prefix2D(grid) {
    const rows = grid.length;
    const cols = rows ? grid[0].length : 0;
    const P = [];
    for (let r = 0; r <= rows; r += 1) P.push(new Array(cols + 1).fill(0));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        P[r + 1][c + 1] = grid[r][c] + P[r][c + 1] + P[r + 1][c] - P[r][c];
      }
    }
    return P;
  }

  function rectSum(P, r1, c1, r2, c2) {
    return P[r2][c2] - P[r1][c2] - P[r2][c1] + P[r1][c1];
  }

  function difference(a) {
    const n = a.length;
    const d = new Array(n + 1).fill(0);
    if (n === 0) return d;
    d[0] = a[0];
    for (let i = 1; i < n; i += 1) d[i] = a[i] - a[i - 1];
    d[n] = -a[n - 1];
    return d;
  }

  function fromDifference(d) {
    const n = d.length - 1;
    const a = [];
    let running = 0;
    for (let i = 0; i < n; i += 1) {
      running += d[i];
      a.push(running);
    }
    return a;
  }

  function applyRange(d, lo, hi, delta) {
    const out = d.slice();
    out[lo] += delta;
    if (hi < out.length) out[hi] -= delta;
    return out;
  }

  function countSubarraysSumK(a, k) {
    const seen = new Map();
    let running = 0, count = 0;
    const pairs = [];
    seen.set(0, [-1]);
    for (let j = 0; j < a.length; j += 1) {
      running += a[j];
      const need = running - k;
      const starts = seen.get(need);
      if (starts) {
        for (const i of starts) {
          count += 1;
          pairs.push([i, j]);
        }
      }
      if (!seen.has(running)) seen.set(running, []);
      seen.get(running).push(j);
    }
    return {count: count, pairs: pairs};
  }

  function prefixFrames(a) {
    const P = [0];
    const frames = [{
      P: P.slice(), i: 0, value: null, running: 0,
      message: 'P[0] = 0; the empty prefix has sum 0.'
    }];
    let running = 0;
    for (let i = 0; i < a.length; i += 1) {
      running += a[i];
      P.push(running);
      frames.push({
        P: P.slice(), i: i + 1, value: a[i], running: running,
        message: 'P[' + (i + 1) + '] = P[' + i + '] + a[' + i + '] = ' + (running - a[i]) + ' + ' + a[i] + ' = ' + running + '.'
      });
    }
    return frames;
  }

  function differenceFrames(a, updates) {
    let d = difference(a);
    let values = a.slice();
    const frames = [{
      d: d.slice(), values: values.slice(), lo: null, hi: null, delta: 0,
      message: 'Difference array of ' + JSON.stringify(a) + ': ' + JSON.stringify(d) + '; every value is reconstructed by a running sum of d[0..i].'
    }];
    (updates || []).forEach(function (u) {
      d = applyRange(d, u.lo, u.hi, u.delta);
      values = fromDifference(d);
      frames.push({
        d: d.slice(), values: values.slice(), lo: u.lo, hi: u.hi, delta: u.delta,
        message: 'Add ' + u.delta + ' on [' + u.lo + ', ' + u.hi + '): d[' + u.lo + '] += ' + u.delta +
          ' and d[' + u.hi + '] -= ' + u.delta + '; the reconstructed array changes only on that range.'
      });
    });
    return frames;
  }

  function mapEntries(map) {
    return Array.from(map.entries()).map(function (entry) { return [entry[0], entry[1]]; });
  }

  /**
   * Prefix-pair frames for counting subarrays of sum k.
   * Frame j = -1 is the seeded map; each later frame adds a[j]. The map holds
   * prefix values P[0..j] after the frame's own prefix P[j+1] has been counted.
   */
  function countFrames(a, k, options) {
    const opt = options || {};
    const seedEmpty = opt.seedEmpty !== false;
    const seen = new Map();
    const frames = [];
    let running = 0, total = 0;
    if (seedEmpty) seen.set(0, 1);
    frames.push({
      j: -1, prefixIndex: 0, value: null, running: 0, need: -k, hits: 0, total: 0,
      map: mapEntries(seen), seedEmpty: seedEmpty, action: 'start',
      message: seedEmpty
        ? 'Start with the prefix map {0: 1}: P[0] = 0 is the empty prefix.'
        : 'Start with an empty prefix map: P[0] is missing, so no subarray starting at index 0 can be counted.'
    });
    for (let j = 0; j < a.length; j += 1) {
      running += a[j];
      const need = running - k;
      const hits = seen.get(need) || 0;
      total += hits;
      const before = seen.get(running) || 0;
      seen.set(running, before + 1);
      frames.push({
        j: j, prefixIndex: j + 1, value: a[j], running: running, need: need, hits: hits,
        total: total, map: mapEntries(seen), seedEmpty: seedEmpty, action: 'add',
        message: 'P[' + (j + 1) + '] = ' + (running - a[j]) + ' + ' + a[j] + ' = ' + running +
          '. P - k = ' + need + '; the map holds ' + hits + ' earlier prefix' + (hits === 1 ? '' : 'es') +
          ' equal to it, so ' + hits + ' subarray' + (hits === 1 ? ' ends' : 's end') + ' at index ' + j +
          '. Total ' + total + '.'
      });
    }
    return frames;
  }

  function rectModel(grid, r1, c1, r2, c2) {
    const rows = grid.length;
    const cols = rows ? grid[0].length : 0;
    const rr1 = Math.max(0, Math.min(rows, Math.floor(Number(r1))));
    const rr2 = Math.max(rr1, Math.min(rows, Math.floor(Number(r2))));
    const cc1 = Math.max(0, Math.min(cols, Math.floor(Number(c1))));
    const cc2 = Math.max(cc1, Math.min(cols, Math.floor(Number(c2))));
    const S = prefix2D(grid);
    const corners = [
      {name: 'A', sign: +1, r: rr1, c: cc1, value: S[rr1][cc1]},
      {name: 'B', sign: -1, r: rr1, c: cc2, value: S[rr1][cc2]},
      {name: 'C', sign: -1, r: rr2, c: cc1, value: S[rr2][cc1]},
      {name: 'D', sign: +1, r: rr2, c: cc2, value: S[rr2][cc2]}
    ];
    const sum = S[rr2][cc2] - S[rr1][cc2] - S[rr2][cc1] + S[rr1][cc1];
    let direct = 0;
    const region = [];
    const cells = [];
    for (let r = 0; r < rows; r += 1) {
      const line = [];
      for (let c = 0; c < cols; c += 1) {
        let tag = 'outside';
        if (r >= rr1 && r < rr2 && c >= cc1 && c < cc2) tag = 'target';
        else if (r < rr1 && c >= cc1 && c < cc2) tag = 'top';
        else if (r >= rr1 && r < rr2 && c < cc1) tag = 'left';
        else if (r < rr1 && c < cc1) tag = 'corner';
        line.push(tag);
        if (tag === 'target') { direct += grid[r][c]; cells.push([r, c]); }
      }
      region.push(line);
    }
    return {
      S: S, r1: rr1, c1: cc1, r2: rr2, c2: cc2, corners: corners,
      sum: sum, direct: direct, cells: cells, region: region, rows: rows, cols: cols,
      area: (rr2 - rr1) * (cc2 - cc1)
    };
  }

  function queryCost(n, q, seed) {
    const size = Math.max(1, Math.floor(Number(n)));
    const count = Math.max(0, Math.floor(Number(q)));
    let state = (Number(seed) || 7) >>> 0;
    const next = function () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state;
    };
    let direct = 0;
    const lengths = [];
    for (let i = 0; i < count; i += 1) {
      const lo = next() % (size + 1);
      const hi = lo + (next() % (size - lo + 1));
      lengths.push(hi - lo);
      direct += hi - lo;
    }
    return {
      n: size, q: count, prefixOps: size - 1 + count, directOps: direct,
      lengths: lengths, avgLength: count ? direct / count : 0,
      ratio: direct ? (size - 1 + count) / direct : null
    };
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.prefix = {
    prefixSums, rangeSum, prefix2D, rectSum, difference, fromDifference,
    applyRange, countSubarraysSumK, prefixFrames, differenceFrames,
    countFrames, mapEntries, rectModel, queryCost
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
