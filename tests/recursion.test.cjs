'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/recursion.js');
const {
  MODES,
  MAX_FRAME_N,
  factorial,
  fib,
  callFrames,
  callStats,
  argumentCounts
} = Lab.lessons.recursion;

test('factorial and fibonacci return the exact sequence values', () => {
  assert.equal(factorial(0), 1);
  assert.equal(factorial(1), 1);
  assert.equal(factorial(4), 24);
  assert.equal(factorial(10), 3628800);
  assert.equal(fib(0), 0);
  assert.equal(fib(1), 1);
  assert.equal(fib(2), 1);
  assert.equal(fib(10), 55);
  assert.equal(fib(20), 6765);
});

test('factorial frames enter the chain, then return bottom-up', () => {
  const frames = callFrames('factorial', 3);
  assert.equal(frames.length, 6);
  assert.deepEqual(frames.map(frame => frame.action), ['call', 'call', 'call', 'return', 'return', 'return']);
  assert.deepEqual(frames.map(frame => frame.arg), [3, 2, 1, 1, 2, 3]);
  assert.deepEqual(frames.map(frame => frame.depth), [1, 2, 3, 3, 2, 1]);
  assert.deepEqual(
    frames.filter(frame => frame.action === 'return').map(frame => frame.value),
    [1, 2, 6]
  );
  assert.equal(frames[frames.length - 1].result, 6);
  assert.equal(frames[frames.length - 1].stack.length, 1, 'the returning root is still on the stack');
  assert.match(frames[frames.length - 1].stack[0].label, /fac\(3\) → 6/);
  assert.equal(frames[0].nodes.length, 1);
  assert.equal(frames[frames.length - 1].nodes.length, 3);
});

test('fibonacci frames follow left-to-right evaluation and repeat subproblems', () => {
  const frames = callFrames('fibonacci', 3);
  assert.equal(frames.length, 10);
  assert.deepEqual(
    frames.filter(frame => frame.action === 'call').map(frame => frame.arg),
    [3, 2, 1, 0, 1]
  );
  assert.deepEqual(
    frames.filter(frame => frame.action === 'return').map(frame => frame.value),
    [1, 0, 1, 1, 2]
  );
  assert.equal(frames[frames.length - 1].result, 2);
  assert.deepEqual(frames[0].stack, [{nodeId: 'n1', label: 'fib(3)'}]);
});

test('callStats reports exact counts, depth and argument multiplicity', () => {
  const stats = callStats('fibonacci', 4);
  assert.equal(stats.calls, 9);
  assert.equal(stats.maxDepth, 4);
  assert.equal(stats.result, 3);
  assert.deepEqual(stats.argumentCounts, {0: 2, 1: 3, 2: 2, 3: 1, 4: 1});
  assert.equal(stats.distinctArguments, 5);
  assert.equal(stats.repeatedCalls, 4);
  assert.deepEqual(argumentCounts('factorial', 4), {1: 1, 2: 1, 3: 1, 4: 1});
});

test('base cases still produce a call and a return frame', () => {
  const zero = callFrames('factorial', 0);
  assert.equal(zero.length, 2);
  assert.deepEqual(zero.map(frame => frame.action), ['call', 'return']);
  assert.equal(zero[1].value, 1);
  assert.equal(zero[1].result, 1);

  const fibZero = callFrames('fibonacci', 0);
  assert.equal(fibZero.length, 2);
  assert.equal(fibZero[1].value, 0);

  const fibOne = callStats('fibonacci', 1);
  assert.equal(fibOne.calls, 1);
  assert.equal(fibOne.maxDepth, 1);
  assert.equal(fibOne.result, 1);
});

test('frames are independent snapshots, not views of the final tree', () => {
  const frames = callFrames('fibonacci', 2);
  assert.notEqual(frames[0].nodes, frames[frames.length - 1].nodes);
  assert.equal(frames[0].nodes[0].role, 'active');
  assert.equal(frames[0].nodes[0].badge, undefined);
  const last = frames[frames.length - 1].nodes[0];
  assert.equal(last.role, 'success');
  assert.equal(last.badge, '= 1');

  frames[0].nodes[0].role = 'error';
  assert.equal(frames[1].nodes[0].role, 'candidate');
});

test('invalid arguments are rejected before a trace starts', () => {
  assert.throws(() => factorial(-1), RangeError);
  assert.throws(() => fib(1.5), TypeError);
  assert.throws(() => callFrames('unknown', 2), TypeError);
  assert.throws(() => callFrames('factorial', -1), RangeError);
  assert.throws(() => callFrames('factorial', MAX_FRAME_N + 1), RangeError);
  assert.equal(Object.keys(MODES).length, 2);
});
