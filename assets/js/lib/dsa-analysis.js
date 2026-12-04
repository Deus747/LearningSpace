/*!
 * LearningSpace DSA analysis — `Lab.dsa.analysis` namespace.
 *
 * UMD-lite and DOM-free. This file intentionally duplicates the small log-log
 * fit from dsa-foundations so that analysis pages depend on no other library.
 *
 * Asymptotic witnesses
 *   GROWTH_FUNCTIONS              {id,label,value(n),integer}
 *   growthValue(id,n)             exact Number for n <= 18 (18! < 2^53)
 *   witnessTable(fId,gId,c,n0,nMax) -> {rows,witnessed,crossover,lastViolation}
 *   growthTable(ids, ns)          rows of exact values for a table
 *
 * Recurrences
 *   masterClassify(a,b,q,logPower) -> {p,case,label,solution,ratio}
 *   masterLevels(a,b,q,logPower,n) -> {levels,total,leaves,classify}
 *   recurrenceValue(a,b,q,logPower,n) exact for n a power of b
 *
 * Amortised analysis
 *   dynamicArrayFrames(m)         appends with copies, credits and potential
 *   dynamicArraySeries(m)         summary and 3m bound
 *   binaryCounterFrames(n)        increments with flipped bits and potential
 *   binaryCounterSeries(n)        total flips and 2n - popcount(n)
 *
 * Empirical growth
 *   MEMBERSHIP_IMPLEMENTATIONS    list scan, bisect, hash probe (count models)
 *   membershipCount(id,n)
 *   doublingTable(id, ns)         n, count, ratio to the previous row
 *   logLogFit(points)             least-squares slope in log-log space
 *   fitExponent(id, ns)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  /* =====================================================================
   * Growth functions and witnesses
   * ===================================================================== */

  function factorial(n) {
    let value = 1;
    for (let k = 2; k <= n; k += 1) value *= k;
    return value;
  }

  const GROWTH_FUNCTIONS = [
    {id: 'logn', label: 'log₂ n', integer: false, value: function (n) { return n > 0 ? Math.log2(n) : 0; }},
    {id: 'sqrt', label: '√n', integer: false, value: function (n) { return Math.sqrt(n); }},
    {id: 'n', label: 'n', integer: true, value: function (n) { return n; }},
    {id: 'nlog', label: 'n log₂ n', integer: false, value: function (n) { return n * Math.log2(Math.max(2, n)); }},
    {id: 'n2', label: 'n²', integer: true, value: function (n) { return n * n; }},
    {id: 'n3', label: 'n³', integer: true, value: function (n) { return n * n * n; }},
    {id: 'threeN', label: '3n + 5', integer: true, value: function (n) { return 3 * n + 5; }},
    {id: 'half', label: 'n / 2', integer: false, value: function (n) { return n / 2; }},
    {id: 'twoPow', label: '2ⁿ', integer: true, value: function (n) { return Math.pow(2, n); }},
    {id: 'factorial', label: 'n!', integer: true, value: function (n) { return factorial(n); }}
  ];

  function growthFunction(id) {
    const entry = GROWTH_FUNCTIONS.filter(function (f) { return f.id === id; })[0];
    if (!entry) throw new Error('unknown growth function ' + id);
    return entry;
  }

  function growthValue(id, n) {
    if (!Number.isInteger(n) || n < 1 || n > 18) throw new Error('n must be an integer in 1..18');
    return growthFunction(id).value(n);
  }

  function witnessTable(fId, gId, c, n0, nMax) {
    if (!(c > 0) || !Number.isFinite(c)) throw new Error('c must be a positive finite number');
    if (!Number.isInteger(n0) || n0 < 1) throw new Error('n0 must be a positive integer');
    if (!Number.isInteger(nMax) || nMax < n0 || nMax > 18) throw new Error('nMax must be in n0..18');
    const f = growthFunction(fId);
    const g = growthFunction(gId);
    const rows = [];
    for (let n = n0; n <= nMax; n += 1) {
      const fv = f.value(n);
      const gv = g.value(n);
      rows.push({n: n, f: fv, g: gv, bound: c * gv, holds: fv <= c * gv + 1e-12});
    }
    let lastViolation = -1;
    rows.forEach(function (row) { if (!row.holds) lastViolation = row.n; });
    let crossover = null;
    if (lastViolation < 0) crossover = n0;
    else if (lastViolation < nMax) crossover = lastViolation + 1;
    return {
      f: fId, g: gId, c: c, n0: n0, nMax: nMax, rows: rows,
      witnessed: rows.every(function (row) { return row.holds; }),
      crossover: crossover,
      lastViolation: lastViolation < 0 ? null : lastViolation
    };
  }

  function growthTable(ids, ns) {
    return ns.map(function (n) {
      const row = {n: n};
      ids.forEach(function (id) { row[id] = growthValue(id, n); });
      return row;
    });
  }

  /* =====================================================================
   * Recurrences
   * ===================================================================== */

  function masterClassify(a, b, q, logPower) {
    const A = Number(a);
    const B = Number(b);
    const Q = Number(q);
    const L = logPower === undefined ? 0 : Number(logPower);
    if (!(A >= 1) || !(B > 1) || !Number.isFinite(Q) || (L !== 0 && L !== 1)) {
      throw new Error('require a >= 1, b > 1, finite q and logPower in {0,1}');
    }
    const p = Math.log(A) / Math.log(B);
    const eps = 1e-9;
    const ratio = A / Math.pow(B, Q);
    let bucket;
    let label;
    let solution;
    if (Q < p - eps) {
      bucket = 1;
      label = 'Case 1: leaves dominate';
      solution = 'Θ(n^' + p.toFixed(4) + ')';
    } else if (Math.abs(Q - p) <= eps) {
      bucket = 2;
      label = L === 1 ? 'Extended Case 2: all levels balanced with log factor' : 'Case 2: levels balance';
      solution = L === 1 ? 'Θ(n^' + p.toFixed(4) + ' log² n)' : 'Θ(n^' + p.toFixed(4) + ' log n)';
    } else {
      bucket = 3;
      label = 'Case 3: root dominates';
      solution = L === 1 ? 'Θ(n^' + Q + ' log n)' : 'Θ(n^' + Q + ')';
    }
    return {
      a: A, b: B, q: Q, logPower: L, p: p,
      case: bucket, label: label, solution: solution,
      ratio: ratio,
      regularity: ratio < 1 - 1e-12,
      fLabel: L === 1 ? 'n^' + Q + ' log n' : 'n^' + Q
    };
  }

  function powerOfB(n, b) {
    const L = Math.round(Math.log(n) / Math.log(b));
    if (Math.abs(Math.pow(b, L) - n) > 1e-9) return null;
    return L;
  }

  function masterLevels(a, b, q, logPower, n) {
    const A = Number(a);
    const B = Number(b);
    const Q = Number(q);
    const L = logPower === undefined ? 0 : Number(logPower);
    if (!(A >= 1) || !(B > 1) || !(n >= 1)) throw new Error('invalid recurrence parameters');
    const depth = powerOfB(n, B);
    if (depth === null) throw new Error('n must be a power of b');
    const levels = [];
    for (let i = 0; i <= depth; i += 1) {
      const size = n / Math.pow(B, i);
      const nodes = Math.pow(A, i);
      const logFactor = L === 1 ? Math.max(1, Math.log2(size)) : 1;
      const perNode = Math.pow(size, Q) * logFactor;
      levels.push({
        level: i, nodes: nodes, size: size, perNode: perNode,
        cost: nodes * perNode,
        cumulative: levels.length ? levels[levels.length - 1].cumulative + nodes * perNode : nodes * perNode
      });
    }
    const total = levels.reduce(function (sum, level) { return sum + level.cost; }, 0);
    return {
      a: A, b: B, q: Q, logPower: L, n: n, depth: depth,
      levels: levels, total: total, leaves: Math.pow(A, depth),
      classify: masterClassify(A, B, Q, L)
    };
  }

  function recurrenceValue(a, b, q, logPower, n) {
    const A = Number(a);
    const B = Number(b);
    const Q = Number(q);
    const L = logPower === undefined ? 0 : Number(logPower);
    if (!(A >= 1) || !(B > 1)) throw new Error('invalid recurrence parameters');
    if (!Number.isInteger(n) || n < 1) throw new Error('n must be a positive integer');
    if (powerOfB(n, B) === null) throw new Error('n must be a power of b');
    const memo = new Map();
    function solve(size) {
      if (size === 1) return 1;
      if (memo.has(size)) return memo.get(size);
      const f = Math.pow(size, Q) * (L === 1 ? Math.log2(size) : 1);
      const value = A * solve(size / B) + f;
      memo.set(size, value);
      return value;
    }
    return solve(n);
  }

  /* =====================================================================
   * Amortised analysis
   * ===================================================================== */

  function dynamicArrayFrames(m) {
    if (!Number.isInteger(m) || m < 0 || m > 64) throw new Error('m must be an integer in 0..64');
    let capacity = 0;
    let size = 0;
    let total = 0;
    let credit = 0;
    const frames = [{
      step: 0, size: 0, capacity: 0, copies: 0, cost: 0, total: 0,
      credit: 0, potential: 0, amortized: 0,
      message: 'Empty array: capacity 0, size 0, potential Φ = 2·size − capacity = 0.'
    }];
    for (let k = 1; k <= m; k += 1) {
      let copies = 0;
      let oldCapacity = capacity;
      if (size === capacity) {
        capacity = capacity === 0 ? 1 : capacity * 2;
        copies = size;
      }
      const actual = 1 + copies;
      const beforePhi = 2 * size - oldCapacity;
      size += 1;
      const afterPhi = 2 * size - capacity;
      const amortized = actual + afterPhi - beforePhi;
      total += actual;
      credit += 3 - actual;
      if (credit < -1e-12) throw new Error('credit balance went negative at step ' + k);
      frames.push({
        step: k, size: size, capacity: capacity, copies: copies,
        cost: actual, total: total, credit: credit,
        potential: afterPhi, amortized: amortized,
        message: 'Append ' + k + ': ' + (copies ? 'capacity doubles from ' + oldCapacity + ' to ' + capacity + ', copying ' + copies + ' elements; ' : 'no resize; ') +
          'actual cost ' + actual + ', Φ = ' + afterPhi + ', amortised cost ' + amortized + ', credit balance ' + credit + '.'
      });
    }
    return {m: m, frames: frames, total: total, bound: 3 * m, finalPotential: 2 * size - capacity, finalCredit: credit};
  }

  function dynamicArraySeries(m) {
    const trace = dynamicArrayFrames(m);
    let copies = 0;
    let maxSingle = 0;
    trace.frames.forEach(function (frame) {
      copies += frame.copies;
      maxSingle = Math.max(maxSingle, frame.cost);
    });
    return {m: m, total: trace.total, copies: copies, maxSingle: maxSingle, bound: 3 * m, tight: trace.total <= 3 * m};
  }

  function popcount(value) {
    let x = value;
    let count = 0;
    while (x > 0) { count += x & 1; x >>= 1; }
    return count;
  }

  function binaryCounterFrames(n) {
    if (!Number.isInteger(n) || n < 0 || n > 128) throw new Error('n must be an integer in 0..128');
    const width = Math.max(1, Math.floor(Math.log2(Math.max(1, n))) + 2);
    const bits = new Array(width).fill(0);
    let cumulative = 0;
    const frames = [{
      step: 0, bits: bits.slice(), flipped: 0, cumulative: 0,
      potential: 0, amortized: 0,
      message: 'Counter 0: all bits 0, potential Φ = number of 1 bits = 0.'
    }];
    for (let k = 1; k <= n; k += 1) {
      const before = bits.slice();
      let t = 0;
      while (t < width && bits[t] === 1) { bits[t] = 0; t += 1; }
      if (t >= width) throw new Error('counter width too small');
      bits[t] = 1;
      const flipped = t + 1;
      const beforePhi = before.reduce(function (s, b) { return s + b; }, 0);
      const afterPhi = bits.reduce(function (s, b) { return s + b; }, 0);
      const amortized = flipped + afterPhi - beforePhi;
      cumulative += flipped;
      frames.push({
        step: k, bits: bits.slice(), flipped: flipped, cumulative: cumulative,
        potential: afterPhi, amortized: amortized,
        message: 'Increment to ' + k + ': ' + t + ' trailing 1(s) reset, one 0 set; ' + flipped + ' bit(s) flip. Φ = ' + afterPhi + ', amortised cost = ' + amortized + '.'
      });
    }
    return {n: n, width: width, frames: frames, total: cumulative, bound: 2 * n};
  }

  function binaryCounterSeries(n) {
    const trace = binaryCounterFrames(n);
    let maxFlips = 0;
    trace.frames.forEach(function (frame) { maxFlips = Math.max(maxFlips, frame.flipped); });
    return {n: n, total: trace.total, formula: 2 * n - popcount(n), maxFlips: maxFlips, bound: 2 * n};
  }

  /* =====================================================================
   * Empirical growth
   * ===================================================================== */

  const MEMBERSHIP_IMPLEMENTATIONS = [
    {id: 'list', label: 'list scan (comparisons)', count: function (n) { return n; }},
    {id: 'bisect', label: 'binary search (comparisons)', count: function (n) { return Math.ceil(Math.log2(n + 1)); }},
    {id: 'hash', label: 'open-addressing lookup (probes)', count: function () { return 1; }}
  ];

  function membershipCount(id, n) {
    const impl = MEMBERSHIP_IMPLEMENTATIONS.filter(function (entry) { return entry.id === id; })[0];
    if (!impl) throw new Error('unknown membership implementation ' + id);
    if (!Number.isInteger(n) || n < 1) throw new Error('n must be a positive integer');
    return impl.count(n);
  }

  function doublingTable(id, ns) {
    let previous = null;
    return ns.map(function (n) {
      const count = membershipCount(id, n);
      const ratio = previous === null ? null : count / previous;
      previous = count;
      return {n: n, count: count, ratio: ratio};
    });
  }

  function logLogFit(points) {
    const usable = points.filter(function (p) { return p.x > 0 && p.y > 0 && Number.isFinite(p.x) && Number.isFinite(p.y); });
    if (usable.length < 2) throw new Error('at least two positive points are required');
    const xs = usable.map(function (p) { return Math.log(p.x); });
    const ys = usable.map(function (p) { return Math.log(p.y); });
    const n = xs.length;
    const mx = xs.reduce(function (s, v) { return s + v; }, 0) / n;
    const my = ys.reduce(function (s, v) { return s + v; }, 0) / n;
    let num = 0;
    let den = 0;
    let syy = 0;
    for (let i = 0; i < n; i += 1) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) * (xs[i] - mx);
      syy += (ys[i] - my) * (ys[i] - my);
    }
    if (!(den > 0)) throw new Error('x values must not all coincide');
    const slope = num / den;
    const intercept = my - slope * mx;
    const r2 = syy > 0 ? (num * num) / (den * syy) : 1;
    return {slope: slope, intercept: intercept, r2: r2};
  }

  function fitExponent(id, ns) {
    const points = ns.map(function (n) { return {x: n, y: membershipCount(id, n)}; });
    return logLogFit(points);
  }

  const analysis = {
    GROWTH_FUNCTIONS: GROWTH_FUNCTIONS,
    growthValue: growthValue,
    witnessTable: witnessTable,
    growthTable: growthTable,
    masterClassify: masterClassify,
    masterLevels: masterLevels,
    recurrenceValue: recurrenceValue,
    dynamicArrayFrames: dynamicArrayFrames,
    dynamicArraySeries: dynamicArraySeries,
    binaryCounterFrames: binaryCounterFrames,
    binaryCounterSeries: binaryCounterSeries,
    MEMBERSHIP_IMPLEMENTATIONS: MEMBERSHIP_IMPLEMENTATIONS,
    membershipCount: membershipCount,
    doublingTable: doublingTable,
    logLogFit: logLogFit,
    fitExponent: fitExponent
  };

  Lab.dsa.analysis = analysis;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
