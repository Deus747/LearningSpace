/*!
 * LearningSpace DSA — stable multi-key sorting for the Python sorting page.
 * `Lab.dsa.pysort` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.pysort.compareValues(a, b) -> -1 | 0 | 1
 *   Lab.dsa.pysort.stableSortByKey(records, key) -> new array, stable on equal keys
 *   Lab.dsa.pysort.stableSortByKeys(records, keys) -> new array, lexicographic by keys
 *       keys are property names; the first key is the most significant.
 *   Lab.dsa.pysort.tieGroups(records, key) -> [{value, indices}]
 *   Lab.dsa.pysort.traceMultiKey(records, keys) -> Frame[]
 *       Applies the keys from least to most significant, one stable pass each.
 *       Frame: {records, pass, key, keys, ties, done, message}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function compareValues(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  function stableSortByKey(records, key) {
    const n = records.length;
    if (n <= 1) return records.slice();
    let source = records.slice();
    let target = new Array(n);
    for (let width = 1; width < n; width *= 2) {
      for (let lo = 0; lo < n; lo += 2 * width) {
        const mid = Math.min(lo + width, n);
        const hi = Math.min(lo + 2 * width, n);
        let i = lo;
        let j = mid;
        let k = lo;
        while (i < mid && j < hi) {
          const order = compareValues(source[i][key], source[j][key]);
          if (order <= 0) { target[k] = source[i]; i += 1; }
          else { target[k] = source[j]; j += 1; }
          k += 1;
        }
        while (i < mid) { target[k] = source[i]; i += 1; k += 1; }
        while (j < hi) { target[k] = source[j]; j += 1; k += 1; }
      }
      const swap = source;
      source = target;
      target = swap;
    }
    return source;
  }

  function stableSortByKeys(records, keys) {
    let out = records.slice();
    for (let i = keys.length - 1; i >= 0; i -= 1) out = stableSortByKey(out, keys[i]);
    return out;
  }

  function tieGroups(records, key) {
    const groups = [];
    const byValue = new Map();
    for (let i = 0; i < records.length; i += 1) {
      const value = String(records[i][key]);
      if (!byValue.has(value)) {
        byValue.set(value, {value: records[i][key], indices: []});
        groups.push(byValue.get(value));
      }
      byValue.get(value).indices.push(i);
    }
    return groups.filter(function (group) { return group.indices.length > 1; });
  }

  function traceMultiKey(records, keys) {
    const frames = [];
    let current = records.slice();
    frames.push({
      records: current.slice(), pass: 0, key: null, keys: keys.slice(), ties: [], done: false,
      message: 'Start with ' + records.length + ' records. Stable passes run from the least significant key to the most significant key.'
    });
    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const key = keys[i];
      current = stableSortByKey(current, key);
      const ties = tieGroups(current, key);
      const tieText = ties.length === 0 ? 'no ties' : ties.map(function (group) {
        return group.value + ' at positions ' + group.indices.join(', ');
      }).join('; ');
      frames.push({
        records: current.slice(), pass: keys.length - i, key: key, keys: keys.slice(), ties: ties, done: i === 0,
        message: 'Pass ' + (keys.length - i) + ': stable sort by ' + key + '. Equal-' + key + ' groups: ' + tieText + '. Earlier passes keep the order inside each group.'
      });
    }
    if (frames.length > 1) frames[frames.length - 1].done = true;
    else frames[0].done = true;
    return frames;
  }

  /** Comparator used by the cmp_to_key figure: grade, then city, then name. */
  function compareGradeCity(a, b) {
    if (a.grade !== b.grade) return a.grade < b.grade ? -1 : 1;
    if (a.city !== b.city) return a.city < b.city ? -1 : 1;
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    return 0;
  }

  /** Stable merge sort driven by a comparator, recording every comparator call. */
  function compareTrace(records, cmp) {
    const a = records.slice();
    const buffer = new Array(a.length);
    const steps = [];
    let calls = 0;
    function sort(lo, hi) {
      if (hi - lo <= 1) return;
      const mid = (lo + hi) >>> 1;
      sort(lo, mid);
      sort(mid, hi);
      let i = lo;
      let j = mid;
      let out = lo;
      while (i < mid && j < hi) {
        calls += 1;
        const result = cmp(a[i], a[j]);
        steps.push({left: a[i], right: a[j], result: result, calls: calls});
        if (result <= 0) buffer[out++] = a[i++];
        else buffer[out++] = a[j++];
      }
      while (i < mid) buffer[out++] = a[i++];
      while (j < hi) buffer[out++] = a[j++];
      for (let t = lo; t < hi; t += 1) a[t] = buffer[t];
    }
    sort(0, a.length);
    return {order: a, calls: calls, steps: steps};
  }

  /** Decorate, stable sort by the extracted key, undecorate. */
  function decorateTrace(records, key) {
    const pairs = records.map(function (record, index) {
      return {record: record, keyValue: record[key], index: index};
    });
    const sorted = stableSortByKey(pairs, 'keyValue');
    const result = sorted.map(function (pair) { return pair.record; });
    const frames = [];
    frames.push({
      phase: 'start', records: records.slice(), pairs: [], keyCalls: 0, done: false,
      message: 'Decorate-sort-undecorate starts from ' + records.length + ' records and has not called the key function yet.'
    });
    frames.push({
      phase: 'decorate', records: records.slice(), pairs: pairs.slice(), keyCalls: records.length, done: false,
      message: 'Decorate: the key function runs once per record, producing ' + records.length + ' pairs (record, key).'
    });
    frames.push({
      phase: 'sort', records: records.slice(), pairs: sorted.slice(), keyCalls: records.length, done: false,
      message: 'Sort the pairs by their stored key; equal keys keep the input order because the pair sort is stable. No further key calls are made.'
    });
    frames.push({
      phase: 'undecorate', records: result.slice(), pairs: sorted.slice(), keyCalls: records.length, done: true,
      message: 'Undecorate: read the records out of the sorted pairs. The result is [' + result.map(function (r) { return r.name; }).join(', ') + '] with ' + records.length + ' key calls in total.'
    });
    return frames;
  }

  /** Lower and upper insertion points with their binary-search steps. */
  function bisectTrace(values, x) {
    function bound(side) {
      let lo = 0;
      let hi = values.length;
      const steps = [];
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        const value = values[mid];
        const goLeft = side === 'left' ? value >= x : value > x;
        steps.push({lo: lo, hi: hi, mid: mid, value: value, goLeft: goLeft});
        if (goLeft) hi = mid;
        else lo = mid + 1;
      }
      return {index: lo, steps: steps};
    }
    const lower = bound('left');
    const upper = bound('right');
    return {values: values.slice(), x: x, left: lower.index, right: upper.index, lower: lower, upper: upper};
  }

  /** CPython 3.11.9 comparison counts through a counting key; seed 20240521 + n, keys in [0, 2^30). */
  const CPYTHON_COUNTS = {
    sorted: [[8, 7], [16, 15], [32, 31], [64, 63], [128, 127], [256, 255], [512, 511], [1024, 1023], [2048, 2047]],
    reversed: [[8, 7], [16, 15], [32, 31], [64, 63], [128, 127], [256, 255], [512, 511], [1024, 1023], [2048, 2047]],
    random: [[8, 17], [16, 45], [32, 122], [64, 302], [128, 736], [256, 1723], [512, 3936], [1024, 8901], [2048, 19861]]
  };

  function sortedCounts(family) {
    const rows = CPYTHON_COUNTS[family];
    if (!rows) throw new RangeError("family must be 'sorted', 'reversed' or 'random'");
    return rows.map(function (row) { return {n: row[0], comparisons: row[1]}; });
  }

  /** Stable descending sort by one key (the reverse=True behaviour). */
  function stableSortDescByKey(records, key) {
    const n = records.length;
    if (n <= 1) return records.slice();
    let source = records.slice();
    let target = new Array(n);
    for (let width = 1; width < n; width *= 2) {
      for (let lo = 0; lo < n; lo += 2 * width) {
        const mid = Math.min(lo + width, n);
        const hi = Math.min(lo + 2 * width, n);
        let i = lo;
        let j = mid;
        let k = lo;
        while (i < mid && j < hi) {
          if (source[i][key] >= source[j][key]) { target[k] = source[i]; i += 1; }
          else { target[k] = source[j]; j += 1; }
          k += 1;
        }
        while (i < mid) { target[k] = source[i]; i += 1; k += 1; }
        while (j < hi) { target[k] = source[j]; j += 1; k += 1; }
      }
      const swap = source;
      source = target;
      target = swap;
    }
    return source;
  }

  /** The two ways to get descending key order: reverse=True and reversing the ascending output. */
  function reverseModes(records, key) {
    const stable = stableSortDescByKey(records, key);
    const reversed = stableSortByKey(records, key).slice().reverse();
    const names = function (list) { return list.map(function (record) { return record.name; }).join(''); };
    return {
      reverseTrue: stable, reversedSlice: reversed,
      same: names(stable) === names(reversed),
      tieGroups: tieGroups(records, key)
    };
  }

  dsa.pysort = {
    compareValues: compareValues,
    stableSortByKey: stableSortByKey,
    stableSortByKeys: stableSortByKeys,
    tieGroups: tieGroups,
    traceMultiKey: traceMultiKey,
    compareGradeCity: compareGradeCity,
    compareTrace: compareTrace,
    decorateTrace: decorateTrace,
    bisectTrace: bisectTrace,
    sortedCounts: sortedCounts,
    stableSortDescByKey: stableSortDescByKey,
    reverseModes: reverseModes
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
