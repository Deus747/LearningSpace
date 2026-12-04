const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-graphs.js');
const G = Lab.dsa.graphs;

function lcg(seed) {
  let x = seed >>> 0;
  return function () {
    x = (1664525 * x + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function randomDirected(n, density, seed) {
  const rnd = lcg(seed);
  const edges = [];
  for (let u = 0; u < n; u += 1) {
    for (let v = 0; v < n; v += 1) {
      if (u !== v && rnd() < density) edges.push([u, v, 1 + Math.floor(rnd() * 9)]);
    }
  }
  return edges;
}

function bruteMst(n, edges) {
  let best = Infinity;
  const m = edges.length;
  const need = n - 1;
  for (let mask = 0; mask < (1 << m); mask += 1) {
    let bits = 0;
    for (let i = 0; i < m; i += 1) if (mask & (1 << i)) bits += 1;
    if (bits !== need) continue;
    const uf = new G.UnionFind(n);
    let weight = 0;
    let ok = true;
    for (let i = 0; i < m; i += 1) {
      if (!(mask & (1 << i))) continue;
      const e = edges[i];
      if (!uf.union(e[0], e[1])) { ok = false; break; }
      weight += e.length > 2 ? e[2] : 1;
    }
    if (ok && uf.components === 1) best = Math.min(best, weight);
  }
  return best;
}

test('adjacency is symmetric for undirected graphs and directed otherwise', () => {
  const g = G.makeGraph(3, [[0, 1, 5]], false);
  assert.equal(g.adj[0][0].to, 1);
  assert.equal(g.adj[1][0].to, 0);
  assert.equal(g.adj[1][0].w, 5);
  const d = G.makeGraph(3, [[0, 1, 5]], true);
  assert.equal(d.adj[0].length, 1);
  assert.equal(d.adj[1].length, 0);
  assert.throws(() => G.makeGraph(2, [[0, 2]], true), RangeError);
});

test('BFS distances match a level-by-level oracle on the preset graph', () => {
  const p = G.PRESETS.traversal;
  const out = G.bfs(p.n, p.edges, 0, false);
  assert.deepEqual(out.dist, [0, 1, 1, 2, 2, 3, 4]);
  assert.deepEqual(out.order, [0, 1, 2, 3, 4, 5, 6]);
  const unit = G.bfs(p.n, p.edges.map((e) => [e[0], e[1], 1]), 0, false);
  const dij = G.dijkstra(p.n, p.edges.map((e) => [e[0], e[1], 1]), 0, false);
  assert.deepEqual(dij.dist, unit.dist);
});

test('DFS gives nested-or-disjoint intervals and classifies a back edge on a cycle', () => {
  const p = G.PRESETS.traversal;
  const out = G.dfs(p.n, p.edges, false);
  assert.equal(out.disc.length, p.n);
  for (let u = 0; u < p.n; u += 1) {
    assert.ok(out.disc[u] >= 0 && out.fin[u] > out.disc[u]);
    for (let v = 0; v < p.n; v += 1) {
      if (u === v) continue;
      const nested = (out.disc[u] < out.disc[v] && out.fin[v] < out.fin[u]) ||
        (out.disc[v] < out.disc[u] && out.fin[u] < out.fin[v]);
      const disjoint = out.fin[u] < out.disc[v] || out.fin[v] < out.disc[u];
      assert.ok(nested || disjoint, `intervals ${u} and ${v} must nest or be disjoint`);
    }
  }
  assert.equal(out.hasCycle, true);
  const dag = G.dfs(G.PRESETS.dag.n, G.PRESETS.dag.edges, true);
  assert.equal(dag.hasCycle, false);
});

test('components and bipartiteness', () => {
  const c = G.components(5, [[0, 1], [1, 2], [3, 4]]);
  assert.equal(c.count, 2);
  assert.deepEqual(c.groups, [[0, 1, 2], [3, 4]]);
  const even = G.bipartite(6, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]);
  assert.equal(even.ok, true);
  assert.deepEqual([...new Set(even.color)].sort(), [0, 1]);
  const odd = G.bipartite(3, [[0, 1], [1, 2], [2, 0]]);
  assert.equal(odd.ok, false);
  assert.deepEqual(odd.conflict, [1, 2]);
});

test('Kahn and DFS topological orders are valid; the count is exact', () => {
  const p = G.PRESETS.dag;
  const k = G.topoKahn(p.n, p.edges);
  assert.equal(k.cyclic, false);
  assert.deepEqual(k.order, [0, 1, 2, 3, 4, 5]);
  const d = G.topoDfs(p.n, p.edges);
  assert.equal(d.cyclic, false);
  for (const order of [k.order, d.order]) {
    const pos = new Map(order.map((v, i) => [v, i]));
    for (const e of p.edges) assert.ok(pos.get(e[0]) < pos.get(e[1]));
  }
  assert.equal(G.countTopoOrders(p.n, p.edges), 7);
  const cyclic = G.topoKahn(3, [[0, 1], [1, 2], [2, 0]]);
  assert.equal(cyclic.cyclic, true);
  assert.equal(G.countTopoOrders(3, [[0, 1], [1, 2], [2, 0]]), 0);
  assert.equal(G.countTopoOrders(4, []), 24);
});

test('Dijkstra equals Bellman-Ford on random non-negative digraphs', () => {
  for (let seed = 1; seed <= 24; seed += 1) {
    const n = 7;
    const edges = randomDirected(n, 0.3, seed);
    const d = G.dijkstra(n, edges, 0);
    const b = G.bellmanFord(n, edges, 0);
    assert.deepEqual(d.dist, b.dist, `seed ${seed}`);
    assert.equal(b.negativeCycle, false);
  }
});

test('Bellman-Ford detects a reachable negative cycle', () => {
  const edges = [[0, 1, 1], [1, 2, -4], [2, 1, 2], [2, 3, 1]];
  const out = G.bellmanFord(4, edges, 0);
  assert.equal(out.negativeCycle, true);
  const fine = G.bellmanFord(G.PRESETS.negative.n, G.PRESETS.negative.edges, 0);
  assert.equal(fine.negativeCycle, false);
  assert.deepEqual(fine.dist, [0, 0, 2, 2]);
  const greedy = G.dijkstra(G.PRESETS.negative.n, G.PRESETS.negative.edges, 0);
  assert.deepEqual(greedy.dist, [0, 0, 2, 3]);
});

test('Floyd-Warshall agrees with Dijkstra from every source', () => {
  for (let seed = 2; seed <= 10; seed += 1) {
    const n = 6;
    const edges = randomDirected(n, 0.32, seed);
    const fw = G.floydWarshall(n, edges);
    for (let s = 0; s < n; s += 1) assert.deepEqual(fw.dist[s], G.dijkstra(n, edges, s).dist);
  }
});

test('Kruskal and Prim agree with brute force on tiny graphs', () => {
  const p = G.PRESETS.mst;
  assert.equal(G.kruskal(p.n, p.edges).weight, 12);
  assert.equal(G.prim(p.n, p.edges, 0).weight, 12);
  assert.equal(bruteMst(p.n, p.edges), 12);
  const tiny = [[0, 1, 3], [0, 2, 1], [1, 2, 2], [2, 3, 4], [1, 3, 5]];
  assert.equal(G.kruskal(4, tiny).weight, bruteMst(4, tiny));
  assert.equal(G.prim(4, tiny, 0).weight, bruteMst(4, tiny));
  const forest = G.kruskal(3, [[0, 1, 1]]);
  assert.equal(forest.components, 2);
});

test('UnionFind path compression and union by rank', () => {
  const uf = new G.UnionFind(8);
  assert.equal(uf.union(0, 1), true);
  assert.equal(uf.union(1, 2), true);
  assert.equal(uf.union(0, 2), false);
  assert.equal(uf.find(2), 0);
  assert.equal(uf.components, 6);
  assert.equal(uf.union(3, 4), true);
  assert.equal(uf.union(5, 6), true);
  assert.equal(uf.union(3, 5), true);
  assert.equal(uf.components, 3);
});

test('Edmonds-Karp reaches the enumerated minimum cut on small networks', () => {
  const p = G.PRESETS.flow;
  const ek = G.edmondsKarp(p.n, p.edges, 0, 5);
  assert.equal(ek.maxflow, 23);
  assert.equal(ek.augmentations, 3);
  assert.equal(ek.cutValue, 23);
  assert.equal(G.minCutByEnumeration(p.n, p.edges, 0, 5).value, 23);
  const rnd = lcg(7);
  for (let trial = 0; trial < 12; trial += 1) {
    const n = 5;
    const edges = [];
    for (let u = 0; u < n; u += 1) {
      for (let v = 0; v < n; v += 1) {
        if (u !== v && rnd() < 0.35) edges.push([u, v, 1 + Math.floor(rnd() * 5)]);
      }
    }
    const out = G.edmondsKarp(n, edges, 0, n - 1);
    assert.equal(out.maxflow, G.minCutByEnumeration(n, edges, 0, n - 1).value, `trial ${trial}`);
  }
});

test('SCC algorithms agree with mutual reachability', () => {
  const p = G.PRESETS.scc;
  const k = G.kosaraju(p.n, p.edges);
  const t = G.tarjan(p.n, p.edges);
  assert.deepEqual(k.components, [[0, 1, 2], [3, 4, 5], [6]]);
  assert.deepEqual(t.components.map((g) => g.slice().sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]), k.components);
  const mutual = G.mutualReach(p.n, p.edges);
  for (let i = 0; i < p.n; i += 1) {
    for (let j = 0; j < p.n; j += 1) assert.equal(mutual[i][j], k.comp[i] === k.comp[j]);
  }
  for (const e of p.edges) assert.ok(k.comp[e[0]] <= k.comp[e[1]]);
});

test('edge-list parsing rejects malformed and out-of-range input', () => {
  assert.deepEqual(G.parseEdgeList('0 1\n2 3 7', 4), {edges: [[0, 1], [2, 3, 7]], error: null});
  assert.match(G.parseEdgeList('0 9', 4).error, /outside/);
  assert.match(G.parseEdgeList('0 1 2 3', 4).error, /expected/);
  assert.match(G.parseEdgeList('0 x', 4).error, /integer/);
  assert.match(G.parseEdgeList('0 0', 4).error, /self-loop/);
});

test('traversal frames end at the algorithm result', () => {
  const p = G.PRESETS.traversal;
  const bf = G.bfsFrames(p.n, p.edges, 0, {positions: p.positions, directed: false});
  const lastB = bf[bf.length - 1];
  assert.deepEqual(lastB.dist, [0, 1, 1, 2, 2, 3, 4]);
  assert.equal(lastB.queue.length, 0);
  const df = G.dfsFrames(p.n, p.edges, {positions: p.positions});
  const lastD = df[df.length - 1];
  const reference = G.dfs(p.n, p.edges, false);
  assert.deepEqual(lastD.disc, reference.disc);
  assert.deepEqual(lastD.fin, reference.fin);
  assert.equal(lastD.nodes.length, p.n);
  for (const frame of df) for (const node of frame.nodes) assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y));
});

test('Dijkstra, Kruskal and flow frames end at their results', () => {
  const w = G.PRESETS.weighted;
  const dij = G.dijkstraFrames(w.n, w.edges, 0, {positions: w.positions});
  assert.deepEqual(dij[dij.length - 1].dist, G.dijkstra(w.n, w.edges, 0).dist.map((d) => (d === Infinity ? null : d)));
  const m = G.PRESETS.mst;
  const k = G.kruskalFrames(m.n, m.edges, {positions: m.positions});
  assert.equal(k[k.length - 1].weight, 12);
  assert.equal(k[k.length - 1].chosen.length, 5);
  const f = G.PRESETS.flow;
  const ff = G.flowFrames(f.n, f.edges, 0, 5, {positions: f.positions});
  assert.equal(ff[ff.length - 1].flow, 23);
  assert.equal(ff[ff.length - 1].cut.filter(Boolean).length, 4);
});
