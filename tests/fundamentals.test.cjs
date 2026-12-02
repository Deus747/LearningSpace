const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/fundamentals.js');
const {
  SCENARIOS,
  runSteps,
  aliasGroups,
  copyOutcome,
  formatValue
} = Lab.lessons.fundamentals;

function finalFrame(frames) {
  return frames[frames.length - 1];
}

function idOf(state, name) {
  return state.env[name];
}

function valueOf(state, name) {
  const object = state.objects.find(item => item.id === state.env[name]);
  return object ? object.value : undefined;
}

test('the empty frame binds no names and creates no objects', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  assert.equal(frames.length, SCENARIOS.alias.steps.length + 1);
  assert.deepEqual(frames[0].state, {env: {}, objects: []});
  assert.equal(frames[0].code, '(before any statement)');
});

test('assignment binds a name rather than copying its object', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  const afterAlias = frames[2].state;
  assert.equal(idOf(afterAlias, 'a'), idOf(afterAlias, 'b'));
  const groups = aliasGroups(afterAlias);
  assert.deepEqual(groups, [{id: 1, names: ['a', 'b']}]);
});

test('mutating through one alias is visible through the other', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  const afterAppend = frames[3].state;
  assert.deepEqual(valueOf(afterAppend, 'a'), [1, 2, 3]);
  assert.deepEqual(valueOf(afterAppend, 'b'), [1, 2, 3]);
  assert.equal(afterAppend.objects.length, 1);
});

test('a slice creates a new outer list, so later appends diverge', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  const afterSlice = frames[4].state;
  assert.notEqual(idOf(afterSlice, 'a'), idOf(afterSlice, 'c'));
  assert.deepEqual(valueOf(afterSlice, 'a'), [1, 2, 3]);

  const afterCopyAppend = frames[5].state;
  assert.deepEqual(valueOf(afterCopyAppend, 'a'), [1, 2, 3]);
  assert.deepEqual(valueOf(afterCopyAppend, 'c'), [1, 2, 3, 4]);
});

test('rebinding a leaves the previously shared object untouched', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  const finalState = finalFrame(frames).state;
  assert.deepEqual(valueOf(finalState, 'a'), [9]);
  assert.deepEqual(valueOf(finalState, 'b'), [1, 2, 3]);
  assert.notEqual(idOf(finalState, 'a'), idOf(finalState, 'b'));
  assert.equal(finalState.objects.length, 3);

  const unreferenced = finalState.objects.filter(object => {
    return !Object.values(finalState.env).includes(object.id);
  });
  assert.deepEqual(unreferenced, []);
});

test('+= mutates a shared list while + creates a new one', () => {
  const frames = runSteps(SCENARIOS.augment.steps);
  const afterExtend = frames[3].state;
  assert.deepEqual(valueOf(afterExtend, 'a'), [1, 2, 3]);
  assert.equal(idOf(afterExtend, 'a'), idOf(afterExtend, 'b'));

  const afterConcat = frames[4].state;
  assert.deepEqual(valueOf(afterConcat, 'a'), [1, 2, 3]);
  assert.deepEqual(valueOf(afterConcat, 'c'), [1, 2, 3, 4]);
  assert.notEqual(idOf(afterConcat, 'a'), idOf(afterConcat, 'c'));
  assert.equal(afterConcat.objects.length, 2);
});

test('+= on an int rebinds the name and leaves the other alias unchanged', () => {
  const frames = runSteps(SCENARIOS.ints.steps);
  const state = finalFrame(frames).state;
  assert.deepEqual(valueOf(state, 'x'), 11);
  assert.deepEqual(valueOf(state, 'y'), 10);
  assert.notEqual(idOf(state, 'x'), idOf(state, 'y'));
  assert.equal(state.objects.length, 2);
  assert.ok(state.objects.every(object => object.mutable === false));
});

