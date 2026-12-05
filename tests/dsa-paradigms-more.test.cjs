const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/dsa-paradigms.js');
const Lab = require('../assets/js/lib/dsa-paradigms-more.js');
const P = Lab.dsa.paradigms;
const M = Lab.dsa.paradigmsMore;

test('Fibonacci view counts naive calls against memo calls', () => {
  const f = M.fibView(6);
  assert.equal(f.counts.naive, 25);
  assert.equal(f.counts.memo, 11);
  assert.equal(f.counts.hits, 4);
  assert.equal(f.counts.saved, 14);
  assert.equal(f.naive.nodes.length, 25);
  assert.equal(f.memo.nodes.length, 11);
  // The naive tree contains each label the number of times the recursion calls it.
  const labels = f.naive.nodes.map((n) => n.label);
  assert.equal(labels.filter((x) => x === 'F(3)').length, 3);
  assert.equal(labels.filter((x) => x === 'F(2)').length, 5);
});

test('Fibonacci series counts naive calls and memo calls', () => {
  const s = M.fibSeries(8);
  assert.equal(s.rows.length, 7);
  assert.equal(s.rows.find((r) => r.n === 6).naive, 25);
  assert.equal(s.rows.find((r) => r.n === 6).memo, 11);
  for (const row of s.rows) if (row.n >= 4) assert.ok(row.naive > row.memo);
});

test('N-Queens board frames find both solutions and every final row is legal', () => {
  const frames = M.queensBoardFrames(4);
  const last = frames[frames.length - 1];
  assert.equal(last.solutions, 2);
  assert.equal(last.attempts, 60);
  const solutions = frames.filter((f) => f.row === -1 && f.solutions > 0 && f.placed.every((c) => c >= 0));
  assert.equal(solutions.length, 2);
  for (const f of solutions) {
    const cols = f.placed;
    for (let r = 0; r < 4; r += 1) {
      for (let rr = r + 1; rr < 4; rr += 1) {
        assert.notEqual(cols[r], cols[rr]);
        assert.notEqual(Math.abs(cols[r] - cols[rr]), rr - r);
      }
    }
  }
});

test('pruning series records fewer nodes for tighter targets', () => {
  const s = M.pruningSeries();
  assert.equal(s.full, 127);
  assert.deepEqual(s.rows.map((r) => r.target), [9, 30, 60]);
  for (const row of s.rows) {
    assert.ok(row.nodes <= s.full);
    assert.ok(row.pruned >= 0);
  }
  assert.ok(s.rows[0].nodes < s.rows[2].nodes);
});

test('max-crossing split sums to the divide-and-conquer optimum', () => {
  const a = [-2, 1, -3, 4, -1, 2, 1, -5, 4];
  const c = M.maxCrossing(a);
  assert.equal(c.left.sum + c.right.sum, 6);
  assert.deepEqual(c.crossing, {lo: 3, hi: 7, sum: 6});
  assert.equal(c.best.value, 6);
  assert.equal(c.kadane.value, 6);
  assert.deepEqual([c.best.lo, c.best.hi], [3, 7]);
});

test('Karatsuba pieces reconstruct the product with three multiplications', () => {
  const k = M.karatsubaPieces(1234, 5678);
  assert.equal(k.a, 12);
  assert.equal(k.b, 34);
  assert.equal(k.c, 56);
  assert.equal(k.d, 78);
  assert.equal(k.z0, 2652);
  assert.equal(k.z1, 2840);
  assert.equal(k.z2, 672);
  assert.equal(k.value, 7006652);
  assert.equal(k.value, k.checked);
  assert.equal(k.value, k.z2 * 10000 + k.z1 * 100 + k.z0);
});

test('exponentiation steps reach the value with the derived multiplication count', () => {
  const p = M.powerSteps(3, 13);
  assert.equal(p.value, 1594323);
  assert.equal(p.checked, p.value);
  assert.equal(p.multiplications, 6);
  assert.equal(p.steps[p.steps.length - 1].result, p.value);
});

