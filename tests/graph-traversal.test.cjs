'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// core.js provides the global Lab namespace; the lesson module only needs the
// namespace object in Node.
require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/graph-traversal.js');
const G = Lab.lessons.graphTraversal;

const EXAMPLE = {
  directed: false,
  nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  edges: [
    ['A', 'B'], ['A', 'C'], ['B', 'C'], ['B', 'D'], ['B', 'E'],
    ['C', 'F'], ['D', 'G'], ['E', 'G'], ['F', 'G']
  ]
};

const DIRECTED_SEVEN = {
  directed: true,
  nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  edges: [
    ['A', 'B'], ['B', 'C'], ['C', 'B'], ['C', 'D'], ['D', 'B'],
    ['A', 'E'], ['E', 'C'], ['E', 'F'], ['F', 'G'], ['E', 'G'], ['A', 'D']
  ]
};

const DAG = {
  directed: true,
  nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  edges: [
    ['A', 'C'], ['B', 'C'], ['B', 'E'], ['C', 'D'],
    ['D', 'F'], ['E', 'F'], ['F', 'G']
  ]
};

const KAHN_CYCLE = {
  directed: true,
  nodes: ['A', 'B', 'C', 'D', 'E'],
  edges: [['D', 'A'], ['A', 'B'], ['B', 'C'], ['C', 'A'], ['C', 'E'], ['D', 'E']]
};

function last(frames) {
  return frames[frames.length - 1];
}

/** Floyd–Warshall reference distances; unweighted edges have weight 1. */
function floydDistances(graph) {
  const g = G.normaliseGraph(graph);
  const index = new Map(g.nodes.map(function (node, i) { return [node, i]; }));
  const n = g.nodes.length;
  const INF = Infinity;
  const d = [];
  for (let i = 0; i < n; i += 1) {
    d.push([]);
    for (let j = 0; j < n; j += 1) d[i].push(i === j ? 0 : INF);
  }
  for (const edge of g.edges) {
    const u = index.get(edge.from);
    const v = index.get(edge.to);
    d[u][v] = 1;
    if (!g.directed) d[v][u] = 1;
  }
  for (let k = 0; k < n; k += 1) {
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
      }
    }
  }
  const result = {};
  for (let i = 0; i < n; i += 1) {
    result[g.nodes[i]] = {};
    for (let j = 0; j < n; j += 1) result[g.nodes[i]][g.nodes[j]] = d[i][j];
  }
  return result;
}

test('normaliseGraph: sorted nodes and neighbours, deduplicated edges, kept self-loop', function () {
  const g = G.normaliseGraph({
    nodes: ['C', 'A', 'B'],
    edges: [['B', 'A'], ['A', 'B'], ['C', 'C']]
  });
  assert.deepEqual(g.nodes, ['A', 'B', 'C']);
  assert.deepEqual(g.adj, {A: ['B'], B: ['A'], C: ['C']});
  assert.deepEqual(g.edges, [{from: 'A', to: 'B'}, {from: 'C', to: 'C'}]);
  assert.equal(g.directed, false);
  assert.deepEqual(g.positions, {});
});

test('normaliseGraph: directed edges stay ordered and parallel directed edges collapse', function () {
  const g = G.normaliseGraph({
    directed: true,
    nodes: ['B', 'A', 'C'],
    edges: [['B', 'A'], ['A', 'C'], ['A', 'C'], {from: 'C', to: 'B'}]
  });
  assert.deepEqual(g.nodes, ['A', 'B', 'C']);
  assert.deepEqual(g.adj, {A: ['C'], B: ['A'], C: ['B']});
  assert.deepEqual(g.edges, [
    {from: 'A', to: 'C'}, {from: 'B', to: 'A'}, {from: 'C', to: 'B'}
  ]);
});

