const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-linear.js');
const Linear = Lab.dsa.linear;
const Models = require('../assets/js/lib/dsa-linear-lists-models.js').dsa.listModels;

test('insert cost map: array shifts fall and list walk grows with the index', () => {
  for (const n of [4, 8, 16, 40]) {
    const rows = Models.insertCostMap(n);
    assert.equal(rows.length, n + 1);
    rows.forEach((row, i) => {
      assert.equal(row.index, i);
      assert.equal(row.arrayWrites, n - i);
      assert.equal(row.listVisits, i);
      assert.equal(row.listWrites, 2);
      assert.equal(row.listTotal, i + 2);
      if (i > 0) {
        assert.ok(row.arrayWrites <= rows[i - 1].arrayWrites);
        assert.ok(row.listVisits >= rows[i - 1].listVisits);
      }
    });
  }
  assert.deepEqual(Models.insertCostAt(16, 8), {index: 8, arrayWrites: 8, listVisits: 8, listWrites: 2, listTotal: 10});
  assert.equal(Models.insertCostAt(16, 99).index, 16);
  assert.equal(Models.insertCostAt(16, -3).index, 0);
});

test('counted merge equals the reference merge and counts every comparison', () => {
  const cases = [
    [[1, 3, 5], [2, 3, 6], 5],
    [[1, 4, 7], [2, 3, 9], 5],
    [[], [1, 2], 0],
    [[1, 2], [], 0],
    [[1, 3], [1, 2], 3],
    [[1, 2, 3], [4, 5, 6], 3]
  ];
  for (const [a, b, expectedComparisons] of cases) {
    const frames = Models.mergeCounted(a, b);
    const last = frames[frames.length - 1];
    assert.deepEqual(last.out, Linear.mergeSorted(a, b));
    assert.deepEqual(last.out, a.concat(b).sort((x, y) => x - y));
    assert.equal(last.comparisons, expectedComparisons);
    frames.forEach((frame) => {
      for (let k = 1; k < frame.out.length; k += 1) assert.ok(frame.out[k] >= frame.out[k - 1]);
      assert.ok(frame.comparisons <= a.length + b.length - 1 || (a.length === 0 || b.length === 0));
    });
  }
  const tie = Models.mergeCounted([1, 3], [1, 2]);
  assert.deepEqual(tie[tie.length - 1].out, [1, 1, 2, 3]);
  assert.equal(tie[tie.length - 1].comparisons, 3);
});

function checkSentinelFrame(frame) {
  const byId = new Map(frame.nodes.map((node) => [node.id, node]));
  if (frame.sentinel) {
    const header = byId.get(-1);
    assert.ok(header, 'header exists');
    assert.equal(header.next, frame.head === null ? -1 : frame.head);
    assert.equal(header.prev, frame.tail === null ? -1 : frame.tail);
    if (frame.head !== null) assert.equal(byId.get(frame.head).prev, -1);
    if (frame.tail !== null) assert.equal(byId.get(frame.tail).next, -1);
  }
  frame.reachable.forEach((id, index) => {
    const node = byId.get(id);
    assert.ok(node, 'reachable node exists');
    assert.equal(node.value, frame.reachableValues[index]);
    assert.equal(node.prev, index === 0 ? (frame.sentinel ? -1 : null) : frame.reachable[index - 1]);
    assert.equal(node.next, index === frame.reachable.length - 1
      ? (frame.sentinel ? -1 : null)
      : frame.reachable[index + 1]);
  });
  if (frame.head === null) assert.equal(frame.reachable.length, 0);
}

test('sentinel list handles head, tail, single-node and empty deletion without branches', () => {
  const frames = Models.sentinelTrace([10, 20, 30], 'sentinel');
  frames.forEach(checkSentinelFrame);
  const deletes = frames.filter((frame) => frame.action === 'delete');
  assert.equal(deletes.length, 3);
  deletes.forEach((frame) => {
    assert.equal(frame.stepWrites, 4);
    assert.equal(frame.branch, 'header splice');
    assert.equal(frame.error, false);
  });
  const empty = frames.find((frame) => frame.action === 'empty');
  assert.equal(empty.branch, 'empty');
  assert.equal(empty.error, true);
  const append = frames[frames.length - 1];
  assert.deepEqual(append.reachableValues, [40]);
  assert.equal(append.branch, 'header append');
  assert.equal(append.stepWrites, 4);
  assert.equal(new Set(frames.filter((f) => f.action === 'delete' || f.action === 'empty').map((f) => f.branch)).size, 2);
});

