const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/dsa-graphs.js');
const Lab = require('../assets/js/lib/dsa-graphs-more.js');
const G = Lab.dsa.graphs;
const M = Lab.dsa.graphsMore;

const TRAVERSAL = G.PRESETS.traversal.edges;
const WEIGHTED = G.PRESETS.weighted.edges;
const DAG = G.PRESETS.dag.edges;
const MST = G.PRESETS.mst.edges;
const FLOW = G.PRESETS.flow.edges;

test('representation counts match the stored edges', () => {
  const r = M.representation(6, MST, false);
  assert.equal(r.counts.vertices, 6);
  assert.equal(r.counts.edges, 9);
  assert.equal(r.counts.matrixCells, 36);
  assert.equal(r.counts.listEntries, 18);
  assert.equal(r.counts.matrixOnes, 18);
  for (let u = 0; u < 6; u += 1) for (let v = 0; v < 6; v += 1) assert.equal(r.matrix[u][v], r.matrix[v][u]);
  const d = M.representation(6, WEIGHTED, true);
  assert.equal(d.counts.listEntries, 8);
  assert.equal(d.matrix[0][1], 4);
  assert.equal(d.matrix[1][0], 0);
});

test('BFS layers reproduce BFS distances and a spanning tree', () => {
  const L = M.bfsLayers(7, TRAVERSAL, 0);
  const bfs = G.bfs(7, TRAVERSAL, 0, false);
  assert.deepEqual(L.dist, bfs.dist);
  assert.deepEqual(L.layerSizes, [1, 2, 2, 1, 1]);
  assert.equal(L.treeEdges.length, 6);
  assert.equal(L.layers.flat().length, 7);
  for (const layer of L.layers) for (const v of layer) assert.equal(L.dist[v], L.layers.indexOf(layer));
  for (const p of Object.values(L.positions)) assert.ok(p.x >= 0 && p.x <= 520 && p.y >= 0 && p.y <= 230);
  assert.equal(L.crossEdges.length, 2);
});

test('interval rows are nested or disjoint and record the depth', () => {
  const disc = [0, 1, 3, 2, 4, 5, 6];
  const fin = [13, 12, 10, 11, 9, 8, 7];
  const rows = M.intervalRows(disc, fin);
  assert.equal(rows.rows.length, 7);
  assert.equal(rows.maxDepth, 6);
  for (let i = 0; i < 7; i += 1) {
    for (let j = 0; j < 7; j += 1) {
      if (i === j) continue;
      const nested = (disc[i] < disc[j] && fin[j] < fin[i]) || (disc[j] < disc[i] && fin[i] < fin[j]);
      const disjoint = fin[i] < disc[j] || fin[j] < disc[i];
      assert.ok(nested || disjoint);
    }
  }
  assert.deepEqual(rows.order, [0, 1, 3, 2, 4, 5, 6]);
});

test('edge classes classify every edge exactly once', () => {
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [1, 4], [4, 5], [5, 1]];
  const ec = M.edgeClasses(6, edges, true);
  assert.equal(ec.list.length, edges.length);
  assert.deepEqual(ec.counts, {tree: 5, back: 1, forward: 1, cross: 1});
  assert.ok(ec.hasCycle);
  assert.equal(ec.list.find((e) => e.u === 5 && e.v === 1).type, 'back');
  assert.equal(ec.list.find((e) => e.u === 1 && e.v === 4).type, 'forward');
  assert.equal(ec.list.find((e) => e.u === 2 && e.v === 3).type, 'cross');
});

test('bipartite witness: even cycle passes, one chord fails with an odd cycle', () => {
  const even = M.bipartiteWitness(false);
  assert.ok(even.ok);
  assert.equal(even.conflict, null);
  const odd = M.bipartiteWitness(true);
  assert.equal(odd.ok, false);
  assert.deepEqual(odd.conflict, [0, 2]);
  assert.ok(odd.cycle.length % 2 === 0);
  assert.equal(odd.cycle[0], odd.cycle[odd.cycle.length - 1]);
  assert.deepEqual(odd.cycle, [0, 1, 2, 0]);
});

