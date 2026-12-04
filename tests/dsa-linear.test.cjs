const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-linear.js');
const L = Lab.dsa.linear;

test('iterative reversal preserves every node and reverses the order', () => {
  const frames = L.reverseTrace([1, 2, 3, 4]);
  const last = frames[frames.length - 1];
  assert.equal(last.head, 3);
  assert.deepEqual(L.listToArray(last.nodes, last.head), [4, 3, 2, 1]);
  assert.equal(last.moves, 4);
  frames.forEach((f) => {
    assert.equal(f.nodes.length, 4);
    assert.equal(new Set(f.nodes.map((n) => n.id)).size, 4);
    assert.deepEqual(f.nodes.map((n) => n.value).sort(), [1, 2, 3, 4]);
  });
  assert.deepEqual(L.listToArray(L.reverseTrace([]).slice(-1)[0].nodes, null), []);
  const built = L.buildList([5, 6, 7]);
  const rev = L.reverseList(built.nodes, built.head);
  assert.deepEqual(L.listToArray(rev.nodes, rev.head), [7, 6, 5]);
});

test('Floyd finds the cycle start and length on rho-shaped lists', () => {
  const rho = L.buildList([1, 2, 3, 4, 5, 6], {cycleAt: 2});
  const got = L.floyd(rho.nodes, rho.head);
  assert.deepEqual(got, {meeting: 4, mu: 2, lambda: 4, steps: 4});
  assert.equal(L.floyd(L.buildList([1, 2, 3]).nodes, 0), null);
  assert.equal(L.floyd(L.buildList([]).nodes, null), null);
  const self = L.buildList([9], {cycleAt: 0});
  assert.deepEqual(L.floyd(self.nodes, self.head), {meeting: 0, mu: 0, lambda: 1, steps: 1});
  const frames = L.floydTrace(rho.nodes, rho.head);
  const last = frames[frames.length - 1];
  assert.equal(last.mu, 2);
  assert.equal(last.lambda, 4);
  assert.equal(last.phase, 'done');
  assert.equal(frames[frames.length - 2].meeting, 4);
  assert.deepEqual(L.floydTrace(L.buildList([1]).nodes, 0).slice(-1)[0].action, 'no cycle');
});

test('Floyd agrees with a brute-force cycle walk on small rho lists', () => {
  for (let n = 1; n <= 9; n += 1) {
    for (let at = 0; at < n; at += 1) {
      const built = L.buildList(Array.from({length: n}, (_, i) => i), {cycleAt: at});
      const got = L.floyd(built.nodes, built.head);
      const brute = {meeting: null, mu: at, lambda: n - at, steps: null};
      assert.equal(got.mu, brute.mu);
      assert.equal(got.lambda, brute.lambda);
    }
  }
});

test('merging two sorted lists is stable and ends at the full merge', () => {
  assert.deepEqual(L.mergeSorted([1, 3, 5], [2, 3, 6]), [1, 2, 3, 3, 5, 6]);
  assert.deepEqual(L.mergeSorted([], [1, 2]), [1, 2]);
  assert.deepEqual(L.mergeSorted([1, 2], []), [1, 2]);
  const frames = L.mergeTrace([1, 3, 5], [2, 3, 6]);
  assert.deepEqual(frames[frames.length - 1].out, [1, 2, 3, 3, 5, 6]);
  assert.equal(frames[frames.length - 1].action, 'done');
  frames.forEach((f) => {
    for (let k = 1; k < f.out.length; k += 1) assert.ok(f.out[k] >= f.out[k - 1]);
  });
});

test('insertion and deletion splice exactly at the requested position', () => {
  const ins = L.insertTrace([10, 20, 30], 1, 15);
  const lastIns = ins[ins.length - 1];
  assert.deepEqual(L.listToArray(lastIns.nodes, lastIns.head), [10, 15, 20, 30]);
  const headIns = L.insertTrace([10, 20], 0, 5);
  assert.deepEqual(L.listToArray(headIns.slice(-1)[0].nodes, headIns.slice(-1)[0].head), [5, 10, 20]);
  const tailIns = L.insertTrace([10, 20], 2, 30);
  assert.deepEqual(L.listToArray(tailIns.slice(-1)[0].nodes, tailIns.slice(-1)[0].head), [10, 20, 30]);
  const del = L.deleteTrace([10, 20, 30, 40], 1);
  assert.deepEqual(L.listToArray(del.slice(-1)[0].nodes, del.slice(-1)[0].head), [10, 30, 40]);
  const delHead = L.deleteTrace([10, 20], 0);
  assert.deepEqual(L.listToArray(delHead.slice(-1)[0].nodes, delHead.slice(-1)[0].head), [20]);
  assert.equal(L.deleteTrace([], 0)[0].action, 'empty');
});
