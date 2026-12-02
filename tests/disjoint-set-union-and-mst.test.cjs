const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/disjoint-set-union-and-mst.js');
const {
  GRAPHS,
  makeGraph,
  makeDSU,
  find,
  union,
  groups,
  kruskal,
  prim,
  kruskalFrames,
  primFrames,
  formatWeight
} = Lab.lessons.disjointSetMst;

test('union-find follows the exact worked sequence', () => {
  const dsu = makeDSU(6);
  assert.equal(union(dsu, 0, 1), true);
  assert.equal(union(dsu, 2, 3), true);
  assert.equal(union(dsu, 1, 3), true);
  assert.deepEqual(dsu.parent, [0, 0, 0, 2, 4, 5]);
  assert.equal(find(dsu, 3), 0);
  assert.deepEqual(dsu.parent, [0, 0, 0, 0, 4, 5]);
  assert.equal(union(dsu, 4, 5), true);
  assert.equal(union(dsu, 0, 4), true);
  assert.equal(find(dsu, 5), 0);
  assert.deepEqual(dsu.parent, [0, 0, 0, 0, 0, 0]);
  assert.equal(dsu.count, 1);
  assert.equal(union(dsu, 0, 3), false);
});

test('union by size attaches the smaller root', () => {
  const dsu = makeDSU(5);
  union(dsu, 0, 1);
  union(dsu, 2, 3);
  assert.equal(union(dsu, 0, 2), true);
  assert.equal(dsu.parent[2], 0);
  assert.equal(dsu.size[0], 4);
  assert.equal(dsu.count, 2);   // {0,1,2,3} and {4}
});

test('groups reports every component once, sorted by first member', () => {
  const dsu = makeDSU(6);
  union(dsu, 4, 5);
  union(dsu, 0, 1);
  union(dsu, 1, 3);
  assert.deepEqual(groups(dsu), [[0, 1, 3], [2], [4, 5]]);
});

test('Kruskal returns the exact network MST', () => {
  const result = kruskal(makeGraph(GRAPHS.network));
  assert.equal(result.total, 21);
  assert.equal(result.mst.length, 5);
  assert.equal(result.components, 1);
  assert.deepEqual(
    result.mst.map(edge => edge.from + edge.to),
    ['BC', 'AB', 'BD', 'CE', 'DF']
  );
  assert.deepEqual(
    result.rejected.map(edge => edge.from + edge.to),
    ['AC', 'CD', 'DE', 'EF']
  );
});

test('Prim matches the network MST weight from every start', () => {
  const graph = makeGraph(GRAPHS.network);
  for (const start of graph.vertices) {
    const result = prim(graph, start);
    assert.equal(result.total, 21, 'start ' + start);
    assert.equal(result.mst.length, 5);
    assert.equal(result.tree.length, 6);
  }
  const fromA = prim(graph, 'A');
  assert.deepEqual(
    fromA.mst.map(edge => edge.from + edge.to),
    ['AB', 'BC', 'BD', 'CE', 'DF']
  );
});

test('ties allow different MST edge sets with the same weight', () => {
  const graph = makeGraph(GRAPHS.ties);
  const k = kruskal(graph);
  const p = prim(graph, 'D');
  assert.equal(k.total, 3);
  assert.equal(p.total, 3);
  assert.deepEqual(k.mst.map(edge => edge.from + edge.to), ['AB', 'BC', 'CD']);
  assert.deepEqual(p.mst.map(edge => edge.from + edge.to), ['DA', 'AB', 'DC']);
  assert.notDeepEqual(
    k.mst.map(edge => edge.from + edge.to).sort(),
    p.mst.map(edge => edge.from + edge.to).sort()
  );
});

test('Kruskal frames snapshot DSU arrays per decision', () => {
  const frames = kruskalFrames(makeGraph(GRAPHS.network));
  assert.equal(frames.length, 11);            // initial + 9 edges + final
  assert.deepEqual(frames[0].dsuParent, [0, 1, 2, 3, 4, 5]);
  assert.equal(frames[1].current.from, 'B');
  assert.equal(frames[1].current.to, 'C');
  assert.equal(frames[1].accepted.length, 1);
  assert.equal(frames[3].accepted.length, 2); // AC rejected; two edges remain accepted
  assert.equal(frames[4].rejected.length, 1); // AC rejected
  assert.equal(frames[frames.length - 1].total, 21);
  assert.equal(frames[frames.length - 1].components, 1);
  assert.deepEqual(frames[0].dsuParent, [0, 1, 2, 3, 4, 5]);   // snapshot not mutated
});

test('Prim frames record the growing tree and final weight', () => {
  const frames = primFrames(makeGraph(GRAPHS.network), 'A');
  assert.equal(frames.length, 8);
  assert.deepEqual(frames[0].tree, []);
  assert.deepEqual(frames[1].tree, ['A']);
  assert.equal(frames[1].current, null);
  assert.equal(frames[2].current.to, 'B');
  const last = frames[frames.length - 1];
  assert.deepEqual(last.tree, ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(last.total, 21);
  assert.match(last.message, /weigh 21/);
});

test('weights format infinity as a glyph', () => {
  assert.equal(formatWeight(Infinity), '∞');
  assert.equal(formatWeight(0), '0');
  assert.equal(formatWeight(7), '7');
});