test('cycle witness finds a back edge and a closed walk', () => {
  const dag = M.cycleWitness(6, DAG);
  assert.equal(dag.hasCycle, false);
  const bad = M.cycleWitness(6, DAG.concat([[3, 1]]));
  assert.equal(bad.hasCycle, true);
  assert.deepEqual(bad.backEdge, {u: 3, v: 1});
  assert.deepEqual(bad.cycle, [1, 3, 1]);
});

test('longest-path frames end at the brute-force optimum', () => {
  const result = M.longestPathFrames(6, DAG, 0);
  assert.equal(result.longest.length, 3);
  assert.deepEqual(result.longest.path, [0, 1, 3, 4]);
  const last = result.frames[result.frames.length - 1];
  assert.equal(last.dist[4], 3);
  // Enumerate every path from 0 by exhaustive DFS.
  const adj = [];
  for (let i = 0; i < 6; i += 1) adj.push([]);
  for (const e of DAG) adj[e[0]].push(e[1]);
  let best = 0;
  (function walk(u, length) {
    best = Math.max(best, length);
    for (const v of adj[u]) walk(v, length + 1);
  })(0, 0);
  assert.equal(result.longest.length, best);
});

test('Dijkstra cut steps agree with the final distances', () => {
  const cut = M.dijkstraCut(6, WEIGHTED, 0);
  const dj = G.dijkstra(6, WEIGHTED, 0);
  assert.deepEqual(cut.steps[cut.steps.length - 1].dist.map((d) => (d === null ? Infinity : d)), dj.dist);
  for (const step of cut.steps) {
    const settled = new Set(step.settled);
    assert.ok(step.dist[step.current] !== null);
    for (const c of step.cross) {
      assert.ok(settled.has(c.u));
      assert.ok(!settled.has(c.v));
    }
    if (step.light) assert.equal(step.light.candidate, Math.min(...step.cross.map((c) => c.candidate)));
  }
});

test('triangle relaxation lowers 4 to 3 through vertex 2', () => {
  const t = M.triangleStep();
  assert.deepEqual(t.before, [0, 4, 1]);
  assert.equal(t.alt, 3);
  assert.equal(t.improved, true);
  assert.deepEqual(t.after, [0, 3, 1]);
});

test('negative witness finds the Dijkstra error and a negative cycle', () => {
  const n = M.negativeWitness();
  assert.equal(n.badVertex, 3);
  assert.equal(n.dijkstra.dist[3], 3);
  assert.equal(n.bellman.dist[3], 2);
  assert.equal(n.cycle.has, true);
  const cyc = n.cycle.cycle;
  assert.equal(cyc[0], cyc[cyc.length - 1]);
  let sum = 0;
  for (let i = 0; i + 1 < cyc.length; i += 1) {
    const e = n.cycleGraph.edges.find((x) => x[0] === cyc[i] && x[1] === cyc[i + 1]);
    assert.ok(e, 'cycle edge exists');
    sum += e[2];
  }
  assert.ok(sum < 0);
});

test('cut property selects the light crossing edge', () => {
  const side = [true, true, true, false, false, false];
  const cp = M.cutProperty(6, MST, side);
  assert.equal(cp.crossing.length, 3);
  assert.equal(cp.light.w, 2);
  assert.equal(cp.light.u, 1);
  assert.equal(cp.light.v, 3);
  assert.ok(cp.crossing.every((e) => side[e.u] !== side[e.v]));
});

test('Kruskal list frames reach the same weight as Kruskal', () => {
  const frames = M.kruskalListFrames(6, MST);
  const k = G.kruskal(6, MST);
  const last = frames[frames.length - 1];
  assert.equal(last.weight, 12);
  assert.equal(last.weight, k.weight);
  assert.equal(last.chosen.length, 5);
  assert.equal(last.components, 1);
  assert.equal(frames[0].order.length, 9);
  assert.ok(frames[0].order.every((e, i, arr) => i === 0 || arr[i - 1].w <= e.w));
});