test('exchange witness keeps the optimal count and feasibility after the swap', () => {
  const e = M.exchangeView();
  assert.equal(e.greedy.count, 2);
  assert.equal(e.optimal.count, 2);
  assert.deepEqual(e.greedy.ids, ['A', 'C']);
  assert.deepEqual(e.optimal.ids, ['B', 'D']);
  assert.equal(e.feasibleAfterSwap, true);
  // The swapped schedule A, D is feasible and has two intervals.
  const a = e.intervals[0];
  const d = e.intervals[3];
  assert.ok(a.hi <= d.lo);
});

test('greedy coins are suboptimal on {1,3,4} for 6', () => {
  const c = M.coinComparison();
  assert.equal(c.greedy.count, 3);
  assert.deepEqual(c.greedy.coins, [4, 1, 1]);
  assert.equal(c.optimal.count, 2);
  assert.deepEqual(c.optimal.coins, [3, 3]);
  assert.equal(c.table[6], 2);
});

test('knapsack traceback returns the chosen items and value', () => {
  const k = M.knapsackTrace([[2, 3], [3, 4], [4, 5], [5, 6]], 5);
  assert.equal(k.value, 7);
  assert.deepEqual(k.chosen, [0, 1]);
  assert.deepEqual(k.cells[0], [4, 5, 'skip']);
  assert.deepEqual(k.cells[k.cells.length - 1], [0, 0, 'start']);
  assert.ok(k.cells.some((c) => c[2] === 'take'));
});

test('patience piles reproduce the LIS length', () => {
  const l = M.lisPiles([10, 9, 2, 5, 3, 7, 101, 18]);
  assert.equal(l.length, 4);
  assert.deepEqual(l.tops, [2, 3, 7, 18]);
  assert.equal(l.length, l.checked);
  assert.equal(l.history.length, 8);
});

test('Held-Karp lattice has one node per reachable (mask, last) state', () => {
  const t = M.tspLattice([[0, 2, 9, 10], [1, 0, 6, 4], [15, 7, 0, 8], [6, 3, 12, 0]]);
  assert.equal(t.count, 13);
  assert.equal(t.transitions.length, 15);
  assert.equal(t.checked.cost, 21);
  for (const s of t.states) assert.ok(s.mask & 1);
  assert.equal(new Set(t.states.map((s) => s.id)).size, 13);
});

test('matrix-chain view agrees with the interval DP', () => {
  const m = M.matrixChainView([30, 35, 15, 5, 10, 20, 25]);
  assert.equal(m.minCost, 15125);
  assert.equal(m.minCost, P.matrixChain([30, 35, 15, 5, 10, 20, 25]).cost[0][5]);
  assert.equal(m.order, '((A1(A2A3))((A4A5)A6))');
  const leaves = m.tree.nodes.filter((n) => !n.children);
  assert.equal(leaves.length, 6);
});

test('tree independent-set view marks exactly the chosen nodes', () => {
  const t = M.treeDPView([-1, 0, 0, 1, 1, 2, 2], [3, 2, 1, 10, 1, 2, 20]);
  assert.equal(t.value, 36);
  assert.deepEqual(t.result.chosen, [0, 3, 4, 5, 6]);
  const chosen = t.nodes.filter((n) => n.role === 'success').map((n) => n.id);
  assert.deepEqual(chosen, [0, 3, 4, 5, 6]);
});

test('rolling rows save all but two rows of the table', () => {
  const r = M.rollingRows('kitten', 'sitting');
  assert.equal(r.fullCells, 56);
  assert.equal(r.twoRowCells, 16);
  assert.equal(r.distance, 3);
  assert.equal(r.rows.length, 7);
  assert.equal(r.rows[0].prev, null);
});

test('generator yields every subset and then stops', () => {
  const y = M.yieldFrames([1, 2, 3]);
  assert.equal(y.count, 8);
  assert.equal(y.frames.length, 9);
  assert.deepEqual(y.frames[0].current, []);
  assert.deepEqual(y.frames[8].current, []);
  assert.equal(y.frames[8].index, 8);
  assert.deepEqual(y.frames.map((f) => f.current.join(',')).slice(0, 8), ['', '1', '2', '1,2', '3', '1,3', '2,3', '1,2,3']);
});

test('recursion-limit model fails exactly at the limit', () => {
  const l = M.limitFrames(8, 12);
  assert.equal(l.errorAt, 8);
  assert.equal(l.frames[8].ok, false);
  assert.equal(l.frames[7].ok, true);
  assert.equal(l.frames.length, 13);
});
