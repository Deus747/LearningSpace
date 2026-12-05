'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// core.js provides Lab.svg/Lab.el in the browser; pure helpers work alone.
try {
  require('../assets/js/lib/core.js');
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err;
}
const Lab = require('../assets/js/lib/tree-viz.js');

test('heapToTree: n = 0, 1, 2, 7 and 10 have correct parents and children', function () {
  for (const n of [0, 1, 2, 7, 10]) {
    const heap = Array.from({ length: n }, function (_value, index) { return index * 10 + 1; });
    const nodes = Lab.heapToTree(heap);
    assert.equal(nodes.length, n);

    nodes.forEach(function (node, index) {
      assert.equal(node.id, index);
      assert.equal(node.label, String(heap[index]));
      assert.equal(node.parent, index === 0 ? null : Math.floor((index - 1) / 2));

      const expectedChildren = [2 * index + 1, 2 * index + 2].filter(function (child) {
        return child < n;
      });
      assert.deepEqual(node.children, expectedChildren);
    });
  }
});

test('heapToTree: non-array input returns an empty array', function () {
  assert.deepEqual(Lab.heapToTree(null), []);
  assert.deepEqual(Lab.heapToTree(undefined), []);
});

test('layoutTree: empty input produces a zero-size layout', function () {
  const layout = Lab.layoutTree([], { nodeRadius: 16, levelHeight: 50, minGap: 10 });
  assert.deepEqual(layout.positions, {});
  assert.equal(layout.width, 0);
  assert.equal(layout.height, 0);
  assert.equal(layout.depth, 0);
});

test('layoutTree: a single node sits one radius from the origin', function () {
  const layout = Lab.layoutTree(
    [{ id: 'solo', label: 'S', parent: null }],
    { nodeRadius: 16, levelHeight: 50, minGap: 10 }
  );
  assert.deepEqual(layout.positions.solo, { x: 16, y: 16 });
  assert.equal(layout.width, 32);
  assert.equal(layout.height, 32);
  assert.equal(layout.depth, 0);
});

test('layoutTree: two children are evenly spaced and the parent is centred', function () {
  const layout = Lab.layoutTree([
    { id: 'r', label: 'R', parent: null },
    { id: 'a', label: 'A', parent: 'r' },
    { id: 'b', label: 'B', parent: 'r' }
  ], { nodeRadius: 10, levelHeight: 40, minGap: 8 });

  const root = layout.positions.r;
  const left = layout.positions.a;
  const right = layout.positions.b;
  assert.ok(left.x < right.x, 'child order is preserved');
  assert.ok(Math.abs(root.x - (left.x + right.x) / 2) < 1e-9, 'parent is centred');
  assert.equal(left.y, root.y + 40);
  assert.equal(right.y, root.y + 40);
});

test('layoutTree: children arrays alone define the hierarchy', function () {
  const layout = Lab.layoutTree([
    { id: 'r', label: 'R', children: ['b', 'c'] },
    { id: 'b', label: 'B' },
    { id: 'c', label: 'C' }
  ], { nodeRadius: 10, levelHeight: 40, minGap: 8 });

  const root = layout.positions.r;
  const left = layout.positions.b;
  const right = layout.positions.c;
  assert.ok(left.x < right.x);
  assert.ok(Math.abs(root.x - (left.x + right.x) / 2) < 1e-9);
  assert.equal(left.y, root.y + 40);
});

test('layoutTree: no two nodes on one level are closer than minGap', function () {
  const minGap = 12;
  const nodes = Lab.heapToTree(Array.from({ length: 15 }, function (_value, index) {
    return index + 1;
  }));
  const layout = Lab.layoutTree(nodes, { nodeRadius: 14, levelHeight: 55, minGap: minGap });

  const levels = new Map();
  for (const id of Object.keys(layout.positions)) {
    const position = layout.positions[id];
    if (!levels.has(position.y)) levels.set(position.y, []);
    levels.get(position.y).push(position.x);
  }
  assert.ok(levels.size > 1, 'the heap has several levels');
  for (const xs of levels.values()) {
    xs.sort(function (a, b) { return a - b; });
    for (let i = 1; i < xs.length; i += 1) {
      assert.ok(xs[i] - xs[i - 1] >= minGap - 1e-9,
        'nodes at the same level overlap: ' + xs[i - 1] + ' and ' + xs[i]);
    }
  }
});