test('frames are immutable snapshots of the machine', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  assert.deepEqual(frames[1].state.objects[0].value, [1, 2]);
  assert.deepEqual(frames[3].state.objects[0].value, [1, 2, 3]);
  assert.deepEqual(frames[5].state.objects[0].value, [1, 2, 3]);
  assert.deepEqual(frames[6].state.objects[0].value, [1, 2, 3]);
  assert.deepEqual(frames[6].state.objects[2].value, [9]);
});

test('alias groups follow every name bound to one object', () => {
  const frames = runSteps(SCENARIOS.alias.steps);
  assert.deepEqual(aliasGroups(frames[2].state), [{id: 1, names: ['a', 'b']}]);
  assert.deepEqual(aliasGroups(frames[4].state), [
    {id: 1, names: ['a', 'b']},
    {id: 2, names: ['c']}
  ]);
  assert.deepEqual(aliasGroups(frames[6].state), [
    {id: 1, names: ['b']},
    {id: 2, names: ['c']},
    {id: 3, names: ['a']}
  ]);
});

test('aliasing shares the outer list and both mutations reach a', () => {
  const outcome = copyOutcome('alias');
  assert.equal(outcome.a.outer, 3);
  assert.equal(outcome.b.outer, 3);
  assert.equal(outcome.outerShared, true);
  assert.deepEqual(outcome.a.rows.map(row => row.values), [[99, 2], [3, 4], [5, 6]]);
  assert.deepEqual(outcome.a.rows.map(row => row.id), [1, 2, 4]);
  assert.equal(outcome.aFirst, 99);
  assert.equal(outcome.aLength, 3);
  assert.deepEqual(outcome.sharedRowIds, [1, 2, 4]);
});

test('a shallow copy isolates the outer list but shares the rows', () => {
  const outcome = copyOutcome('shallow');
  assert.equal(outcome.a.outer, 3);
  assert.equal(outcome.b.outer, 4);
  assert.equal(outcome.outerShared, false);
  assert.deepEqual(outcome.a.rows.map(row => row.id), [1, 2]);
  assert.deepEqual(outcome.b.rows.map(row => row.id), [1, 2, 5]);
  assert.deepEqual(outcome.a.rows.map(row => row.values), [[99, 2], [3, 4]]);
  assert.equal(outcome.aFirst, 99);
  assert.equal(outcome.aLength, 2);
  assert.deepEqual(outcome.sharedRowIds, [1, 2]);
});

test('deepcopy shares neither the outer list nor the rows', () => {
  const outcome = copyOutcome('deep');
  assert.equal(outcome.a.outer, 3);
  assert.equal(outcome.b.outer, 6);
  assert.equal(outcome.outerShared, false);
  assert.deepEqual(outcome.a.rows.map(row => row.id), [1, 2]);
  assert.deepEqual(outcome.b.rows.map(row => row.id), [4, 5, 7]);
  assert.deepEqual(outcome.a.rows.map(row => row.values), [[1, 2], [3, 4]]);
  assert.deepEqual(outcome.b.rows.map(row => row.values), [[99, 2], [3, 4], [5, 6]]);
  assert.equal(outcome.aFirst, 1);
  assert.equal(outcome.aLength, 2);
  assert.deepEqual(outcome.sharedRowIds, []);
});

test('copyOutcome rejects an unknown mode', () => {
  assert.throws(() => copyOutcome('view'), TypeError);
});

test('formatValue renders Python source text', () => {
  assert.equal(formatValue([1, 2, 3]), '[1, 2, 3]');
  assert.equal(formatValue([], 'list'), '[]');
  assert.equal(formatValue(10, 'int'), '10');
  assert.equal(formatValue(true, 'bool'), 'True');
  assert.equal(formatValue(null), 'None');
  assert.equal(formatValue("it's"), "'it\\'s'");
});

test('an unknown operation fails loudly instead of producing a wrong state', () => {
  assert.throws(() => runSteps([{code: 'x = ?', op: 'mystery', name: 'x'}]), /Unknown/);
  assert.throws(() => runSteps([{code: 'y = x', op: 'alias', name: 'y', from: 'x'}]), /unbound/);
});
