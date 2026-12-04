const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-trees-balanced.js');
const B = Lab.dsa.balanced;

function avlFactors(nodes) {
  return nodes.map((node) => node.bf);
}

function rbInorder(nodes) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const children = new Map();
  for (const node of nodes) children.set(node.id, []);
  let root = null;
  for (const node of nodes) {
    if (node.parent === null) root = node.id;
    else children.get(node.parent).push(node.id);
  }
  const out = [];
  (function walk(id) {
    if (id === null || id === undefined) return;
    const label = Number(byId.get(id).label);
    let left = null, right = null;
    for (const kid of children.get(id) || []) {
      if (Number(byId.get(kid).label) < label) left = kid;
      else right = kid;
    }
    walk(left);
    out.push(label);
    walk(right);
  })(root);
  return out;
}

test('minimal AVL node counts follow the Fibonacci recurrence', () => {
  const expected = [1, 2, 4, 7, 12, 20, 33, 54, 88, 143, 232];
  for (let h = 0; h < expected.length; h += 1) assert.equal(B.minimalAvlNodes(h), expected[h]);
});

test('AVL insertion of the worked sequence produces the expected tree', () => {
  const keys = [30, 20, 10, 25, 28, 27];
  const frames = B.traceAvlInsert([30, 20, 10, 25], 28);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.deepEqual(B.avlInorder(keys), [10, 20, 25, 27, 28, 30]);
  assert.equal(B.avlHeight(keys), 2);
  for (const factor of avlFactors(last.nodes)) assert.ok(Math.abs(factor) <= 1);
  assert.ok(frames.some((frame) => frame.rotation === 'LR'));
  assert.deepEqual(B.avlInorder([30, 20, 10, 25, 28]), [10, 20, 25, 28, 30]);
});

test('AVL height stays below 1.44 log2(n + 2) for seeded insertions', () => {
  const rnd = Lab.rng(4242);
  for (let trial = 0; trial < 60; trial += 1) {
    const n = rnd.int(1, 120);
    const keys = rnd.shuffle(Array.from({length: n}, (_, i) => i));
    const height = B.avlHeight(keys);
    assert.ok(height < 1.44 * Math.log2(n + 2), 'n=' + n + ' h=' + height);
    assert.deepEqual(B.avlInorder(keys), Array.from({length: n}, (_, i) => i));
  }
});

test('AVL insertion leaves every balance factor in {-1, 0, 1}', () => {
  const rnd = Lab.rng(909);
  for (let trial = 0; trial < 40; trial += 1) {
    const keys = rnd.shuffle(Array.from({length: rnd.int(1, 50)}, (_, i) => i));
    const extra = rnd.int(50, 200);
    const frames = B.traceAvlInsert(keys, extra);
    const last = frames[frames.length - 1];
    for (const factor of avlFactors(last.nodes)) assert.ok(Math.abs(factor) <= 1);
    assert.equal(last.nodes.length, keys.length + 1);
  }
});

test('red-black insertion of 10, 20, 30 recolours and rotates to a valid tree', () => {
  const frames = B.traceRbInsert([10, 20], 30);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.equal(B.rbValid(last.nodes), true);
  const colors = {};
  for (const node of last.nodes) colors[node.label] = node.color;
  assert.equal(colors['20'], 'black');
  assert.equal(colors['10'], 'red');
  assert.equal(colors['30'], 'red');
  assert.ok(frames.some((frame) => frame.action === 'rotate-left'));
  assert.deepEqual(rbInorder(last.nodes), [10, 20, 30]);
});

test('red-black trees remain valid under seeded insertion orders', () => {
  const rnd = Lab.rng(31337);
  for (let trial = 0; trial < 50; trial += 1) {
    const n = rnd.int(1, 80);
    const keys = rnd.shuffle(Array.from({length: n}, (_, i) => i + 1));
    let frames = null;
    let current = [];
    for (const key of keys) {
      frames = B.traceRbInsert(current, key);
      const last = frames[frames.length - 1];
      assert.equal(B.rbValid(last.nodes), true, 'insert ' + key);
      current.push(key);
    }
    const final = frames[frames.length - 1];
    assert.deepEqual(rbInorder(final.nodes), keys.slice().sort((a, b) => a - b));
    assert.equal(final.nodes.length, keys.length);
  }
});

test('rbValid rejects a red root and a red-red edge', () => {
  assert.equal(B.rbValid([]), true);
  assert.equal(B.rbValid([{id: '1', label: '1', parent: null, color: 'red'}]), false);
  assert.equal(B.rbValid([
    {id: '1', label: '1', parent: null, color: 'black'},
    {id: '2', label: '2', parent: '1', color: 'red'},
    {id: '3', label: '3', parent: '2', color: 'red'}
  ]), false);
});

test('duplicate insertion is rejected in both traces', () => {
  const avl = B.traceAvlInsert([10, 5], 5);
  assert.equal(avl[avl.length - 1].done, true);
  assert.ok(avl[avl.length - 1].message.includes('already present'));
  const rb = B.traceRbInsert([10, 5], 5);
  assert.equal(rb[0].action, 'reject');
});
