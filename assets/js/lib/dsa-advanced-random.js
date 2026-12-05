/*!
 * LearningSpace DSA randomised algorithms — `Lab.dsa.random`.
 *
 * UMD-lite, DOM-free. Reservoir sampling with a trace, an inclusion-frequency
 * experiment, randomised quicksort with a comparison counter, the exact
 * expected comparison count and its pairwise-comparison summands.
 * All randomness comes from `Lab.rng(seed)`; there is no Math.random.
 *
 *   reservoirSample(stream, k, seed) -> {sample, frames, replacements}
 *       frame = {i, item, j, sample, action, message}
 *   reservoirExperiment(n, k, trials, seed) -> {counts, trials, expected}
 *   expectedComparisons(n) -> number     2(n+1)H_n - 4n
 *   pairwiseTerm(i, j) -> number          2 / (j - i + 1), i < j
 *   exactExpectedByRecursion(n) -> number (average over a uniform pivot)
 *   quicksortTrace(values, seed) -> frames
 *       {lo, hi, pivotIndex, pivot, values, comparisons, swaps, action, message}
 *   quicksort(values, seed) -> {values, comparisons}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function makeRng(seed) {
    if (!Lab.rng) throw new Error('Lab.rng is required (load rng.js before dsa-advanced-random.js)');
    return Lab.rng(seed);
  }

  function reservoirSample(stream, k, seed) {
    const size = Math.max(1, Math.floor(Number(k) || 1));
    const items = stream.slice();
    const rng = makeRng(seed);
    const sample = [];
    const frames = [];
    let replacements = 0;
    function push(i, item, j, action, message) {
      frames.push({
        i: i, item: item, j: j, sample: sample.slice(), replacements: replacements,
        action: action, message: message
      });
    }
    items.forEach(function (item, i) {
      if (i < size) {
        sample.push(item);
        push(i, item, null, 'fill', 'First ' + size + ': put ' + item + ' into the reservoir (position ' + i + ').');
      } else {
        const j = rng.int(0, i + 1);
        if (j < size) {
          const old = sample[j];
          sample[j] = item;
          replacements += 1;
          push(i, item, j, 'replace', 'Draw j = ' + j + ' in [0, ' + i + ']; j < ' + size + ', so replace ' + old + ' with ' + item + '.');
        } else {
          push(i, item, j, 'skip', 'Draw j = ' + j + ' in [0, ' + i + ']; j >= ' + size + ', so keep ' + item + ' out.');
        }
      }
    });
    return {sample: sample.slice(), frames: frames, replacements: replacements};
  }

  function reservoirExperiment(n, k, trials, seed) {
    const counts = new Array(n).fill(0);
    const t = Math.max(1, Math.floor(Number(trials) || 1));
    const stream = Array.from({length: n}, (_, i) => i);
    for (let run = 0; run < t; run += 1) {
      const got = reservoirSample(stream, k, (Number(seed) || 1) + run * 7919);
      const set = new Set(got.sample);
      for (let i = 0; i < n; i += 1) if (set.has(i)) counts[i] += 1;
    }
    return {counts: counts, trials: t, expected: n ? k / n : 0};
  }

  function harmonic(n) {
    let h = 0;
    for (let i = 1; i <= n; i += 1) h += 1 / i;
    return h;
  }

  function expectedComparisons(n) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    if (size === 0) return 0;
    return 2 * (size + 1) * harmonic(size) - 4 * size;
  }

  function pairwiseTerm(i, j) {
    return 2 / (j - i + 1);
  }

  function exactExpectedByRecursion(n) {
    const E = [0, 0];
    for (let size = 2; size <= n; size += 1) {
      let sum = 0;
      for (let p = 0; p < size; p += 1) sum += E[p] + E[size - 1 - p];
      E[size] = (size - 1) + sum / size;
    }
    return E[Math.max(0, Math.floor(n))] || 0;
  }

  function quicksort(values, seed) {
    const a = values.slice();
    const rng = makeRng(seed);
    let comparisons = 0, swaps = 0;
    function sort(lo, hi) {
      if (lo >= hi) return;
      const chosen = rng.int(lo, hi + 1);
      const pivot = a[chosen];
      let t = a[chosen]; a[chosen] = a[hi]; a[hi] = t;
      swaps += 1;
      let i = lo;
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        if (a[j] < pivot) {
          t = a[i]; a[i] = a[j]; a[j] = t;
          swaps += 1;
          i += 1;
        }
      }
      t = a[i]; a[i] = a[hi]; a[hi] = t;
      swaps += 1;
      sort(lo, i - 1);
      sort(i + 1, hi);
    }
    sort(0, a.length - 1);
    return {values: a, comparisons: comparisons, swaps: swaps};
  }

  function quicksortTrace(values, seed) {
    const a = values.slice();
    const rng = makeRng(seed);
    const frames = [];
    let comparisons = 0, swaps = 0, partitions = 0;
    frames.push({
      lo: 0, hi: a.length - 1, pivotIndex: null, pivot: null, values: a.slice(),
      comparisons: 0, swaps: 0, action: 'start',
      message: 'Sort ' + JSON.stringify(a) + '; each partition chooses a pivot uniformly in its range.'
    });
    function sort(lo, hi) {
      if (lo >= hi) return;
      const chosen = rng.int(lo, hi + 1);
      const pivot = a[chosen];
      let t = a[chosen]; a[chosen] = a[hi]; a[hi] = t;
      swaps += 1;
      let i = lo;
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        if (a[j] < pivot) {
          t = a[i]; a[i] = a[j]; a[j] = t;
          swaps += 1;
          i += 1;
        }
      }
      t = a[i]; a[i] = a[hi]; a[hi] = t;
      swaps += 1;
      partitions += 1;
      frames.push({
        lo: lo, hi: hi, pivotIndex: i, pivot: pivot, values: a.slice(),
        comparisons: comparisons, swaps: swaps, action: 'partition',
        message: 'Pivot ' + pivot + ' (chosen at ' + chosen + ') lands at ' + i +
          '; range [' + lo + ', ' + hi + '] splits into [' + lo + ', ' + (i - 1) + '] and [' + (i + 1) + ', ' + hi +
          ']; ' + comparisons + ' comparisons so far.'
      });
      sort(lo, i - 1);
      sort(i + 1, hi);
    }
    sort(0, a.length - 1);
    frames.push({
      lo: 0, hi: a.length - 1, pivotIndex: null, pivot: null, values: a.slice(),
      comparisons: comparisons, swaps: swaps, action: 'done',
      message: 'Sorted ' + JSON.stringify(a) + ' in ' + partitions + ' partition' + (partitions === 1 ? '' : 's') +
        ' with ' + comparisons + ' comparisons.'
    });
    return frames;
  }

  /** The n x n matrix of pair-comparison probabilities 2/(j-i+1), zero elsewhere. */
  function pairMatrix(n) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    const values = [];
    const rowSums = new Array(size).fill(0);
    let total = 0;
    for (let i = 0; i < size; i += 1) {
      const row = [];
      for (let j = 0; j < size; j += 1) {
        const v = i < j ? pairwiseTerm(i, j) : 0;
        row.push(v);
        rowSums[i] += v;
        if (i < j) total += v;
      }
      values.push(row);
    }
    return {n: size, values: values, rowSums: rowSums, total: total};
  }

  /** Quicksort with a fixed pivot rule: 'first', 'middle' or 'last' (Lomuto partition). */
  function quicksortFixed(values, mode) {
    const a = values.slice();
    const rule = mode || 'first';
    let comparisons = 0, swaps = 0;
    function sort(lo, hi) {
      if (lo >= hi) return;
      let chosen;
      if (rule === 'middle') chosen = lo + Math.floor((hi - lo) / 2);
      else if (rule === 'last') chosen = hi;
      else chosen = lo;
      const pivot = a[chosen];
      let t = a[chosen]; a[chosen] = a[hi]; a[hi] = t;
      swaps += 1;
      let i = lo;
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        if (a[j] < pivot) {
          t = a[i]; a[i] = a[j]; a[j] = t;
          swaps += 1;
          i += 1;
        }
      }
      t = a[i]; a[i] = a[hi]; a[hi] = t;
      swaps += 1;
      sort(lo, i - 1);
      sort(i + 1, hi);
    }
    sort(0, a.length - 1);
    return {values: a, comparisons: comparisons, swaps: swaps};
  }

  /**
   * Comparison counts of randomised quicksort over independent seeds on the
   * sorted input, against the fixed first-element pivot on the same input.
   */
  function comparisonDistribution(n, trials, seed) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    const runs = Math.max(1, Math.floor(Number(trials) || 1));
    const base = Number(seed) || 1;
    const input = Array.from({length: size}, (_, i) => i);
    const counts = [];
    let sum = 0;
    for (let r = 0; r < runs; r += 1) {
      const got = quicksort(input, base + r * 7919);
      counts.push(got.comparisons);
      sum += got.comparisons;
    }
    const fixed = quicksortFixed(input, 'first');
    return {
      n: size, trials: runs, input: input, counts: counts,
      mean: sum / runs, expected: expectedComparisons(size),
      fixedCount: fixed.comparisons, sorted: fixed.values,
      min: Math.min.apply(null, counts), max: Math.max.apply(null, counts)
    };
  }

  /** The two one-sided repetition curves: per-trial error 1/2 and the 1/4 of Miller–Rabin. */
  function monteCarloCurve(kMax) {
    const top = Math.max(1, Math.floor(Number(kMax) || 1));
    const rows = [];
    for (let k = 1; k <= top; k += 1) {
      rows.push({k: k, half: Math.pow(2, -k), quarter: Math.pow(4, -k)});
    }
    return rows;
  }

  /**
   * Enumerate the whole prime-field family h_{a,b}(x) = (a*x+b) mod p for a
   * chosen pair x != y. matrix[a][b] is true exactly when the pair collides.
   */
  function universalTable(p, x, y) {
    const size = Math.max(2, Math.floor(Number(p) || 2));
    const xv = ((Math.floor(x) % size) + size) % size;
    const yv = ((Math.floor(y) % size) + size) % size;
    const matrix = [];
    const byA = [];
    let collisions = 0;
    for (let a = 0; a < size; a += 1) {
      const row = [];
      let inRow = 0;
      for (let b = 0; b < size; b += 1) {
        const hit = (a * xv + b) % size === (a * yv + b) % size;
        row.push(hit);
        if (hit) { inRow += 1; collisions += 1; }
      }
      matrix.push(row);
      byA.push(inRow);
    }
    return {
      p: size, x: xv, y: yv, matrix: matrix, byA: byA, collisions: collisions,
      total: size * size, probability: collisions / (size * size),
      distinct: xv !== yv
    };
  }

  /** Inclusion probability k/i after i items, for i = k..n. */
  function inclusionCurve(n, k) {
    const size = Math.max(1, Math.floor(Number(n) || 1));
    const kk = Math.max(1, Math.min(size, Math.floor(Number(k) || 1)));
    const points = [];
    for (let i = kk; i <= size; i += 1) points.push([i, kk / i]);
    return {n: size, k: kk, points: points, final: kk / size};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.random = {
    reservoirSample, reservoirExperiment, expectedComparisons, pairwiseTerm,
    exactExpectedByRecursion, quicksort, quicksortTrace,
    pairMatrix, quicksortFixed, comparisonDistribution, monteCarloCurve, universalTable,
    inclusionCurve
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
