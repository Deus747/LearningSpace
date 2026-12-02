const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/stacks-queues-deques.js');
const {parseProgram, runProgram} = Lab.lessons.stacksQueuesDeques;

test('parseProgram reads comma and newline separated operations', () => {
  assert.deepEqual(parseProgram('push 3, pop\nenqueue -1.5'), [
    {op: 'push', value: 3, source: 'push 3'},
    {op: 'pop', value: null, source: 'pop'},
    {op: 'enqueue', value: -1.5, source: 'enqueue -1.5'}
  ]);
  assert.deepEqual(parseProgram('   '), []);
  assert.throws(() => parseProgram('frobnicate 2'), /unknown operation/);
  assert.throws(() => parseProgram('push'), /exactly one number/);
  assert.throws(() => parseProgram('push 1 2'), /exactly one number/);
  assert.throws(() => parseProgram('push x'), /not a number/);
  assert.throws(() => parseProgram('pop 4'), /does not take a value/);
});

test('stack frames follow LIFO and push/pop cost one move each', () => {
  const result = runProgram('stack', parseProgram('push 3, push 7, push 4, pop, push 9'));
  assert.deepEqual(result.frames.map(frame => frame.items), [
    [3],
    [3, 7],
    [3, 7, 4],
    [3, 7],
    [3, 7, 9]
  ]);
  assert.deepEqual(result.frames.map(frame => frame.cost), [1, 1, 1, 1, 1]);
  assert.deepEqual(result.frames.map(frame => frame.total), [1, 2, 3, 4, 5]);
  assert.equal(result.frames[3].removed, 4);
  assert.equal(result.frames[4].items[2], 9);
  assert.deepEqual(result.frames[4].roles, {2: 'active'});
  assert.deepEqual(result.final, [3, 7, 9]);
  assert.equal(result.totalCost, 5);
});

test('a list-queue dequeue shifts every remaining item and costs its length minus one', () => {
  const result = runProgram('queue-list', parseProgram('enqueue 10, enqueue 20, enqueue 30, dequeue, dequeue'));
  assert.deepEqual(result.frames.map(frame => frame.items), [
    [10],
    [10, 20],
    [10, 20, 30],
    [20, 30],
    [30]
  ]);
  assert.deepEqual(result.frames.map(frame => frame.cost), [1, 1, 1, 2, 1]);
  assert.deepEqual(result.frames.map(frame => frame.total), [1, 2, 3, 5, 6]);
  assert.equal(result.frames[3].removed, 10);
  assert.match(result.frames[3].message, /2 moves/);
  assert.equal(result.totalCost, 6);
});

test('a list-queue dequeue with one item shifts nothing', () => {
  const result = runProgram('queue-list', parseProgram('enqueue 1, dequeue'));
  assert.deepEqual(result.frames.map(frame => frame.cost), [1, 0]);
  assert.equal(result.totalCost, 1);
  assert.deepEqual(result.final, []);
});

test('the same queue operations on a deque cost one move each', () => {
  const result = runProgram('queue-deque', parseProgram('enqueue 10, enqueue 20, enqueue 30, dequeue, dequeue'));
  assert.deepEqual(result.frames.map(frame => frame.items), [
    [10],
    [10, 20],
    [10, 20, 30],
    [20, 30],
    [30]
  ]);
  assert.deepEqual(result.frames.map(frame => frame.cost), [1, 1, 1, 1, 1]);
  assert.deepEqual(result.frames.map(frame => frame.total), [1, 2, 3, 4, 5]);
  assert.deepEqual(result.frames[2].roles, {0: 'active', 2: 'candidate'});
  assert.equal(result.totalCost, 5);
});

test('deque operations act on both ends', () => {
  const result = runProgram('deque', parseProgram('push_back 2, push_front 1, push_back 3, pop_front, pop_back'));
  assert.deepEqual(result.frames.map(frame => frame.items), [
    [2],
    [1, 2],
    [1, 2, 3],
    [2, 3],
    [2]
  ]);
  assert.deepEqual(result.frames.map(frame => frame.cost), [1, 1, 1, 1, 1]);
  assert.equal(result.frames[3].removed, 1);
  assert.equal(result.frames[4].removed, 3);
  assert.deepEqual(result.final, [2]);
});

test('underflow is reported without changing the structure', () => {
  const stack = runProgram('stack', parseProgram('pop, pop'));
  assert.equal(stack.frames[0].ok, false);
  assert.equal(stack.frames[0].cost, 0);
  assert.deepEqual(stack.frames[0].items, []);
  assert.match(stack.frames[0].message, /underflow/);
  assert.equal(stack.totalCost, 0);

  const queue = runProgram('queue-deque', parseProgram('dequeue'));
  assert.equal(queue.frames[0].ok, false);
  assert.deepEqual(queue.final, []);
});

test('mode rejects operations that belong to another structure', () => {
  assert.throws(() => runProgram('stack', parseProgram('enqueue 5')), /not valid for mode stack/);
  assert.throws(() => runProgram('queue-deque', parseProgram('push 5')), /not valid for mode queue-deque/);
  assert.throws(() => runProgram('deque', parseProgram('dequeue')), /not valid/);
  assert.throws(() => runProgram('heap', []), /unknown mode/);
  assert.throws(() => runProgram('stack', 'push 1'), /array/);
});