test('plain doubly linked list exercises the head, tail and single-node branches', () => {
  const frames = Models.sentinelTrace([10, 20, 30], 'plain');
  frames.forEach(checkSentinelFrame);
  const branches = frames.filter((frame) => frame.action === 'delete' || frame.action === 'empty').map((frame) => frame.branch);
  assert.deepEqual(branches, ['head', 'tail', 'single', 'empty']);
  frames.filter((frame) => frame.action === 'delete').forEach((frame) => assert.equal(frame.stepWrites, 2));
  const append = frames[frames.length - 1];
  assert.deepEqual(append.reachableValues, [40]);
  assert.equal(append.branch, 'append');
  assert.equal(append.error, false);
});

test('buggy single-node deletion leaves a stale tail and the append is unreachable', () => {
  const frames = Models.sentinelTrace([10, 20, 30], 'buggy');
  frames.forEach(checkSentinelFrame);
  const single = frames.find((frame) => frame.branch === 'single, tail missed');
  assert.ok(single);
  assert.equal(single.error, true);
  assert.equal(single.stale, true);
  assert.equal(single.head, null);
  assert.notEqual(single.tail, null);
  assert.deepEqual(single.reachableValues, []);
  const append = frames[frames.length - 1];
  assert.equal(append.error, true);
  assert.equal(append.stale, true);
  assert.deepEqual(append.reachableValues, []);
  assert.equal(append.branch, 'append through stale tail');
  assert.ok(append.nodes.some((node) => node.id === append.tail));
});

test('sentinel trace accepts an empty list without touching a null node', () => {
  for (const mode of ['sentinel', 'plain', 'buggy']) {
    const frames = Models.sentinelTrace([], mode);
    frames.forEach(checkSentinelFrame);
    frames.filter((frame) => frame.error).forEach((frame) => assert.equal(frame.action, 'empty'));
    const append = frames[frames.length - 1];
    assert.deepEqual(append.reachableValues, [40]);
  }
});

test('Floyd residues: first meeting is the least positive multiple of lambda at least mu', () => {
  for (let mu = 0; mu <= 5; mu += 1) {
    for (let lambda = 1; lambda <= 7; lambda += 1) {
      const frames = Models.floydModTrace(mu, lambda);
      const n = mu + lambda;
      const tStar = Math.max(lambda, Math.ceil(mu / lambda) * lambda);
      const meets = frames.filter((frame) => frame.meeting);
      assert.ok(meets.length >= 1);
      assert.equal(meets[0].t, tStar);
      assert.equal(frames[0].tStar, tStar);
      assert.equal(frames[0].mu, mu);
      assert.equal(frames[0].lambda, lambda);
      const last = frames[frames.length - 1];
      assert.equal(last.phase, 'entry');
      assert.equal(last.slow, mu);
      assert.equal(last.fast, mu);
      frames.forEach((frame) => {
        assert.ok(frame.slow >= 0 && frame.slow < n);
        assert.ok(frame.fast >= 0 && frame.fast < n);
        if (frame.t * 2 < mu) assert.equal(frame.slowResidue, null);
        if (frame.meeting) {
          assert.equal(frame.slow, frame.fast);
          assert.equal(frame.slowResidue, frame.fastResidue);
          assert.equal(frame.t % lambda, 0);
          assert.ok(frame.t >= mu);
          assert.ok(frame.t > 0);
        }
      });
    }
  }
  const d = Models.floydModTrace(2, 4);
  const meet = d.find((frame) => frame.meeting);
  assert.equal(meet.t, 4);
  assert.equal(meet.slow, 4);
  assert.equal(meet.slowResidue, 2);
  assert.equal(d[d.length - 1].entry, 2);
  const threeFive = Models.floydModTrace(3, 5).find((frame) => frame.meeting);
  assert.equal(threeFive.t, 5);
  assert.equal(threeFive.slow, 5);
  const zeroThree = Models.floydModTrace(0, 3).find((frame) => frame.meeting);
  assert.equal(zeroThree.t, 3);
  assert.equal(zeroThree.slow, 0);
});

test('Floyd residue meetings agree with the pointer simulation on small rho lists', () => {
  for (let mu = 0; mu <= 4; mu += 1) {
    for (let lambda = 1; lambda <= 5; lambda += 1) {
      const n = mu + lambda;
      const built = Linear.buildList(Array.from({length: n}, (_, i) => i), {cycleAt: mu});
      const got = Linear.floyd(built.nodes, built.head);
      const frames = Models.floydModTrace(mu, lambda);
      const meet = frames.find((frame) => frame.meeting);
      assert.deepEqual({mu: got.mu, lambda: got.lambda}, {mu: mu, lambda: lambda});
      assert.equal(got.steps, meet.t);
      assert.equal(got.meeting, meet.slow);
      assert.equal(frames[frames.length - 1].entry, got.mu);
    }
  }
});
