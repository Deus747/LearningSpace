const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/collections.js');
const {
  CONTAINERS,
  TRACES,
  runTrace,
  displayItems,
  containerLength,
  formatValue
} = Lab.lessons.collections;

function finalFrame(frames) {
  return frames[frames.length - 1];
}

test('every container trace opens before the first statement', () => {
  for (const kind of ['list', 'tuple', 'set', 'dict']) {
    const frames = runTrace(kind);
    assert.equal(frames.length, TRACES[kind].steps.length + 1);
    assert.equal(frames[0].index, 0);
    assert.equal(frames[0].state.kind, kind);
    assert.equal(containerLength(frames[0].state), 0);
    assert.equal(frames[0].result, null);
    assert.equal(frames[0].error, null);
  }
});

test('the list trace inserts at the front and reports exact results', () => {
  const frames = runTrace('list');
  assert.deepEqual(frames[1].state.items, [10, 20, 30]);
  assert.deepEqual(frames[2].state.items, [10, 20, 30, 40]);
  assert.deepEqual(frames[3].state.items, [5, 10, 20, 30, 40]);
  assert.deepEqual(frames[3].roles, {0: 'success'});

  assert.equal(frames[4].result, '20');
  assert.deepEqual(frames[4].roles, {2: 'active'});

  assert.equal(frames[5].result, 'True');
  assert.deepEqual(frames[5].roles, {2: 'candidate'});

  assert.equal(frames[6].result, '40');
  assert.deepEqual(frames[6].state.items, [5, 10, 20, 30]);

  assert.equal(frames[7].result, '[10, 20]');
  assert.deepEqual(frames[7].state.items, [5, 10, 20, 30]);
});

test('list costs distinguish the fast end from the linear front', () => {
  const frames = runTrace('list');
  assert.equal(frames[2].cost, 'O(1) amortised');
  assert.match(frames[3].cost, /^O\(n\)/);
  assert.equal(frames[4].cost, 'O(1)');
  assert.equal(frames[5].cost, 'O(n) worst case');
  assert.equal(frames[6].cost, 'O(1) from the end');
  assert.match(frames[7].cost, /^O\(k\)/);
});

test('the tuple trace unpacks and concatenates without mutating the tuple', () => {
  const frames = runTrace('tuple');
  assert.equal(frames[2].result, '3');
  assert.deepEqual(frames[3].state.vars, {x: 3, y: 5});
  assert.deepEqual(frames[3].roles, {0: 'success', 1: 'success'});

  assert.equal(frames[4].result, '(3, 5, 7)');
  assert.deepEqual(frames[4].state.items, [3, 5]);
  assert.equal(frames[6].result, 'hashable');
});

test('assigning into a tuple raises and leaves the state untouched', () => {
  const frames = runTrace('tuple');
  const rejected = frames[5];
  assert.equal(rejected.error.type, 'TypeError');
  assert.equal(rejected.error.message, "'tuple' object does not support item assignment");
  assert.deepEqual(rejected.roles, {0: 'error'});
  assert.deepEqual(rejected.state, frames[4].state);
});

test('the set trace collapses duplicates and keeps membership expected O(1)', () => {
  const frames = runTrace('set');
  assert.deepEqual(frames[1].state.items, [1, 2, 3]);
  assert.deepEqual(frames[2].state.items, [1, 2, 3, 4]);

  assert.deepEqual(frames[3].state.items, [1, 2, 3, 4]);
  assert.deepEqual(frames[3].roles, {1: 'candidate'});
  assert.equal(frames[4].result, 'True');
  assert.equal(frames[4].cost, 'O(1) expected');

  assert.deepEqual(frames[5].state.items, [1, 2, 3, 4]);
  assert.equal(frames[5].error, null);

  assert.equal(frames[6].error.type, 'KeyError');
  assert.deepEqual(frames[6].state, frames[5].state);

  assert.equal(frames[7].result, '{1, 2, 3, 4, 5}');
  assert.deepEqual(frames[7].state.items, [1, 2, 3, 4]);
});

test('set display order is sorted for the diagram, not promised by Python', () => {
  const frames = runTrace('set');
  assert.deepEqual(displayItems(frames[2].state), [1, 2, 3, 4]);
  const returned = displayItems(frames[2].state);
  returned.push(99);
  assert.deepEqual(frames[2].state.items, [1, 2, 3, 4]);
});

test('the dict trace keeps insertion order across an overwrite and a new key', () => {
  const frames = runTrace('dict');
  assert.deepEqual(frames[1].state.entries, [['apple', 3], ['pear', 5]]);
  assert.deepEqual(frames[2].state.entries, [['apple', 4], ['pear', 5]]);
  assert.deepEqual(frames[2].roles, {'0,1': 'candidate'});
  assert.deepEqual(frames[3].state.entries, [['apple', 4], ['pear', 5], ['fig', 2]]);

  assert.equal(frames[4].result, '0');
  assert.equal(containerLength(frames[4].state), 3);
  assert.equal(frames[5].result, 'True');
  assert.deepEqual(frames[5].roles, {'1,0': 'candidate'});

  assert.equal(frames[6].result, '5');
  assert.deepEqual(frames[6].state.entries, [['apple', 4], ['fig', 2]]);
  assert.equal(frames[7].result, "['apple', 'fig']");
});

test('containerLength counts items for sequences and pairs for a dict', () => {
  assert.equal(containerLength({kind: 'list', items: [1, 2, 3], entries: []}), 3);
  assert.equal(containerLength({kind: 'tuple', items: [1, 2], entries: []}), 2);
  assert.equal(containerLength({kind: 'set', items: [1, 2, 3, 4], entries: []}), 4);
  assert.equal(containerLength({
    kind: 'dict',
    items: [],
    entries: [['a', 1], ['b', 2]]
  }), 2);
});

test('frames are immutable snapshots of the container', () => {
  const frames = runTrace('list');
  assert.deepEqual(frames[1].state.items, [10, 20, 30]);
  assert.deepEqual(frames[3].state.items, [5, 10, 20, 30, 40]);
  assert.deepEqual(frames[1].state.items, [10, 20, 30]);
  assert.deepEqual(frames[0].state.items, []);
});

test('an unknown container fails loudly', () => {
  assert.throws(() => runTrace('deque'), TypeError);
  assert.equal(CONTAINERS.list.guarantee.startsWith('ordered'), true);
  assert.match(CONTAINERS.dict.guarantee, /insertion order/);
});

test('formatValue renders Python source text for results', () => {
  assert.equal(formatValue(true), 'True');
  assert.equal(formatValue('apple'), "'apple'");
  assert.equal(formatValue(['a', 1]), "['a', 1]");
  assert.equal(formatValue({tuple: [3, 5, 7]}), '(3, 5, 7)');
  assert.equal(formatValue({tuple: [3]}), '(3,)');
  assert.equal(formatValue({set: [1, 2]}), '{1, 2}');
});