test('bfsFrames: running example distances, order, parents and shortest-path tree', function () {
  const frames = G.bfsFrames(EXAMPLE, 'A');
  const final = last(frames);
  assert.deepEqual(final.dist, {A: 0, B: 1, C: 1, D: 2, E: 2, F: 2, G: 3});
  assert.deepEqual(final.order, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.deepEqual(final.treeEdges, ['A|B', 'A|C', 'B|D', 'B|E', 'C|F', 'D|G']);
  assert.deepEqual(final.parent, {A: null, B: 'A', C: 'A', D: 'B', E: 'B', F: 'C', G: 'D'});
  assert.equal(final.done, true);
  assert.equal(final.queue.length, 0);
});

test('bfsFrames: every parent path length equals the BFS distance', function () {
  const final = last(G.bfsFrames(EXAMPLE, 'A'));
  for (const node of Object.keys(final.dist)) {
    const path = G.reconstructPath(final.parent, 'A', node);
    assert.equal(path[0], 'A');
    assert.equal(path[path.length - 1], node);
    assert.equal(path.length - 1, final.dist[node], node);
  }
  assert.deepEqual(G.reconstructPath(final.parent, 'A', 'D'), ['A', 'B', 'D']);
});

test('bfsFrames: target stops early with a shortest path', function () {
  const frames = G.bfsFrames(EXAMPLE, 'A', {target: 'G'});
  const final = last(frames);
  assert.equal(final.found, true);
  assert.equal(final.done, true);
  assert.deepEqual(final.path, ['A', 'B', 'D', 'G']);
  assert.equal(final.dist.G, 3);
  assert.ok(final.message.indexOf('shortest path') >= 0);
});

test('bfsFrames: target equal to start has a zero-edge path', function () {
  const frames = G.bfsFrames(EXAMPLE, 'A', {target: 'A'});
  assert.equal(frames.length, 1);
  assert.deepEqual(frames[0].path, ['A']);
  assert.equal(frames[0].found, true);
  assert.equal(frames[0].done, true);
  assert.deepEqual(frames[0].dist, {A: 0});
});

test('bfsFrames: unreachable target ends done with found=false', function () {
  const graph = {
    directed: false,
    nodes: ['A', 'B', 'C', 'D', 'E'],
    edges: [['A', 'B'], ['B', 'C'], ['D', 'E']]
  };
  const final = last(G.bfsFrames(graph, 'A', {target: 'D'}));
  assert.equal(final.found, false);
  assert.equal(final.done, true);
  assert.deepEqual(final.path, []);
  assert.equal(final.dist.D, undefined);
  assert.match(final.message, /unreachable/);
});

test('bfsFrames: disconnected graph only reports the start component', function () {
  const graph = G.graphPreset('disconnected').graph;
  const final = last(G.bfsFrames(graph, 'A'));
  assert.deepEqual(Object.keys(final.dist).sort(), ['A', 'B', 'C']);
  assert.deepEqual(final.order, ['A', 'B', 'C']);
  assert.equal(final.dist.D, undefined);
});

test('BFS distances equal Floyd–Warshall on fixed graphs and every start', function () {
  const graphs = [
    EXAMPLE,
    DAG,
    G.graphPreset('tree').graph,
    G.graphPreset('directed-cycle').graph,
    G.graphPreset('disconnected').graph
  ];
  for (const graph of graphs) {
    const reference = floydDistances(graph);
    const g = G.normaliseGraph(graph);
    for (const start of g.nodes) {
      const final = last(G.bfsFrames(graph, start));
      for (const target of g.nodes) {
        const expected = reference[start][target];
        if (expected === Infinity) {
          assert.equal(final.dist[target], undefined, start + ' -> ' + target);
        } else {
          assert.equal(final.dist[target], expected, start + ' -> ' + target);
        }
      }
    }
  }
});

test('bfsFrames: empty graph or unknown start yields one done error frame', function () {
  const empty = G.bfsFrames({nodes: [], edges: []}, 'A');
  assert.equal(empty.length, 1);
  assert.equal(empty[0].error, true);
  assert.equal(empty[0].done, true);
  const missing = G.bfsFrames(EXAMPLE, 'Z');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].error, true);
  assert.match(missing[0].message, /not in the graph/);
});

test('bfsFrames: deterministic sorted neighbour order independent of edge insertion order', function () {
  const shuffled = {
    directed: true,
    nodes: ['C', 'A', 'B', 'D'],
    edges: [['C', 'D'], ['B', 'C'], ['A', 'B'], ['A', 'D']]
  };
  const final = last(G.bfsFrames(shuffled, 'A'));
  assert.deepEqual(final.order, ['A', 'B', 'D', 'C']);
  assert.deepEqual(final.dist, {A: 0, B: 1, C: 2, D: 1});
});

