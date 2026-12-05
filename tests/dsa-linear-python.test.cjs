const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-linear-python.js');
const Q = Lab.dsa.linearPython;

test('a list queue moves a triangular number of elements', () => {
  assert.equal(Q.queueWorkload(0, 'list').moves, 0);
  assert.equal(Q.queueWorkload(1, 'list').moves, 0);
  assert.equal(Q.queueWorkload(5, 'list').moves, 10);
  assert.equal(Q.queueWorkload(8, 'list').moves, 28);
  for (let n = 0; n <= 40; n += 1) {
    assert.equal(Q.queueWorkload(n, 'list').moves, n < 2 ? 0 : n * (n - 1) / 2);
  }
});

test('deque and linked queues perform no element moves, but the list allocates nodes', () => {
  for (let n = 1; n <= 30; n += 1) {
    assert.equal(Q.queueWorkload(n, 'deque').moves, 0);
    assert.equal(Q.queueWorkload(n, 'linked').moves, 0);
    assert.equal(Q.queueWorkload(n, 'linked').allocations, n);
    assert.equal(Q.queueWorkload(n, 'deque').allocations, 0);
  }
  assert.throws(() => Q.queueWorkload(5, 'array'), RangeError);
});

test('scaling frames are doubling sizes with exact counters', () => {
  const frames = Q.scalingFrames(32);
  assert.deepEqual(frames.map((f) => f.n), [4, 8, 16, 32]);
  assert.deepEqual(frames.map((f) => f.list), [6, 28, 120, 496]);
  assert.deepEqual(frames.map((f) => f.deque), [0, 0, 0, 0]);
});

test('insert moves every element from the insertion point to the end', () => {
  assert.equal(Q.listInsertMoves(5, 0), 5);
  assert.equal(Q.listInsertMoves(5, 5), 0);
  assert.equal(Q.listInsertMoves(5, 2), 3);
  assert.equal(Q.listInsertMoves(5, 99), 0);
});

test('the slot model counts only the words its stated assumptions allow', () => {
  assert.deepEqual(Q.layoutModel({fields: 2, slots: true}),
    {fields: 2, slots: true, hasDict: false, header: 2, slotsWords: 2, dictWords: 0, words: 4, entryWords: 1});
  assert.deepEqual(Q.layoutModel({fields: 2, slots: false}),
    {fields: 2, slots: false, hasDict: true, header: 2, slotsWords: 0, dictWords: 9, words: 11, entryWords: 2});
  assert.equal(Q.layoutModel({fields: 3, slots: true}).words, 5);
  assert.equal(Q.layoutModel({fields: 1, slots: false}).words, 9);
  assert.equal(Q.layoutModel({fields: 99, slots: true}).fields, 6);
});

test('iterator frames yield every value once and stop with StopIteration', () => {
  const frames = Q.iteratorFrames([7, 8]);
  assert.equal(frames[0].action, 'iter');
  assert.deepEqual(frames.map((f) => f.action), ['iter', 'next', 'next', 'stop']);
  assert.deepEqual(frames[2].yielded, [7, 8]);
  assert.equal(frames[2].cursor, 2);
  assert.equal(frames[3].done, true);
  assert.deepEqual(Q.iteratorFrames([]).map((f) => f.action), ['iter', 'stop']);
});

test('the ring trace keeps head/size/buffer consistent through wraparound', () => {
  const frames = Q.ringTrace(5, [
    {op: 'enqueue', value: 1}, {op: 'enqueue', value: 2}, {op: 'enqueue', value: 3},
    {op: 'enqueue', value: 4}, {op: 'enqueue', value: 5},
    {op: 'dequeue'}, {op: 'dequeue'},
    {op: 'enqueue', value: 6}, {op: 'enqueue', value: 7}
  ]);
  const last = frames[frames.length - 1];
  assert.equal(last.head, 2);
  assert.equal(last.size, 5);
  assert.deepEqual(last.buffer, [6, 7, 3, 4, 5]);
  for (const f of frames) {
    assert.ok(f.head >= 0 && f.head < 5);
    assert.ok(f.size >= 0 && f.size <= 5);
    assert.equal(f.buffer.filter((x) => x !== null).length, f.size);
  }
  const overflow = Q.ringTrace(2, [{op: 'enqueue', value: 1}, {op: 'enqueue', value: 2}, {op: 'enqueue', value: 3}]);
  assert.equal(overflow[overflow.length - 1].action, 'overflow');
  const underflow = Q.ringTrace(2, [{op: 'dequeue'}]);
  assert.equal(underflow[underflow.length - 1].action, 'underflow');
  assert.throws(() => Q.ringTrace(0, []), RangeError);
});

test('protocol fallback is quadratic on a linked list', () => {
  assert.deepEqual(Q.fallbackSteps(10), {n: 10, iterator: 10, indexed: 55, ratio: 5.5});
  assert.equal(Q.fallbackSteps(0).indexed, 0);
  for (let n = 1; n <= 40; n += 1) {
    assert.equal(Q.fallbackSteps(n).indexed, n * (n + 1) / 2);
  }
});
