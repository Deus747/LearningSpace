const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations.js');
const F = Lab.dsa.foundations;

test('aliasing: two names share one list and see each other\'s mutations', () => {
  const trace = F.referenceTrace('alias');
  assert.equal(trace.frames.length, 5);
  const second = trace.frames[2];
  const a = second.names.find((entry) => entry.name === 'a');
  const b = second.names.find((entry) => entry.name === 'b');
  assert.equal(a.id, b.id);
  assert.equal(second.pairs[0].is, true);
  assert.equal(second.pairs[0].equal, true);
  const last = trace.frames[4];
  const aLast = last.names.find((entry) => entry.name === 'a');
  const object = last.objects.find((entry) => entry.id === aLast.id);
  assert.deepEqual(object.refs.length, 3);
  assert.equal(object.text, '[9, 2, 3]');
});

test('rebinding detaches a name; the old object survives through the other alias', () => {
  const trace = F.referenceTrace('rebind');
  const last = trace.frames[4];
  assert.equal(last.pairs[0].is, false);
  assert.equal(last.pairs[0].equal, false);
  const a = last.names.find((entry) => entry.name === 'a');
  const b = last.names.find((entry) => entry.name === 'b');
  assert.notEqual(a.id, b.id);
  assert.equal(last.objects.find((entry) => entry.id === b.id).text, '[1, 2, 4]');
});

test('shallow copy shares nested lists; deep copy does not', () => {
  const shallow = F.referenceTrace('shallow').frames[4];
  assert.equal(shallow.pairs[0].is, false);
  assert.equal(shallow.pairs[1].is, true);
  assert.equal(shallow.pairs[1].equal, true);
  const deep = F.referenceTrace('deep').frames[4];
  assert.equal(deep.pairs[0].is, false);
  assert.equal(deep.pairs[1].is, false);
  assert.equal(deep.pairs[1].equal, false);
});

test('a tuple is immutable but aliases a mutable element', () => {
  const trace = F.referenceTrace('tuple');
  const last = trace.frames[4];
  assert.equal(last.pairs[0].is, false);
  assert.equal(last.pairs[1].is, true);
  const t = last.names.find((entry) => entry.name === 't');
  const tuple = last.objects.find((entry) => entry.id === t.id);
  assert.equal(tuple.type, 'tuple');
  assert.equal(tuple.refs.length, 1);
  const child = last.objects.find((entry) => entry.id === tuple.refs[0]);
  assert.equal(child.text, '[1, 2]');
});

test('scope lookup walks the chain and stops at the first binding', () => {
  const closure = F.lookupFrames('closure', 'x');
  assert.equal(closure.frames.length, 2);
  assert.equal(closure.frames[0].present, false);
  assert.equal(closure.frames[1].present, true);
  assert.equal(closure.frames[1].scopeId, 'outer');
  assert.equal(closure.frames[1].binding.value, '"enclosing"');

  const builtin = F.lookupFrames('closure', 'len');
  assert.equal(builtin.frames.length, 4);
  assert.equal(builtin.frames[3].scopeId, 'builtins');

  const global = F.lookupFrames('global', 'x');
  assert.equal(global.frames.length, 2);
  assert.equal(global.frames[0].present, false);
  assert.equal(global.frames[1].scopeId, 'module');

  const comp = F.lookupFrames('comprehension', 'x');
  assert.equal(comp.frames[0].scopeId, 'comprehension');
  assert.equal(comp.frames[0].present, true);

  const late = F.lookupFrames('late-binding', 'i');
  assert.equal(late.frames[0].binding.cell, true);
  const own = F.lookupFrames('default-binding', 'i');
  assert.equal(own.frames[0].binding.kind, 'default');
});

test('call trace pushes and pops frames and returns the exact value', () => {
  const sum = F.callTrace('sum', 4);
  assert.equal(sum.result, 10);
  assert.equal(sum.calls, 5);
  assert.equal(sum.maxDepth, 5);
  assert.equal(sum.frames[sum.frames.length - 1].stack.length, 0);
  const base = sum.frames.find((frame) => frame.event === 'base');
  assert.equal(base.depth, 5);
  assert.equal(base.returned, 0);

  const fact = F.callTrace('factorial', 5);
  assert.equal(fact.result, 120);
  assert.equal(fact.maxDepth, 5);
});

