/*!
 * LearningSpace DSA analysis — recurrence figures (`Lab.dsa.recurrences`).
 *
 * UMD-lite and DOM-free:
 *   substitutionFrames()       induction steps for T(n) = 2T(n/2) + n
 *   levelCosts(a,b,q,n)        per-level costs via the recursion tree
 *   mergeLevels(n)             merge-sort shortcut
 *   masterPlane(a,b,q)         p = log_b a, q and the master region
 *   caseComparison(n)          the three cases side by side at one n
 *   karatsubaCounts(depth)     base multiplications for schoolbook and Karatsuba
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  function substitutionFrames() {
    return [
      {k: 0, n: 1, value: 1, equation: 'T(1) = 1 = 1·log₂1 + 1', note: 'Base case k = 0: n = 1 and the claimed form gives 1.'},
      {k: 1, n: 2, value: 4, equation: 'T(2) = 2T(1) + 2 = 2·1 + 2 = 4 = 2·1 + 2', note: 'Assume the form at n/2 = 1; substitute into the recurrence.'},
      {k: 2, n: 4, value: 12, equation: 'T(4) = 2T(2) + 4 = 2·4 + 4 = 12 = 4·2 + 4', note: 'The induction hypothesis at n/2 = 2 supplies T(2) = 4.'},
      {k: 3, n: 8, value: 32, equation: 'T(8) = 2T(4) + 8 = 2·12 + 8 = 32 = 8·3 + 8', note: 'The same substitution gives n log₂ n + n at n = 8.'}
    ];
  }

  function levelCosts(a, b, q, n) {
    const A = Number(a);
    const B = Number(b);
    const Q = Number(q);
    if (!(A >= 1) || !(B > 1) || !(n >= 1)) throw new Error('invalid parameters');
    const depth = Math.round(Math.log(n) / Math.log(B));
    if (Math.abs(Math.pow(B, depth) - n) > 1e-9) throw new Error('n must be a power of b');
    const levels = [];
    for (let i = 0; i <= depth; i += 1) {
      const size = n / Math.pow(B, i);
      const nodes = Math.pow(A, i);
      levels.push({level: i, nodes: nodes, size: size, cost: nodes * Math.pow(size, Q)});
    }
    const total = levels.reduce(function (sum, level) { return sum + level.cost; }, 0);
    const costs = levels.map(function (level) { return level.cost; });
    const largest = Math.max.apply(null, costs);
    const smallest = Math.min.apply(null, costs);
    const caseNumber = Q < Math.log(A) / Math.log(B) - 1e-9 ? 1 : Math.abs(Q - Math.log(A) / Math.log(B)) <= 1e-9 ? 2 : 3;
    return {
      a: A, b: B, q: Q, n: n, depth: depth, levels: levels, total: total,
      caseNumber: caseNumber, root: levels[0], leaves: levels[levels.length - 1],
      largest: largest, smallest: smallest, largestOverSmallest: largest / smallest
    };
  }

  function masterPlane(a, b, q) {
    const A = Number(a);
    const B = Number(b);
    const Q = Number(q);
    if (!(A >= 1) || !(B > 1) || !Number.isFinite(Q)) throw new Error('invalid master parameters');
    const p = Math.log(A) / Math.log(B);
    const relation = Q < p - 1e-9 ? 'leaves dominate' : Math.abs(Q - p) <= 1e-9 ? 'levels balance' : 'root dominates';
    return {
      a: A, b: B, q: Q, p: p, ratio: Q - p,
      growthRatio: A / Math.pow(B, Q), relation: relation,
      caseNumber: Q < p - 1e-9 ? 1 : Math.abs(Q - p) <= 1e-9 ? 2 : 3
    };
  }

  function caseComparison(n) {
    const specs = [
      {id: 'leaves', label: 'Case 1 · leaves dominate', a: 4, b: 2, q: 1, expression: '4T(n/2) + n'},
      {id: 'balance', label: 'Case 2 · levels balance', a: 2, b: 2, q: 1, expression: '2T(n/2) + n'},
      {id: 'root', label: 'Case 3 · root dominates', a: 2, b: 2, q: 2, expression: '2T(n/2) + n²'}
    ];
    return specs.map(function (spec) {
      const model = levelCosts(spec.a, spec.b, spec.q, n);
      const plane = masterPlane(spec.a, spec.b, spec.q);
      return {
        id: spec.id, label: spec.label, expression: spec.expression,
        p: plane.p, ratio: plane.growthRatio, caseNumber: model.caseNumber,
        costs: model.levels.map(function (level) { return level.cost; }),
        levels: model.levels, total: model.total,
        largestOverSmallest: model.largestOverSmallest
      };
    });
  }

  function karatsubaCounts(depth) {
    if (!Number.isInteger(depth) || depth < 0 || depth > 8) throw new Error('depth must be an integer in 0..8');
    const rows = [];
    for (let d = 0; d <= depth; d += 1) {
      rows.push({depth: d, bits: Math.pow(2, d), schoolbook: Math.pow(4, d), karatsuba: Math.pow(3, d)});
    }
    const last = rows[rows.length - 1];
    return {rows: rows, final: last, ratio: last.schoolbook / last.karatsuba};
  }

  function mergeLevels(n) {
    return levelCosts(2, 2, 1, n);
  }

  Lab.dsa.recurrences = {
    substitutionFrames: substitutionFrames,
    levelCosts: levelCosts,
    mergeLevels: mergeLevels,
    masterPlane: masterPlane,
    caseComparison: caseComparison,
    karatsubaCounts: karatsubaCounts
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
