/*!
 * LearningSpace DSA graphs — additional pure views and traces for `dsa/graphs/*`.
 *
 * UMD-lite, DOM-free. This file adds the explanatory views that the core
 * `dsa-graphs.js` does not build: representation counts, BFS layer layouts,
 * parenthesis-interval rows, edge-class tables, bipartite witnesses, cycle
 * witnesses, longest-path frames, Dijkstra cut frames, a triangle-inequality
 * step, negative-cycle extraction, cut-property data, Kruskal list frames,
 * equal-weight MST pairs, flow conservation rows, a matching network, a
 * Ford–Fulkerson worst case, mutual-reachability classes, Tarjan frames,
 * adjacency and union-find views, and an iterative-DFS trace.
 *
 * Conventions match dsa-graphs.js: graphs are `{n, directed, edges}` with
 * edges `[u, v]` or `[u, v, w]`; vertex ids are 0..n-1; positions are
 * `{id: {x, y}}` in a 520 x 230 or smaller box.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function graphs() {
    if (!dsa.graphs) throw new Error('dsa-graphs.js must load before dsa-graphs-more.js');
    return dsa.graphs;
  }

  /* ------------------------------------------------------- representations */

  function representation(n, edges, directed) {
    const matrix = [];
    for (let i = 0; i < n; i += 1) matrix.push(new Array(n).fill(0));
    const rows = [];
    for (let i = 0; i < n; i += 1) rows.push({v: i, neighbours: []});
    for (const e of edges) {
      const w = e.length > 2 ? e[2] : 1;
      matrix[e[0]][e[1]] = w;
      rows[e[0]].neighbours.push([e[1], w]);
      if (!directed) {
        matrix[e[1]][e[0]] = w;
        rows[e[1]].neighbours.push([e[0], w]);
      }
    }
    for (const row of rows) row.neighbours.sort(function (a, b) { return a[0] - b[0]; });
    let listEntries = 0;
    let maxDegree = 0;
    for (const row of rows) {
      listEntries += row.neighbours.length;
      maxDegree = Math.max(maxDegree, row.neighbours.length);
    }
    return {
      n: n,
      directed: !!directed,
      matrix: matrix,
      rows: rows,
      counts: {
        vertices: n,
        edges: edges.length,
        matrixCells: n * n,
        matrixOnes: rows.reduce(function (s, r) { return s + r.neighbours.length; }, 0),
        listEntries: listEntries,
        edgeEntries: edges.length,
        maxDegree: maxDegree
      }
    };
  }

  /* ------------------------------------------------------------- BFS layers */

  function bfsLayers(n, edges, source, directed) {
    const G = graphs();
    const bfs = G.bfs(n, edges, source, directed !== false);
    const maxd = bfs.dist.reduce(function (m, d) { return d === Infinity ? m : Math.max(m, d); }, 0);
    const layers = [];
    for (let d = 0; d <= maxd; d += 1) layers.push([]);
    for (let v = 0; v < n; v += 1) if (bfs.dist[v] !== Infinity) layers[bfs.dist[v]].push(v);
    const width = 520;
    const height = 230;
    const margin = 50;
    const positions = {};
    const stepX = layers.length > 1 ? (width - 2 * margin) / (layers.length - 1) : 0;
    layers.forEach(function (layer, d) {
      const stepY = layer.length > 1 ? (height - 2 * margin) / (layer.length - 1) : 0;
      layer.forEach(function (v, i) {
        positions[v] = {
          x: Math.round(margin + d * stepX),
          y: Math.round(layer.length > 1 ? margin + i * stepY : height / 2)
        };
      });
    });
    for (let v = 0; v < n; v += 1) if (!positions[v]) positions[v] = {x: width - 14, y: height - 14};
    const treeEdges = [];
    for (let v = 0; v < n; v += 1) {
      if (bfs.parent[v] >= 0) treeEdges.push([bfs.parent[v], v]);
    }
    const treeKeys = new Set(treeEdges.map(function (e) { return e[0] + '-' + e[1]; }));
    const crossEdges = [];
    for (const e of edges) {
      const u = e[0];
      const v = e[1];
      if (treeKeys.has(u + '-' + v) || (!directed && treeKeys.has(v + '-' + u))) continue;
      crossEdges.push([u, v]);
    }
    return {
      dist: bfs.dist,
      parent: bfs.parent,
      layers: layers,
      layerSizes: layers.map(function (l) { return l.length; }),
      maxLayer: maxd,
      positions: positions,
      treeEdges: treeEdges,
      crossEdges: crossEdges
    };
  }

  /* --------------------------------------------------------- DFS intervals */

  function intervalRows(disc, fin) {
    const n = disc.length;
    const order = Array.from({length: n}, function (_, i) { return i; }).sort(function (a, b) { return disc[a] - disc[b]; });
    const rows = [];
    const active = [];
    let depth = 0;
    for (const v of order) {
      while (active.length && fin[active[active.length - 1]] < disc[v]) active.pop();
      depth = active.length;
      rows.push({v: v, disc: disc[v], fin: fin[v], depth: depth});
      active.push(v);
    }
    const maxDepth = rows.reduce(function (m, r) { return Math.max(m, r.depth); }, 0);
    let nestedPairs = 0;
    let disjointPairs = 0;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const nested = (disc[i] < disc[j] && fin[j] < fin[i]) || (disc[j] < disc[i] && fin[i] < fin[j]);
        if (nested) nestedPairs += 1;
        else disjointPairs += 1;
      }
    }
    return {rows: rows, maxDepth: maxDepth, order: order, nestedPairs: nestedPairs, disjointPairs: disjointPairs};
  }

  /* ----------------------------------------------------------- edge classes */

  function edgeClasses(n, edges, directed) {
    const G = graphs();
    const result = G.dfs(n, edges, directed !== false);
    const list = edges.map(function (e) {
      const key = directed === false ? Math.min(e[0], e[1]) + '-' + Math.max(e[0], e[1]) : e[0] + '>' + e[1];
      return {u: e[0], v: e[1], key: key, type: result.edgeTypes[key] || 'tree'};
    });
    const counts = {tree: 0, back: 0, forward: 0, cross: 0};
    for (const item of list) counts[item.type] = (counts[item.type] || 0) + 1;
    return {list: list, counts: counts, disc: result.disc, fin: result.fin, hasCycle: result.hasCycle, order: result.order};
  }

  /* ------------------------------------------------------- bipartite witness */

  function pathBetween(parent, depth, u, v) {
    const left = [];
    const right = [];
    let a = u;
    let b = v;
    while (depth[a] > depth[b]) { left.push(a); a = parent[a]; }
    while (depth[b] > depth[a]) { right.push(b); b = parent[b]; }
    while (a !== b) {
      left.push(a);
      right.push(b);
      a = parent[a];
      b = parent[b];
    }
    left.push(a);
    return left.concat(right.reverse());
  }

  function bipartiteWitness(closed) {
    const n = 6;
    const edges = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]];
    if (closed) edges.push([0, 2]);
    const G = graphs();
    let cycle = [];
    let conflict = null;
    const colors = new Array(n).fill(0);
    for (let i = 0; i < n; i += 1) colors[i] = i % 2;
    const test = {ok: true, color: colors, conflict: null};
    for (const e of edges) {
      if (colors[e[0]] === colors[e[1]]) { test.ok = false; test.conflict = [e[0], e[1]]; break; }
    }
    if (!test.ok) {
      conflict = test.conflict;
      const adj = [];
      for (let i = 0; i < n; i += 1) adj.push([]);
      for (const e of edges) {
        const isConflict = (e[0] === conflict[0] && e[1] === conflict[1]) || (e[0] === conflict[1] && e[1] === conflict[0]);
        if (isConflict) continue;
        adj[e[0]].push(e[1]);
        adj[e[1]].push(e[0]);
      }
      for (const row of adj) row.sort(function (a, b) { return a - b; });
      const parent = new Array(n).fill(-1);
      const depth = new Array(n).fill(0);
      const seen = new Array(n).fill(false);
      seen[0] = true;
      const queue = [0];
      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head];
        for (const v of adj[u]) {
          if (!seen[v]) {
            seen[v] = true;
            parent[v] = u;
            depth[v] = depth[u] + 1;
            queue.push(v);
          }
        }
      }
      cycle = pathBetween(parent, depth, conflict[0], conflict[1]).concat([conflict[0]]);
    }
    return {
      n: n,
      edges: closed ? edges.slice(0, 6) : edges,
      closedEdges: edges,
      closed: !!closed,
      ok: test.ok,
      colors: test.color,
      conflict: conflict,
      cycle: cycle,
      positions: {
        0: {x: 70, y: 115}, 1: {x: 120, y: 40}, 2: {x: 210, y: 115},
        3: {x: 300, y: 40}, 4: {x: 350, y: 115}, 5: {x: 300, y: 190}
      }
    };
  }

  /* ------------------------------------------------------- cycle witnesses */

  function cycleWitness(n, edges) {
    const G = graphs();
    const g = G.makeGraph(n, edges, true);
    const color = new Array(n).fill(0);
    const disc = new Array(n).fill(-1);
    const fin = new Array(n).fill(-1);
    const path = [];
    let time = 0;
    let found = null;

    function visit(u) {
      color[u] = 1;
      disc[u] = time;
      time += 1;
      path.push(u);
      for (const step of g.adj[u]) {
        if (found) break;
        const v = step.to;
        if (color[v] === 0) visit(v);
        else if (color[v] === 1) {
          const at = path.indexOf(v);
          found = {backEdge: {u: u, v: v}, cycle: path.slice(at).concat([v])};
        }
      }
      path.pop();
      color[u] = 2;
      fin[u] = time;
      time += 1;
    }
    for (let u = 0; u < n && !found; u += 1) if (color[u] === 0) visit(u);
    return {
      hasCycle: !!found,
      backEdge: found ? found.backEdge : null,
      cycle: found ? found.cycle : [],
      disc: disc,
      fin: fin
    };
  }

  /* -------------------------------------------------- longest path in a DAG */

  function longestPathFrames(n, edges, source, opts) {
    const G = graphs();
    const g = G.makeGraph(n, edges, true);
    const positions = (opts && opts.positions) || G.layeredPositions(n, edges);
    const indeg = new Array(n).fill(0);
    for (const e of edges) indeg[e[1]] += 1;
    const queue = [];
    for (let i = 0; i < n; i += 1) if (indeg[i] === 0) queue.push(i);
    const order = [];
    const work = indeg.slice();
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      order.push(u);
      for (const step of g.adj[u]) {
        work[step.to] -= 1;
        if (work[step.to] === 0) queue.push(step.to);
      }
    }
    if (order.length !== n) return {frames: [], order: [], cyclic: true, longest: null};
    const dist = new Array(n).fill(-Infinity);
    const parent = new Array(n).fill(-1);
    dist[source] = 0;
    const frames = [];
    const done = [];
    for (const u of order) {
      done.push(u);
      if (dist[u] !== -Infinity) {
        for (const step of g.adj[u]) {
          if (dist[u] + 1 > dist[step.to]) {
            dist[step.to] = dist[u] + 1;
            parent[step.to] = u;
          }
        }
      }
      const roles = {};
      for (let v = 0; v < n; v += 1) roles[v] = done.indexOf(v) >= 0 ? 'inactive' : 'default';
      roles[u] = 'active';
      const edgesOut = g.adj[u].map(function (s) { return s.to; });
      const edgeRoles = {};
      edges.forEach(function (e, i) {
        if (e[0] === u) edgeRoles[i] = dist[u] !== -Infinity ? 'candidate' : 'default';
        if (parent[e[1]] === e[0]) edgeRoles[i] = 'success';
      });
      frames.push({
        u: u,
        done: done.slice(),
        order: order.slice(0, done.length),
        dist: dist.map(function (d) { return d === -Infinity ? null : d; }),
        parent: parent.slice(),
        nodes: order.map(function (v) {
          return {id: v, label: String(v), x: positions[v].x, y: positions[v].y,
            role: v === u ? 'active' : done.indexOf(v) >= 0 ? 'inactive' : 'default'};
        }),
        edges: edges.map(function (e, i) {
          const out = {from: e[0], to: e[1], directed: true};
          if (edgeRoles[i]) out.role = edgeRoles[i];
          return out;
        }),
        status: 'Process ' + u + ' in topological order; relax its ' + edgesOut.length + ' outgoing edge(s). ' +
          (dist[u] === -Infinity ? 'It is unreachable from ' + source + '.' : 'Longest distance from ' + source + ' is ' + dist[u] + '.')
      });
    }
    let end = source;
    for (let v = 0; v < n; v += 1) if (dist[v] > dist[end]) end = v;
    const path = [];
    for (let v = end; v >= 0; v = parent[v]) {
      path.push(v);
      if (v === source || parent[v] < 0) break;
    }
    path.reverse();
    const last = frames[frames.length - 1];
    if (last) last.status = 'Longest path ends at ' + end + ' with ' + dist[end] + ' edge(s): ' + path.join(' → ') + '.';
    return {frames: frames, order: order, cyclic: false, dist: dist, parent: parent, longest: {end: end, length: dist[end], path: path}};
  }

  /* ------------------------------------------------------- Dijkstra cut view */

  function dijkstraCut(n, edges, source, opts) {
    const G = graphs();
    const positions = (opts && opts.positions) || G.PRESETS.weighted.positions;
    const dist = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    const settled = new Array(n).fill(false);
    dist[source] = 0;
    const steps = [];
    for (let iteration = 0; iteration < n; iteration += 1) {
      let u = -1;
      for (let v = 0; v < n; v += 1) {
        if (!settled[v] && dist[v] !== Infinity && (u === -1 || dist[v] < dist[u])) u = v;
      }
      if (u === -1) break;
      settled[u] = true;
      const cross = [];
      for (const e of edges) {
        if (settled[e[0]] && !settled[e[1]] && dist[e[0]] !== Infinity) {
          cross.push({u: e[0], v: e[1], w: e.length > 2 ? e[2] : 1, candidate: dist[e[0]] + (e.length > 2 ? e[2] : 1)});
        }
      }
      let light = null;
      for (const c of cross) if (!light || c.candidate < light.candidate) light = c;
      steps.push({
        settled: settled.map(function (s, i) { return s ? i : -1; }).filter(function (i) { return i >= 0; }),
        current: u,
        dist: dist.map(function (d) { return d === Infinity ? null : d; }),
        cross: cross,
        light: light,
        status: 'Settle vertex ' + u + ' at distance ' + dist[u] + '; the cut leaves ' + cross.length +
          ' edge(s), the lightest tentative crossing value is ' + (light ? light.candidate : 'none') + '.'
      });
      for (const e of edges) {
        if (e[0] !== u || settled[e[1]]) continue;
        const w = e.length > 2 ? e[2] : 1;
        if (dist[u] + w < dist[e[1]]) {
          dist[e[1]] = dist[u] + w;
          parent[e[1]] = u;
        }
      }
    }
    return {steps: steps, dist: dist, parent: parent, positions: positions};
  }

  function triangleStep() {
    const G = graphs();
    const n = 3;
    const edges = [[0, 1, 4], [0, 2, 1], [2, 1, 2]];
    const before = [0, 4, 1];
    const after = before.slice();
    const alt = before[2] + 2;
    const improved = alt < before[1];
    if (improved) after[1] = alt;
    return {
      n: n,
      edges: edges,
      positions: {0: {x: 70, y: 120}, 1: {x: 300, y: 40}, 2: {x: 300, y: 195}},
      source: 0,
      u: 2,
      v: 1,
      w: 2,
      distU: before[2],
      before: before,
      alt: alt,
      after: after,
      improved: improved
    };
  }

  /* ------------------------------------------------------ negative weights */

  function negativeCycle(n, edges, source) {
    const G = graphs();
    const bf = G.bellmanFord(n, edges, source);
    if (!bf.negativeCycle) return {has: false, cycle: [], dist: bf.dist};
    const dist = bf.dist.map(function (d) { return d === Infinity ? 1e9 : d; });
    const parent = bf.parent.slice();
    let x = -1;
    for (const e of edges) {
      const w = e.length > 2 ? e[2] : 1;
      if (dist[e[0]] + w < dist[e[1]]) x = e[1];
    }
    if (x === -1) return {has: false, cycle: [], dist: bf.dist};
    for (let i = 0; i < n; i += 1) x = parent[x] >= 0 ? parent[x] : x;
    const cycle = [];
    let v = x;
    const seen = new Set();
    while (!seen.has(v)) {
      seen.add(v);
      cycle.push(v);
      v = parent[v] >= 0 ? parent[v] : x;
    }
    const start = cycle.indexOf(v);
    const cut = cycle.slice(start);
    cut.reverse();
    cut.push(cut[0]);
    return {has: true, cycle: cut, dist: bf.dist, rounds: bf.rounds};
  }

  function negativeWitness() {
    const G = graphs();
    const n = 4;
    const edges = G.PRESETS.negative.edges;
    const dj = G.dijkstra(n, edges, 0);
    const bf = G.bellmanFord(n, edges, 0);
    let bad = -1;
    for (let i = 0; i < n; i += 1) {
      if (dj.dist[i] !== bf.dist[i]) { bad = i; break; }
    }
    const cycleEdges = [[0, 1, 1], [1, 2, -2], [2, 0, -1]];
    const cyc = negativeCycle(3, cycleEdges, 0);
    return {
      n: n,
      edges: edges,
      positions: G.PRESETS.negative.positions,
      dijkstra: dj,
      bellman: bf,
      badVertex: bad,
      cycleGraph: {n: 3, edges: cycleEdges},
      cycle: cyc
    };
  }

  /* ------------------------------------------------------------- MST views */

  function cutProperty(n, edges, side) {
    const crossing = [];
    for (const e of edges) {
      const a = side[e[0]];
      const b = side[e[1]];
      if (a !== b) crossing.push({u: e[0], v: e[1], w: e.length > 2 ? e[2] : 1});
    }
    let light = null;
    for (const e of crossing) if (!light || e.w < light.w) light = e;
    return {
      crossing: crossing,
      light: light,
      sum: crossing.reduce(function (s, e) { return s + e.w; }, 0),
      inside: side.filter(Boolean).length
    };
  }

  function kruskalListFrames(n, edges) {
    const G = graphs();
    const order = edges.map(function (e, i) {
      return {u: e[0], v: e[1], w: e.length > 2 ? e[2] : 1, index: i};
    }).sort(function (a, b) { return a.w - b.w || a.u - b.u || a.v - b.v || a.index - b.index; });
    const uf = new G.UnionFind(n);
    const chosen = [];
    const rejected = [];
    let weight = 0;
    const frames = [];
    function push(active, accepted) {
      frames.push({
        order: order.map(function (e) {
          const wasChosen = chosen.some(function (c) { return c.index === e.index; });
          const wasRejected = rejected.some(function (c) { return c.index === e.index; });
          return {u: e.u, v: e.v, w: e.w, index: e.index,
            state: wasChosen ? 'success' : wasRejected ? 'error' : e.index === active ? (accepted ? 'active' : 'error') : 'inactive'};
        }),
        chosen: chosen.map(function (e) { return e.index; }),
        rejected: rejected.map(function (e) { return e.index; }),
        weight: weight,
        components: uf.components,
        active: active,
        parent: uf.parent.slice(),
        rank: uf.rank.slice(),
        status: active === undefined
          ? 'Sort the ' + order.length + ' edges by weight.'
          : (accepted
            ? 'Take ' + order.find(function (e) { return e.index === active; }).u + '–' + order.find(function (e) { return e.index === active; }).v + ': it joins two components. Total weight ' + weight + '.'
            : 'Reject ' + order.find(function (e) { return e.index === active; }).u + '–' + order.find(function (e) { return e.index === active; }).v + ': both endpoints already connect. Total weight stays ' + weight + '.')
      });
    }
    push(undefined, false);
    for (const e of order) {
      const accepted = uf.union(e.u, e.v);
      if (accepted) {
        chosen.push(e);
        weight += e.w;
      } else {
        rejected.push(e);
      }
      push(e.index, accepted);
    }
    return frames;
  }

  function equalMSTs() {
    const n = 4;
    const edges = [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 0, 1]];
    return {
      n: n,
      edges: edges,
      positions: {0: {x: 90, y: 50}, 1: {x: 330, y: 50}, 2: {x: 330, y: 200}, 3: {x: 90, y: 200}},
      trees: [
        {name: 'A', edges: [0, 1, 2], weight: 3},
        {name: 'B', edges: [0, 1, 3], weight: 3}
      ]
    };
  }

  /* ------------------------------------------------------------ flow views */

  function flowConservation(n, edges, s, t) {
    const G = graphs();
    const result = G.edmondsKarp(n, edges, s, t);
    const rows = [];
    for (let v = 0; v < n; v += 1) {
      let inflow = 0;
      let outflow = 0;
      for (let u = 0; u < n; u += 1) {
        if (result.flow[u][v] > 0) inflow += result.flow[u][v];
        if (result.flow[v][u] > 0) outflow += result.flow[v][u];
      }
      rows.push({v: v, inflow: inflow, outflow: outflow, conserved: inflow === outflow});
    }
    return {result: result, rows: rows, maxflow: result.maxflow};
  }

  function matchingNetwork() {
    const n = 8;
    const s = 6;
    const t = 7;
    const left = [0, 1, 2];
    const right = [3, 4, 5];
    const pairs = [[0, 3], [0, 4], [1, 3], [2, 4], [2, 5]];
    const edges = [];
    for (const u of left) edges.push([s, u, 1]);
    for (const p of pairs) edges.push([p[0], p[1], 1]);
    for (const v of right) edges.push([v, t, 1]);
    const G = graphs();
    const result = G.edmondsKarp(n, edges, s, t);
    const matching = [];
    for (const p of pairs) if (result.flow[p[0]][p[1]] > 0) matching.push(p);
    return {
      n: n, s: s, t: t, edges: edges, pairs: pairs, result: result, matching: matching,
      positions: {
        6: {x: 40, y: 120}, 0: {x: 150, y: 50}, 1: {x: 150, y: 120}, 2: {x: 150, y: 190},
        3: {x: 310, y: 50}, 4: {x: 310, y: 120}, 5: {x: 310, y: 190}, 7: {x: 430, y: 120}
      }
    };
  }

  function fordFulkerson(n, edges, s, t) {
    const cap = [];
    for (let i = 0; i < n; i += 1) cap.push(new Array(n).fill(0));
    for (const e of edges) cap[e[0]][e[1]] += e.length > 2 ? e[2] : 1;
    const residual = cap.map(function (r) { return r.slice(); });
    let flowValue = 0;
    let augmentations = 0;
    for (;;) {
      const parent = new Array(n).fill(-1);
      const seen = new Array(n).fill(false);
      const stack = [s];
      seen[s] = true;
      while (stack.length) {
        const u = stack.pop();
        if (u === t) break;
        for (let v = n - 1; v >= 0; v -= 1) {
          if (!seen[v] && residual[u][v] > 0) {
            seen[v] = true;
            parent[v] = u;
            stack.push(v);
          }
        }
      }
      if (!seen[t]) break;
      let bottleneck = Infinity;
      for (let v = t; v !== s; v = parent[v]) bottleneck = Math.min(bottleneck, residual[parent[v]][v]);
      for (let v = t; v !== s; v = parent[v]) {
        residual[parent[v]][v] -= bottleneck;
        residual[v][parent[v]] += bottleneck;
      }
      flowValue += bottleneck;
      augmentations += 1;
    }
    return {value: flowValue, augmentations: augmentations, residual: residual};
  }

  function fordFulkersonAlternating(n, edges, s, t, capacity) {
    const residual = [];
    for (let i = 0; i < n; i += 1) residual.push(new Array(n).fill(0));
    for (const e of edges) residual[e[0]][e[1]] += e.length > 2 ? e[2] : 1;
    const a = 1;
    const b = 2;
    let value = 0;
    let augmentations = 0;
    for (let cycle = 0; cycle < capacity; cycle += 1) {
      const forward = Math.min(residual[s][a], residual[a][b], residual[b][t]);
      if (forward > 0) {
        residual[s][a] -= forward; residual[a][s] += forward;
        residual[a][b] -= forward; residual[b][a] += forward;
        residual[b][t] -= forward; residual[t][b] += forward;
        value += forward; augmentations += 1;
      }
      const backward = Math.min(residual[s][b], residual[b][a], residual[a][t]);
      if (backward > 0) {
        residual[s][b] -= backward; residual[b][s] += backward;
        residual[b][a] -= backward; residual[a][b] += backward;
        residual[a][t] -= backward; residual[t][a] += backward;
        value += backward; augmentations += 1;
      }
      if (forward === 0 && backward === 0) break;
    }
    return {value: value, augmentations: augmentations, residual: residual};
  }

  function ffBad() {
    const n = 4;
    const s = 0;
    const t = 3;
    const capacity = 1000;
    const edges = [[0, 1, capacity], [0, 2, capacity], [1, 2, 1], [1, 3, capacity], [2, 3, capacity]];
    const ff = fordFulkersonAlternating(n, edges, s, t, capacity);
    const G = graphs();
    const ek = G.edmondsKarp(n, edges, s, t);
    return {
      n: n, s: s, t: t, capacity: capacity, edges: edges,
      ff: ff, ekAugmentations: ek.augmentations, ekValue: ek.maxflow,
      positions: {0: {x: 50, y: 120}, 1: {x: 230, y: 50}, 2: {x: 230, y: 190}, 3: {x: 420, y: 120}}
    };
  }

  /* -------------------------------------------------------------- SCC views */

  function mutualClasses(n, edges) {
    const G = graphs();
    const reach = G.mutualReach(n, edges);
    const comp = new Array(n).fill(-1);
    const groups = [];
    for (let u = 0; u < n; u += 1) {
      if (comp[u] !== -1) continue;
      const id = groups.length;
      const group = [];
      for (let v = 0; v < n; v += 1) if (reach[u][v] && reach[v][u]) { comp[v] = id; group.push(v); }
      groups.push(group);
    }
    return {
      n: n,
      matrix: reach.map(function (row) { return row.map(function (x) { return x ? 1 : 0; }); }),
      comp: comp,
      groups: groups
    };
  }

  function tarjanFrames(n, edges) {
    const G = graphs();
    const g = G.makeGraph(n, edges, true);
    const disc = new Array(n).fill(-1);
    const low = new Array(n).fill(-1);
    const onStack = new Array(n).fill(false);
    const stack = [];
    const comp = new Array(n).fill(-1);
    const sccs = [];
    let time = 0;
    const frames = [];
    function snap(u, activeEdge, status) {
      frames.push({
        disc: disc.slice(), low: low.slice(), stack: stack.slice(),
        onStack: onStack.slice(), comp: comp.slice(), sccs: sccs.map(function (s) { return s.slice(); }),
        current: u, activeEdge: activeEdge || null, status: status
      });
    }
    function visit(u) {
      disc[u] = time;
      low[u] = time;
      time += 1;
      stack.push(u);
      onStack[u] = true;
      snap(u, null, 'Discover ' + u + ': disc = low = ' + disc[u] + '; push it on the stack.');
      for (const step of g.adj[u]) {
        const v = step.to;
        if (disc[v] === -1) {
          visit(v);
          low[u] = Math.min(low[u], low[v]);
          snap(u, [u, v], 'Return from ' + v + ' to ' + u + ': low[' + u + '] = ' + low[u] + '.');
        } else if (onStack[v]) {
          low[u] = Math.min(low[u], disc[v]);
          snap(u, [u, v], 'The edge ' + u + ' → ' + v + ' reaches the stack: low[' + u + '] = ' + low[u] + '.');
        }
      }
      if (low[u] === disc[u]) {
        const id = sccs.length;
        const group = [];
        for (;;) {
          const w = stack.pop();
          onStack[w] = false;
          comp[w] = id;
          group.push(w);
          if (w === u) break;
        }
        group.sort(function (a, b) { return a - b; });
        sccs.push(group);
        snap(u, null, 'low[' + u + '] = disc[' + u + '] = ' + disc[u] + ', so pop {' + group.join(', ') + '} as one SCC.');
      }
    }
    for (let u = 0; u < n; u += 1) if (disc[u] === -1) visit(u);
    return {frames: frames, comp: comp, components: sccs, disc: disc, low: low};
  }

  /* -------------------------------------------------------- Python-side views */

  function adjacencyView(n, edges, directed) {
    const rep = representation(n, edges, directed);
    return rep;
  }

  function iterativeDfsFrames(n, edges, start) {
    const G = graphs();
    const g = G.makeGraph(n, edges, false);
    const disc = new Array(n).fill(-1);
    const fin = new Array(n).fill(-1);
    const parent = new Array(n).fill(-1);
    const colour = new Array(n).fill(0);
    let clock = 0;
    const frames = [];
    const stack = [];
    function snap(status, active) {
      frames.push({
        stack: stack.map(function (f) { return f.u; }),
        disc: disc.slice(), fin: fin.slice(), parent: parent.slice(),
        active: active === undefined ? null : active,
        status: status
      });
    }
    for (let root = start; root < n; root += 1) {
      if (colour[root] !== 0) continue;
      stack.push({u: root, i: 0});
      colour[root] = 1;
      disc[root] = clock;
      clock += 1;
      snap('Push root ' + root + '; discovery time ' + disc[root] + '.', root);
      while (stack.length) {
        const top = stack[stack.length - 1];
        const u = top.u;
        if (top.i < g.adj[u].length) {
          const step = g.adj[u][top.i];
          top.i += 1;
          const v = step.to;
          if (v === parent[u]) continue;
          if (colour[v] === 0) {
            parent[v] = u;
            colour[v] = 1;
            disc[v] = clock;
            clock += 1;
            stack.push({u: v, i: 0});
            snap('Examine ' + u + ' → ' + v + ': white, so push ' + v + ' at time ' + disc[v] + '.', v);
          }
        } else {
          colour[u] = 2;
          fin[u] = clock;
          clock += 1;
          stack.pop();
          snap('Finish ' + u + ' at time ' + fin[u] + '; pop it.', u);
        }
      }
    }
    return {frames: frames, disc: disc, fin: fin};
  }

  function ufView(n, pairs) {
    const G = graphs();
    const uf = new G.UnionFind(n);
    const steps = [{
      parent: uf.parent.slice(), rank: uf.rank.slice(), components: uf.components,
      status: 'Each vertex is its own tree.'
    }];
    for (const pair of pairs) {
      const ra = uf.find(pair[0]);
      const rb = uf.find(pair[1]);
      const joined = uf.union(pair[0], pair[1]);
      steps.push({
        parent: uf.parent.slice(), rank: uf.rank.slice(), components: uf.components,
        pair: pair.slice(), roots: [ra, rb], joined: joined,
        status: 'Union(' + pair[0] + ', ' + pair[1] + '): roots ' + ra + ' and ' + rb +
          (joined ? '; link root ' + (uf.parent[rb] === ra ? rb : ra) + ' under root ' + (uf.parent[rb] === ra ? ra : rb) + '; components ' + uf.components + '.' : ' coincide; no change.')
      });
    }
    return {steps: steps, parent: uf.parent.slice(), rank: uf.rank.slice()};
  }

  dsa.graphsMore = {
    representation: representation,
    bfsLayers: bfsLayers,
    intervalRows: intervalRows,
    edgeClasses: edgeClasses,
    bipartiteWitness: bipartiteWitness,
    cycleWitness: cycleWitness,
    longestPathFrames: longestPathFrames,
    dijkstraCut: dijkstraCut,
    triangleStep: triangleStep,
    negativeCycle: negativeCycle,
    negativeWitness: negativeWitness,
    cutProperty: cutProperty,
    kruskalListFrames: kruskalListFrames,
    equalMSTs: equalMSTs,
    flowConservation: flowConservation,
    matchingNetwork: matchingNetwork,
    fordFulkerson: fordFulkerson,
    ffBad: ffBad,
    mutualClasses: mutualClasses,
    tarjanFrames: tarjanFrames,
    adjacencyView: adjacencyView,
    iterativeDfsFrames: iterativeDfsFrames,
    ufView: ufView
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