test('dfsFrames: running example discovery order, timestamps and edge classes', function () {
  const frames = G.dfsFrames(EXAMPLE, 'A');
  const final = last(frames);
  assert.deepEqual(final.order, ['A', 'B', 'C', 'F', 'G', 'D', 'E']);
  assert.deepEqual(final.d, {A: 1, B: 2, C: 3, F: 4, G: 5, D: 6, E: 8});
  assert.deepEqual(final.f, {A: 14, B: 13, C: 12, F: 11, G: 10, D: 7, E: 9});
  assert.deepEqual(final.treeEdges,
    ['A|B', 'B|C', 'C|F', 'F|G', 'D|G', 'E|G']);
  assert.deepEqual(final.edgeTypes, [
    {from: 'A', to: 'B', type: 'T'},
    {from: 'B', to: 'C', type: 'T'},
    {from: 'C', to: 'A', type: 'B'},
    {from: 'C', to: 'F', type: 'T'},
    {from: 'F', to: 'G', type: 'T'},
    {from: 'G', to: 'D', type: 'T'},
    {from: 'D', to: 'B', type: 'B'},
    {from: 'G', to: 'E', type: 'T'},
    {from: 'E', to: 'B', type: 'B'}
  ]);
  assert.equal(final.done, true);
});

test('DFS timestamps satisfy the parenthesis theorem on undirected and directed graphs', function () {
  for (const graph of [EXAMPLE, DIRECTED_SEVEN]) {
    const summary = G.dfsForest(graph);
    const nodes = G.normaliseGraph(graph).nodes;
    const times = [];
    for (const node of nodes) {
      assert.ok(summary.d[node] < summary.f[node]);
      times.push(summary.d[node], summary.f[node]);
    }
    times.sort(function (a, b) { return a - b; });
    assert.deepEqual(times, Array.from({length: times.length}, function (_x, i) { return i + 1; }));
    for (const u of nodes) {
      for (const v of nodes) {
        if (u === v) continue;
        const nested = (summary.d[u] < summary.d[v] && summary.f[v] < summary.f[u])
          || (summary.d[v] < summary.d[u] && summary.f[u] < summary.f[v]);
        const disjoint = summary.f[u] < summary.d[v] || summary.f[v] < summary.d[u];
        assert.ok(nested || disjoint, u + ' / ' + v + ' intervals are neither nested nor disjoint');
      }
    }
  }
});

test('DFS edge classification on a hand-built directed graph: T=6, B=2, F=2, C=1', function () {
  const summary = G.dfsForest(DIRECTED_SEVEN);
  const counts = {T: 0, B: 0, F: 0, C: 0};
  for (const edge of summary.edgeTypes) counts[edge.type] += 1;
  assert.deepEqual(counts, {T: 6, B: 2, F: 2, C: 1});
  assert.deepEqual(summary.edgeTypes.filter(function (edge) { return edge.type === 'B'; }),
    [{from: 'C', to: 'B', type: 'B'}, {from: 'D', to: 'B', type: 'B'}]);
  assert.deepEqual(summary.edgeTypes.filter(function (edge) { return edge.type === 'F'; }),
    [{from: 'A', to: 'D', type: 'F'}, {from: 'E', to: 'G', type: 'F'}]);
  assert.deepEqual(summary.edgeTypes.filter(function (edge) { return edge.type === 'C'; }),
    [{from: 'E', to: 'C', type: 'C'}]);
  assert.equal(summary.hasCycle, true);
  assert.deepEqual(summary.backEdge, {from: 'C', to: 'B'});
  assert.deepEqual(summary.f, {A: 14, B: 7, C: 6, D: 5, E: 13, F: 12, G: 11});
});

test('DFS cycle detection: a DAG and a tree are acyclic, a triangle is cyclic', function () {
  assert.equal(G.dfsForest(DAG).hasCycle, false);
  assert.equal(G.dfsForest(G.graphPreset('tree').graph).hasCycle, false);
  const triangle = {
    directed: false,
    nodes: ['A', 'B', 'C'],
    edges: [['A', 'B'], ['B', 'C'], ['C', 'A']]
  };
  const summary = G.dfsForest(triangle);
  assert.equal(summary.hasCycle, true);
  assert.equal(summary.backEdge.from, 'C');
  assert.equal(summary.backEdge.to, 'A');
  assert.equal(G.dfsForest({directed: true, nodes: ['A'], edges: []}).hasCycle, false);
});

test('dfsFrames: empty graph, missing start, self-loop back edge', function () {
  const empty = G.dfsFrames({nodes: [], edges: []}, 'A');
  assert.equal(empty.length, 1);
  assert.equal(empty[0].error, true);
  const missing = G.dfsFrames(EXAMPLE, 'Z');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].error, true);
  const loop = G.dfsFrames({directed: true, nodes: ['A'], edges: [['A', 'A']]}, 'A');
  const loopFinal = last(loop);
  assert.equal(loopFinal.edgeTypes[0].type, 'B');
});

