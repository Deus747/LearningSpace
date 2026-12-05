/*!
 * LearningSpace DSA — quickselect and median-of-medians traces.
 * `Lab.dsa.select` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.select.quickselect(values, k) -> {value, comparisons, swaps}
 *       k is a 0-based rank; returns the k-th smallest value.
 *   Lab.dsa.select.traceQuickselect(values, k) -> Frame[]
 *   Lab.dsa.select.medianOfMedians(values, k) -> value
 *   Lab.dsa.select.traceMedianOfMedians(values, k) -> Frame[]
 *   Lab.dsa.select.partition(values, lo, hi) -> {pivotIndex, comparisons}
 *
 * Quickselect frames: {array, lo, hi, pivotIndex, pivotValue, i, j, comparisons,
 *   swaps, roles, phase, done, result, message}.
 * Median-of-medians frames: {groups, medians, pivot, less, equal, greater,
 *   comparisons, done, result, message}; the first frames add one group at a time.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function medianOfSorted(group) {
    return group[(group.length - 1) >>> 1];
  }

  function quickselect(values, k) {
    const a = values.slice();
    if (!Number.isInteger(k) || k < 0 || k >= a.length) throw new RangeError('k must be a valid 0-based rank');
    let lo = 0;
    let hi = a.length - 1;
    let comparisons = 0;
    let swaps = 0;
    for (;;) {
      const pivot = a[hi];
      let i = lo;
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        if (a[j] <= pivot) {
          if (i !== j) {
            const tmp = a[i]; a[i] = a[j]; a[j] = tmp; swaps += 1;
          }
          i += 1;
        }
      }
      if (i !== hi) {
        const tmp = a[i]; a[i] = a[hi]; a[hi] = tmp; swaps += 1;
      }
      if (i === k) return {value: a[i], comparisons: comparisons, swaps: swaps};
      if (k < i) hi = i - 1;
      else lo = i + 1;
    }
  }

  function traceQuickselect(input, k) {
    const a = input.slice();
    if (!Number.isInteger(k) || k < 0 || k >= a.length) throw new RangeError('k must be a valid 0-based rank');
    const frames = [];
    let lo = 0;
    let hi = a.length - 1;
    let comparisons = 0;
    let swaps = 0;

    function rolesFor(rangeLo, rangeHi, i, j, pivotIndex, answer) {
      const roles = {};
      for (let p = 0; p < a.length; p += 1) {
        if (p < rangeLo || p > rangeHi) roles[p] = 'inactive';
        else roles[p] = 'active';
      }
      if (pivotIndex >= rangeLo && pivotIndex <= rangeHi) roles[pivotIndex] = 'extra';
      if (j !== null && j >= rangeLo && j <= rangeHi) roles[j] = 'candidate';
      if (i !== null && i >= rangeLo && i <= rangeHi) roles[i] = 'active';
      if (answer !== null) roles[answer] = 'success';
      return roles;
    }

    frames.push({
      array: a.slice(), lo: lo, hi: hi, pivotIndex: null, pivotValue: null, i: null, j: null,
      comparisons: 0, swaps: 0, roles: rolesFor(lo, hi, null, null, null, null), phase: 'start', done: false, result: null,
      message: 'Select rank ' + k + ' (the ' + (k + 1) + '-th smallest) from ' + a.length + ' values; the active range is [' + lo + ', ' + hi + '].'
    });

    for (;;) {
      const pivotValue = a[hi];
      let i = lo;
      frames.push({
        array: a.slice(), lo: lo, hi: hi, pivotIndex: hi, pivotValue: pivotValue, i: i, j: null,
        comparisons: comparisons, swaps: swaps, roles: rolesFor(lo, hi, i, null, hi, null), phase: 'partition-start', done: false, result: null,
        message: 'Partition [' + lo + ', ' + hi + '] around the last element a[' + hi + '] = ' + pivotValue + '.'
      });
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        const scanned = a[j];
        if (scanned <= pivotValue) {
          if (i !== j) {
            const tmp = a[i]; a[i] = a[j]; a[j] = tmp; swaps += 1;
          }
          frames.push({
            array: a.slice(), lo: lo, hi: hi, pivotIndex: hi, pivotValue: pivotValue, i: i, j: j,
            comparisons: comparisons, swaps: swaps, roles: rolesFor(lo, hi, i, j, hi, null), phase: 'partition', done: false, result: null,
            message: 'a[' + j + '] = ' + scanned + ' ≤ pivot ' + pivotValue + '; swap into the ≤ region at index ' + i + '.'
          });
          i += 1;
        } else {
          frames.push({
            array: a.slice(), lo: lo, hi: hi, pivotIndex: hi, pivotValue: pivotValue, i: i, j: j,
            comparisons: comparisons, swaps: swaps, roles: rolesFor(lo, hi, i, j, hi, null), phase: 'partition', done: false, result: null,
            message: 'a[' + j + '] = ' + a[j] + ' > pivot ' + pivotValue + '; leave it in the > region.'
          });
        }
      }
      if (i !== hi) {
        const tmp = a[i]; a[i] = a[hi]; a[hi] = tmp; swaps += 1;
      }
      frames.push({
        array: a.slice(), lo: lo, hi: hi, pivotIndex: i, pivotValue: pivotValue, i: i, j: null,
        comparisons: comparisons, swaps: swaps, roles: rolesFor(lo, hi, i, null, i, null), phase: 'partition-done', done: false, result: null,
        message: 'The pivot ' + pivotValue + ' is now at index ' + i + '; every element to its left is ≤ it.'
      });
      if (i === k) {
        frames.push({
          array: a.slice(), lo: lo, hi: hi, pivotIndex: i, pivotValue: pivotValue, i: i, j: null,
          comparisons: comparisons, swaps: swaps, roles: rolesFor(lo, hi, i, null, i, i), phase: 'done', done: true, result: a[i],
          message: 'The pivot index equals k = ' + k + ': the answer is ' + a[i] + ' after ' + comparisons + ' comparisons and ' + swaps + ' swaps.'
        });
        return frames;
      }
      if (k < i) hi = i - 1;
      else lo = i + 1;
      frames.push({
        array: a.slice(), lo: lo, hi: hi, pivotIndex: null, pivotValue: null, i: null, j: null,
        comparisons: comparisons, swaps: swaps, roles: rolesFor(lo, hi, null, null, null, null), phase: 'narrow', done: false, result: null,
        message: 'Rank ' + k + ' lies in [' + lo + ', ' + hi + ']; discard the other side and repeat.'
      });
    }
  }

  function medianOfMedians(values, k) {
    if (!Number.isInteger(k) || k < 0 || k >= values.length) throw new RangeError('k must be a valid 0-based rank');
    const a = values.slice();

    function select(items, rank) {
      if (items.length <= 5) {
        items.sort(function (x, y) { return x - y; });
        return items[rank];
      }
      const medians = [];
      for (let i = 0; i < items.length; i += 5) {
        const group = items.slice(i, i + 5).sort(function (x, y) { return x - y; });
        medians.push(medianOfSorted(group));
      }
      const pivot = select(medians, (medians.length - 1) >>> 1);
      const less = [];
      const equal = [];
      const greater = [];
      for (const value of items) {
        if (value < pivot) less.push(value);
        else if (value > pivot) greater.push(value);
        else equal.push(value);
      }
      if (rank < less.length) return select(less, rank);
      if (rank < less.length + equal.length) return pivot;
      return select(greater, rank - less.length - equal.length);
    }

    return select(a, k);
  }

  function traceMedianOfMedians(values, k) {
    if (!Number.isInteger(k) || k < 0 || k >= values.length) throw new RangeError('k must be a valid 0-based rank');
    const a = values.slice();
    const frames = [];
    const groups = [];
    const medians = [];
    frames.push({
      groups: [], medians: [], pivot: null, less: [], equal: [], greater: [], comparisons: 0,
      done: false, result: null,
      message: 'Select rank ' + k + ' from ' + a.length + ' values: form groups of five, take each group median, then the median of those medians.'
    });
    for (let i = 0; i < a.length; i += 5) {
      const group = a.slice(i, i + 5).sort(function (x, y) { return x - y; });
      groups.push(group);
      medians.push(medianOfSorted(group));
      frames.push({
        groups: groups.map(function (g) { return g.slice(); }), medians: medians.slice(), pivot: null,
        less: [], equal: [], greater: [], comparisons: 0, done: false, result: null,
        message: 'Group ' + groups.length + ' is [' + group.join(', ') + ']; its median is ' + medians[medians.length - 1] + '.'
      });
    }
    const sortedMedians = medians.slice().sort(function (x, y) { return x - y; });
    const pivot = medianOfMedians(medians, (medians.length - 1) >>> 1);
    const less = [];
    const equal = [];
    const greater = [];
    for (const value of a) {
      if (value < pivot) less.push(value);
      else if (value > pivot) greater.push(value);
      else equal.push(value);
    }
    frames.push({
      groups: groups.map(function (g) { return g.slice(); }), medians: medians.slice(), pivot: pivot,
      less: less.slice(), equal: equal.slice(), greater: greater.slice(), comparisons: a.length,
      done: false, result: null,
      message: 'The medians are [' + sortedMedians.join(', ') + ']; their median is the pivot ' + pivot + '. Partitioning counts ' + less.length + ' values below, ' + equal.length + ' equal and ' + greater.length + ' above.'
    });
    const result = medianOfMedians(a, k);
    frames.push({
      groups: groups.map(function (g) { return g.slice(); }), medians: medians.slice(), pivot: pivot,
      less: less.slice(), equal: equal.slice(), greater: greater.slice(), comparisons: a.length,
      done: true, result: result,
      message: 'Recursing on the side that contains rank ' + k + ' returns ' + result + '.'
    });
    return frames;
  }

  function partition(values, lo, hi) {
    const a = values;
    const pivot = a[hi];
    let i = lo;
    let comparisons = 0;
    for (let j = lo; j < hi; j += 1) {
      comparisons += 1;
      if (a[j] <= pivot) {
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
        i += 1;
      }
    }
    const tmp = a[i]; a[i] = a[hi]; a[hi] = tmp;
    return {pivotIndex: i, comparisons: comparisons};
  }

  /* ------------------------------------------------------------------------
   * Figure support: round sizes, exact MoM and merge-sort counts, levels.
   * --------------------------------------------------------------------- */

  /**
   * Quickselect rounds with a choice of pivot rule.
   * rule 'last' takes a[hi]; rule 'middle' swaps the middle element to hi first.
   * Returns every round's active size, final pivot index and comparison count.
   */
  function selectRounds(input, k, rule) {
    const a = input.slice();
    if (!Number.isInteger(k) || k < 0 || k >= a.length) throw new RangeError('k must be a valid 0-based rank');
    if (rule !== 'last' && rule !== 'middle') throw new RangeError("rule must be 'last' or 'middle'");
    let lo = 0;
    let hi = a.length - 1;
    let total = 0;
    const rounds = [];
    for (;;) {
      const size = hi - lo + 1;
      const chosen = rule === 'last' ? hi : (lo + hi) >>> 1;
      if (chosen !== hi) {
        const tmp = a[chosen]; a[chosen] = a[hi]; a[hi] = tmp;
      }
      const pivotValue = a[hi];
      let i = lo;
      let comparisons = 0;
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        if (a[j] <= pivotValue) {
          const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
          i += 1;
        }
      }
      const tmp = a[i]; a[i] = a[hi]; a[hi] = tmp;
      total += comparisons;
      rounds.push({
        lo: lo, hi: hi, size: size, chosen: chosen, pivotIndex: i, pivotValue: pivotValue,
        comparisons: comparisons, totalComparisons: total
      });
      if (i === k) {
        return {value: a[i], rounds: rounds, sizes: rounds.map(function (r) { return r.size; }), totalComparisons: total, comparisons: total};
      }
      if (k < i) hi = i - 1;
      else lo = i + 1;
    }
  }

  /** Insertion sort comparison count for a small group (MoM's constant-size median step). */
  function groupSortCount(items) {
    let comparisons = 0;
    for (let i = 1; i < items.length; i += 1) {
      const key = items[i];
      let j = i - 1;
      while (j >= 0) {
        comparisons += 1;
        if (items[j] <= key) break;
        items[j + 1] = items[j];
        j -= 1;
      }
      items[j + 1] = key;
    }
    return comparisons;
  }

  /**
   * Median of medians with an explicit comparison count for its group sorts and
   * partition tests. Returns {value, comparisons}; k is a 0-based rank.
   */
  function medianOfMediansCount(values, k) {
    if (!Number.isInteger(k) || k < 0 || k >= values.length) throw new RangeError('k must be a valid 0-based rank');
    let comparisons = 0;

    function select(items, rank) {
      if (items.length <= 5) {
        comparisons += groupSortCount(items);
        return items[rank];
      }
      const medians = [];
      for (let i = 0; i < items.length; i += 5) {
        const group = items.slice(i, i + 5);
        comparisons += groupSortCount(group);
        medians.push(group[(group.length - 1) >>> 1]);
      }
      const pivot = select(medians, (medians.length - 1) >>> 1);
      const less = [];
      const equal = [];
      const greater = [];
      for (const value of items) {
        if (value < pivot) {
          comparisons += 1;
          less.push(value);
        } else {
          comparisons += 1;
          if (value > pivot) {
            comparisons += 1;
            greater.push(value);
          } else {
            equal.push(value);
          }
        }
      }
      if (rank < less.length) return select(less, rank);
      if (rank < less.length + equal.length) return pivot;
      return select(greater, rank - less.length - equal.length);
    }

    const value = select(values.slice(), k);
    return {value: value, comparisons: comparisons};
  }

  /** Stable merge sort comparison count on a copy of `values`. */
  function mergeSortComparisons(values) {
    const a = values.slice();
    const buffer = new Array(a.length);
    let comparisons = 0;
    function sort(lo, hi) {
      if (hi - lo <= 1) return;
      const mid = (lo + hi) >>> 1;
      sort(lo, mid);
      sort(mid, hi);
      let i = lo;
      let j = mid;
      let out = lo;
      while (i < mid && j < hi) {
        comparisons += 1;
        if (a[i] <= a[j]) buffer[out++] = a[i++];
        else buffer[out++] = a[j++];
      }
      while (i < mid) buffer[out++] = a[i++];
      while (j < hi) buffer[out++] = a[j++];
      for (let t = lo; t < hi; t += 1) a[t] = buffer[t];
    }
    sort(0, a.length);
    return comparisons;
  }

  /** Exact comparison counts of quickselect, median of medians and merge sort on one input. */
  function selectionCounts(values, k) {
    if (!Number.isInteger(k) || k < 0 || k >= values.length) throw new RangeError('k must be a valid 0-based rank');
    const quick = quickselect(values, k);
    const mom = medianOfMediansCount(values, k);
    const merge = mergeSortComparisons(values);
    return {
      n: values.length, k: k, value: quick.value,
      quickselect: quick.comparisons, mom: mom.comparisons, mergeSort: merge
    };
  }

  /** Per-level work of T(n) <= T(n/5) + T(7n/10) + cn with ratio 9/10. */
  function momLevels(n, ratio) {
    if (!Number.isInteger(n) || n < 1) throw new RangeError('n must be a positive integer');
    const r = ratio === undefined ? 0.9 : Number(ratio);
    if (!(r > 0 && r < 1)) throw new RangeError('ratio must lie in (0, 1)');
    const levels = [];
    let work = n;
    let total = 0;
    while (work >= 0.5) {
      total += work;
      levels.push({level: levels.length, work: work, cumulative: total, ratio: levels.length === 0 ? 1 : r});
      work *= r;
    }
    return {levels: levels, total: total, bound: n / (1 - r), n: n, ratio: r};
  }

  dsa.select = {
    quickselect: quickselect,
    traceQuickselect: traceQuickselect,
    medianOfMedians: medianOfMedians,
    traceMedianOfMedians: traceMedianOfMedians,
    partition: partition,
    selectRounds: selectRounds,
    medianOfMediansCount: medianOfMediansCount,
    mergeSortComparisons: mergeSortComparisons,
    selectionCounts: selectionCounts,
    momLevels: momLevels
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
