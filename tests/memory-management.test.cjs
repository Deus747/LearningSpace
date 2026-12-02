const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/memory-management.js');
const {
  SCENARIOS,
  computeRefs,
  reachableIds,
  runGraph
} = Lab.lessons.memoryManagement;

function frame(flow, index) {
  return flow.frames[index];
}

function object(flow, index, id) {
  return frame(flow, index).objects.find(item => item.id === id);
}

test('reference counts add one per name and one per container slot', () => {
  const objects = [
    {id: 1, slots: [], freed: false},
    {id: 2, slots: [1, 1], freed: false}
  ];
  assert.deepEqual(computeRefs(objects, {x: 1, box: 2}), {1: 3, 2: 1});
  assert.deepEqual(computeRefs(objects, {box: 2}), {1: 2, 2: 1});
});

test('reachability follows slots and stops at a freed object', () => {
  const objects = [
    {id: 1, slots: [2], freed: false},
    {id: 2, slots: [1], freed: false},
    {id: 3, slots: [], freed: true}
  ];
  assert.deepEqual(Array.from(reachableIds(objects, {})).sort(), []);
  assert.deepEqual(Array.from(reachableIds(objects, {a: 1})).sort(), [1, 2]);
  assert.deepEqual(Array.from(reachableIds(objects, {c: 3})).sort(), []);
});

test('aliasing raises the count and each del lowers it', () => {
  const flow = runGraph('alias');
  assert.equal(flow.frames.length, 5);
  assert.deepEqual(flow.frames.slice(1).map(item => object(flow, item.index, 1).refs), [1, 2, 1, 0]);
  assert.deepEqual(frame(flow, 2).names, {x: 1, y: 1});
  assert.deepEqual(frame(flow, 3).names, {y: 1});
  assert.equal(object(flow, 3, 1).freed, false);
  assert.equal(object(flow, 4, 1).freed, true);
  assert.deepEqual(frame(flow, 4).freedNow, [1]);
  assert.equal(frame(flow, 4).aliveCount, 0);
});

test('a container holds references and deleting it frees its contents', () => {
  const flow = runGraph('container');
  assert.deepEqual(flow.frames.slice(1).map(item => object(flow, item.index, 1).refs), [1, 3, 2, 0]);
  assert.deepEqual(flow.frames.slice(2).map(item => object(flow, item.index, 2).refs), [1, 1, 0]);
  assert.deepEqual(frame(flow, 2).objects[1].slots, [1, 1]);
  assert.deepEqual(frame(flow, 4).freedNow, [2, 1]);
  assert.equal(frame(flow, 4).aliveCount, 0);
  assert.match(frame(flow, 4).note, /Refcount reached zero for #2 and #1/);
});

test('a cycle survives del and is freed only by gc.collect', () => {
  const flow = runGraph('cycle');
  assert.deepEqual(flow.frames.slice(1).map(item => object(flow, item.index, 1).refs), [1, 2, 1, 0]);
  const afterDelete = frame(flow, 3);
  assert.equal(afterDelete.aliveCount, 1);
  assert.equal(afterDelete.objects[0].freed, false);
  assert.equal(afterDelete.objects[0].unreachable, true);
  assert.deepEqual(afterDelete.reachable, []);

  const afterGc = frame(flow, 4);
  assert.equal(afterGc.objects[0].freed, true);
  assert.equal(afterGc.objects[0].freedBy, 'gc');
  assert.equal(afterGc.objects[0].unreachable, false);
  assert.deepEqual(afterGc.freedNow, [1]);
  assert.equal(afterGc.aliveCount, 0);
  assert.match(afterGc.note, /unreachable object\(s\)/);
});

test('a weak reference is counted separately and does not keep the object alive', () => {
  const flow = runGraph('weakref');
  const afterWeak = frame(flow, 2);
  assert.equal(afterWeak.objects[0].refs, 1);
  assert.equal(afterWeak.objects[0].weak, 1);
  assert.deepEqual(afterWeak.weakRefs, [{name: 'ref', target: 1, alive: true}]);
  assert.equal(afterWeak.refTotal, 1);

  const afterDel = frame(flow, 3);
  assert.equal(afterDel.objects[0].freed, true);
  assert.deepEqual(afterDel.freedNow, [1]);
  assert.deepEqual(afterDel.weakRefs, [{name: 'ref', target: 1, alive: false}]);
  assert.equal(afterDel.aliveCount, 0);
});

test('a shallow copy shares the inner list, so the mutation is visible through both', () => {
  const flow = runGraph('shallow');
  const afterCopy = frame(flow, 3);
  assert.deepEqual(afterCopy.names, {a: 2, b: 3, inner: 1});
  assert.deepEqual(afterCopy.objects[2].slots, [1]);
  assert.notEqual(afterCopy.names.a, afterCopy.names.b);
  assert.deepEqual(afterCopy.objects[0].values, [1, 2]);
  assert.equal(afterCopy.objects[0].refs, 3);

  const afterMutate = frame(flow, 4);
  assert.deepEqual(afterMutate.objects[0].values, [1, 2, 3]);
  assert.equal(afterMutate.objects[0].refs, 3);

  const afterDel = frame(flow, 5);
  assert.equal(afterDel.objects[0].refs, 2);
  assert.equal(afterDel.objects[0].freed, false);
  assert.equal(afterDel.objects[1].freed, true);
  assert.deepEqual(afterDel.freedNow, [2]);
  assert.equal(afterDel.aliveCount, 2);
});

test('every frame is an independent snapshot', () => {
  const flow = runGraph('alias');
  assert.notEqual(frame(flow, 1).objects, frame(flow, 2).objects);
  assert.notEqual(frame(flow, 1).names, frame(flow, 2).names);
  assert.deepEqual(frame(flow, 1).names, {x: 1});
  assert.deepEqual(frame(flow, 2).names, {x: 1, y: 1});
});

test('the scenario table and unknown keys are checked', () => {
  assert.deepEqual(Object.keys(SCENARIOS).sort(), ['alias', 'container', 'cycle', 'shallow', 'weakref']);
  assert.throws(() => runGraph('missing'), TypeError);
});
