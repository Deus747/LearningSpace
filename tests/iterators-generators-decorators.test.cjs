const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/iterators-generators-decorators.js');
const {
  GENERATORS,
  generatorTrace,
  decoratorTrace,
  decoratorSource,
  formatValue
} = Lab.lessons.iteratorsGenerators;

test('countdown suspends with n equal to the yielded value', () => {
  const trace = generatorTrace('countdown', 3);
  assert.deepEqual(trace.values, [3, 2, 1]);
  assert.equal(trace.frames.length, 5);

  assert.equal(trace.frames[0].state, 'new');
  assert.deepEqual(trace.frames[0].locals, {n: 3});
  assert.deepEqual(trace.frames[0].values, []);

  assert.equal(trace.frames[1].state, 'suspended');
  assert.equal(trace.frames[1].line, GENERATORS.countdown.yieldLine);
  assert.equal(trace.frames[1].yielded, 3);
  assert.deepEqual(trace.frames[1].locals, {n: 3});

  assert.deepEqual(trace.frames[2].locals, {n: 2});
  assert.deepEqual(trace.frames[3].locals, {n: 1});

  assert.equal(trace.frames[4].state, 'done');
  assert.equal(trace.frames[4].stop, true);
  assert.equal(trace.frames[4].yielded, null);
  assert.equal(trace.frames[4].line, null);
  assert.deepEqual(trace.frames[4].locals, {n: 0});
  assert.deepEqual(trace.frames[4].values, [3, 2, 1]);
});

test('a generator that never yields goes straight to StopIteration', () => {
  const trace = generatorTrace('countdown', 0);
  assert.deepEqual(trace.values, []);
  assert.equal(trace.frames.length, 2);
  assert.equal(trace.frames[1].state, 'done');
  assert.equal(trace.frames[1].stop, true);
  assert.deepEqual(trace.frames[1].locals, {n: 0});
});

test('evens skips odd loop values inside a single next() call', () => {
  const trace = generatorTrace('evens', 5);
  assert.deepEqual(trace.values, [0, 2, 4]);
  assert.deepEqual(trace.frames[2].locals, {limit: 5, i: 2});
  assert.match(trace.frames[2].note, /1 odd value/);
  assert.deepEqual(trace.frames[4].locals, {limit: 5, i: 4});
  assert.equal(trace.frames.length, 5);
});

test('running_total keeps the accumulated total across suspensions', () => {
  const trace = generatorTrace('running_total', 4);
  assert.deepEqual(trace.values, [1, 3, 6, 10]);
  assert.deepEqual(trace.frames[1].locals, {values: [1, 2, 3, 4], total: 1, value: 1});
  assert.deepEqual(trace.frames[4].locals, {values: [1, 2, 3, 4], total: 10, value: 4});
  assert.deepEqual(trace.frames[4].values, [1, 3, 6, 10]);
});

test('generator frames are independent snapshots and source is copied', () => {
  const trace = generatorTrace('countdown', 3);
  trace.frames[1].locals.n = 99;
  assert.deepEqual(trace.frames[2].locals, {n: 2});
  assert.deepEqual(generatorTrace('countdown', 3).frames[1].locals, {n: 3});

  trace.source[0] = 'changed';
  assert.equal(GENERATORS.countdown.source[0], 'def countdown(n):');
});

test('generatorTrace rejects a negative, excessive or unknown request', () => {
  assert.throws(() => generatorTrace('countdown', -1), RangeError);
  assert.throws(() => generatorTrace('countdown', 101), RangeError);
  assert.throws(() => generatorTrace('missing', 3), /Unknown generator/);
});

test('the wrapper logs the call and return of the original function', () => {
  const trace = decoratorTrace({useWraps: true, arg: 21});
  assert.equal(trace.result, 42);
  assert.equal(trace.exposedName, 'double');
  assert.equal(trace.doc, 'Return twice x.');
  assert.equal(trace.wrapped, 'double');
  assert.deepEqual(trace.log, ['call double (21,)', 'return 42']);
  assert.equal(trace.frames.length, 6);

  assert.deepEqual(trace.frames[2].log, ['call double (21,)']);
  assert.deepEqual(trace.frames[3].callStack, ['module', 'wrapper', 'double']);
  assert.equal(trace.frames[3].depth, 2);
  assert.match(trace.frames[3].detail, /x = 21/);

  assert.deepEqual(trace.frames[4].log, ['call double (21,)', 'return 42']);
  assert.equal(trace.frames[4].result, 42);
  assert.equal(trace.frames[5].depth, 0);
  assert.equal(trace.frames[5].result, 42);
});

test('without functools.wraps the wrapper exposes its own metadata', () => {
  const trace = decoratorTrace({useWraps: false, arg: 21});
  assert.equal(trace.exposedName, 'wrapper');
  assert.equal(trace.doc, null);
  assert.equal(trace.wrapped, null);
  assert.equal(trace.result, 42);

  assert.deepEqual(trace.frames[2].log, ['call double (21,)']);
  assert.match(trace.frames[2].note, /func is the original double/);
  assert.equal(trace.frames[5].exposedName, 'wrapper');
});

test('the argument flows through the wrapper unchanged', () => {
  const trace = decoratorTrace({useWraps: true, arg: 5});
  assert.equal(trace.result, 10);
  assert.deepEqual(trace.log, ['call double (5,)', 'return 10']);
  assert.match(trace.frames[1].detail, /double\(5\) → wrapper\(5\)/);
});

test('decoratorSource returns a fresh copy', () => {
  const source = decoratorSource();
  assert.ok(source.indexOf('@logged') !== -1);
  source[0] = 'changed';
  assert.equal(decoratorSource()[0], 'def logged(func):');
});

test('formatValue prints Python-like source text', () => {
  assert.equal(formatValue('x'), "'x'");
  assert.equal(formatValue(true), 'True');
  assert.equal(formatValue(null), 'None');
  assert.equal(formatValue([1, 2, 3]), '[1, 2, 3]');
});