test('layoutTree: a five-node chain is a vertical column', function () {
  const levelHeight = 40;
  const nodeRadius = 12;
  const chain = Array.from({ length: 5 }, function (_value, index) {
    return {
      id: 'n' + index,
      label: String(index),
      parent: index === 0 ? null : 'n' + (index - 1)
    };
  });
  const layout = Lab.layoutTree(chain, { nodeRadius: nodeRadius, levelHeight: levelHeight, minGap: 10 });

  const xs = new Set();
  for (let index = 0; index < 5; index += 1) {
    const position = layout.positions['n' + index];
    xs.add(position.x);
    assert.equal(position.y, nodeRadius + index * levelHeight);
  }
  assert.equal(xs.size, 1, 'each node is centred over its only child');
  assert.equal(layout.width, nodeRadius * 2);
  assert.equal(layout.height, 4 * levelHeight + nodeRadius * 2);
  assert.equal(layout.depth, 4);
});

test('layoutTree: numeric ids are accepted', function () {
  const layout = Lab.layoutTree([
    { id: 0, label: '0', parent: null },
    { id: 1, label: '1', parent: 0 }
  ], { nodeRadius: 10, levelHeight: 30, minGap: 5 });
  assert.ok(layout.positions[0]);
  assert.ok(layout.positions[1]);
  assert.equal(layout.positions[0].y, 10);
  assert.equal(layout.positions[1].y, 40);
});

function assertInside(layout) {
  for (const id of Object.keys(layout.positions)) {
    const position = layout.positions[id];
    assert.ok(Number.isFinite(position.x) && Number.isFinite(position.y), id + ' has finite coordinates');
    assert.ok(position.x >= 0 && position.x <= layout.width, id + '.x is inside the width');
    assert.ok(position.y >= 0 && position.y <= layout.height, id + '.y is inside the height');
  }
}

test('layoutGraph: empty and singleton graphs', function () {
  const empty = Lab.layoutGraph([], [], { width: 400, height: 300 });
  assert.deepEqual(empty.positions, {});
  assert.equal(empty.width, 400);
  assert.equal(empty.height, 300);

  const single = Lab.layoutGraph([{ id: 'a' }], [], { width: 400, height: 300 });
  assert.equal(Object.keys(single.positions).length, 1);
  assertInside(single);

  const two = Lab.layoutGraph([{ id: 'a' }, { id: 'b' }], [{ from: 'a', to: 'b' }], { width: 400, height: 300 });
  assert.equal(Object.keys(two.positions).length, 2);
  assertInside(two);
});

test('layoutGraph: circular layout is deterministic for small graphs', function () {
  const nodes = ['a', 'b', 'c', 'd', 'e'].map(function (id) { return { id: id }; });
  const edges = [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }];
  const one = Lab.layoutGraph(nodes, edges, { width: 500, height: 360 });
  const two = Lab.layoutGraph(nodes, edges, { width: 500, height: 360 });
  assert.deepEqual(one.positions, two.positions);
  assertInside(one);
});

test('layoutGraph: force layout is deterministic, bounded and complete for 12 nodes', function () {
  const nodes = Array.from({ length: 12 }, function (_value, index) { return { id: 'n' + index }; });
  const edges = Array.from({ length: 12 }, function (_value, index) {
    return { from: 'n' + index, to: 'n' + ((index + 1) % 12) };
  });
  const one = Lab.layoutGraph(nodes, edges, { width: 600, height: 400 });
  const two = Lab.layoutGraph(nodes, edges, { width: 600, height: 400 });
  assert.deepEqual(one.positions, two.positions, 'two runs agree exactly');
  assert.equal(Object.keys(one.positions).length, 12);
  assertInside(one);
});

test('layoutGraph: fixed coordinates are scaled into the viewBox', function () {
  const layout = Lab.layoutGraph([
    { id: 'a', x: 0, y: 0 },
    { id: 'b', x: 10, y: 0 }
  ], [], { width: 400, height: 300, margin: 40 });
  assertInside(layout);
  assert.ok(layout.positions.a.x < layout.positions.b.x);
  assert.equal(layout.positions.a.y, layout.positions.b.y);
});

