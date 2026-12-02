/*!
 * Lesson logic — DSA 19: shortest paths.
 *
 * Pure API (Node-safe, no DOM):
 *   GRAPHS -> {positive, negative, negativeCycle}
 *       {label, directed, vertices, edges: [[from, to, weight], ...]}
 *   makeGraph(preset) -> {label, directed, vertices, edges, adj}
 *       adj[u] = [{to, weight}] sorted by `to` for deterministic traces.
 *   dijkstra(graph, source) -> {dist, parent, settled, order, relaxations}
 *       dist[v] is a number or Infinity; settled[v] is a boolean.
 *   bellmanFord(graph, source) -> {dist, parent, rounds, negativeCycle, cycleEdge}
 *       Stops early after a round with no relaxation. `cycleEdge` is [u, v]
 *       for the first edge that still relaxes after V-1 rounds, else null.
 *   floydWarshall(graph) -> {vertices, dist, next, negativeCycle}
 *       dist is a V x V matrix of numbers or Infinity; next[i][j] is the index
 *       of the vertex after i on a shortest i->j path, or null.
 *   reconstructPath(parent, source, target) -> vertex[]
 *       Follows single-source parent pointers; [] when unreachable.
 *   floydPath(result, fromIndex, toIndex) -> vertex[]
 *       Follows the Floyd-Warshall next matrix by vertex index.
 *   buildFrames(graph, algorithm, source) -> frame[]
 *       algorithm: 'dijkstra' | 'bellman-ford' | 'floyd-warshall'.
 *       Every frame is an independent snapshot for Lab.Stepper and carries
 *       {algorithm, dist, parent, settled, current, edge, message, ...}.
 *   formatDistance(value) -> '∞' for Infinity, else String(value)
 *
 * DOM (requires core.js, array-viz.js and tree-viz.js):
 *   Mounts #shortest-paths-lab once: graph/algorithm/source selects,
 *   Lab.GraphView, Lab.ArrayView, Lab.MatrixView (Floyd-Warshall), readouts,
 *   legend and a Lab.Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const INF = Infinity;

  const GRAPHS = {
    positive: {
      label: 'Positive weights',
      directed: true,
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      edges: [
        ['A', 'B', 4],
        ['A', 'C', 2],
        ['C', 'B', 1],
        ['B', 'D', 5],
        ['C', 'D', 8],
        ['D', 'E', 2],
        ['C', 'E', 10],
        ['E', 'F', 3],
        ['D', 'F', 6]
      ]
    },
    negative: {
      label: 'One negative edge',
      directed: true,
      vertices: ['A', 'B', 'C', 'D'],
      edges: [
        ['A', 'C', 2],
        ['A', 'B', 5],
        ['B', 'C', -10],
        ['C', 'D', 2]
      ]
    },
    negativeCycle: {
      label: 'Reachable negative cycle',
      directed: true,
      vertices: ['A', 'B', 'C', 'D'],
      edges: [
        ['A', 'B', 1],
        ['B', 'C', 2],
        ['C', 'B', -4],
        ['C', 'D', 1]
      ]
    }
  };

  function makeGraph(preset) {
    const vertices = preset.vertices.slice();
    const known = new Set(vertices);
    const adj = {};
    for (const v of vertices) adj[v] = [];
    const edges = preset.edges.map(function (edge) {
      const from = edge[0];
      const to = edge[1];
      const weight = Number(edge[2]);
      if (!known.has(from) || !known.has(to)) {
        throw new TypeError('Edge endpoint is not a vertex: ' + from + ' -> ' + to);
      }
      if (!Number.isFinite(weight)) throw new TypeError('Edge weight must be finite');
      adj[from].push({to: to, weight: weight});
      return [from, to, weight];
    });
    for (const v of vertices) adj[v].sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0));
    return {
      label: preset.label || '',
      directed: preset.directed !== false,
      vertices: vertices,
      edges: edges,
      adj: adj
    };
  }

  function copyMap(map) {
    return Object.assign({}, map);
  }

  function copyMatrix(matrix) {
    return matrix.map(row => row.slice());
  }

  function emptyDist(graph) {
    const dist = {};
    for (const v of graph.vertices) dist[v] = INF;
    return dist;
  }

  function emptyParent(graph) {
    const parent = {};
    for (const v of graph.vertices) parent[v] = null;
    return parent;
  }

  /* ---------------------------- binary heap ---------------------------- */

  function heapPush(heap, item) {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].dist <= heap[i].dist) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  }

  function heapPop(heap) {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      while (true) {
        const l = 2 * i + 1;
        const r = l + 1;
        let smallest = i;
        if (l < heap.length && heap[l].dist < heap[smallest].dist) smallest = l;
        if (r < heap.length && heap[r].dist < heap[smallest].dist) smallest = r;
        if (smallest === i) break;
        const tmp = heap[i];
        heap[i] = heap[smallest];
        heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  }

  /* ----------------------------- algorithms ---------------------------- */

  function dijkstra(graph, source) {
    if (!Object.prototype.hasOwnProperty.call(graph.adj, source)) {
      throw new RangeError('Unknown source vertex: ' + source);
    }
    const dist = emptyDist(graph);
    const parent = emptyParent(graph);
    const settled = {};
    for (const v of graph.vertices) settled[v] = false;
    dist[source] = 0;
    const heap = [];
    heapPush(heap, {vertex: source, dist: 0});
    const order = [];
    let relaxations = 0;

    while (heap.length > 0) {
      const item = heapPop(heap);
      const u = item.vertex;
      if (item.dist !== dist[u]) continue;   // stale heap entry
      if (settled[u]) continue;
      settled[u] = true;
      order.push(u);
      for (const edge of graph.adj[u]) {
        if (settled[edge.to]) continue;   // Dijkstra never reopens a settled vertex
        const candidate = dist[u] + edge.weight;
        if (candidate < dist[edge.to]) {
          dist[edge.to] = candidate;
          parent[edge.to] = u;
          relaxations += 1;
          heapPush(heap, {vertex: edge.to, dist: candidate});
        }
      }
    }
    return {
      dist: dist,
      parent: parent,
      settled: settled,
      order: order,
      relaxations: relaxations
    };
  }

  function bellmanFord(graph, source) {
    if (!Object.prototype.hasOwnProperty.call(graph.adj, source)) {
      throw new RangeError('Unknown source vertex: ' + source);
    }
    const dist = emptyDist(graph);
    const parent = emptyParent(graph);
    dist[source] = 0;
    let rounds = 0;
    let changed = true;

    for (let r = 1; r < graph.vertices.length && changed; r += 1) {
      changed = false;
      rounds = r;
      for (const edge of graph.edges) {
        const u = edge[0];
        const v = edge[1];
        const w = edge[2];
        if (dist[u] !== INF && dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w;
          parent[v] = u;
          changed = true;
        }
      }
    }

    let negativeCycle = false;
    let cycleEdge = null;
    for (const edge of graph.edges) {
      const u = edge[0];
      const v = edge[1];
      const w = edge[2];
      if (dist[u] !== INF && dist[u] + w < dist[v]) {
        negativeCycle = true;
        cycleEdge = [u, v];
        break;
      }
    }
    return {
      dist: dist,
      parent: parent,
      rounds: rounds,
      negativeCycle: negativeCycle,
      cycleEdge: cycleEdge
    };
  }

  function floydWarshall(graph) {
    const vertices = graph.vertices.slice();
    const n = vertices.length;
    const at = {};
    vertices.forEach(function (v, i) { at[v] = i; });
    const dist = [];
    const next = [];
    for (let i = 0; i < n; i += 1) {
      dist.push(new Array(n).fill(INF));
      next.push(new Array(n).fill(null));
      dist[i][i] = 0;
    }
    for (const edge of graph.edges) {
      const i = at[edge[0]];
      const j = at[edge[1]];
      const w = edge[2];
      if (w < dist[i][j]) {
        dist[i][j] = w;
        next[i][j] = j;
      }
    }
    for (let k = 0; k < n; k += 1) {
      for (let i = 0; i < n; i += 1) {
        if (dist[i][k] === INF) continue;
        for (let j = 0; j < n; j += 1) {
          if (dist[k][j] === INF) continue;
          const through = dist[i][k] + dist[k][j];
          if (through < dist[i][j]) {
            dist[i][j] = through;
            next[i][j] = next[i][k];
          }
        }
      }
    }
    let negativeCycle = false;
    for (let i = 0; i < n; i += 1) {
      if (dist[i][i] < 0) negativeCycle = true;
    }
    return {vertices: vertices, dist: dist, next: next, negativeCycle: negativeCycle};
  }

  function reconstructPath(parent, source, target) {
    if (source === target) return [source];
    const path = [];
    let current = target;
    let guard = 0;
    while (current !== null && current !== undefined) {
      path.push(current);
      if (current === source) return path.reverse();
      current = parent[current];
      guard += 1;
      if (guard > Object.keys(parent).length + 1) return [];
    }
    return [];
  }

  function floydPath(result, fromIndex, toIndex) {
    const n = result.vertices.length;
    if (fromIndex < 0 || fromIndex >= n || toIndex < 0 || toIndex >= n) return [];
    if (result.dist[fromIndex][toIndex] === INF) return [];
    if (fromIndex === toIndex) return [result.vertices[fromIndex]];
    const path = [result.vertices[fromIndex]];
    let current = fromIndex;
    let guard = 0;
    while (current !== toIndex && guard <= n) {
      const nxt = result.next[current][toIndex];
      if (nxt === null) return [];
      path.push(result.vertices[nxt]);
      current = nxt;
      guard += 1;
    }
    return current === toIndex ? path : [];
  }

  function formatDistance(value) {
    if (value === INF || value === null || value === undefined) return '∞';
    return String(value);
  }

  /* ------------------------------ frames ------------------------------- */

  function baseFrame(algorithm, dist, parent, message, extra) {
    return Object.assign({
      algorithm: algorithm,
      dist: copyMap(dist),
      parent: copyMap(parent),
      settled: [],
      current: null,
      edge: null,
      message: message
    }, extra || {});
  }

  function dijkstraFrames(graph, source) {
    const dist = emptyDist(graph);
    const parent = emptyParent(graph);
    const settled = {};
    for (const v of graph.vertices) settled[v] = false;
    const settledList = [];
    const warnings = graph.edges.some(edge => edge[2] < 0);
    dist[source] = 0;
    const frames = [baseFrame('dijkstra', dist, parent,
      warnings
        ? 'Dijkstra needs w ≥ 0: this graph has a negative edge, so a settled distance can be wrong.'
        : 'Start: dist[' + source + '] = 0; every other distance is ∞.')];
    frames[0].settled = [];
    frames[0].warning = warnings;

    const heap = [];
    heapPush(heap, {vertex: source, dist: 0});
    let relaxations = 0;

    while (heap.length > 0) {
      const item = heapPop(heap);
      const u = item.vertex;
      if (item.dist !== dist[u] || settled[u]) continue;
      settled[u] = true;
      settledList.push(u);
      frames.push(Object.assign(baseFrame('dijkstra', dist, parent,
        'Settle ' + u + ' at distance ' + formatDistance(dist[u]) + '; its label is now final.', {
          current: u,
          settled: settledList.slice(),
          relaxations: relaxations,
          warning: warnings
        })));

      for (const edge of graph.adj[u]) {
        const v = edge.to;
        const candidate = dist[u] + edge.weight;
        const previous = dist[v];
        const locked = settled[v];
        const improved = !locked && candidate < previous;
        if (improved) {
          dist[v] = candidate;
          parent[v] = u;
          relaxations += 1;
          heapPush(heap, {vertex: v, dist: candidate});
        }
        frames.push(Object.assign(baseFrame('dijkstra', dist, parent,
          locked
            ? 'Relax ' + u + ' → ' + v + ': ' + formatDistance(dist[u]) + ' + ' + edge.weight +
              ' = ' + candidate + ' would beat dist[' + v + '] = ' + formatDistance(previous) +
              ', but ' + v + ' is already settled; Dijkstra never reopens it.'
            : improved
              ? 'Relax ' + u + ' → ' + v + ': ' + formatDistance(dist[u]) + ' + ' + edge.weight +
                ' = ' + candidate + ' < ' + formatDistance(previous) +
                '; set dist[' + v + '] = ' + candidate + '.'
              : 'Relax ' + u + ' → ' + v + ': ' + formatDistance(dist[u]) + ' + ' + edge.weight +
                ' = ' + candidate + ' ≥ dist[' + v + '] = ' + formatDistance(previous) + '; keep it.', {
            current: u,
            settled: settledList.slice(),
            edge: [u, v],
            improved: improved,
            skippedSettled: locked,
            relaxations: relaxations,
            warning: warnings
          })));
      }
    }
    frames.push(Object.assign(baseFrame('dijkstra', dist, parent,
      warnings
        ? 'Heap empty. These labels are what Dijkstra returns, but the negative edge violates its precondition.'
        : 'Heap empty: every reachable vertex is settled and the labels are final.', {
          settled: settledList.slice(),
          done: true,
          warning: warnings
        })));
    return frames;
  }

  function bellmanFordFrames(graph, source) {
    const dist = emptyDist(graph);
    const parent = emptyParent(graph);
    dist[source] = 0;
    const frames = [baseFrame('bellman-ford', dist, parent,
      'Start: dist[' + source + '] = 0; every other distance is ∞.')];
    let rounds = 0;
    let changed = true;

    for (let r = 1; r < graph.vertices.length && changed; r += 1) {
      changed = false;
      rounds = r;
      for (const edge of graph.edges) {
        const u = edge[0];
        const v = edge[1];
        const w = edge[2];
        const relaxable = dist[u] !== INF && dist[u] + w < dist[v];
        if (relaxable) {
          dist[v] = dist[u] + w;
          parent[v] = u;
          changed = true;
        }
        frames.push(baseFrame('bellman-ford', dist, parent,
          'Round ' + r + ', edge ' + u + ' → ' + v + ' (w = ' + w + '): ' +
          (relaxable
            ? 'relax to ' + dist[v] + '.'
            : dist[u] === INF
              ? u + ' is unreachable; skip.'
              : dist[u] + ' + ' + w + ' ≥ ' + dist[v] + '; keep it.'), {
          current: u,
          edge: [u, v],
          improved: relaxable,
          round: r,
          rounds: r
        }));
      }
      frames.push(baseFrame('bellman-ford', dist, parent,
        changed
          ? 'Round ' + r + ' changed at least one label; run another round.'
          : 'Round ' + r + ' changed nothing, so all labels are final; stop early.', {
          round: r,
          rounds: r,
          roundSummary: true,
          done: !changed
        }));
    }

    let negativeCycle = false;
    let cycleEdge = null;
    for (const edge of graph.edges) {
      const u = edge[0];
      const v = edge[1];
      const w = edge[2];
      if (dist[u] !== INF && dist[u] + w < dist[v]) {
        negativeCycle = true;
        cycleEdge = [u, v];
        break;
      }
    }
    frames.push(baseFrame('bellman-ford', dist, parent,
      negativeCycle
        ? 'Extra check: edge ' + cycleEdge[0] + ' → ' + cycleEdge[1] +
          ' still relaxes after ' + (graph.vertices.length - 1) +
          ' rounds, so a reachable negative cycle exists and no finite shortest path is defined.'
        : 'Extra check: no edge relaxes after ' + (graph.vertices.length - 1) +
          ' rounds; there is no reachable negative cycle.', {
      negativeCycle: negativeCycle,
      cycleEdge: cycleEdge,
      done: true
    }));
    return frames;
  }

  function floydFrames(graph, source) {
    const result = floydWarshall(graph);
    const index = {};
    result.vertices.forEach(function (v, i) { index[v] = i; });
    const sourceIndex = index[source];
    const rowObject = function (matrix) {
      const obj = {};
      result.vertices.forEach(function (v, i) { obj[v] = matrix[sourceIndex][i]; });
      return obj;
    };
    const initial = baseFrame('floyd-warshall', rowObject(result.dist), emptyParent(graph),
      'Start: the matrix holds direct edge weights; the diagonal is 0.', {
        matrix: copyMatrix(result.dist),
        next: copyMatrix(result.next),
        pivot: null,
        cell: null,
        sourceRow: sourceIndex
      });
    const frames = [initial];

    for (let k = 0; k < result.vertices.length; k += 1) {
      frames.push(baseFrame('floyd-warshall', rowObject(result.dist), emptyParent(graph),
        'Pivot k = ' + result.vertices[k] + ': allow paths whose intermediate vertices come from {' +
        result.vertices.slice(0, k + 1).join(', ') + '}.', {
          matrix: copyMatrix(result.dist),
          next: copyMatrix(result.next),
          pivot: k,
          cell: null,
          sourceRow: sourceIndex
        }));
      for (let i = 0; i < result.vertices.length; i += 1) {
        if (result.dist[i][k] === INF) continue;
        for (let j = 0; j < result.vertices.length; j += 1) {
          if (result.dist[k][j] === INF) continue;
          const through = result.dist[i][k] + result.dist[k][j];
          if (through < result.dist[i][j]) {
            result.dist[i][j] = through;
            result.next[i][j] = result.next[i][k];
            frames.push(baseFrame('floyd-warshall', rowObject(result.dist), emptyParent(graph),
              'Improve ' + result.vertices[i] + ' → ' + result.vertices[j] + ' via ' +
              result.vertices[k] + ': ' + through + ' < previous value; update the cell.', {
                matrix: copyMatrix(result.dist),
                next: copyMatrix(result.next),
                pivot: k,
                cell: {i: i, j: j},
                sourceRow: sourceIndex
              }));
          }
        }
      }
    }
    frames.push(baseFrame('floyd-warshall', rowObject(result.dist), emptyParent(graph),
      result.negativeCycle
        ? 'A diagonal entry is negative, so a negative cycle exists; the matrix no longer represents shortest paths.'
        : 'All pivots processed: every entry is the shortest-path weight, and next[][] reconstructs each path.', {
          matrix: copyMatrix(result.dist),
          next: copyMatrix(result.next),
          pivot: null,
          cell: null,
          negativeCycle: result.negativeCycle,
          done: true,
          sourceRow: sourceIndex
        }));
    return frames;
  }

  function buildFrames(graph, algorithm, source) {
    if (algorithm === 'dijkstra') return dijkstraFrames(graph, source);
    if (algorithm === 'bellman-ford') return bellmanFordFrames(graph, source);
    if (algorithm === 'floyd-warshall') return floydFrames(graph, source);
    throw new TypeError('Unknown shortest-path algorithm: ' + algorithm);
  }

  /* ------------------------------- DOM --------------------------------- */

  function mountLab(root) {
    const graphSelect = root.querySelector('#shortest-paths-graph');
    const algorithmSelect = root.querySelector('#shortest-paths-algorithm');
    const sourceSelect = root.querySelector('#shortest-paths-source');
    const viewHost = root.querySelector('#shortest-paths-view');
    const distHost = root.querySelector('#shortest-paths-dist');
    const matrixHost = root.querySelector('#shortest-paths-matrix');
    const readoutHost = root.querySelector('#shortest-paths-readouts');
    const legendHost = root.querySelector('#shortest-paths-legend');
    const stepsHost = root.querySelector('#shortest-paths-steps');
    const statusEl = root.querySelector('#shortest-paths-status');
    if (!graphSelect || !algorithmSelect || !sourceSelect || !viewHost || !distHost ||
        !matrixHost || !readoutHost || !legendHost || !stepsHost || !statusEl) {
      return;
    }

    const graphView = new Lab.GraphView(viewHost, {
      width: 560,
      height: 340,
      directed: true,
      nodeRadius: 20
    });
    const distView = new Lab.ArrayView(distHost, {showIndices: true});
    const matrixView = new Lab.MatrixView(matrixHost, {cellWidth: 46, cellHeight: 34});

    legendHost.appendChild(Lab.legend([
      {role: 'active', label: 'current vertex or edge', glyph: '●'},
      {role: 'candidate', label: 'reached, not settled', glyph: '◐'},
      {role: 'success', label: 'settled / shortest-path tree', glyph: '✓'},
      {role: 'inactive', label: 'unreachable', glyph: '–'},
      {role: 'error', label: 'negative edge (invalid for Dijkstra)', glyph: '✗'},
      {role: 'default', label: 'neutral edge', glyph: '○'}
    ]));

    const readouts = {
      progress: Lab.readout({label: 'Progress'}),
      reached: Lab.readout({label: 'Reached'}),
      relaxations: Lab.readout({label: 'Rounds / relaxations'}),
      answer: Lab.readout({label: 'Source distance'})
    };
    readoutHost.appendChild(readouts.progress.root);
    readoutHost.appendChild(readouts.reached.root);
    readoutHost.appendChild(readouts.relaxations.root);
    readoutHost.appendChild(readouts.answer.root);

    let graph = makeGraph(GRAPHS[graphSelect.value]);

    function algorithm() {
      return algorithmSelect.value;
    }

    function populateSources() {
      const previous = sourceSelect.value;
      Lab.clear(sourceSelect);
      for (const v of graph.vertices) {
        sourceSelect.appendChild(Lab.el('option', {value: v, text: v}));
      }
      sourceSelect.value = graph.vertices.indexOf(previous) >= 0 ? previous : graph.vertices[0];
    }

    function currentFrames() {
      return buildFrames(graph, algorithm(), sourceSelect.value);
    }

    function isFloyd() {
      return algorithm() === 'floyd-warshall';
    }

    function render(frame) {
      const source = sourceSelect.value;
      const index = {};
      graph.vertices.forEach(function (v, i) { index[v] = i; });
      const sourceIndex = index[source];
      const settled = new Set(frame.settled || []);
      const hasNegative = graph.edges.some(edge => edge[2] < 0);
      const treeEdges = new Set();
      if (!isFloyd()) {
        for (const v of graph.vertices) {
          const p = frame.parent && frame.parent[v];
          if (p) treeEdges.add(p + '>' + v);
        }
      }

      const nodes = graph.vertices.map(function (v) {
        let role = 'default';
        if (frame.current === v) role = 'active';
        else if (settled.has(v)) role = 'success';
        else if (Number.isFinite(frame.dist[v])) role = 'candidate';
        else role = 'inactive';
        return {
          id: v,
          label: v,
          role: role,
          badge: 'd=' + formatDistance(frame.dist[v])
        };
      });
      const edges = graph.edges.map(function (edge) {
        const u = edge[0];
        const v = edge[1];
        const w = edge[2];
        let role = 'default';
        if (frame.edge && frame.edge[0] === u && frame.edge[1] === v) role = 'active';
        else if (treeEdges.has(u + '>' + v)) role = 'success';
        else if (hasNegative && w < 0 && algorithm() === 'dijkstra') role = 'error';
        return {from: u, to: v, weight: w, role: role, directed: true};
      });
      graphView.update({
        nodes: nodes,
        edges: edges,
        directed: true,
        pointers: [{id: source, label: 'source'}],
        caption: isFloyd()
          ? 'Node badges show row ' + source + ' of the all-pairs matrix.'
          : 'Node badges show the current distance label; dashed nodes are still unreachable.'
      });

      const roles = {};
      const badges = {};
      graph.vertices.forEach(function (v, i) {
        if (frame.current === v) {
          roles[i] = 'active';
          badges[i] = 'cur';
        } else if (settled.has(v)) {
          roles[i] = 'success';
          badges[i] = '✓';
        } else if (Number.isFinite(frame.dist[v])) {
          roles[i] = 'candidate';
        } else {
          roles[i] = 'inactive';
        }
      });
      distView.update({
        values: graph.vertices.map(v => formatDistance(frame.dist[v])),
        roles: roles,
        badges: badges,
        pointers: [{index: sourceIndex, label: 'source', role: 'active', side: 'top'}],
        caption: 'dist[] in vertex order ' + graph.vertices.join(', ') +
          '. The source is ' + source + '.'
      });

      matrixHost.hidden = !isFloyd();
      if (isFloyd() && frame.matrix) {
        const cellRoles = {};
        if (frame.pivot !== null && frame.pivot !== undefined) {
          for (let j = 0; j < graph.vertices.length; j += 1) {
            cellRoles[frame.pivot + ',' + j] = 'candidate';
            cellRoles[j + ',' + frame.pivot] = 'candidate';
          }
        }
        if (frame.cell) cellRoles[frame.cell.i + ',' + frame.cell.j] = 'active';
        matrixView.update({
          cells: frame.matrix.map(row => row.map(formatDistance)),
          roles: cellRoles,
          rowLabels: graph.vertices,
          colLabels: graph.vertices,
          caption: 'All-pairs weights. Shaded row and column k are the current pivot; the outlined cell was just improved.'
        });
      }

      const reached = graph.vertices.filter(v => Number.isFinite(frame.dist[v])).length;
      let progress;
      if (isFloyd()) {
        progress = frame.pivot === null || frame.pivot === undefined
          ? '0 / ' + graph.vertices.length + ' pivots'
          : (frame.pivot + 1) + ' / ' + graph.vertices.length + ' pivots';
      } else if (algorithm() === 'bellman-ford') {
        progress = (frame.rounds || 0) + ' / ' + (graph.vertices.length - 1) + ' rounds';
      } else {
        progress = (frame.settled || []).length + ' / ' + graph.vertices.length + ' settled';
      }
      readouts.progress.set(progress);
      readouts.reached.set(String(reached));
      readouts.relaxations.set(algorithm() === 'bellman-ford'
        ? String(frame.rounds || 0)
        : String(frame.relaxations || 0));
      readouts.answer.set(formatDistance(frame.dist[source]));
      statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: currentFrames,
      render: render,
      explain: frame => frame.message,
      autoplayMs: 1000
    });

    graphSelect.addEventListener('change', function () {
      graph = makeGraph(GRAPHS[graphSelect.value]);
      populateSources();
      stepper.setFrames(currentFrames);
    });
    algorithmSelect.addEventListener('change', function () {
      stepper.setFrames(currentFrames);
    });
    sourceSelect.addEventListener('change', function () {
      stepper.setFrames(currentFrames);
    });

    populateSources();
    matrixHost.hidden = !isFloyd();
    stepper.setFrames(currentFrames);
  }

  const api = {
    GRAPHS: GRAPHS,
    makeGraph: makeGraph,
    dijkstra: dijkstra,
    bellmanFord: bellmanFord,
    floydWarshall: floydWarshall,
    reconstructPath: reconstructPath,
    floydPath: floydPath,
    formatDistance: formatDistance,
    buildFrames: buildFrames
  };

  Lab.lessons.shortestPaths = api;

  Lab.mount('#shortest-paths-lab', mountLab);

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
