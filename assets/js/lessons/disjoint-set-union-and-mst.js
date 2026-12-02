/*!
 * Lesson logic — DSA 20: disjoint set union and minimum spanning trees.
 *
 * Pure API (Node-safe, no DOM):
 *   GRAPHS -> {network, ties}
 *       {label, vertices, edges: [[u, v, weight], ...]} undirected.
 *   makeGraph(preset) -> {vertices, index, edges: [{id, from, to, weight}], adj}
 *       adj[u] = [{to, weight, id}] in input order.
 *   makeDSU(n) -> {parent, size, count}
 *   find(dsu, x) -> root index; compresses the path.
 *   union(dsu, a, b) -> boolean; false when a and b are already connected.
 *   groups(dsu) -> sorted arrays of member indices, one per component.
 *   kruskal(graph) -> {mst, rejected, total, dsu, components, order}
 *       `order` is the weight-sorted edge list; `mst` and `rejected` are edges.
 *   prim(graph, start) -> {mst, total, tree, best, parent}
 *       Simple O(V^2) selection with lowest-index tie-breaking.
 *   kruskalFrames(graph) -> frame[]
 *   primFrames(graph, start) -> frame[]
 *       Frames are independent snapshots for Lab.Stepper.
 *   formatWeight(value) -> '∞' for Infinity, else String(value)
 *
 * DOM (requires core.js, array-viz.js and tree-viz.js):
 *   Mounts #disjoint-set-union-and-mst-lab once: graph/algorithm/start selects,
 *   Lab.GraphView, two Lab.ArrayViews, readouts, legend and a Lab.Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const INF = Infinity;

  const GRAPHS = {
    network: {
      label: 'Six-city network',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      edges: [
        ['A', 'B', 2],
        ['A', 'C', 3],
        ['B', 'C', 1],
        ['B', 'D', 4],
        ['C', 'D', 5],
        ['C', 'E', 6],
        ['D', 'E', 7],
        ['D', 'F', 8],
        ['E', 'F', 9]
      ]
    },
    ties: {
      label: 'Four equal-weight sides',
      vertices: ['A', 'B', 'C', 'D'],
      edges: [
        ['A', 'B', 1],
        ['B', 'C', 1],
        ['C', 'D', 1],
        ['D', 'A', 1],
        ['A', 'C', 2],
        ['B', 'D', 2]
      ]
    }
  };

  function makeGraph(preset) {
    const vertices = preset.vertices.slice();
    const known = new Set(vertices);
    const index = {};
    vertices.forEach(function (v, i) { index[v] = i; });
    const adj = {};
    for (const v of vertices) adj[v] = [];
    const edges = preset.edges.map(function (edge, id) {
      const from = edge[0];
      const to = edge[1];
      const weight = Number(edge[2]);
      if (!known.has(from) || !known.has(to)) {
        throw new TypeError('Edge endpoint is not a vertex: ' + from + ' — ' + to);
      }
      if (!Number.isFinite(weight)) throw new TypeError('Edge weight must be finite');
      adj[from].push({to: to, weight: weight, id: id});
      adj[to].push({to: from, weight: weight, id: id});
      return {id: id, from: from, to: to, weight: weight};
    });
    return {
      label: preset.label || '',
      vertices: vertices,
      index: index,
      edges: edges,
      adj: adj
    };
  }

  /* ------------------------------ union-find --------------------------- */

  function makeDSU(n) {
    const size = Math.trunc(Number(n));
    if (!Number.isFinite(size) || size < 0) throw new RangeError('DSU size must be a non-negative integer');
    const parent = [];
    const rankSize = [];
    for (let i = 0; i < size; i += 1) {
      parent.push(i);
      rankSize.push(1);
    }
    return {parent: parent, size: rankSize, count: size};
  }

  function find(dsu, x) {
    let root = x;
    while (dsu.parent[root] !== root) root = dsu.parent[root];
    while (dsu.parent[x] !== x) {
      const next = dsu.parent[x];
      dsu.parent[x] = root;
      x = next;
    }
    return root;
  }

  function union(dsu, a, b) {
    let ra = find(dsu, a);
    let rb = find(dsu, b);
    if (ra === rb) return false;
    if (dsu.size[ra] < dsu.size[rb]) {
      const tmp = ra;
      ra = rb;
      rb = tmp;
    }
    dsu.parent[rb] = ra;
    dsu.size[ra] += dsu.size[rb];
    dsu.count -= 1;
    return true;
  }

  function groups(dsu) {
    const byRoot = new Map();
    for (let i = 0; i < dsu.parent.length; i += 1) {
      const root = find(dsu, i);
      if (!byRoot.has(root)) byRoot.set(root, []);
      byRoot.get(root).push(i);
    }
    return Array.from(byRoot.values()).sort(function (a, b) { return a[0] - b[0]; });
  }

  /* ------------------------------- MST --------------------------------- */

  function sortedEdges(graph) {
    return graph.edges.slice().sort(function (a, b) {
      if (a.weight !== b.weight) return a.weight - b.weight;
      return a.id - b.id;
    });
  }

  function kruskal(graph) {
    const dsu = makeDSU(graph.vertices.length);
    const order = sortedEdges(graph);
    const mst = [];
    const rejected = [];
    let total = 0;
    for (const edge of order) {
      if (union(dsu, graph.index[edge.from], graph.index[edge.to])) {
        mst.push(edge);
        total += edge.weight;
      } else {
        rejected.push(edge);
      }
    }
    return {
      mst: mst,
      rejected: rejected,
      total: total,
      dsu: dsu,
      components: dsu.count,
      order: order
    };
  }

  function prim(graph, start) {
    if (!Object.prototype.hasOwnProperty.call(graph.index, start)) {
      throw new RangeError('Unknown start vertex: ' + start);
    }
    const n = graph.vertices.length;
    const inTree = {};
    const best = {};
    const parent = {};
    for (const v of graph.vertices) {
      inTree[v] = false;
      best[v] = INF;
      parent[v] = null;
    }
    best[start] = 0;
    const tree = [];
    const mst = [];
    let total = 0;

    for (let step = 0; step < n; step += 1) {
      let u = null;
      for (const v of graph.vertices) {
        if (inTree[v]) continue;
        if (u === null || best[v] < best[u] ||
            (best[v] === best[u] && graph.index[v] < graph.index[u])) {
          u = v;
        }
      }
      if (u === null || best[u] === INF) break;
      inTree[u] = true;
      tree.push(u);
      if (parent[u] !== null) {
        const edge = {from: parent[u], to: u, weight: best[u]};
        mst.push(edge);
        total += best[u];
      }
      for (const edge of graph.adj[u]) {
        if (!inTree[edge.to] && edge.weight < best[edge.to]) {
          best[edge.to] = edge.weight;
          parent[edge.to] = u;
        }
      }
    }
    return {
      mst: mst,
      total: total,
      tree: tree,
      best: best,
      parent: parent
    };
  }

  function formatWeight(value) {
    if (value === INF || value === null || value === undefined) return '∞';
    return String(value);
  }

  /* ------------------------------ frames ------------------------------- */

  function kruskalFrames(graph) {
    const dsu = makeDSU(graph.vertices.length);
    const order = sortedEdges(graph);
    const accepted = [];
    const rejected = [];
    let total = 0;
    const frames = [{
      kind: 'kruskal',
      dsuParent: dsu.parent.slice(),
      dsuSize: dsu.size.slice(),
      current: null,
      accepted: [],
      rejected: [],
      total: 0,
      components: dsu.count,
      message: 'Sort the ' + order.length + ' edges by weight; every vertex starts in its own component.'
    }];

    for (const edge of order) {
      const a = graph.index[edge.from];
      const b = graph.index[edge.to];
      const ra = find(dsu, a);
      const rb = find(dsu, b);
      const take = ra !== rb;
      if (take) {
        union(dsu, a, b);
        accepted.push(edge);
        total += edge.weight;
      } else {
        rejected.push(edge);
      }
      frames.push({
        kind: 'kruskal',
        dsuParent: dsu.parent.slice(),
        dsuSize: dsu.size.slice(),
        current: edge,
        accepted: accepted.slice(),
        rejected: rejected.slice(),
        total: total,
        components: dsu.count,
        message: take
          ? 'Take ' + edge.from + ' — ' + edge.to + ' (' + edge.weight + '): its endpoints are in different components, so it joins them.'
          : 'Reject ' + edge.from + ' — ' + edge.to + ' (' + edge.weight + '): both endpoints already share a root, so it would form a cycle.'
      });
    }
    frames.push({
      kind: 'kruskal',
      dsuParent: dsu.parent.slice(),
      dsuSize: dsu.size.slice(),
      current: null,
      accepted: accepted.slice(),
      rejected: rejected.slice(),
      total: total,
      components: dsu.count,
      done: true,
      message: dsu.count === 1
        ? 'All ' + graph.vertices.length + ' vertices share one root. The ' + accepted.length +
          ' accepted edges form a spanning tree of weight ' + total + '.'
        : 'The graph is disconnected: ' + dsu.count + ' components remain, so the result is a minimum spanning forest.'
    });
    return frames;
  }

  function primFrames(graph, start) {
    if (!Object.prototype.hasOwnProperty.call(graph.index, start)) {
      throw new RangeError('Unknown start vertex: ' + start);
    }
    const n = graph.vertices.length;
    const inTree = {};
    const best = {};
    const parent = {};
    for (const v of graph.vertices) {
      inTree[v] = false;
      best[v] = INF;
      parent[v] = null;
    }
    best[start] = 0;
    const tree = [];
    const mst = [];
    let total = 0;
    const frames = [{
      kind: 'prim',
      tree: [],
      best: Object.assign({}, best),
      parent: Object.assign({}, parent),
      current: null,
      total: 0,
      components: 0,
      message: 'Start at ' + start + ' with key 0; every other key is ∞. The tree is empty.'
    }];

    for (let step = 0; step < n; step += 1) {
      let u = null;
      for (const v of graph.vertices) {
        if (inTree[v]) continue;
        if (u === null || best[v] < best[u] ||
            (best[v] === best[u] && graph.index[v] < graph.index[u])) {
          u = v;
        }
      }
      if (u === null || best[u] === INF) break;
      inTree[u] = true;
      tree.push(u);
      let chosen = null;
      if (parent[u] !== null) {
        chosen = {from: parent[u], to: u, weight: best[u]};
        mst.push(chosen);
        total += best[u];
      }
      for (const edge of graph.adj[u]) {
        if (!inTree[edge.to] && edge.weight < best[edge.to]) {
          best[edge.to] = edge.weight;
          parent[edge.to] = u;
        }
      }
      frames.push({
        kind: 'prim',
        tree: tree.slice(),
        best: Object.assign({}, best),
        parent: Object.assign({}, parent),
        current: chosen,
        total: total,
        components: tree.length,
        message: chosen
          ? 'Add ' + u + ' through ' + chosen.from + ' — ' + u + ' (weight ' + chosen.weight +
            '); relax every crossing edge from ' + u + '.'
          : 'Add the start vertex ' + u + '; push its incident edges into the frontier.'
      });
    }
    frames.push({
      kind: 'prim',
      tree: tree.slice(),
      best: Object.assign({}, best),
      parent: Object.assign({}, parent),
      current: null,
      total: total,
      components: tree.length,
      done: true,
      message: tree.length === n
        ? 'All ' + n + ' vertices are in the tree. The ' + mst.length + ' chosen edges weigh ' + total + ' in total.'
        : 'The frontier is empty: only ' + tree.length + ' of ' + n + ' vertices are reachable from ' + start + '.'
    });
    return frames;
  }

  /* ------------------------------- DOM --------------------------------- */

  function edgeKey(a, b) {
    return a < b ? a + '>' + b : b + '>' + a;
  }

  function mountLab(root) {
    const graphSelect = root.querySelector('#disjoint-set-union-and-mst-graph');
    const algorithmSelect = root.querySelector('#disjoint-set-union-and-mst-algorithm');
    const startSelect = root.querySelector('#disjoint-set-union-and-mst-start');
    const viewHost = root.querySelector('#disjoint-set-union-and-mst-view');
    const parentHost = root.querySelector('#disjoint-set-union-and-mst-parent');
    const secondHost = root.querySelector('#disjoint-set-union-and-mst-second');
    const readoutHost = root.querySelector('#disjoint-set-union-and-mst-readouts');
    const legendHost = root.querySelector('#disjoint-set-union-and-mst-legend');
    const stepsHost = root.querySelector('#disjoint-set-union-and-mst-steps');
    const statusEl = root.querySelector('#disjoint-set-union-and-mst-status');
    if (!graphSelect || !algorithmSelect || !startSelect || !viewHost || !parentHost ||
        !secondHost || !readoutHost || !legendHost || !stepsHost || !statusEl) {
      return;
    }

    const graphView = new Lab.GraphView(viewHost, {
      width: 560,
      height: 350,
      directed: false,
      nodeRadius: 20
    });
    const parentView = new Lab.ArrayView(parentHost, {showIndices: true});
    const secondView = new Lab.ArrayView(secondHost, {showIndices: true});

    legendHost.appendChild(Lab.legend([
      {role: 'active', label: 'edge under consideration', glyph: '●'},
      {role: 'success', label: 'accepted into the MST', glyph: '✓'},
      {role: 'error', label: 'rejected: would form a cycle', glyph: '✗'},
      {role: 'inactive', label: 'not yet in the tree', glyph: '–'},
      {role: 'candidate', label: 'current root: its size entry is meaningful', glyph: '◐'},
      {role: 'default', label: 'candidate edge', glyph: '○'}
    ]));

    const readouts = {
      accepted: Lab.readout({label: 'Accepted edges'}),
      total: Lab.readout({label: 'Total weight'}),
      components: Lab.readout({label: 'Components / tree size'})
    };
    readoutHost.appendChild(readouts.accepted.root);
    readoutHost.appendChild(readouts.total.root);
    readoutHost.appendChild(readouts.components.root);

    let graph = makeGraph(GRAPHS[graphSelect.value]);

    function algorithm() {
      return algorithmSelect.value;
    }

    function populateStarts() {
      const previous = startSelect.value;
      Lab.clear(startSelect);
      for (const v of graph.vertices) startSelect.appendChild(Lab.el('option', {value: v, text: v}));
      startSelect.value = graph.vertices.indexOf(previous) >= 0 ? previous : graph.vertices[0];
    }

    function currentFrames() {
      return algorithm() === 'kruskal'
        ? kruskalFrames(graph)
        : primFrames(graph, startSelect.value);
    }

    function render(frame) {
      const isKruskal = frame.kind === 'kruskal';
      const accepted = new Set();
      const currentEndpoints = new Set();
      if (frame.current) {
        currentEndpoints.add(frame.current.from);
        currentEndpoints.add(frame.current.to);
      }
      if (isKruskal) {
        for (const edge of frame.accepted) {
          accepted.add(edge.from);
          accepted.add(edge.to);
        }
      } else {
        for (const v of frame.tree) accepted.add(v);
      }

      const nodes = graph.vertices.map(function (v) {
        let role = 'default';
        if (currentEndpoints.has(v)) role = 'active';
        else if (accepted.has(v)) role = 'success';
        else if (!isKruskal) role = 'inactive';
        return {id: v, label: v, role: role};
      });
      const acceptedKeys = new Set();
      const rejectedKeys = new Set();
      if (isKruskal) {
        for (const edge of frame.accepted) acceptedKeys.add(edgeKey(edge.from, edge.to));
        for (const edge of frame.rejected) rejectedKeys.add(edgeKey(edge.from, edge.to));
      } else {
        for (let i = 1; i < frame.tree.length; i += 1) {
          acceptedKeys.add(edgeKey(frame.parent[frame.tree[i]], frame.tree[i]));
        }
      }
      const currentKey = frame.current ? edgeKey(frame.current.from, frame.current.to) : null;
      const edges = graph.edges.map(function (edge) {
        const key = edgeKey(edge.from, edge.to);
        let role = 'default';
        if (key === currentKey) {
          role = rejectedKeys.has(key) ? 'error' : 'active';
        } else if (acceptedKeys.has(key)) {
          role = 'success';
        } else if (rejectedKeys.has(key)) {
          role = 'error';
        }
        return {from: edge.from, to: edge.to, weight: edge.weight, role: role, directed: false};
      });
      graphView.update({
        nodes: nodes,
        edges: edges,
        directed: false,
        pointers: isKruskal ? [] : [{id: startSelect.value, label: 'start'}],
        caption: isKruskal
          ? 'Green edges are in the forest; red edges were rejected because their endpoints already shared a root.'
          : 'Green edges and vertices are in the Prim tree; dashed vertices are outside it.'
      });

      const roles = {};
      const parentBadges = {};
      const values = [];
      if (isKruskal) {
        graph.vertices.forEach(function (v, i) {
          values.push(graph.vertices[frame.dsuParent[i]]);
          if (frame.dsuParent[i] === i) {
            parentBadges[i] = 'root';
            roles[i] = accepted.has(v) ? 'success' : 'default';
          } else {
            roles[i] = accepted.has(v) ? 'success' : 'default';
          }
          if (currentEndpoints.has(v)) roles[i] = 'active';
        });
        parentView.update({
          values: values,
          roles: roles,
          badges: parentBadges,
          caption: 'parent[] in vertex order ' + graph.vertices.join(', ') + '; a root points to itself.'
        });
        const sizeRoles = {};
        graph.vertices.forEach(function (v, i) {
          if (frame.dsuParent[i] === i) sizeRoles[i] = 'candidate';
        });
        secondView.update({
          values: frame.dsuSize.slice(),
          roles: sizeRoles,
          caption: 'size[] at each index; only a root\'s entry is meaningful. Union by size attaches the smaller root.'
        });
      } else {
        graph.vertices.forEach(function (v, i) {
          const p = frame.parent[v];
          values.push(p === null ? '—' : p);
          if (p === null && v === startSelect.value && accepted.has(v)) values[i] = 'start';
          if (accepted.has(v)) roles[i] = 'success';
          else roles[i] = 'inactive';
          if (currentEndpoints.has(v)) roles[i] = 'active';
          if (v === startSelect.value && accepted.has(v)) parentBadges[i] = 'start';
        });
        parentView.update({
          values: values,
          roles: roles,
          badges: parentBadges,
          caption: 'Prim parent[]: the vertex through which each tree vertex was added; "start" marks the root.'
        });
        secondView.update({
          values: graph.vertices.map(v => formatWeight(frame.best[v])),
          roles: roles,
          caption: 'best[] keys: the cheapest known edge from the tree to each vertex; ∞ means no crossing edge yet.'
        });
      }

      readouts.accepted.set(String(isKruskal ? frame.accepted.length : Math.max(0, frame.tree.length - 1)));
      readouts.total.set(String(frame.total));
      readouts.components.set(isKruskal ? String(frame.components) : String(frame.tree.length));
      statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: currentFrames,
      render: render,
      explain: frame => frame.message,
      autoplayMs: 1100
    });

    function syncStart() {
      startSelect.disabled = algorithm() === 'kruskal';
    }

    graphSelect.addEventListener('change', function () {
      graph = makeGraph(GRAPHS[graphSelect.value]);
      populateStarts();
      syncStart();
      stepper.setFrames(currentFrames);
    });
    algorithmSelect.addEventListener('change', function () {
      syncStart();
      stepper.setFrames(currentFrames);
    });
    startSelect.addEventListener('change', function () {
      stepper.setFrames(currentFrames);
    });

    populateStarts();
    syncStart();
    stepper.setFrames(currentFrames);
  }

  const api = {
    GRAPHS: GRAPHS,
    makeGraph: makeGraph,
    makeDSU: makeDSU,
    find: find,
    union: union,
    groups: groups,
    kruskal: kruskal,
    prim: prim,
    kruskalFrames: kruskalFrames,
    primFrames: primFrames,
    formatWeight: formatWeight
  };

  Lab.lessons.disjointSetMst = api;

  Lab.mount('#disjoint-set-union-and-mst-lab', mountLab);

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
