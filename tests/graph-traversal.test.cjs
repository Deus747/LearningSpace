'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/graph-traversal.js');
const {
  GRAPHS,
  makeGraph,
  adjacencyMatrix,
  bfs,
  dfs,
  components,
  bipartite,
  shortestPath,
  bfsFrames,
  dfsFrames
} = Lab.lessons.graphTraversal;

const graph = makeGraph(GRAPHS.components.vertices, GRAPHS.components.edges);
const oddGraph = makeGraph(GRAPHS.oddCycle.vertices, GRAPHS.oddCycle.edges);

test('the running graph has the expected sorted adjacency lists', () => {
  assert.deepEqual(graph.vertices, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  assert.deepEqual(graph.adj, {
    A: ['B', 'C'],
    B: ['A', 'D'],
    C: ['A', 'D'],
    D: ['B', 'C', 'E'],
    E: ['D'],
    F: ['G'],
    G: ['F', 'H'],
    H: ['G']
  });
});

test('the adjacency matrix is symmetric with a zero diagonal', () => {
  const result = adjacencyMatrix(graph);
  assert.deepEqual(result.vertices, graph.vertices);
  assert.equal(result.matrix.length, 8);
  assert.deepEqual(result.matrix[0], [0, 1, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(result.matrix[3], [0, 1, 1, 0, 1, 0, 0, 0]);
  for (let i = 0; i < 8; i += 1) {
    assert.equal(result.matrix[i][i], 0);
    for (let j = 0; j < 8; j += 1) {
      assert.equal(result.matrix[i][j], result.matrix[j][i]);
    }
  }
});

test('BFS from A gives exact order, distances and parents', () => {
  const result = bfs(graph, 'A');
  assert.deepEqual(result.order, ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(result.dist, {A: 0, B: 1, C: 1, D: 2, E: 3});
  assert.deepEqual(result.parent, {A: null, B: 'A', C: 'A', D: 'B', E: 'D'});
});

test('DFS from A dives through D before C and matches the recursive preorder', () => {
  const result = dfs(graph, 'A');
  assert.deepEqual(result.order, ['A', 'B', 'D', 'C', 'E']);
  assert.deepEqual(result.parent, {A: null, B: 'A', D: 'B', C: 'D', E: 'D'});
});

test('components splits the two disconnected pieces', () => {
  const result = components(graph);
  assert.equal(result.count, 2);
  assert.deepEqual(result.groups, [['A', 'B', 'C', 'D', 'E'], ['F', 'G', 'H']]);
  assert.deepEqual(result.id, {A: 0, B: 0, C: 0, D: 0, E: 0, F: 1, G: 1, H: 1});
});

test('the running graph is bipartite with a consistent two-colouring', () => {
  const result = bipartite(graph);
  assert.equal(result.ok, true);
  assert.equal(result.conflict, null);
  for (const u of graph.vertices) {
    for (const v of graph.adj[u]) {
      assert.notEqual(result.color[u], result.color[v], u + '–' + v);
    }
  }
  assert.deepEqual(result.color, {A: 0, B: 1, C: 1, D: 0, E: 1, F: 0, G: 1, H: 0});
});

test('the odd cycle is not bipartite and reports a conflicting edge', () => {
  const result = bipartite(oddGraph);
  assert.equal(result.ok, false);
  assert.equal(result.conflict.length, 2);
  assert.deepEqual(result.conflict, ['B', 'C']);
  assert.equal(result.color[result.conflict[0]], result.color[result.conflict[1]]);
  assert.deepEqual(result.color, {A: 0, B: 1, C: 1});
});

test('shortestPath uses the BFS parent tree and returns an exact path', () => {
  assert.deepEqual(shortestPath(graph, 'A', 'E'), {distance: 3, path: ['A', 'B', 'D', 'E']});
  assert.deepEqual(shortestPath(graph, 'A', 'A'), {distance: 0, path: ['A']});
  assert.deepEqual(shortestPath(graph, 'A', 'F'), {distance: -1, path: []});
  assert.deepEqual(shortestPath(graph, 'F', 'H'), {distance: 2, path: ['F', 'G', 'H']});
});

test('BFS frames show queue order, distances and a final snapshot', () => {
  const frames = bfsFrames(graph, 'A');
  assert.equal(frames.length, 7);
  assert.equal(frames[0].phase, 'start');
  assert.deepEqual(frames[0].frontier, ['A']);
  assert.equal(frames[1].current, 'A');
  assert.deepEqual(frames[1].frontier, ['B', 'C']);
  assert.deepEqual(frames[1].visited, ['A']);
  assert.deepEqual(frames[1].dist, {A: 0, B: 1, C: 1});
  assert.equal(frames[2].frontier.length, 2);
  assert.deepEqual(frames[2].frontier, ['C', 'D']);
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'done');
  assert.deepEqual(last.visited, bfs(graph, 'A').order);
  assert.deepEqual(last.dist, bfs(graph, 'A').dist);
});

test('DFS frames record the path stack and discovery order', () => {
  const frames = dfsFrames(graph, 'A');
  assert.equal(frames.length, 6);
  assert.equal(frames[0].phase, 'start');
  assert.deepEqual(frames[0].frontier, ['A']);
  const enteringC = frames.find(function (frame) {
    return frame.phase === 'visit' && frame.current === 'C';
  });
  assert.deepEqual(enteringC.frontier, ['A', 'B', 'D', 'C']);
  assert.deepEqual(enteringC.visited, ['A', 'B', 'D', 'C']);
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'done');
  assert.deepEqual(last.visited, dfs(graph, 'A').order);
});

test('frames hold independent snapshots and never mutate the graph', () => {
  const frames = bfsFrames(graph, 'A');
  frames[1].visited.push('X');
  frames[1].dist.A = 99;
  assert.deepEqual(frames[2].visited, ['A', 'B']);
  assert.equal(frames[2].dist.A, 0);
  assert.deepEqual(graph.adj.A, ['B', 'C']);
});

test('single-vertex and empty graphs are handled', () => {
  const single = makeGraph(['X'], []);
  assert.deepEqual(bfs(single, 'X').order, ['X']);
  assert.deepEqual(dfs(single, 'X').order, ['X']);
  assert.deepEqual(shortestPath(single, 'X', 'X'), {distance: 0, path: ['X']});
  const empty = makeGraph([], []);
  assert.equal(components(empty).count, 0);
  assert.deepEqual(bipartite(empty), {ok: true, color: {}, conflict: null});
});

test('invalid vertices and start vertices are rejected', () => {
  assert.throws(function () { makeGraph(['A', 'A'], []); }, RangeError);
  assert.throws(function () { makeGraph(['A'], [['A', 'B']]); }, RangeError);
  assert.throws(function () { bfs(makeGraph(['A'], []), 'B'); }, RangeError);
});
