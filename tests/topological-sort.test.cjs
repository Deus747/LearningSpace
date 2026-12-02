'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/topological-sort.js');
const {
  GRAPHS,
  makeDigraph,
  kahn,
  dfsTopological,
  directedCycle,
  undirectedCycle,
  kahnFrames,
  dfsFrames
} = Lab.lessons.topologicalSort;

const dag = makeDigraph(GRAPHS.dag.vertices, GRAPHS.dag.edges);
const cycleGraph = makeDigraph(GRAPHS.cycle.vertices, GRAPHS.cycle.edges);

test('the running DAG has the expected sorted adjacency and indegrees', () => {
  assert.deepEqual(dag.vertices, ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(dag.adj, {
    A: ['C'],
    B: ['C', 'D'],
    C: ['E'],
    D: ['F'],
    E: ['F'],
    F: []
  });
  assert.deepEqual(dag.indegree, {A: 0, B: 0, C: 2, D: 1, E: 1, F: 2});
});

test('Kahn removes the DAG vertices in the exact FIFO order', () => {
  const result = kahn(dag);
  assert.deepEqual(result.order, ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(result.processed, 6);
  assert.equal(result.cyclic, false);
  assert.deepEqual(result.indegree, {A: 0, B: 0, C: 0, D: 0, E: 0, F: 0});
  assert.deepEqual(dag.indegree, {A: 0, B: 0, C: 2, D: 1, E: 1, F: 2},
    'the input graph is not mutated');
});

test('DFS colouring produces B, D, A, C, E, F and the exact finish order', () => {
  const result = dfsTopological(dag);
  assert.deepEqual(result.order, ['B', 'D', 'A', 'C', 'E', 'F']);
  assert.deepEqual(result.finish, ['F', 'E', 'C', 'A', 'D', 'B']);
  assert.equal(result.cycle, null);
  for (const vertex of dag.vertices) assert.equal(result.color[vertex], 'black');
});

test('both orders satisfy every edge of the DAG', () => {
  const orders = [kahn(dag).order, dfsTopological(dag).order];
  for (const order of orders) {
    const position = {};
    order.forEach(function (vertex, index) { position[vertex] = index; });
    for (const edge of dag.edges) {
      assert.ok(position[edge[0]] < position[edge[1]],
        edge[0] + ' before ' + edge[1] + ' in ' + order.join(','));
    }
  }
});

test('the cycle preset leaves four vertices with positive indegree', () => {
  const result = kahn(cycleGraph);
  assert.deepEqual(result.order, ['B', 'D']);
  assert.equal(result.processed, 2);
  assert.equal(result.cyclic, true);
  assert.ok(result.indegree.A > 0 && result.indegree.C > 0 &&
    result.indegree.E > 0 && result.indegree.F > 0);
  assert.equal(result.indegree.B, 0);
  assert.equal(result.indegree.D, 0);
});

test('a back edge names the directed cycle A -> C -> E -> A', () => {
  assert.deepEqual(directedCycle(cycleGraph), ['A', 'C', 'E', 'A']);
  assert.equal(directedCycle(dag), null);
  const result = dfsTopological(cycleGraph);
  assert.deepEqual(result.cycle, ['A', 'C', 'E', 'A']);
  assert.deepEqual(result.order, []);
});

test('undirected cycle detection skips only the parent edge', () => {
  assert.equal(undirectedCycle(['A', 'B', 'C'], [['A', 'B'], ['B', 'C'], ['C', 'A']]), true);
  assert.equal(undirectedCycle(['A', 'B', 'C'], [['A', 'B'], ['B', 'C']]), false);
  assert.equal(undirectedCycle(['A', 'B', 'C', 'D'], [['A', 'B'], ['B', 'C'], ['C', 'A'], ['C', 'D']]), true);
  assert.equal(undirectedCycle(['A'], [['A', 'A']]), true);
  assert.equal(undirectedCycle(['A', 'B'], [['A', 'B']]), false);
  assert.equal(undirectedCycle([], []), false);
});

test('Kahn frames carry the queue, indegrees and edge roles to the end', () => {
  const frames = kahnFrames(dag);
  assert.equal(frames[0].phase, 'start');
  assert.deepEqual(frames[0].frontier, ['A', 'B']);
  assert.deepEqual(frames[1].frontier, ['B']);
  assert.equal(frames[1].current, 'A');
  assert.equal(frames[1].indegree.C, 1);
  assert.deepEqual(frames[2].frontier, ['C', 'D']);
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'done');
  assert.deepEqual(last.order, kahn(dag).order);
  assert.equal(last.edgeRoles['B>C'], 'success');
});

test('cycle frames stop early and expose the remaining vertices and cycle edges', () => {
  const frames = kahnFrames(cycleGraph);
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'cycle');
  assert.deepEqual(last.order, ['B', 'D']);
  assert.deepEqual(last.remaining, ['A', 'C', 'E', 'F']);
  assert.deepEqual(last.cycle, ['A', 'C', 'E', 'A']);
  assert.equal(last.edgeRoles['A>C'], 'error');
  assert.equal(last.edgeRoles['E>A'], 'error');
});