test('topologicalOrderDFS: reverse finishing order is a valid topological order; cycles give null', function () {
  assert.deepEqual(G.topologicalOrderDFS(DAG), ['B', 'E', 'A', 'C', 'D', 'F', 'G']);
  assert.equal(G.isValidTopologicalOrder(DAG, G.topologicalOrderDFS(DAG)), true);
  assert.equal(G.topologicalOrderDFS(KAHN_CYCLE), null);
  assert.equal(G.topologicalOrderDFS(EXAMPLE), null);
});

test("Kahn: DAG order is valid for every edge and matches the deterministic FIFO trace", function () {
  const frames = G.kahnFrames(DAG);
  const final = last(frames);
  assert.deepEqual(final.output, ['A', 'B', 'C', 'E', 'D', 'F', 'G']);
  assert.equal(final.done, true);
  assert.equal(final.ok, true);
  assert.equal(final.cycle, false);
  assert.equal(G.isValidTopologicalOrder(DAG, final.output), true);
  for (const node of G.normaliseGraph(DAG).nodes) assert.equal(final.indegree[node], 0);
});

test('Kahn: cycle leaves positive in-degrees, partial output and a cycle frame', function () {
  const frames = G.kahnFrames(KAHN_CYCLE);
  const final = last(frames);
  assert.deepEqual(final.output, ['D']);
  assert.equal(final.done, true);
  assert.equal(final.ok, false);
  assert.equal(final.cycle, true);
  assert.deepEqual(final.remaining, ['A', 'B', 'C', 'E']);
  assert.equal(final.indegree.A, 1);
  assert.equal(final.indegree.B, 1);
  assert.equal(final.indegree.C, 1);
  assert.equal(final.indegree.E, 1);
  assert.match(final.message, /directed cycle/i);
});

test('Kahn: empty graph yields a successful empty order; undirected input is rejected', function () {
  const empty = last(G.kahnFrames({directed: true, nodes: [], edges: []}));
  assert.deepEqual(empty.output, []);
  assert.equal(empty.ok, true);
  assert.equal(empty.done, true);
  const undirected = G.kahnFrames(EXAMPLE)[0];
  assert.equal(undirected.error, true);
  assert.match(undirected.message, /directed graph/);
});

test('isValidTopologicalOrder rejects wrong length, missing vertices and reversed edges', function () {
  assert.equal(G.isValidTopologicalOrder(DAG, ['A', 'B', 'C']), false);
  assert.equal(G.isValidTopologicalOrder(DAG, ['A', 'B', 'D', 'C', 'E', 'F', 'G']), false);
  assert.equal(G.isValidTopologicalOrder(DAG, ['G', 'F', 'E', 'D', 'C', 'B', 'A']), false);
});

test('connectedComponents: weak components ordered by smallest vertex', function () {
  const graph = G.graphPreset('disconnected').graph;
  assert.deepEqual(G.connectedComponents(graph), [['A', 'B', 'C'], ['D', 'E'], ['F']]);
  assert.deepEqual(G.connectedComponents({nodes: [], edges: []}), []);
});

test('bipartiteCheck: even cycle is bipartite, odd cycle conflicts, self-loop fails', function () {
  const even = {
    directed: false,
    nodes: ['A', 'B', 'C', 'D'],
    edges: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']]
  };
  const evenResult = G.bipartiteCheck(even);
  assert.equal(evenResult.bipartite, true);
  assert.deepEqual(evenResult.colors, {A: 0, B: 1, C: 0, D: 1});
  assert.equal(evenResult.conflict, null);
  assert.equal(evenResult.components, 1);

  const odd = {
    directed: false,
    nodes: ['A', 'B', 'C'],
    edges: [['A', 'B'], ['B', 'C'], ['C', 'A']]
  };
  const oddResult = G.bipartiteCheck(odd);
  assert.equal(oddResult.bipartite, false);
  assert.deepEqual(oddResult.conflict, {from: 'B', to: 'C'});

  const loop = {directed: false, nodes: ['A'], edges: [['A', 'A']]};
  assert.equal(G.bipartiteCheck(loop).bipartite, false);

  const tree = G.graphPreset('tree').graph;
  assert.equal(G.bipartiteCheck(tree).bipartite, true);
  assert.equal(G.bipartiteCheck({directed: false, nodes: [], edges: []}).bipartite, true);
});

const MAZE = [
  [0, 0, 0, 0, 0],
  [0, 1, 1, 0, 1],
  [0, 0, 0, 0, 0],
  [1, 1, 0, 1, 0],
  [0, 0, 0, 0, 0]
];

const EXPECTED_DISTANCES = [
  [0, 1, 2, 3, 4],
  [1, null, null, 4, null],
  [2, 3, 4, 5, 6],
  [null, null, 5, null, 7],
  [8, 7, 6, 7, 8]
];

