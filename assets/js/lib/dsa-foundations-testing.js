/*!
 * LearningSpace DSA foundations — testing figures (`Lab.dsa.testing`).
 *
 * UMD-lite and DOM-free:
 *   edgeGrid()                 empty/single/duplicate/extreme cases per implementation
 *   shrinkTrace()              seeded failing case reduced to a minimal one
 *   invariantFrames(broken)    checks after every operation, correct or broken insert
 *   biasModel()                log-log fit of n^1.5 + 50n over a narrow range
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  function naiveMax(values) {
    if (values.length === 0) throw new Error('max() arg is an empty sequence');
    let best = values[0];
    for (let i = 1; i < values.length; i += 1) if (values[i] > best) best = values[i];
    return best;
  }

  function safeMax(values) {
    return values.length === 0 ? null : naiveMax(values);
  }

  function uniqueSorted(values) {
    return Array.from(new Set(values)).sort(function (a, b) { return a - b; });
  }

  const EDGE_CASES = [
    {id: 'empty', label: 'empty []', values: []},
    {id: 'single', label: 'single [1]', values: [1]},
    {id: 'duplicates', label: 'duplicates [2, 1, 2]', values: [2, 1, 2]},
    {id: 'extremes', label: 'extremes [-5, 0, 5]', values: [-5, 0, 5]}
  ];

  function edgeGrid() {
    const columns = [
      {id: 'len', label: 'len(x)', eval: function (values) { return String(values.length); }},
      {id: 'naive', label: 'naive max', eval: function (values) { try { return String(naiveMax(values)); } catch (error) { return 'ValueError'; } }},
      {id: 'safe', label: 'safe max', eval: function (values) { const value = safeMax(values); return value === null ? 'None' : String(value); }},
      {id: 'unique', label: 'unique sorted', eval: function (values) { return '[' + uniqueSorted(values).join(', ') + ']'; }}
    ];
    const rows = EDGE_CASES.map(function (testCase) {
      return {
        id: testCase.id,
        label: testCase.label,
        values: testCase.values.slice(),
        cells: columns.map(function (column) {
          const value = column.eval(testCase.values);
          return {column: column.id, value: value, pass: value !== 'ValueError'};
        })
      };
    });
    return {columns: columns.map(function (column) { return {id: column.id, label: column.label}; }), rows: rows};
  }

  /**
   * A contains() bug that scans only even indices. The seeded arrays are
   * searched for a value at an odd index; the failing arrays are shrunk by
   * deleting elements while the failure persists.
   */
  function buggyContains(values, target) {
    for (let i = 0; i < values.length; i += 2) if (values[i] === target) return true;
    return false;
  }

  function shrinkTrace() {
    const original = [7, 3, 9, 5, 11, 4];
    const target = 5;
    const frames = [{step: 0, values: original.slice(), note: 'Seeded array [' + original.join(', ') + '] and target 5: the scan checks indices 0, 2, 4 and misses the 5 at index 3.'}];
    let current = original.slice();
    let changed = true;
    while (changed) {
      changed = false;
      for (let index = 0; index < current.length; index += 1) {
        const candidate = current.slice(0, index).concat(current.slice(index + 1));
        if (candidate.indexOf(target) >= 0 && !buggyContains(candidate, target)) {
          current = candidate;
          changed = true;
          frames.push({step: frames.length, values: current.slice(), note: 'Remove index ' + index + ': the failure persists with [' + current.join(', ') + '], so this element is not needed.'});
          break;
        }
      }
    }
    return {
      frames: frames,
      original: original,
      minimal: current,
      target: target,
      text: 'The one-minimal failing case is [7, 3, 9, 5]: removing any single element shifts the target to an even index and hides the bug.'
    };
  }

  function invariantFrames(broken) {
    const operations = [
      {op: 'insert 3', value: 3},
      {op: 'insert 1', value: 1},
      {op: 'insert 2', value: 2},
      {op: 'insert 5', value: 5}
    ];
    const values = [];
    const frames = [{step: 0, values: [], rule: 'sorted ascending', holds: true, note: 'The empty list satisfies the invariant vacuously.'}];
    operations.forEach(function (operation) {
      if (values.indexOf(operation.value) < 0) {
        if (broken) values.push(operation.value);
        else {
          let index = 0;
          while (index < values.length && values[index] < operation.value) index += 1;
          values.splice(index, 0, operation.value);
        }
      }
      let holds = true;
      for (let i = 1; i < values.length; i += 1) if (values[i - 1] > values[i]) holds = false;
      frames.push({
        step: frames.length,
        values: values.slice(),
        rule: 'sorted ascending',
        holds: holds,
        note: operation.op + ' → [' + values.join(', ') + ']; the checker ' + (holds ? 'passes' : 'fails at the first inversion') + '.'
      });
    });
    return {broken: Boolean(broken), frames: frames, finalHolds: frames[frames.length - 1].holds};
  }

  function logLogSlope(points) {
    const n = points.length;
    const xs = points.map(function (p) { return Math.log(p.n); });
    const ys = points.map(function (p) { return Math.log(p.count); });
    const mx = xs.reduce(function (s, v) { return s + v; }, 0) / n;
    const my = ys.reduce(function (s, v) { return s + v; }, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i += 1) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) * (xs[i] - mx);
    }
    return num / den;
  }

  function biasModel() {
    const points = [];
    for (let n = 10; n <= 40; n += 5) {
      points.push({n: n, count: Math.pow(n, 1.5) + 50 * n});
    }
    return {points: points, slope: logLogSlope(points), trueExponent: 1.5};
  }

  Lab.dsa.testing = {
    EDGE_CASES: EDGE_CASES,
    edgeGrid: edgeGrid,
    shrinkTrace: shrinkTrace,
    invariantFrames: invariantFrames,
    biasModel: biasModel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