test('DFS frames colour on entry, finish in postorder and end with the order', () => {
  const frames = dfsFrames(dag);
  assert.equal(frames[0].phase, 'start');
  const enteringC = frames.find(function (frame) {
    return frame.phase === 'enter' && frame.current === 'C';
  });
  assert.deepEqual(enteringC.stack, ['A', 'C']);
  assert.equal(enteringC.color.C, 'gray');
  assert.equal(enteringC.color.A, 'gray');
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'done');
  assert.deepEqual(last.finish, ['F', 'E', 'C', 'A', 'D', 'B']);
  assert.deepEqual(last.order, ['B', 'D', 'A', 'C', 'E', 'F']);
  assert.equal(last.cycle, null);
});

test('DFS frames on the cycle preset end with a back edge and no order', () => {
  const frames = dfsFrames(cycleGraph);
  const back = frames.find(function (frame) { return frame.phase === 'back'; });
  assert.deepEqual(back.backEdge, ['E', 'A']);
  assert.deepEqual(back.stack, ['A', 'C', 'E']);
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'cycle');
  assert.deepEqual(last.cycle, ['A', 'C', 'E', 'A']);
  assert.deepEqual(last.order, []);
});

test('frames are independent snapshots', () => {
  const frames = kahnFrames(dag);
  assert.equal(frames[1].indegree.C, 1);
  frames[1].order.push('X');
  frames[1].indegree.C = 99;
  assert.deepEqual(frames[2].order, ['A', 'B']);
  assert.equal(frames[2].indegree.C, 0);
  assert.equal(frames[1].indegree.C, 99, 'the first snapshot keeps its own mutation');
  assert.deepEqual(dag.indegree, {A: 0, B: 0, C: 2, D: 1, E: 1, F: 2});
});

test('empty and single-vertex graphs are acyclic and trivial', () => {
  const empty = makeDigraph([], []);
  assert.deepEqual(kahn(empty).order, []);
  assert.equal(kahn(empty).cyclic, false);
  assert.deepEqual(dfsTopological(empty).order, []);
  const emptyKahn = kahnFrames(empty);
  assert.equal(emptyKahn[emptyKahn.length - 1].phase, 'done');
  assert.deepEqual(emptyKahn[emptyKahn.length - 1].order, []);
  const emptyDfs = dfsFrames(empty);
  assert.equal(emptyDfs[emptyDfs.length - 1].phase, 'done');
  assert.match(emptyDfs[emptyDfs.length - 1].message, /empty/);
  const single = makeDigraph(['X'], []);
  assert.deepEqual(kahn(single).order, ['X']);
  assert.deepEqual(dfsTopological(single).order, ['X']);
  assert.equal(directedCycle(single), null);
  assert.equal(undirectedCycle(['X'], []), false);
});

test('a self-loop is an immediate directed and undirected cycle', () => {
  const loop = makeDigraph(['A'], [['A', 'A']]);
  assert.equal(kahn(loop).cyclic, true);
  assert.deepEqual(directedCycle(loop), ['A', 'A']);
  assert.deepEqual(dfsTopological(loop).cycle, ['A', 'A']);
  assert.equal(undirectedCycle(['A'], [['A', 'A']]), true);
});

test('invalid edges and duplicate vertices are rejected', () => {
  assert.throws(function () { makeDigraph(['A', 'A'], []); }, RangeError);
  assert.throws(function () { makeDigraph(['A'], [['A', 'B']]); }, RangeError);
  assert.throws(function () { undirectedCycle(['A'], [['A', 'B']]); }, RangeError);
});