test('collection costs count element moves, not time', () => {
  const append = F.collectionCost('list', 'append', 8);
  assert.equal(append.copies, 7);
  assert.equal(append.moves, 15);
  assert.equal(append.reallocations, 4);
  assert.equal(append.maxSingle, 5);

  const queueList = F.collectionCost('list', 'queue', 8);
  assert.equal(queueList.moves, 15 + 28);
  const queueDeque = F.collectionCost('deque', 'queue', 8);
  assert.equal(queueDeque.moves, 16);
  assert.equal(queueDeque.copies, 0);

  const front = F.collectionCost('list', 'insert-front', 8);
  assert.equal(front.moves, 15 + 28);
});

test('the doubling model reallocates at capacities 1, 2, 4, 8', () => {
  const timeline = F.resizeTimeline(8);
  assert.deepEqual(timeline.map((entry) => entry.capacity), [1, 2, 4, 8]);
  assert.deepEqual(timeline.map((entry) => entry.append), [1, 2, 3, 5]);
  const series = F.collectionSeries('list', 'append', 16);
  assert.deepEqual(series.map((point) => point.n), [1, 2, 4, 8, 16]);
});

test('the iterator protocol has a fresh, running and exhausted state', () => {
  const trace = F.iteratorFrames([10, 20]);
  assert.equal(trace.frames.length, 4);
  assert.equal(trace.frames[0].state, 'fresh');
  assert.equal(trace.frames[1].value, 10);
  assert.equal(trace.frames[2].value, 20);
  assert.equal(trace.frames[2].remaining, 0);
  assert.equal(trace.frames[3].state, 'exhausted');
  assert.equal(trace.frames[3].exception, 'StopIteration');
  assert.equal(trace.frames[3].call, 3);
});

test('generator frames suspend with locals alive and yield the running sums', () => {
  const trace = F.generatorFrames(3);
  assert.deepEqual(trace.values, [1, 3, 6]);
  assert.equal(trace.frames[0].phase, 'created');
  const suspended = trace.frames.filter((frame) => frame.phase === 'suspended');
  assert.equal(suspended.length, 3);
  assert.deepEqual(suspended[2].locals, {i: 3, total: 6});
  assert.equal(trace.frames[trace.frames.length - 1].phase, 'done');
});

test('protocol dispatch reports the method and the fallback', () => {
  const len = F.dispatchTrace('sized', 'len');
  assert.equal(len.method, '__len__');
  assert.equal(len.result, '8');

  const getitem = F.dispatchTrace('sequence', 'getitem');
  assert.equal(getitem.method, '__getitem__');

  const containsSeq = F.dispatchTrace('sequence', 'contains');
  assert.equal(containsSeq.method, '__getitem__');
  assert.equal(containsSeq.fallback, '__contains__');

  const containsIter = F.dispatchTrace('iterable', 'contains');
  assert.equal(containsIter.method, '__iter__');

  const unhashable = F.dispatchTrace('value', 'hash');
  assert.equal(unhashable.error, true);
  assert.match(unhashable.result, /unhashable/);

  const empty = F.dispatchTrace('empty', 'bool');
  assert.equal(empty.result, 'false');

  const plainEq = F.dispatchTrace('plain', 'eq');
  assert.equal(plainEq.method, 'object.__eq__');

  const reflected = F.dispatchTrace('reflected', 'lt');
  assert.equal(reflected.method, '__gt__');
});

test('log-log least squares recovers exact exponents', () => {
  const ns = [8, 16, 32, 64, 128, 256, 512, 1024];
  const linear = F.logLogFit(F.scalingSeries('linear', ns));
  assert.ok(Math.abs(linear.slope - 1) < 1e-9);
  assert.ok(linear.r2 > 0.9999999);
  const quadratic = F.logLogFit(F.scalingSeries('quadratic', ns));
  assert.ok(quadratic.slope > 2.0 && quadratic.slope < 2.1);
  const constant = F.logLogFit(F.scalingSeries('constant', ns));
  assert.ok(Math.abs(constant.slope) < 1e-9);
  const binary = F.logLogFit(F.scalingSeries('binary', ns));
  assert.ok(binary.slope > 0 && binary.slope < 0.25);
});
