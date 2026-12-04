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

  dsa.pysort = {
    compareValues: compareValues,
    stableSortByKey: stableSortByKey,
    stableSortByKeys: stableSortByKeys,
    tieGroups: tieGroups,
    traceMultiKey: traceMultiKey
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
