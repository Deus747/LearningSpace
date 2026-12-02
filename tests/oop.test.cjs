const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/oop.js');
const {
  SCENARIOS,
  mroOf,
  resolveAttribute,
  resolveSpecial,
  superChain,
  runProgram,
  formatValue
} = Lab.lessons.oop;

test('C3 linearisation puts a class before its bases and object last', () => {
  const classes = SCENARIOS.mro.classes;
  assert.deepEqual(mroOf(classes, 'A'), ['A', 'object']);
  assert.deepEqual(mroOf(classes, 'B'), ['B', 'A', 'object']);
  assert.deepEqual(mroOf(classes, 'D'), ['D', 'B', 'C', 'A', 'object']);
});

test('an inconsistent, circular, duplicate or unknown hierarchy fails loudly', () => {
  assert.throws(() => mroOf({A: {bases: []}}, 'Nope'), /Unknown class/);
  assert.throws(() => mroOf({A: {bases: ['A']}}, 'A'), /Circular inheritance/);
  assert.throws(
    () => mroOf({A: {bases: []}, B: {bases: ['A']}, E: {bases: ['A', 'B']}}, 'E'),
    /consistent MRO/
  );
  assert.throws(() => mroOf({A: {bases: []}, C: {bases: ['A', 'A']}}, 'C'), /Duplicate base/);
  assert.throws(() => mroOf({A: {bases: ['Missing']}}, 'A'), /Unknown base class/);
});

test('instance lookup probes __dict__ first, then the MRO in order', () => {
  const classes = SCENARIOS.dispatch.classes;
  const instances = {a: {cls: 'Account', dict: {owner: 'ada', balance: 0}}};

  const kind = resolveAttribute(classes, instances, 'a', 'kind');
  assert.equal(kind.kind, 'class-attribute');
  assert.equal(kind.owner, 'Account');
  assert.equal(kind.value, 'basic');
  assert.deepEqual(kind.path.map(entry => entry.found), [false, true]);
  assert.equal(kind.path[0].site, 'instance');

  const method = resolveAttribute(classes, instances, 'a', 'deposit');
  assert.equal(method.kind, 'method');
  assert.equal(method.owner, 'Account');
  assert.equal(method.bound, true);
  assert.equal(method.value, '<bound method Account.deposit of a>');

  const onClass = resolveAttribute(classes, instances, 'Account', 'deposit');
  assert.equal(onClass.kind, 'function');
  assert.equal(onClass.bound, false);

  const missing = resolveAttribute(classes, instances, 'a', 'withdraw');
  assert.equal(missing.kind, 'missing');
  assert.equal(missing.owner, null);
});

test('dispatch frames carry exact instance state and resolution', () => {
  const frames = runProgram('dispatch');
  assert.equal(frames.length, 7);

  assert.deepEqual(frames[1].instances.a.dict, {owner: 'ada', balance: 0});
  assert.deepEqual(frames[1].created, ['a']);
  assert.equal(frames[2].result, "'basic'");
  assert.equal(frames[2].lookup.owner, 'Account');

  assert.deepEqual(frames[3].instances.a.dict, {owner: 'ada', balance: 30});
  assert.equal(frames[3].result, '30');
  assert.deepEqual(frames[3].mutated, ['a']);

  assert.equal(frames[4].write.shadowed, true);
  assert.equal(frames[4].write.previousOwner, 'Account');
  assert.equal(frames[5].lookup.kind, 'instance-attribute');
  assert.equal(frames[5].lookup.owner, 'a');
  assert.equal(frames[5].result, "'pro'");
  assert.equal(frames[6].lookup.kind, 'class-attribute');
  assert.equal(frames[6].result, "'basic'");
});

test('the diamond MRO makes super() visit B, C then A', () => {
  const frames = runProgram('mro');
  assert.deepEqual(frames[1].mro, ['D', 'B', 'C', 'A', 'object']);
  assert.equal(frames[2].lookup.owner, 'B');
  assert.equal(frames[2].lookup.kind, 'method');

  assert.equal(frames[3].result, 'BCA');
  assert.deepEqual(frames[3].chain.map(link => link.cls), ['B', 'C', 'A']);
  assert.deepEqual(
    superChain(SCENARIOS.mro.classes, 'D', 'greet').chain.map(link => link.cls),
    ['B', 'C', 'A']
  );
});

test('dunder lookup skips the instance dictionary and finds the type hook', () => {
  const frames = runProgram('dunder');
  assert.equal(frames[3].result, 'True');
  assert.equal(frames[3].lookup.kind, 'dunder');
  assert.equal(frames[3].lookup.owner, 'Point');
  assert.equal(frames[3].lookup.path[0].site, 'type');
  assert.equal(frames[3].lookup.path[0].label, 'type(instance) → Point');
  assert.deepEqual(frames[3].lookup.path.map(entry => entry.found), [true, true]);

  assert.equal(frames[4].result, 'Point(x=1, y=2)');

  const special = resolveSpecial(SCENARIOS.dunder.classes, 'Point', '__eq__');
  assert.equal(special.kind, 'dunder');
  assert.equal(special.owner, 'Point');
  assert.equal(special.bound, true);
});

test('frames are independent snapshots and the scenario data is untouched', () => {
  const frames = runProgram('dispatch');
  frames[1].instances.a.dict.balance = 999;
  assert.equal(frames[2].instances.a.dict.balance, 0);

  assert.equal(SCENARIOS.dispatch.classes.Account.classAttrs.kind, 'basic');
  assert.equal(SCENARIOS.dispatch.steps[2].effect.add, 30);
  assert.equal(SCENARIOS.dispatch.steps.length, 6);

  const again = runProgram('dispatch');
  assert.notEqual(again, frames);
  assert.deepEqual(again[1].instances.a.dict, {owner: 'ada', balance: 0});
});

test('formatValue prints Python-like source text', () => {
  assert.equal(formatValue('ada'), "'ada'");
  assert.equal(formatValue(true), 'True');
  assert.equal(formatValue(null), 'None');
  assert.equal(formatValue(0), '0');
  assert.equal(formatValue({owner: 'ada', balance: 0}), "{'owner': 'ada', 'balance': 0}");
  assert.equal(formatValue([1, 'x']), "[1, 'x']");
});

test('unknown names and scenarios raise instead of returning an empty state', () => {
  assert.throws(() => resolveAttribute(SCENARIOS.dispatch.classes, {}, 'ghost', 'kind'), /Unknown name/);
  assert.throws(() => runProgram('nope'), /Unknown scenario/);
});