test('layoutGraph: ignores edges whose endpoints do not exist', function () {
  const layout = Lab.layoutGraph(
    [{ id: 'a' }, { id: 'b' }],
    [{ from: 'a', to: 'missing' }, { from: 'missing', to: 'b' }, null],
    { width: 300, height: 200 }
  );
  assert.equal(Object.keys(layout.positions).length, 2);
  assertInside(layout);
});

test('layoutTree: nodes with a declared side keep left and right (a left chain leans left, a right chain leans right)', function () {
  const opts = { nodeRadius: 18, levelHeight: 58, minGap: 12 };
  const left = Lab.layoutTree([
    { id: 'a', parent: null },
    { id: 'b', parent: 'a', side: 'left' },
    { id: 'c', parent: 'b', side: 'left' }
  ], opts).positions;
  assert.ok(left.c.x < left.b.x && left.b.x < left.a.x, 'each left child is left of its parent');
  const right = Lab.layoutTree([
    { id: 'a', parent: null },
    { id: 'b', parent: 'a', side: 'right' },
    { id: 'c', parent: 'b', side: 'right' }
  ], opts).positions;
  assert.ok(right.a.x < right.b.x && right.b.x < right.c.x, 'each right child is right of its parent');
  const zigzag = Lab.layoutTree([
    { id: 'a', parent: null },
    { id: 'b', parent: 'a', side: 'left' },
    { id: 'c', parent: 'b', side: 'right' }
  ], opts).positions;
  assert.ok(zigzag.b.x < zigzag.a.x && zigzag.b.x < zigzag.c.x && zigzag.c.x < zigzag.a.x, 'left-right keeps in-order b < c < a');
});

test('layoutTree: binary mode never overlaps same-depth nodes and orders x by in-order rank', function () {
  // A 31-node pseudo-random binary tree built from a fixed sequence (deterministic).
  const nodes = [];
  let state = 12345;
  function next() { state = (state * 1103515245 + 12345) % 2147483648; return state; }
  nodes.push({ id: 0, parent: null });
  const free = [{ id: 0, side: 'left' }, { id: 0, side: 'right' }];
  for (let id = 1; id < 31; id += 1) {
    const pick = next() % free.length;
    const slot = free.splice(pick, 1)[0];
    nodes.push({ id: id, parent: slot.id, side: slot.side });
    free.push({ id: id, side: 'left' }, { id: id, side: 'right' });
  }
  const opts = { nodeRadius: 18, levelHeight: 58, minGap: 12 };
  const layout = Lab.layoutTree(nodes, opts);
  const diameter = 2 * opts.nodeRadius;
  const byDepth = {};
  for (const node of nodes) {
    const p = layout.positions[node.id];
    (byDepth[p.y] = byDepth[p.y] || []).push(p.x);
  }
  for (const xs of Object.values(byDepth)) {
    xs.sort(function (a, b) { return a - b; });
    for (let i = 1; i < xs.length; i += 1) assert.ok(xs[i] - xs[i - 1] >= diameter + opts.minGap - 1e-9, 'same-depth nodes keep a gap');
  }
  const children = new Map();
  for (const node of nodes) {
    if (node.parent === null) continue;
    if (!children.has(node.parent)) children.set(node.parent, {});
    children.get(node.parent)[node.side] = node.id;
  }
  const order = [];
  (function inorder(id) {
    if (id === undefined) return;
    const kids = children.get(id) || {};
    inorder(kids.left);
    order.push(id);
    inorder(kids.right);
  })(0);
  const xs = order.map(function (id) { return layout.positions[id].x; });
  for (let i = 1; i < xs.length; i += 1) assert.ok(xs[i] > xs[i - 1], 'x increases along the in-order sequence');
  assert.equal(order.length, 31);
});

test('layoutTree: without any side hint the tidy layout is unchanged (a lone child is centred under its parent)', function () {
  const layout = Lab.layoutTree([
    { id: 'a', parent: null },
    { id: 'b', parent: 'a' }
  ], { nodeRadius: 18, levelHeight: 58, minGap: 12 });
  assert.equal(layout.positions.a.x, layout.positions.b.x);
});