test('gridBfs: hand-checked distance flood on a 5x5 maze', function () {
  const result = G.gridBfs(MAZE, [0, 0]);
  assert.equal(result.reachable, 19);
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      const expected = EXPECTED_DISTANCES[r][c];
      const actual = result.dist[r + ',' + c];
      if (expected === null) assert.equal(actual, undefined, r + ',' + c);
      else assert.equal(actual, expected, r + ',' + c);
    }
  }
  assert.equal(result.dist['4,4'], 8);
  assert.equal(result.dist['4,0'], 8);
});

test('gridBfsFrames: success frame finds an 8-step path and valid adjacent open cells', function () {
  const frames = G.gridBfsFrames(MAZE, [0, 0], [4, 4]);
  const final = last(frames);
  assert.equal(final.found, true);
  assert.equal(final.done, true);
  assert.equal(final.error, false);
  assert.equal(final.path.length - 1, 8);
  assert.deepEqual(final.path[0], [0, 0]);
  assert.deepEqual(final.path[final.path.length - 1], [4, 4]);
  for (let i = 1; i < final.path.length; i += 1) {
    const a = final.path[i - 1];
    const b = final.path[i];
    assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1);
    assert.equal(MAZE[b[0]][b[1]], 0);
  }
  assert.ok(final.message.indexOf('8') >= 0);
});

test('gridBfsFrames: start equals goal, impossible wall start/goal, and empty grid', function () {
  const same = G.gridBfsFrames(MAZE, [2, 2], [2, 2]);
  assert.equal(same.length, 1);
  assert.equal(same[0].found, true);
  assert.deepEqual(same[0].path, [[2, 2]]);
  assert.equal(same[0].dist['2,2'], 0);

  const wallStart = MAZE.map(function (row) { return row.slice(); });
  wallStart[0][0] = 1;
  assert.equal(G.gridBfsFrames(wallStart, [0, 0], [4, 4])[0].error, true);

  const wallGoal = MAZE.map(function (row) { return row.slice(); });
  wallGoal[4][4] = 1;
  assert.equal(G.gridBfsFrames(wallGoal, [0, 0], [4, 4])[0].error, true);

  assert.equal(G.gridBfsFrames([], [0, 0], [0, 0])[0].error, true);
  assert.equal(G.gridBfsFrames(MAZE, [9, 0], [4, 4])[0].error, true);
});

test('gridBfsFrames: unreachable goal ends done with found=false and no path', function () {
  const blocked = [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0]
  ];
  const frames = G.gridBfsFrames(blocked, [0, 0], [4, 4]);
  const final = last(frames);
  assert.equal(final.found, false);
  assert.equal(final.done, true);
  assert.deepEqual(final.path, []);
  assert.equal(final.dist['4,4'], undefined);
  assert.match(final.message, /No path/);
  assert.equal(G.gridBfs(blocked, [0, 0]).dist['4,4'], undefined);
});

test('gridBfsFrames: goal is optional and a complete flood reports every open cell', function () {
  const frames = G.gridBfsFrames(MAZE, [0, 0], null);
  const final = last(frames);
  assert.equal(final.done, true);
  assert.equal(final.found, false);
  assert.equal(final.frontier.length, 0);
  assert.equal(Object.keys(final.dist).length, 19);
  assert.match(final.message, /BFS complete/);
});

test('graph presets and maze presets are fresh deterministic copies', function () {
  const presets = G.graphPresets();
  assert.deepEqual(presets.map(function (preset) { return preset.id; }),
    ['example', 'directed-cycle', 'disconnected', 'tree']);
  const copy = G.graphPreset('example');
  copy.graph.nodes.push('Z');
  assert.equal(G.graphPreset('example').graph.nodes.indexOf('Z'), -1);
  assert.equal(G.graphPreset('missing'), null);

  const mazes = G.mazePresets();
  assert.deepEqual(mazes.map(function (preset) { return preset.id; }),
    ['open', 'gap', 'unreachable']);
  assert.equal(mazes[0].cells.length, 6);
  assert.equal(mazes[0].cells[0].length, 6);
});

test('gridBfs handles malformed grids and walls without throwing', function () {
  assert.deepEqual(G.gridBfs([], [0, 0]), {dist: {}, parent: {}, order: [], reachable: 0});
  assert.deepEqual(G.gridBfs([[0, 0], [0]], [0, 0]),
    {dist: {}, parent: {}, order: [], reachable: 0});
  const wall = [[1, 0], [0, 0]];
  assert.equal(G.gridBfs(wall, [0, 0]).reachable, 0);
});
