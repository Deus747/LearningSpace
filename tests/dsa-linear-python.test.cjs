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
