/*!
 * LearningSpace DSA analysis — asymptotic figures (`Lab.dsa.asymptotic`).
 *
 * UMD-lite and DOM-free:
 *   sandwichModel(fId,gId,c1,c2,n0,nMax)  two-sided bound rows
 *   firstStrict(smaller,larger,nMax)      first n with value(smaller) < value(larger)
 *   LADDER / ladderRows(nMax)             dominance chain with exact crossovers
 *   sumRule(nMax)                         n^2 + 3n + 5 against n^2
 *   growthRace(ids,ns)                    series for the legend/plot
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  function factorial(n) {
    let value = 1;
    for (let k = 2; k <= n; k += 1) value *= k;
    return value;
  }

  const FUNCTIONS = {
    logn: function (n) { return n > 0 ? Math.log2(n) : 0; },
    sqrt: function (n) { return Math.sqrt(n); },
    n: function (n) { return n; },
    nlog: function (n) { return n * Math.log2(Math.max(2, n)); },
    n2: function (n) { return n * n; },
    n3: function (n) { return n * n * n; },
    twoPow: function (n) { return Math.pow(2, n); },
    factorial: function (n) { return factorial(n); }
  };

  const LABELS = {
    logn: 'log₂ n', sqrt: '√n', n: 'n', nlog: 'n log₂ n', n2: 'n²', n3: 'n³', twoPow: '2ⁿ', factorial: 'n!'
  };

  function value(id, n) {
    if (!FUNCTIONS[id]) throw new Error('unknown function ' + id);
    return FUNCTIONS[id](n);
  }

  function sandwichModel(fId, gId, c1, c2, n0, nMax) {
    if (!(c1 > 0) || !(c2 >= c1)) throw new Error('require 0 < c1 <= c2');
    const rows = [];
    for (let n = n0; n <= nMax; n += 1) {
      const f = value(fId, n);
      const g = value(gId, n);
      rows.push({n: n, f: f, g: g, lower: c1 * g, upper: c2 * g, holds: f >= c1 * g - 1e-12 && f <= c2 * g + 1e-12});
    }
    return {f: fId, g: gId, c1: c1, c2: c2, n0: n0, rows: rows, holds: rows.every(function (row) { return row.holds; })};
  }

  function firstStrict(smaller, larger, nMax) {
    for (let n = 1; n <= nMax; n += 1) {
      let all = true;
      for (let m = n; m <= nMax; m += 1) {
        if (!(value(smaller, m) + 1e-12 < value(larger, m))) { all = false; break; }
      }
      if (all) return n;
    }
    return null;
  }

  const LADDER = [
    {smaller: 'logn', larger: 'n'},
    {smaller: 'sqrt', larger: 'n'},
    {smaller: 'n', larger: 'nlog'},
    {smaller: 'nlog', larger: 'n2'},
    {smaller: 'n2', larger: 'twoPow'},
    {smaller: 'twoPow', larger: 'factorial'}
  ];

  function ladderRows(nMax) {
    return LADDER.map(function (step) {
      return {
        smaller: step.smaller,
        larger: step.larger,
        smallerLabel: LABELS[step.smaller],
        largerLabel: LABELS[step.larger],
        first: firstStrict(step.smaller, step.larger, nMax)
      };
    });
  }

  function sumRule(nMax) {
    const rows = [];
    for (let n = 1; n <= nMax; n += 1) {
      const dominant = n * n;
      const rest = 3 * n + 5;
      rows.push({n: n, dominant: dominant, rest: rest, total: dominant + rest, ratio: (dominant + rest) / dominant});
    }
    return {rows: rows, limit: 1};
  }

  function growthRace(ids, ns) {
    return ids.map(function (id) {
      return {id: id, label: LABELS[id], points: ns.map(function (n) { return [n, value(id, n)]; })};
    });
  }

  Lab.dsa.asymptotic = {
    FUNCTIONS: FUNCTIONS,
    LABELS: LABELS,
    value: value,
    sandwichModel: sandwichModel,
    firstStrict: firstStrict,
    LADDER: LADDER,
    ladderRows: ladderRows,
    sumRule: sumRule,
    growthRace: growthRace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