test('equal-weight square has two different spanning trees of one weight', () => {
  const s = M.equalMSTs();
  for (const tree of s.trees) {
    const uf = new G.UnionFind(s.n);
    let weight = 0;
    for (const i of tree.edges) {
      const e = s.edges[i];
      assert.ok(uf.union(e[0], e[1]));
      weight += e[2];
    }
    assert.equal(uf.components, 1);
    assert.equal(weight, 3);
  }
  assert.notDeepEqual(s.trees[0].edges, s.trees[1].edges);
});

test('flow conservation holds at every internal vertex', () => {
  const f = M.flowConservation(6, FLOW, 0, 5);
  assert.equal(f.maxflow, 23);
  assert.equal(f.rows[0].outflow, 23);
  assert.equal(f.rows[5].inflow, 23);
  for (let v = 1; v < 5; v += 1) {
    assert.equal(f.rows[v].inflow, f.rows[v].outflow);
  }
});

test('matching network returns a maximum matching equal to the min cut', () => {
  const m = M.matchingNetwork();
  assert.equal(m.matching.length, 3);
  const usedLeft = new Set(m.matching.map((p) => p[0]));
  const usedRight = new Set(m.matching.map((p) => p[1]));
  assert.equal(usedLeft.size, 3);
  assert.equal(usedRight.size, 3);
  assert.equal(m.result.maxflow, 3);
  assert.equal(m.result.cutValue, 3);
});

test('Ford–Fulkerson adversarial path order takes 2000 augmentations', () => {
  const f = M.ffBad();
  assert.equal(f.ff.augmentations, 2000);
  assert.equal(f.ff.value, 2000);
  assert.equal(f.ekAugmentations, 2);
  assert.equal(f.ekValue, 2000);
});

test('mutual reachability classes equal Kosaraju components', () => {
  const m = M.mutualClasses(7, G.PRESETS.scc.edges);
  const k = G.kosaraju(7, G.PRESETS.scc.edges);
  const norm = (groups) => groups.map((g) => g.slice().sort((a, b) => a - b).join(',')).sort();
  assert.deepEqual(norm(m.groups), norm(k.components));
  for (let i = 0; i < 7; i += 1) assert.equal(m.matrix[i][i], 1);
});

test('Tarjan frames end at the same partition as Kosaraju', () => {
  const t = M.tarjanFrames(7, G.PRESETS.scc.edges);
  const k = G.kosaraju(7, G.PRESETS.scc.edges);
  const norm = (groups) => groups.map((g) => g.slice().sort((a, b) => a - b).join(',')).sort();
  assert.deepEqual(norm(t.components), norm(k.components));
  const last = t.frames[t.frames.length - 1];
  assert.equal(last.stack.length, 0);
  assert.equal(last.sccs.length, k.components.length);
});

test('iterative DFS reproduces recursive timestamps on a path', () => {
  const path = [];
  for (let i = 0; i + 1 < 7; i += 1) path.push([i, i + 1]);
  const it = M.iterativeDfsFrames(7, path, 0);
  const rec = G.dfs(7, path, false);
  assert.deepEqual(it.disc, rec.disc);
  assert.deepEqual(it.fin, rec.fin);
});

test('union-find view tracks parent and rank', () => {
  const uf = M.ufView(6, [[0, 1], [2, 3], [1, 2], [4, 5]]);
  assert.equal(uf.steps[uf.steps.length - 1].components, 2);
  for (const step of uf.steps) {
    assert.equal(step.parent.length, 6);
    const roots = step.parent.map((p, i) => {
      let r = i;
      while (step.parent[r] !== r) r = step.parent[r];
      return r;
    });
    assert.equal(new Set(roots).size, step.components);
  }
});
