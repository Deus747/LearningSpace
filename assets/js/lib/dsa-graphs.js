/*!
 * LearningSpace DSA graphs — pure algorithms, traces and layouts for `dsa/graphs/*`.
 *
 * UMD-lite, DOM-free: every export loads in Node. Diagram modules only draw the
 * plain-data frames this file produces.
 *
 * Conventions
 *   A graph is `{n, directed, edges:[{u, v, w}], adj}` built by makeGraph(n, edges, directed).
 *   Input edges are arrays [u, v] or [u, v, w]; a missing weight is 1.
 *   Vertex ids are 0..n-1. Adjacency lists are sorted by target then weight, so every
 *   traversal and every frame is deterministic.
 *   Distances use Infinity for unreachable vertices; frames expose numbers only.
 *
 * Core algorithms
 *   makeGraph(n, edges, directed) -> graph
 *   adjacency(n, edges, directed) -> [{to, w, edge}]
 *   bfs(n, edges, source, directed=true) -> {order, dist, parent, seen}
 *   dfs(n, edges, directed=true, roots?) -> {order, disc, fin, parent, edgeTypes, hasCycle}
 *   components(n, edges) -> {label, count, groups}            (undirected)
 *   bipartite(n, edges) -> {ok, color, conflict}
 *   topoKahn(n, edges) -> {order, cyclic, indegree}
 *   topoDfs(n, edges) -> {order, cyclic, disc, fin}
 *   countTopoOrders(n, edges) -> integer                      (n <= 12)
 *   dijkstra(n, edges, source, directed=true) -> {dist, parent, pops, stale}
 *   bellmanFord(n, edges, source) -> {dist, parent, rounds, negativeCycle}
 *   floydWarshall(n, edges, directed=true) -> {dist, next}
 *   dagShortest(n, edges, source) -> {dist, parent, order}
 *   kruskal(n, edges) -> {edges, weight, rejected}
 *   prim(n, edges, start=0) -> {edges, weight}
 *   edmondsKarp(n, edges, s, t) -> {maxflow, flow, residual, minCut, cutValue, augmentations}
 *   kosaraju(n, edges) -> {components, comp, order}
 *   tarjan(n, edges) -> {components, comp, disc, low}
 *
 * Frame builders (last frame equals the algorithm result)
 *   bfsFrames(n, edges, source, opts) | dfsFrames(n, edges, opts)
 *   topoKahnFrames(n, edges, opts) | topoDfsFrames(n, edges, opts)
 *   dijkstraFrames(n, edges, source, opts) | bellmanFrames(n, edges, source, opts)
 *   kruskalFrames(n, edges, opts) | primFrames(n, edges, opts)
 *   flowFrames(n, edges, s, t, opts) | kosarajuFrames(n, edges, opts)
 *   unionFindFrames(n, pairs, opts)
 *   opts = {positions, labels, title} ; positions is {id:{x,y}} from circlePositions/layeredPositions.
 *
 * Layouts and input
 *   circlePositions(n, {width=520, height=320, margin=48}) -> {id:{x,y}}
 *   layeredPositions(n, edges, {width=520, height=320, margin=48}) -> {id:{x,y}}
 *   parseEdgeList(text, n) -> {edges, error}
 *   PRESETS -> {traversal, dag, weighted, negative, mst, flow, scc}
 *
 * Oracle helpers
 *   reachable(n, edges, source, directed=true) -> boolean[]
 *   mutualReach(n, edges) -> boolean[][]
 *   minCutByEnumeration(n, edges, s, t) -> {value, sides}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function assertInt(value, name) {
    if (!Number.isInteger(value) || value < 0) throw new RangeError(name + ' must be a non-negative integer');
  }

  function makeGraph(n, edges, directed) {
    assertInt(n, 'n');
    const g = {n: n, directed: !!directed, edges: [], adj: []};
    for (let i = 0; i < n; i += 1) g.adj.push([]);
    (edges || []).forEach(function (raw, index) {
      const u = raw[0];
      const v = raw[1];
      const w = raw.length > 2 ? raw[2] : 1;
      if (!Number.isInteger(u) || !Number.isInteger(v) || u < 0 || v < 0 || u >= n || v >= n) {
        throw new RangeError('edge ' + index + ' has an endpoint outside 0..' + (n - 1));
      }
      if (typeof w !== 'number' || !Number.isFinite(w)) throw new RangeError('edge ' + index + ' has a non-finite weight');
      const edge = {u: u, v: v, w: w, index: index};
      g.edges.push(edge);
      g.adj[u].push({to: v, w: w, edge: index});
      if (!directed) g.adj[v].push({to: u, w: w, edge: index});
    });
    for (const list of g.adj) {
      list.sort(function (a, b) { return a.to - b.to || a.w - b.w || a.edge - b.edge; });
    }
    return g;
  }

  function adjacency(n, edges, directed) {
    return makeGraph(n, edges, directed === undefined ? true : directed).adj;
  }

  /* ------------------------------------------------------------------ traversals */

  function bfs(n, edges, source, directed) {
    const g = makeGraph(n, edges, directed === undefined ? true : directed);
    if (!Number.isInteger(source) || source < 0 || source >= n) throw new RangeError('source outside the graph');
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    const order = [];
    const queue = [source];
    dist[source] = 0;
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      order.push(u);
      for (const step of g.adj[u]) {
        if (dist[step.to] === Infinity) {
          dist[step.to] = dist[u] + 1;
          parent[step.to] = u;
          queue.push(step.to);
        }
      }
    }
    return {order: order, dist: dist, parent: parent, seen: dist.map(function (d) { return d !== Infinity; })};
  }

  function edgeKey(u, v, directed) {
    return directed ? u + '>' + v : Math.min(u, v) + '-' + Math.max(u, v);
  }

  function dfs(n, edges, directed, roots) {
    const g = makeGraph(n, edges, directed === undefined ? true : directed);
    const color = new Array(n).fill(0);
    const disc = new Array(n).fill(-1);
    const fin = new Array(n).fill(-1);
    const parent = new Array(n).fill(-1);
    const parentEdge = new Array(n).fill(-1);
    const order = [];
    const edgeTypes = {};
    let time = 0;

    function visit(u) {
      color[u] = 1;
      disc[u] = time;
      time += 1;
      order.push(u);
      for (const step of g.adj[u]) {
        const v = step.to;
        const key = edgeKey(u, v, g.directed);
        if (!g.directed && v === parent[u] && step.edge === parentEdge[u]) continue;
        if (color[v] === 0) {
          parent[v] = u;
          parentEdge[v] = step.edge;
          edgeTypes[key] = 'tree';
          visit(v);
        } else if (color[v] === 1) {
          if (!edgeTypes[key]) edgeTypes[key] = 'back';
        } else if (!edgeTypes[key]) {
          edgeTypes[key] = g.directed && disc[v] > disc[u] ? 'forward' : 'cross';
        }
      }
      color[u] = 2;
      fin[u] = time;
      time += 1;
    }

    const start = Array.isArray(roots) && roots.length ? roots : Array.from({length: n}, function (_, i) { return i; });
    for (const root of start) {
      if (root >= 0 && root < n && color[root] === 0) visit(root);
    }
    for (let i = 0; i < n; i += 1) if (color[i] === 0) visit(i);
    let hasCycle = false;
    for (const key of Object.keys(edgeTypes)) if (edgeTypes[key] === 'back') hasCycle = true;
    return {order: order, disc: disc, fin: fin, parent: parent, edgeTypes: edgeTypes, hasCycle: hasCycle};
  }

  function components(n, edges) {
    const g = makeGraph(n, edges, false);
    const label = new Array(n).fill(-1);
    const groups = [];
    for (let s = 0; s < n; s += 1) {
      if (label[s] !== -1) continue;
      const group = [];
      const stack = [s];
      label[s] = groups.length;
      while (stack.length) {
        const u = stack.pop();
        group.push(u);
        for (const step of g.adj[u]) {
          if (label[step.to] === -1) {
            label[step.to] = groups.length;
            stack.push(step.to);
          }
        }
      }
      group.sort(function (a, b) { return a - b; });
      groups.push(group);
    }
    return {label: label, count: groups.length, groups: groups};
  }

  function bipartite(n, edges) {
    const g = makeGraph(n, edges, false);
    const color = new Array(n).fill(-1);
    for (let s = 0; s < n; s += 1) {
      if (color[s] !== -1) continue;
      color[s] = 0;
      const queue = [s];
      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head];
        for (const step of g.adj[u]) {
          if (color[step.to] === -1) {
            color[step.to] = 1 - color[u];
            queue.push(step.to);
          } else if (color[step.to] === color[u]) {
            return {ok: false, color: color, conflict: [u, step.to]};
          }
        }
      }
    }
    return {ok: true, color: color, conflict: null};
  }

  /* ------------------------------------------------------------------ ordering */

  function topoKahn(n, edges) {
    const g = makeGraph(n, edges, true);
    const indegree = new Array(n).fill(0);
    for (const e of g.edges) indegree[e.v] += 1;
    const initial = indegree.slice();
    const queue = [];
    for (let i = 0; i < n; i += 1) if (indegree[i] === 0) queue.push(i);
    const order = [];
    while (queue.length) {
      queue.sort(function (a, b) { return a - b; });
      const u = queue.shift();
      order.push(u);
      for (const step of g.adj[u]) {
        indegree[step.to] -= 1;
        if (indegree[step.to] === 0) queue.push(step.to);
      }
    }
    return {order: order, cyclic: order.length !== n, indegree: initial};
  }

  function topoDfs(n, edges) {
    const g = makeGraph(n, edges, true);
    const result = dfs(n, edges, true);
    const order = result.order.slice().sort(function (a, b) { return result.fin[b] - result.fin[a]; });
    return {order: order, cyclic: result.hasCycle, disc: result.disc, fin: result.fin};
  }

  function countTopoOrders(n, edges) {
    if (n > 20) throw new RangeError('countTopoOrders supports n <= 20');
    const pred = new Array(n).fill(0);
    for (const e of edges) {
      if (e[0] === e[1]) return 0;
      pred[e[1]] |= 1 << e[0];
    }
    const size = 1 << n;
    const dp = new Float64Array(size);
    dp[0] = 1;
    for (let mask = 0; mask < size; mask += 1) {
      if (!dp[mask]) continue;
      for (let v = 0; v < n; v += 1) {
        if (mask & (1 << v)) continue;
        if ((pred[v] & ~mask) === 0) dp[mask | (1 << v)] += dp[mask];
      }
    }
    return dp[size - 1];
  }

  /* ------------------------------------------------------------------ shortest paths */

  function Heap() {
    this.items = [];
  }
  Heap.prototype.less = function (a, b) {
    return a.d < b.d || (a.d === b.d && a.v < b.v);
  };
  Heap.prototype.push = function (d, v) {
    const items = this.items;
    items.push({d: d, v: v});
    let i = items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(items[i], items[p])) break;
      const t = items[i]; items[i] = items[p]; items[p] = t;
      i = p;
    }
  };
  Heap.prototype.pop = function () {
    const items = this.items;
    if (!items.length) return null;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let best = i;
        if (l < items.length && this.less(items[l], items[best])) best = l;
        if (r < items.length && this.less(items[r], items[best])) best = r;
        if (best === i) break;
        const t = items[i]; items[i] = items[best]; items[best] = t;
        i = best;
      }
    }
    return top;
  };
  Heap.prototype.snapshot = function () {
    return this.items.map(function (item) { return {d: item.d, v: item.v}; })
      .sort(function (a, b) { return a.d - b.d || a.v - b.v; });
  };

  function dijkstra(n, edges, source, directed) {
    const g = makeGraph(n, edges, directed === undefined ? true : directed);
    if (!Number.isInteger(source) || source < 0 || source >= n) throw new RangeError('source outside the graph');
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    const done = new Array(n).fill(false);
    const heap = new Heap();
    let pops = 0;
    let stale = 0;
    dist[source] = 0;
    heap.push(0, source);
    while (heap.items.length) {
      const top = heap.pop();
      pops += 1;
      if (top.d > dist[top.v]) { stale += 1; continue; }
      if (done[top.v]) continue;
      done[top.v] = true;
      for (const step of g.adj[top.v]) {
        const candidate = dist[top.v] + step.w;
        if (candidate < dist[step.to]) {
          dist[step.to] = candidate;
          parent[step.to] = top.v;
          heap.push(candidate, step.to);
        }
      }
    }
    return {dist: dist, parent: parent, pops: pops, stale: stale, done: done};
  }

  function bellmanFord(n, edges, source) {
    const g = makeGraph(n, edges, true);
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    dist[source] = 0;
    let rounds = 0;
    for (let round = 0; round < n - 1; round += 1) {
      let changed = false;
      for (const e of g.edges) {
        if (dist[e.u] === Infinity) continue;
        if (dist[e.u] + e.w < dist[e.v]) {
          dist[e.v] = dist[e.u] + e.w;
          parent[e.v] = e.u;
          changed = true;
        }
      }
      rounds += 1;
      if (!changed) break;
    }
    let negativeCycle = false;
    for (const e of g.edges) {
      if (dist[e.u] !== Infinity && dist[e.u] + e.w < dist[e.v]) negativeCycle = true;
    }
    return {dist: dist, parent: parent, rounds: rounds, negativeCycle: negativeCycle};
  }

  function floydWarshall(n, edges, directed) {
    const g = makeGraph(n, edges, directed === undefined ? true : directed);
    const dist = [];
    const next = [];
    for (let i = 0; i < n; i += 1) {
      dist.push(new Array(n).fill(Infinity));
      next.push(new Array(n).fill(-1));
      dist[i][i] = 0;
      next[i][i] = i;
    }
    for (const e of g.edges) {
      if (e.w < dist[e.u][e.v]) {
        dist[e.u][e.v] = e.w;
        next[e.u][e.v] = e.v;
      }
    }
    for (let k = 0; k < n; k += 1) {
      for (let i = 0; i < n; i += 1) {
        if (dist[i][k] === Infinity) continue;
        for (let j = 0; j < n; j += 1) {
          if (dist[k][j] === Infinity) continue;
          const through = dist[i][k] + dist[k][j];
          if (through < dist[i][j]) {
            dist[i][j] = through;
            next[i][j] = next[i][k];
          }
        }
      }
    }
    return {dist: dist, next: next};
  }

  function dagShortest(n, edges, source) {
    const g = makeGraph(n, edges, true);
    const topo = topoKahn(n, edges);
    if (topo.cyclic) throw new RangeError('dagShortest requires a DAG');
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    dist[source] = 0;
    for (const u of topo.order) {
      if (dist[u] === Infinity) continue;
      for (const step of g.adj[u]) {
        if (dist[u] + step.w < dist[step.to]) {
          dist[step.to] = dist[u] + step.w;
          parent[step.to] = u;
        }
      }
    }
    return {dist: dist, parent: parent, order: topo.order};
  }

  /* ------------------------------------------------------------------ spanning trees */

  function UnionFind(n) {
    this.parent = Array.from({length: n}, function (_, i) { return i; });
    this.rank = new Array(n).fill(0);
    this.size = new Array(n).fill(1);
    this.components = n;
  }
  UnionFind.prototype.find = function (x) {
    let root = x;
    while (this.parent[root] !== root) root = this.parent[root];
    while (this.parent[x] !== x) {
      const next = this.parent[x];
      this.parent[x] = root;
      x = next;
    }
    return root;
  };
  UnionFind.prototype.union = function (a, b) {
    let ra = this.find(a);
    let rb = this.find(b);
    if (ra === rb) return false;
    if (this.rank[ra] < this.rank[rb]) { const t = ra; ra = rb; rb = t; }
    this.parent[rb] = ra;
    this.size[ra] += this.size[rb];
    if (this.rank[ra] === this.rank[rb]) this.rank[ra] += 1;
    this.components -= 1;
    return true;
  };

  function kruskal(n, edges) {
    const order = edges.map(function (e, i) {
      return {u: e[0], v: e[1], w: e.length > 2 ? e[2] : 1, index: i};
    }).sort(function (a, b) { return a.w - b.w || a.u - b.u || a.v - b.v || a.index - b.index; });
    const uf = new UnionFind(n);
    const chosen = [];
    const rejected = [];
    let weight = 0;
    for (const e of order) {
      if (uf.union(e.u, e.v)) {
        chosen.push(e);
        weight += e.w;
      } else {
        rejected.push(e);
      }
    }
    return {edges: chosen, weight: weight, rejected: rejected, components: uf.components};
  }

  function prim(n, edges, start) {
    const g = makeGraph(n, edges, false);
    const s = start === undefined ? 0 : start;
    const inTree = new Array(n).fill(false);
    const chosen = [];
    let weight = 0;
    const heap = new Heap();
    inTree[s] = true;
    for (const step of g.adj[s]) heap.push(step.w, step.to);
    const edgeOf = new Map();
    for (const step of g.adj[s]) edgeOf.set(step.to, {u: s, v: step.to, w: step.w});
    while (heap.items.length) {
      const top = heap.pop();
      if (inTree[top.v]) continue;
      inTree[top.v] = true;
      const e = edgeOf.get(top.v);
      chosen.push(e);
      weight += top.d;
      for (const step of g.adj[top.v]) {
        if (!inTree[step.to]) {
          heap.push(step.w, step.to);
          const current = edgeOf.get(step.to);
          if (!current || step.w < current.w) edgeOf.set(step.to, {u: top.v, v: step.to, w: step.w});
        }
      }
    }
    const connected = inTree.every(Boolean);
    return {edges: chosen, weight: weight, connected: connected, inTree: inTree};
  }

  /* ------------------------------------------------------------------ flow */

  function edmondsKarp(n, input, s, t) {
    if (s === t) throw new RangeError('source and sink must differ');
    const cap = [];
    for (let i = 0; i < n; i += 1) cap.push(new Array(n).fill(0));
    const original = [];
    for (let i = 0; i < n; i += 1) original.push(new Array(n).fill(0));
    for (const e of input) {
      const w = e.length > 2 ? e[2] : 1;
      if (!Number.isInteger(w) || w < 0) throw new RangeError('capacities must be non-negative integers');
      cap[e[0]][e[1]] += w;
      original[e[0]][e[1]] += w;
    }
    const residual = cap.map(function (row) { return row.slice(); });
    const flow = [];
    for (let i = 0; i < n; i += 1) flow.push(new Array(n).fill(0));
    let maxflow = 0;
    let augmentations = 0;
    for (;;) {
      const parent = new Array(n).fill(-1);
      parent[s] = s;
      const queue = [s];
      for (let head = 0; head < queue.length && parent[t] === -1; head += 1) {
        const u = queue[head];
        for (let v = 0; v < n; v += 1) {
          if (parent[v] === -1 && residual[u][v] > 0) {
            parent[v] = u;
            queue.push(v);
          }
        }
      }
      if (parent[t] === -1) break;
      let bottleneck = Infinity;
      for (let v = t; v !== s; v = parent[v]) bottleneck = Math.min(bottleneck, residual[parent[v]][v]);
      for (let v = t; v !== s; v = parent[v]) {
        const u = parent[v];
        residual[u][v] -= bottleneck;
        residual[v][u] += bottleneck;
        flow[u][v] += bottleneck;
        flow[v][u] -= bottleneck;
      }
      maxflow += bottleneck;
      augmentations += 1;
    }
    const reachableSet = new Array(n).fill(false);
    reachableSet[s] = true;
    const queue = [s];
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      for (let v = 0; v < n; v += 1) {
        if (!reachableSet[v] && residual[u][v] > 0) {
          reachableSet[v] = true;
          queue.push(v);
        }
      }
    }
    const cutEdges = [];
    let cutValue = 0;
    for (let u = 0; u < n; u += 1) {
      if (!reachableSet[u]) continue;
      for (let v = 0; v < n; v += 1) {
        if (reachableSet[v] || original[u][v] === 0) continue;
        cutEdges.push({u: u, v: v, w: original[u][v]});
        cutValue += original[u][v];
      }
    }
    return {
      maxflow: maxflow, flow: flow, residual: residual, original: original,
      minCut: reachableSet, cutEdges: cutEdges, cutValue: cutValue, augmentations: augmentations
    };
  }

  function minCutByEnumeration(n, edges, s, t) {
    let best = Infinity;
    let bestMask = 0;
    const total = 1 << n;
    for (let mask = 0; mask < total; mask += 1) {
      if (!(mask & (1 << s)) || (mask & (1 << t))) continue;
      let value = 0;
      for (const e of edges) {
        if ((mask & (1 << e[0])) && !(mask & (1 << e[1]))) value += e.length > 2 ? e[2] : 1;
      }
      if (value < best) { best = value; bestMask = mask; }
    }
    return {value: best, sides: bestMask};
  }

  /* ------------------------------------------------------------------ SCC */

  function kosaraju(n, edges) {
    const first = dfs(n, edges, true);
    const order = first.order.slice().sort(function (a, b) { return first.fin[b] - first.fin[a]; });
    const reversed = edges.map(function (e) { return [e[1], e[0]]; });
    const second = makeGraph(n, reversed, true);
    const comp = new Array(n).fill(-1);
    const components = [];
    for (const root of order) {
      if (comp[root] !== -1) continue;
      const id = components.length;
      const group = [];
      const stack = [root];
      comp[root] = id;
      while (stack.length) {
        const u = stack.pop();
        group.push(u);
        for (const step of second.adj[u]) {
          if (comp[step.to] === -1) {
            comp[step.to] = id;
            stack.push(step.to);
          }
        }
      }
      group.sort(function (a, b) { return a - b; });
      components.push(group);
    }
    return {components: components, comp: comp, order: order};
  }

  function tarjan(n, edges) {
    const g = makeGraph(n, edges, true);
    const disc = new Array(n).fill(-1);
    const low = new Array(n).fill(-1);
    const onStack = new Array(n).fill(false);
    const stack = [];
    const comp = new Array(n).fill(-1);
    const components = [];
    let time = 0;

    function visit(u) {
      disc[u] = time;
      low[u] = time;
      time += 1;
      stack.push(u);
      onStack[u] = true;
      for (const step of g.adj[u]) {
        const v = step.to;
        if (disc[v] === -1) {
          visit(v);
          low[u] = Math.min(low[u], low[v]);
        } else if (onStack[v]) {
          low[u] = Math.min(low[u], disc[v]);
        }
      }
      if (low[u] === disc[u]) {
        const id = components.length;
        const group = [];
        for (;;) {
          const w = stack.pop();
          onStack[w] = false;
          comp[w] = id;
          group.push(w);
          if (w === u) break;
        }
        group.sort(function (a, b) { return a - b; });
        components.push(group);
      }
    }

    for (let u = 0; u < n; u += 1) if (disc[u] === -1) visit(u);
    return {components: components, comp: comp, disc: disc, low: low};
  }

  function reachable(n, edges, source, directed) {
    const g = makeGraph(n, edges, directed === undefined ? true : directed);
    const seen = new Array(n).fill(false);
    const stack = [source];
    seen[source] = true;
    while (stack.length) {
      const u = stack.pop();
      for (const step of g.adj[u]) {
        if (!seen[step.to]) { seen[step.to] = true; stack.push(step.to); }
      }
    }
    return seen;
  }

  function mutualReach(n, edges) {
    const one = [];
    for (let i = 0; i < n; i += 1) one.push(reachable(n, edges, i, true));
    const out = [];
    for (let i = 0; i < n; i += 1) {
      out.push(Array.from({length: n}, function (_, j) { return one[i][j] && one[j][i]; }));
    }
    return out;
  }

  /* ------------------------------------------------------------------ layouts */

  function circlePositions(n, opts) {
    const o = opts || {};
    const width = o.width || 520;
    const height = o.height || 320;
    const margin = o.margin || 48;
    const out = {};
    if (!n) return out;
    if (n === 1) { out[0] = {x: width / 2, y: height / 2}; return out; }
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.max(20, Math.min(width, height) / 2 - margin);
    for (let i = 0; i < n; i += 1) {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      out[i] = {x: Math.round(cx + radius * Math.cos(angle)), y: Math.round(cy + radius * Math.sin(angle))};
    }
    return out;
  }

  function layeredPositions(n, edges, opts) {
    const o = opts || {};
    const width = o.width || 520;
    const height = o.height || 320;
    const margin = o.margin || 50;
    const indeg = new Array(n).fill(0);
    for (const e of edges) indeg[e[1]] += 1;
    const level = new Array(n).fill(0);
    const queue = [];
    for (let i = 0; i < n; i += 1) if (indeg[i] === 0) queue.push(i);
    const seen = indeg.slice();
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      for (const e of edges) {
        if (e[0] !== u) continue;
        level[e[1]] = Math.max(level[e[1]], level[u] + 1);
        seen[e[1]] -= 1;
        if (seen[e[1]] === 0) queue.push(e[1]);
      }
    }
    const groups = new Map();
    for (let i = 0; i < n; i += 1) {
      const key = level[i];
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
    }
    const maxLevel = Math.max.apply(null, level.concat([0]));
    const out = {};
    for (const [lvl, group] of groups) {
      group.sort(function (a, b) { return a - b; });
      group.forEach(function (id, i) {
        const x = group.length === 1 ? width / 2 : margin + ((width - 2 * margin) * i) / (group.length - 1);
        const y = maxLevel === 0 ? height / 2 : margin + ((height - 2 * margin) * lvl) / maxLevel;
        out[id] = {x: Math.round(x), y: Math.round(y)};
      });
    }
    for (let i = 0; i < n; i += 1) if (!out[i]) out[i] = {x: width / 2, y: height / 2};
    return out;
  }

  function parseEdgeList(text, n) {
    const lines = String(text || '').split(/\n+/);
    const edges = [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line) continue;
      const parts = line.split(/[\s,]+/);
      if (parts.length < 2 || parts.length > 3) return {edges: [], error: 'Line ' + (i + 1) + ': expected "u v" or "u v w".'};
      const nums = parts.map(Number);
      if (nums.some(function (x) { return !Number.isFinite(x) || !Number.isInteger(x); })) {
        return {edges: [], error: 'Line ' + (i + 1) + ': every field must be an integer.'};
      }
      const u = nums[0];
      const v = nums[1];
      if (u < 0 || v < 0 || u >= n || v >= n) return {edges: [], error: 'Line ' + (i + 1) + ': vertex outside 0..' + (n - 1) + '.'};
      if (u === v) return {edges: [], error: 'Line ' + (i + 1) + ': self-loops are not supported here.'};
      edges.push(nums);
    }
    if (edges.length > 24) return {edges: [], error: 'At most 24 edges.'};
    return {edges: edges, error: null};
  }

  /* ------------------------------------------------------------------ frames */

  const PRESETS = {
    traversal: {
      name: 'Connected graph',
      n: 7,
      directed: false,
      source: 0,
      edges: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5], [5, 6]],
      positions: {0: {x: 80, y: 80}, 1: {x: 230, y: 56}, 2: {x: 380, y: 80}, 3: {x: 300, y: 180}, 4: {x: 440, y: 210}, 5: {x: 280, y: 280}, 6: {x: 90, y: 230}}
    },
    dag: {
      name: 'Build DAG',
      n: 6,
      directed: true,
      source: 0,
      edges: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5]],
      positions: {0: {x: 60, y: 80}, 1: {x: 200, y: 50}, 2: {x: 200, y: 230}, 3: {x: 350, y: 130}, 4: {x: 480, y: 80}, 5: {x: 480, y: 250}}
    },
    weighted: {
      name: 'Weighted network',
      n: 6,
      directed: true,
      source: 0,
      edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 5], [2, 3, 8], [3, 4, 3], [4, 5, 2], [2, 5, 10]],
      positions: {0: {x: 60, y: 160}, 1: {x: 200, y: 60}, 2: {x: 200, y: 260}, 3: {x: 350, y: 160}, 4: {x: 470, y: 90}, 5: {x: 480, y: 260}}
    },
    negative: {
      name: 'Negative edge',
      n: 4,
      directed: true,
      source: 0,
      edges: [[0, 1, 1], [0, 2, 2], [2, 1, -2], [1, 3, 2], [2, 3, 5]],
      positions: {0: {x: 80, y: 160}, 1: {x: 260, y: 70}, 2: {x: 250, y: 250}, 3: {x: 450, y: 160}}
    },
    mst: {
      name: 'Six towns',
      n: 6,
      directed: false,
      source: 0,
      edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [2, 4, 5], [4, 5, 4], [3, 5, 6]],
      positions: {0: {x: 60, y: 90}, 1: {x: 210, y: 60}, 2: {x: 210, y: 250}, 3: {x: 350, y: 150}, 4: {x: 480, y: 210}, 5: {x: 470, y: 70}}
    },
    flow: {
      name: 'Four-layer network',
      n: 6,
      directed: true,
      source: 0,
      sink: 5,
      edges: [[0, 1, 16], [0, 2, 13], [1, 2, 10], [2, 1, 4], [1, 3, 12], [3, 2, 9], [2, 4, 14], [4, 3, 7], [3, 5, 20], [4, 5, 4]],
      positions: {0: {x: 50, y: 160}, 1: {x: 190, y: 70}, 2: {x: 190, y: 250}, 3: {x: 350, y: 80}, 4: {x: 350, y: 250}, 5: {x: 490, y: 160}}
    },
    scc: {
      name: 'Three SCCs',
      n: 7,
      directed: true,
      source: 0,
      edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6]],
      positions: {0: {x: 90, y: 90}, 1: {x: 190, y: 50}, 2: {x: 190, y: 170}, 3: {x: 300, y: 220}, 4: {x: 400, y: 160}, 5: {x: 430, y: 260}, 6: {x: 110, y: 250}}
    }
  };

  function frameNodes(n, positions, roles, badges, labels, extraRoles) {
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const pos = positions[i] || {x: 260, y: 160};
      const node = {id: i, label: labels && labels[i] !== undefined ? String(labels[i]) : String(i), x: pos.x, y: pos.y};
      const role = roles && roles[i] ? roles[i] : 'inactive';
      if (role !== 'default') node.role = role;
      if (badges && badges[i] !== undefined && badges[i] !== null && badges[i] !== '') node.badge = String(badges[i]);
      if (extraRoles && extraRoles[i]) node.extraRole = extraRoles[i];
      out.push(node);
    }
    return out;
  }

  function frameEdges(edges, edgeRoles, directed) {
    return edges.map(function (e, i) {
      const out = {from: e[0], to: e[1], directed: directed};
      if (e.length > 2) out.weight = e[2];
      if (edgeRoles && edgeRoles[i]) out.role = edgeRoles[i];
      return out;
    });
  }

  function normalizeOpts(opts, n, edges, directed) {
    const o = opts || {};
    return {
      positions: o.positions || (directed ? layeredPositions(n, edges) : circlePositions(n)),
      labels: o.labels || null,
      title: o.title || ''
    };
  }

  function bfsFrames(n, edges, source, opts) {
    const directed = !(opts && opts.directed === false);
    const g = makeGraph(n, edges, directed);
    const o = normalizeOpts(opts, n, edges, directed);
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    const color = new Array(n).fill(0);
    const queue = [source];
    dist[source] = 0;
    color[source] = 1;
    let settled = 0;
    let head = 0;
    const frames = [];

    function push(status, active, candidate) {
      const roles = color.map(function (c) { return c === 2 ? 'success' : c === 1 ? 'extra' : 'inactive'; });
      const badges = dist.map(function (d) { return d === Infinity ? '∞' : String(d); });
      if (active !== null && active !== undefined) roles[active] = 'active';
      if (candidate !== null && candidate !== undefined) roles[candidate] = 'candidate';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, badges, o.labels),
        edges: frameEdges(edges, null, directed),
        queue: queue.slice(head),
        dist: dist.map(function (d) { return d === Infinity ? null : d; }),
        parent: parent.slice(),
        active: active === undefined ? null : active,
        candidate: candidate === undefined ? null : candidate,
        settled: settled,
        status: status,
        title: o.title
      });
    }

    push('Enqueue source ' + source + ' with distance 0.', source, null);
    for (head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      color[u] = 2;
      settled += 1;
      push('Dequeue ' + u + '; its distance ' + dist[u] + ' is final.', u, null);
      for (const step of g.adj[u]) {
        const v = step.to;
        if (dist[v] === Infinity) {
          dist[v] = dist[u] + 1;
          parent[v] = u;
          color[v] = 1;
          queue.push(v);
          push('Discover ' + v + ' from ' + u + ' at distance ' + dist[v] + '.', u, v);
        } else {
          push('Edge ' + u + '–' + v + ' reaches an already discovered vertex; BFS ignores it.', u, v);
        }
      }
    }
    push('Queue empty: every reachable vertex has its shortest-hop distance.', null, null);
    return frames;
  }

  function dfsFrames(n, edges, opts) {
    const g = makeGraph(n, edges, false);
    const o = normalizeOpts(opts, n, edges, false);
    const color = new Array(n).fill(0);
    const disc = new Array(n).fill(-1);
    const fin = new Array(n).fill(-1);
    const parent = new Array(n).fill(-1);
    const stack = [];
    const edgeType = {};
    let time = 0;
    const frames = [];

    function push(status, active, candidate) {
      const roles = color.map(function (c) { return c === 2 ? 'success' : c === 1 ? 'extra' : 'inactive'; });
      if (active !== null && active !== undefined) roles[active] = 'active';
      if (candidate !== null && candidate !== undefined && color[candidate] === 2) roles[candidate] = 'candidate';
      const badges = disc.map(function (d, i) { return d < 0 ? '–' : '[' + d + ',' + (fin[i] < 0 ? '…' : fin[i]) + ']'; });
      const edgeRoles = {};
      for (const id of Object.keys(edgeType)) {
        const type = edgeType[id];
        const pair = id.split(/[->-]/).map(Number);
        const index = edges.findIndex(function (e) {
          return (e[0] === pair[0] && e[1] === pair[1]) || (e[0] === pair[1] && e[1] === pair[0]);
        });
        if (index >= 0) edgeRoles[index] = type === 'back' ? 'error' : type === 'tree' ? 'active' : 'extra';
      }
      frames.push({
        nodes: frameNodes(n, o.positions, roles, badges, o.labels),
        edges: frameEdges(edges, edgeRoles, false),
        stack: stack.slice(),
        disc: disc.slice(),
        fin: fin.slice(),
        parent: parent.slice(),
        edgeTypes: Object.assign({}, edgeType),
        active: active === undefined ? null : active,
        candidate: candidate === undefined ? null : candidate,
        status: status,
        title: o.title
      });
    }

    function visit(u) {
      color[u] = 1;
      disc[u] = time;
      time += 1;
      stack.push(u);
      push('Discover ' + u + ' at time ' + disc[u] + '; push it on the DFS stack.', u, null);
      for (const step of g.adj[u]) {
        const v = step.to;
        if (v === parent[u]) continue;
        if (color[v] === 0) {
          parent[v] = u;
          edgeType[edgeKey(u, v, false)] = 'tree';
          visit(v);
        } else if (color[v] === 1) {
          if (!edgeType[edgeKey(u, v, false)]) edgeType[edgeKey(u, v, false)] = 'back';
          push('Edge ' + u + '–' + v + ' is a back edge: ' + v + ' is still on the stack.', u, v);
        } else {
          if (!edgeType[edgeKey(u, v, false)]) edgeType[edgeKey(u, v, false)] = 'cross';
          push('Edge ' + u + '–' + v + ' is a cross edge: ' + v + ' is already finished.', u, v);
        }
      }
      color[u] = 2;
      fin[u] = time;
      time += 1;
      stack.pop();
      push('Finish ' + u + ' at time ' + fin[u] + '.' + (stack.length ? ' Resume ' + stack[stack.length - 1] + '.' : ''), u, null);
    }

    for (let u = 0; u < n; u += 1) if (color[u] === 0) visit(u);
    push('All vertices finished; every interval [' + 'disc,fin' + '] is now fixed.', null, null);
    return frames;
  }

  function topoKahnFrames(n, edges, opts) {
    const g = makeGraph(n, edges, true);
    const o = normalizeOpts(opts, n, edges, true);
    const indeg = new Array(n).fill(0);
    for (const e of g.edges) indeg[e.v] += 1;
    const initial = indeg.slice();
    const queue = [];
    for (let i = 0; i < n; i += 1) if (indeg[i] === 0) queue.push(i);
    const order = [];
    const removed = new Array(n).fill(false);
    const frames = [];

    function push(status, active) {
      const roles = removed.map(function (r) { return r ? 'success' : 'inactive'; });
      const badges = indeg.map(function (d, i) { return removed[i] ? '✓' : 'in=' + initial[i] + '→' + d; });
      if (active !== null && active !== undefined && !removed[active]) roles[active] = 'active';
      for (const q of queue) roles[q] = 'extra';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, badges, o.labels),
        edges: frameEdges(edges, null, true),
        queue: queue.slice(),
        indegree: indeg.slice(),
        initial: initial.slice(),
        order: order.slice(),
        active: active === undefined ? null : active,
        status: status,
        title: o.title
      });
    }

    push('Initial in-degrees: [' + initial.join(', ') + ']; the queue holds every source.', null);
    while (queue.length) {
      queue.sort(function (a, b) { return a - b; });
      const u = queue.shift();
      order.push(u);
      removed[u] = true;
      push('Remove ' + u + ' and append it to the order. Its out-edges lose one in-degree each.', u);
      for (const step of g.adj[u]) {
        indeg[step.to] -= 1;
        if (indeg[step.to] === 0) queue.push(step.to);
        push('Edge ' + u + '→' + step.to + ' leaves in-degree ' + indeg[step.to] + '.', u);
      }
    }
    push(order.length === n ? 'Every vertex removed: the order is valid.' : 'The queue emptied with ' + (n - order.length) + ' vertices left: a cycle exists.', null);
    return frames;
  }

  function topoDfsFrames(n, edges, opts) {
    const o = normalizeOpts(opts, n, edges, true);
    const result = dfs(n, edges, true);
    const order = result.order.slice().sort(function (a, b) { return result.fin[b] - result.fin[a]; });
    const frames = [];
    for (let k = 0; k < n; k += 1) {
      const placed = new Set(order.slice(0, k + 1));
      const roles = new Array(n).fill('inactive');
      for (const id of placed) roles[id] = 'success';
      roles[order[k]] = 'active';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, result.fin.map(function (f) { return 'f=' + f; }), o.labels),
        edges: frameEdges(edges, null, true),
        order: order.slice(0, k + 1),
        finish: result.fin.slice(),
        cyclic: result.hasCycle,
        active: order[k],
        status: 'Place ' + order[k] + ' (finish time ' + result.fin[order[k]] + ') next in reverse finishing order.',
        title: o.title
      });
    }
    frames.push({
      nodes: frameNodes(n, o.positions, result.fin.map(function () { return 'success'; }), result.fin.map(function (f) { return 'f=' + f; }), o.labels),
      edges: frameEdges(edges, null, true),
      order: order.slice(),
      finish: result.fin.slice(),
      cyclic: result.hasCycle,
      active: null,
      status: result.hasCycle ? 'A back edge exists, so no topological order exists.' : 'Reverse finishing order is a topological order: [' + order.join(', ') + '].',
      title: o.title
    });
    return frames;
  }

  function dijkstraFrames(n, edges, source, opts) {
    const g = makeGraph(n, edges, true);
    const o = normalizeOpts(opts, n, edges, true);
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    const done = new Array(n).fill(false);
    const heap = new Heap();
    const frames = [];
    const history = [];
    dist[source] = 0;
    heap.push(0, source);

    function push(status, active, candidate, edgeRole) {
      const roles = done.map(function (d) { return d ? 'success' : 'inactive'; });
      const badges = dist.map(function (d) { return d === Infinity ? '∞' : String(d); });
      if (active !== null && active !== undefined) roles[active] = 'active';
      if (candidate !== null && candidate !== undefined) roles[candidate] = 'candidate';
      const edgeRoles = {};
      if (edgeRole && edgeRole.index !== undefined) edgeRoles[edgeRole.index] = edgeRole.role;
      frames.push({
        nodes: frameNodes(n, o.positions, roles, badges, o.labels),
        edges: frameEdges(edges, edgeRoles, true),
        dist: dist.map(function (d) { return d === Infinity ? null : d; }),
        parent: parent.slice(),
        done: done.slice(),
        heap: heap.snapshot(),
        history: history.concat(heap.snapshot().map(function (item) { return {d: item.d, v: item.v, state: 'queued'}; })),
        active: active === undefined ? null : active,
        candidate: candidate === undefined ? null : candidate,
        status: status,
        title: o.title
      });
    }

    push('Source ' + source + ' starts at distance 0; every other tentative distance is ∞.', source, null);
    while (heap.items.length) {
      const top = heap.pop();
      if (top.d > dist[top.v]) {
        history.push({d: top.d, v: top.v, state: 'stale'});
        push('Discard stale heap entry (' + top.d + ', ' + top.v + '); the current distance is ' + dist[top.v] + '.', top.v, null);
        continue;
      }
      if (done[top.v]) { history.push({d: top.d, v: top.v, state: 'stale'}); continue; }
      done[top.v] = true;
      history.push({d: top.d, v: top.v, state: 'settled'});
      push('Settle ' + top.v + ' at ' + top.d + ': no later path can be shorter.', top.v, null);
      for (const step of g.adj[top.v]) {
        const candidate = dist[top.v] + step.w;
        if (candidate < dist[step.to]) {
          dist[step.to] = candidate;
          parent[step.to] = top.v;
          heap.push(candidate, step.to);
          push('Relax ' + top.v + '→' + step.to + ': ' + candidate + ' < previous tentative distance.', top.v, step.to, {index: step.edge, role: 'active'});
        } else {
          push('Relax ' + top.v + '→' + step.to + ': ' + candidate + ' is not smaller than ' + (dist[step.to] === Infinity ? '∞' : dist[step.to]) + '.', top.v, step.to, {index: step.edge, role: 'inactive'});
        }
      }
    }
    push('Heap empty: every final distance is the shortest-path distance.', null, null);
    return frames;
  }

  function bellmanFrames(n, edges, source, opts) {
    const o = normalizeOpts(opts, n, edges, true);
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    dist[source] = 0;
    const frames = [];
    const rounds = Math.max(0, n - 1);

    function push(status, round, changed, active) {
      const roles = dist.map(function (d) { return d === Infinity ? 'inactive' : 'success'; });
      if (active !== null && active !== undefined) roles[active] = 'active';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, dist.map(function (d) { return d === Infinity ? '∞' : String(d); }), o.labels),
        edges: frameEdges(edges, null, true),
        dist: dist.map(function (d) { return d === Infinity ? null : d; }),
        parent: parent.slice(),
        round: round,
        changed: changed.slice(),
        active: active === undefined ? null : active,
        status: status,
        title: o.title
      });
    }

    push('Round 0: dist[' + source + '] = 0, all other distances ∞.', 0, [], null);
    for (let round = 1; round <= rounds; round += 1) {
      const changed = [];
      for (const e of edges) {
        const w = e.length > 2 ? e[2] : 1;
        if (dist[e[0]] === Infinity) continue;
        if (dist[e[0]] + w < dist[e[1]]) {
          dist[e[1]] = dist[e[0]] + w;
          parent[e[1]] = e[0];
          changed.push(e[1]);
        }
      }
      push('Round ' + round + ': check every edge in order; updated distances ' + (changed.length ? changed.join(', ') : 'none') + '.', round, changed, null);
      if (!changed.length) {
        push('A round changes nothing: all distances have converged.', round, changed, null);
        break;
      }
    }
    let negative = false;
    for (const e of edges) {
      const w = e.length > 2 ? e[2] : 1;
      if (dist[e[0]] !== Infinity && dist[e[0]] + w < dist[e[1]]) negative = true;
    }
    for (const key of Object.keys(dist)) if (dist[key] === -Infinity) negative = true;
    push(negative ? 'Round ' + rounds + ' still relaxes an edge: a negative cycle is reachable.' : 'No edge relaxes after ' + rounds + ' rounds: the distances are final.', rounds, [], null);
    return frames;
  }

  function kruskalFrames(n, edges, opts) {
    const o = normalizeOpts(opts, n, edges, false);
    const order = edges.map(function (e, i) {
      return {u: e[0], v: e[1], w: e.length > 2 ? e[2] : 1, index: i};
    }).sort(function (a, b) { return a.w - b.w || a.u - b.u || a.v - b.v || a.index - b.index; });
    const uf = new UnionFind(n);
    const chosen = [];
    const frames = [];
    let weight = 0;

    function push(status, activeIndex, accepted) {
      const edgeRoles = {};
      for (const e of chosen) edgeRoles[e.index] = 'success';
      if (activeIndex !== undefined && activeIndex !== null) edgeRoles[activeIndex] = accepted ? 'active' : 'error';
      const roles = new Array(n).fill('inactive');
      const roots = new Set();
      for (let i = 0; i < n; i += 1) roots.add(uf.find(i));
      const seen = new Map();
      for (let i = 0; i < n; i += 1) {
        const r = uf.find(i);
        if (!seen.has(r)) seen.set(r, roles[i]);
        roles[i] = seen.get(r);
      }
      for (const e of chosen) {
        roles[e.u] = 'success';
        roles[e.v] = 'success';
        if (chosen[chosen.length - 1].index === e.index) roles[e.u] = 'candidate';
      }
      frames.push({
        nodes: frameNodes(n, o.positions, roles, uf.parent.map(function (p, i) { return uf.find(i) === i ? 'root ' + i : '→' + p; }), o.labels),
        edges: frameEdges(edges, edgeRoles, false),
        parent: uf.parent.slice(),
        rank: uf.rank.slice(),
        chosen: chosen.map(function (e) { return e.index; }),
        weight: weight,
        components: uf.components,
        active: activeIndex === undefined ? null : activeIndex,
        status: status,
        title: o.title
      });
    }

    push('Sort the ' + edges.length + ' edges by weight: ' + order.map(function (e) { return e.u + '–' + e.v + '(' + e.w + ')'; }).join(', ') + '.', null, false);
    for (const e of order) {
      const accepted = uf.union(e.u, e.v);
      if (accepted) {
        chosen.push(e);
        weight += e.w;
        push('Take ' + e.u + '–' + e.v + ' weight ' + e.w + '; it joins two components. Total ' + weight + '.', e.index, true);
      } else {
        push('Reject ' + e.u + '–' + e.v + ' weight ' + e.w + ': both endpoints already lie in one component.', e.index, false);
      }
    }
    push('Kruskal finished with ' + chosen.length + ' edges of total weight ' + weight + '.', null, false);
    return frames;
  }

  function primFrames(n, edges, start, opts) {
    const g = makeGraph(n, edges, false);
    const o = normalizeOpts(opts, n, edges, false);
    const s = start === undefined ? 0 : start;
    const inTree = new Array(n).fill(false);
    const chosen = [];
    const heap = new Heap();
    const edgeOf = new Map();
    const frames = [];
    let weight = 0;
    inTree[s] = true;
    for (const step of g.adj[s]) {
      heap.push(step.w, step.to);
      edgeOf.set(step.to, {u: s, v: step.to, w: step.w, index: step.edge});
    }

    function push(status, active, candidate) {
      const roles = inTree.map(function (t) { return t ? 'success' : 'inactive'; });
      if (active !== null && active !== undefined) roles[active] = 'active';
      if (candidate !== null && candidate !== undefined) roles[candidate] = 'candidate';
      const edgeRoles = {};
      for (const e of chosen) edgeRoles[e.index] = 'success';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, inTree.map(function (t, i) { return t ? 'in tree' : 'out'; }), o.labels),
        edges: frameEdges(edges, edgeRoles, false),
        heap: heap.snapshot(),
        chosen: chosen.map(function (e) { return e.index; }),
        weight: weight,
        active: active === undefined ? null : active,
        candidate: candidate === undefined ? null : candidate,
        status: status,
        title: o.title
      });
    }

    push('Start at ' + s + '; push its incident edges into the frontier heap.', s, null);
    while (heap.items.length) {
      const top = heap.pop();
      if (inTree[top.v]) continue;
      const e = edgeOf.get(top.v);
      inTree[top.v] = true;
      chosen.push(e);
      weight += e.w;
      push('Add ' + e.u + '–' + e.v + ' of weight ' + e.w + '; total ' + weight + '.', e.u, e.v);
      for (const step of g.adj[top.v]) {
        if (!inTree[step.to]) {
          heap.push(step.w, step.to);
          const current = edgeOf.get(step.to);
          if (!current || step.w < current.w) edgeOf.set(step.to, {u: top.v, v: step.to, w: step.w, index: step.edge});
        }
      }
    }
    push('Every vertex reached; Prim total weight ' + weight + '.', null, null);
    return frames;
  }

  function flowFrames(n, input, s, t, opts) {
    const o = normalizeOpts(opts, n, input, true);
    const result = edmondsKarp(n, input, s, t);
    const frames = [];
    const parent = new Array(n).fill(-1);
    const cap = result.original.map(function (row) { return row.slice(); });
    const residual = cap.map(function (row) { return row.slice(); });
    let flow = 0;

    function push(status, path, bottleneck, cut) {
      const roles = new Array(n).fill('inactive');
      if (path) for (const v of path) roles[v] = 'active';
      if (cut) for (let i = 0; i < n; i += 1) if (result.minCut[i]) roles[i] = 'success';
      const shown = [];
      const edgeRoles = {};
      input.forEach(function (e, i) {
        const r = residual[e[0]][e[1]];
        const used = r < cap[e[0]][e[1]];
        shown.push(e);
        edgeRoles[i] = used ? 'success' : 'default';
      });
      if (path) {
        for (let i = 1; i < path.length; i += 1) {
          const from = path[i - 1];
          const to = path[i];
          const index = input.findIndex(function (e) { return e[0] === from && e[1] === to; });
          if (index >= 0) edgeRoles[index] = 'active';
          else {
            const reverseIndex = input.findIndex(function (e) { return e[0] === to && e[1] === from; });
            if (reverseIndex >= 0) edgeRoles[reverseIndex] = 'candidate';
          }
        }
      }
      if (cut) for (const e of result.cutEdges) {
        const index = input.findIndex(function (x) { return x[0] === e.u && x[1] === e.v; });
        if (index >= 0) edgeRoles[index] = 'error';
      }
      frames.push({
        nodes: frameNodes(n, o.positions, roles, null, o.labels),
        edges: frameEdges(shown, edgeRoles, true),
        residual: residual.map(function (row) { return row.slice(); }),
        flow: flow,
        path: path ? path.slice() : null,
        bottleneck: bottleneck === undefined ? null : bottleneck,
        cut: cut ? result.minCut.slice() : null,
        status: status,
        title: o.title
      });
    }

    push('Residual capacities equal the original capacities; flow = 0.', null, null, false);
    for (;;) {
      const p = new Array(n).fill(-1);
      p[s] = s;
      const queue = [s];
      for (let head = 0; head < queue.length && p[t] === -1; head += 1) {
        const u = queue[head];
        for (let v = 0; v < n; v += 1) {
          if (p[v] === -1 && residual[u][v] > 0) {
            p[v] = u;
            queue.push(v);
          }
        }
      }
      if (p[t] === -1) break;
      const path = [];
      for (let v = t; ; v = p[v]) {
        path.push(v);
        if (v === s) break;
      }
      path.reverse();
      let bottleneck = Infinity;
      for (let i = 1; i < path.length; i += 1) bottleneck = Math.min(bottleneck, residual[path[i - 1]][path[i]]);
      for (let i = 1; i < path.length; i += 1) {
        residual[path[i - 1]][path[i]] -= bottleneck;
        residual[path[i]][path[i - 1]] += bottleneck;
      }
      flow += bottleneck;
      push('Augment along ' + path.join('→') + ' by the bottleneck ' + bottleneck + '; flow = ' + flow + '.', path, bottleneck, false);
    }
    push('No residual path reaches the sink. The reachable set is the min cut; its capacity is ' + result.cutValue + '.', null, null, true);
    return frames;
  }

  function kosarajuFrames(n, edges, opts) {
    const o = normalizeOpts(opts, n, edges, true);
    const first = dfs(n, edges, true);
    const order = first.order.slice().sort(function (a, b) { return first.fin[b] - first.fin[a]; });
    const result = kosaraju(n, edges);
    const frames = [];
    for (let k = 0; k < n; k += 1) {
      const placed = new Set(order.slice(0, k + 1));
      const roles = new Array(n).fill('inactive');
      for (const id of placed) if (first.edgeTypes) roles[id] = 'extra';
      roles[order[k]] = 'active';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, first.fin.map(function (f) { return 'f=' + f; }), o.labels),
        edges: frameEdges(edges, null, true),
        order: order.slice(0, k + 1),
        finish: first.fin.slice(),
        components: [],
        status: 'First pass: ' + order[k] + ' has finish time ' + first.fin[order[k]] + '; append it to the finishing order.',
        title: o.title
      });
    }
    for (let k = 0; k < result.components.length; k += 1) {
      const roles = new Array(n).fill('inactive');
      for (let c = 0; c <= k; c += 1) for (const id of result.components[c]) roles[id] = c === k ? 'active' : 'success';
      frames.push({
        nodes: frameNodes(n, o.positions, roles, result.components.map(function (group, i) { return i; }).reduce(function (acc, c) {
          for (const id of result.components[c]) acc[id] = 'C' + c;
          return acc;
        }, new Array(n).fill('')), o.labels),
        edges: frameEdges(edges, null, true),
        order: order.slice(),
        finish: first.fin.slice(),
        components: result.components.slice(0, k + 1),
        status: 'Second pass on the reversed graph: component ' + k + ' is {' + result.components[k].join(', ') + '}.',
        title: o.title
      });
    }
    frames.push({
      nodes: frameNodes(n, o.positions, result.comp.map(function () { return 'success'; }), result.comp.map(function (c) { return 'C' + c; }), o.labels),
      edges: frameEdges(edges, null, true),
      order: order.slice(),
      finish: first.fin.slice(),
      components: result.components,
      status: result.components.length + ' SCCs; every edge between distinct components points from a lower to a higher component index.',
      title: o.title
    });
    return frames;
  }

  function unionFindFrames(n, pairs, opts) {
    const o = opts || {};
    const positions = o.positions || circlePositions(n);
    const uf = new UnionFind(n);
    const frames = [];

    function push(status, active) {
      const roles = new Array(n).fill('inactive');
      if (active !== null && active !== undefined) { roles[active[0]] = 'active'; roles[active[1]] = 'candidate'; }
      frames.push({
        nodes: frameNodes(n, positions, roles, uf.parent.map(function (p, i) { return uf.find(i) === i ? 'root ' + i : '→' + p; }), o.labels),
        edges: [], parent: uf.parent.slice(), rank: uf.rank.slice(),
        components: uf.components, status: status, title: o.title
      });
    }

    push('Each vertex is its own tree; find(i) = i and rank = 0.', null);
    for (const [a, b] of pairs) {
      const ra = uf.find(a);
      const rb = uf.find(b);
      const joined = uf.union(a, b);
      push('Union(' + a + ', ' + b + '): roots ' + ra + ' and ' + rb + (joined ? ' differ, so link them by rank.' : ' coincide, so nothing changes.'), [a, b]);
    }
    return frames;
  }

  dsa.graphs = {
    makeGraph: makeGraph,
    adjacency: adjacency,
    bfs: bfs,
    dfs: dfs,
    components: components,
    bipartite: bipartite,
    topoKahn: topoKahn,
    topoDfs: topoDfs,
    countTopoOrders: countTopoOrders,
    dijkstra: dijkstra,
    bellmanFord: bellmanFord,
    floydWarshall: floydWarshall,
    dagShortest: dagShortest,
    UnionFind: UnionFind,
    kruskal: kruskal,
    prim: prim,
    edmondsKarp: edmondsKarp,
    minCutByEnumeration: minCutByEnumeration,
    kosaraju: kosaraju,
    tarjan: tarjan,
    reachable: reachable,
    mutualReach: mutualReach,
    circlePositions: circlePositions,
    layeredPositions: layeredPositions,
    parseEdgeList: parseEdgeList,
    PRESETS: PRESETS,
    bfsFrames: bfsFrames,
    dfsFrames: dfsFrames,
    topoKahnFrames: topoKahnFrames,
    topoDfsFrames: topoDfsFrames,
    dijkstraFrames: dijkstraFrames,
    bellmanFrames: bellmanFrames,
    kruskalFrames: kruskalFrames,
    primFrames: primFrames,
    flowFrames: flowFrames,
    kosarajuFrames: kosarajuFrames,
    unionFindFrames: unionFindFrames
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
