const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/shortest-paths.js');
const {
  GRAPHS,
  makeGraph,
  dijkstra,
  bellmanFord,
  floydWarshall,
  reconstructPath,
  floydPath,
  formatDistance,
  buildFrames
} = Lab.lessons.shortestPaths;

test('Dijkstra matches the exact running-graph distances', () => {
  const graph = makeGraph(GRAPHS.positive);
  const result = dijkstra(graph, 'A');
  assert.deepEqual(result.dist, {A: 0, B: 3, C: 2, D: 8, E: 10, F: 13});
  assert.deepEqual(result.order, ['A', 'C', 'B', 'D', 'E', 'F']);
  assert.equal(result.relaxations, 9);
  assert.equal(result.settled.F, true);
  assert.deepEqual(reconstructPath(result.parent, 'A', 'F'), ['A', 'C', 'B', 'D', 'E', 'F']);
});

test('Dijkstra never reopens a settled vertex, so a negative edge breaks it', () => {
  const graph = makeGraph(GRAPHS.negative);
  const wrong = dijkstra(graph, 'A').dist;
  assert.deepEqual(wrong, {A: 0, B: 5, C: 2, D: 4});

  const correct = bellmanFord(graph, 'A');
  assert.deepEqual(correct.dist, {A: 0, B: 5, C: -5, D: -3});
  assert.equal(correct.negativeCycle, false);
  assert.deepEqual(reconstructPath(correct.parent, 'A', 'C'), ['A', 'B', 'C']);
});

test('Bellman-Ford detects a reachable negative cycle', () => {
  const graph = makeGraph(GRAPHS.negativeCycle);
  const result = bellmanFord(graph, 'A');
  assert.equal(result.negativeCycle, true);
  assert.ok(result.cycleEdge);
  assert.notEqual(result.dist.B, 1);   // the cycle lowered the label
});

test('Floyd-Warshall fills the all-pairs matrix and next pointers', () => {
  const graph = makeGraph(GRAPHS.positive);
  const result = floydWarshall(graph);
  assert.deepEqual(result.dist[0], [0, 3, 2, 8, 10, 13]);
  assert.deepEqual(result.dist[1], [Infinity, 0, Infinity, 5, 7, 10]);
  assert.deepEqual(result.dist[2], [Infinity, 1, 0, 6, 8, 11]);
  assert.equal(result.negativeCycle, false);
  assert.deepEqual(floydPath(result, 0, 5), ['A', 'C', 'B', 'D', 'E', 'F']);
  assert.deepEqual(floydPath(result, 1, 3), ['B', 'D']);
  assert.deepEqual(floydPath(result, 0, 0), ['A']);
  assert.deepEqual(floydPath(result, 3, 0), []);
});

test('Floyd-Warshall handles negative edges and flags a negative diagonal', () => {
  const negative = floydWarshall(makeGraph(GRAPHS.negative));
  assert.deepEqual(negative.dist[0], [0, 5, -5, -3]);
  assert.equal(negative.negativeCycle, false);

  const cycle = floydWarshall(makeGraph(GRAPHS.negativeCycle));
  assert.equal(cycle.negativeCycle, true);
  assert.ok(cycle.dist.some((row, i) => row[i] < 0));
});

test('path reconstruction returns [] when the target is unreachable', () => {
  const graph = makeGraph({
    vertices: ['A', 'B', 'C'],
    edges: [['A', 'B', 1]]
  });
  const result = dijkstra(graph, 'A');
  assert.deepEqual(reconstructPath(result.parent, 'A', 'C'), []);
  assert.deepEqual(reconstructPath(result.parent, 'A', 'A'), ['A']);
  assert.deepEqual(reconstructPath(result.parent, 'B', 'A'), []);
});

test('every frame is an independent snapshot with a message', () => {
  const graph = makeGraph(GRAPHS.positive);
  const frames = buildFrames(graph, 'dijkstra', 'A');
  assert.ok(frames.length > 5);
  assert.equal(frames[0].dist.A, 0);
  assert.equal(frames[0].dist.C, Infinity);
  assert.equal(frames[frames.length - 1].dist.F, 13);
  assert.equal(frames[0].dist.C, Infinity);   // not mutated by later frames
  assert.ok(frames.every(frame => typeof frame.message === 'string' && frame.message.length > 0));
  assert.ok(frames.some(frame => frame.edge && frame.edge[0] === 'A' && frame.edge[1] === 'C'));
});

test('negative-cycle frames report the extra relaxation', () => {
  const frames = buildFrames(makeGraph(GRAPHS.negativeCycle), 'bellman-ford', 'A');
  const last = frames[frames.length - 1];
  assert.equal(last.negativeCycle, true);
  assert.deepEqual(last.cycleEdge, ['B', 'C']);
  assert.match(last.message, /negative cycle/);
});

test('formatDistance renders infinity as a glyph and integers exactly', () => {
  assert.equal(formatDistance(Infinity), '∞');
  assert.equal(formatDistance(0), '0');
  assert.equal(formatDistance(-5), '-5');
});
