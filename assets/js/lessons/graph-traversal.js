/*!
 * Lesson logic — DSA 17: graph traversal.
 *
 * Pure API (Node-safe, no DOM):
 *   GRAPHS -> {components, oddCycle}, each {label, vertices, edges}
 *       The running graph uses A–H; edges are undirected [u, v] pairs.
 *   makeGraph(vertices, edges) -> {vertices, adj}
 *       Undirected adjacency list. Vertices are unique non-empty strings;
 *       `adj[v]` is sorted, so traversal orders are deterministic.
 *   adjacencyMatrix(graph) -> {vertices, matrix}
 *       matrix[i][j] is 1 when vertices[i] and vertices[j] share an edge.
 *   bfs(graph, start) -> {order, dist, parent}
 *       Queue traversal; dist is the unweighted distance from start.
 *   dfs(graph, start) -> {order, parent}
 *       Iterative depth-first preorder; `order` is the discovery order.
 *   components(graph) -> {count, id, groups}
 *       id[v] is the component number; groups are sorted vertex lists.
 *   bipartite(graph) -> {ok, color, conflict}
 *       BFS two-colouring; conflict is [u, v] for the first bad edge.
 *   shortestPath(graph, start, goal) -> {distance, path}
 *       BFS parent tree; distance is -1 and path [] when unreachable.
 *   bfsFrames(graph, start) -> frame[]
 *   dfsFrames(graph, start) -> frame[]
 *       frame = {phase, current, frontier, visited, dist?, parent, message}
 *       phase: 'start' | 'visit' | 'done' for BFS; 'start' | 'visit' | 'done'
 *       for DFS. BFS `visited` is the pop order; `frontier` is the queue in
 *       front-to-back order. DFS `frontier` is the current recursion path
 *       (bottom to top). Every snapshot is an independent copy.
 *
 * DOM (requires core.js and tree-viz.js):
 *   Mounts #graph-traversal-lab once: preset/mode/start selects, Lab.GraphView,
 *   Lab.QueueStackView, readouts, legend and a Lab.Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const has = function (obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  };

  function copyObject(obj) {
    return Object.assign({}, obj);
  }

  const GRAPHS = {
    components: {
      label: 'Two components',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D'],
        ['D', 'E'], ['F', 'G'], ['G', 'H']
      ]
    },
    oddCycle: {
      label: 'Odd cycle with a tail',
      vertices: ['A', 'B', 'C', 'D', 'E'],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'A'], ['C', 'D'], ['D', 'E']
      ]
    }
  };

  function makeGraph(vertices, edges) {
    if (!Array.isArray(vertices)) throw new TypeError('vertices must be an array');
    if (!Array.isArray(edges)) throw new TypeError('edges must be an array');
    const seen = new Set();
    for (const vertex of vertices) {
      if (typeof vertex !== 'string' || vertex.length === 0) {
        throw new TypeError('each vertex must be a non-empty string');
      }
      if (seen.has(vertex)) throw new RangeError('duplicate vertex: ' + vertex);
      seen.add(vertex);
    }
    const adj = {};
    for (const vertex of vertices) adj[vertex] = [];
    for (const edge of edges) {
      if (!Array.isArray(edge) || edge.length !== 2) {
        throw new TypeError('each edge must be a [from, to] pair');
      }
      const u = edge[0];
      const v = edge[1];
      if (!seen.has(u) || !seen.has(v)) {
        throw new RangeError('edge endpoint is not a vertex: ' + u + '–' + v);
      }
      adj[u].push(v);
      if (v !== u) adj[v].push(u);
    }
    const ordered = vertices.slice().sort();
    for (const vertex of ordered) adj[vertex].sort();
    return {vertices: ordered, adj: adj};
  }

  function checkGraph(graph) {
    if (!graph || !Array.isArray(graph.vertices) || !graph.adj ||
        typeof graph.adj !== 'object') {
      throw new TypeError('graph must be {vertices, adj}');
    }
    return graph;
  }

  function checkStart(graph, start) {
    if (!has(graph.adj, start)) {
      throw new RangeError('start vertex is not in the graph: ' + start);
    }
  }

  function adjacencyMatrix(graph) {
    checkGraph(graph);
    const n = graph.vertices.length;
    const matrix = [];
    for (let i = 0; i < n; i += 1) matrix.push(new Array(n).fill(0));
    const index = new Map();
    graph.vertices.forEach(function (vertex, i) { index.set(vertex, i); });
    for (let i = 0; i < n; i += 1) {
      const u = graph.vertices[i];
      for (const v of graph.adj[u]) matrix[i][index.get(v)] = 1;
    }
    return {vertices: graph.vertices.slice(), matrix: matrix};
  }

  function bfs(graph, start) {
    checkGraph(graph);
    checkStart(graph, start);
    const dist = {};
    const parent = {};
    dist[start] = 0;
    parent[start] = null;
    const queue = [start];
    const order = [];
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      order.push(u);
      for (const v of graph.adj[u]) {
        if (has(dist, v)) continue;
        dist[v] = dist[u] + 1;
        parent[v] = u;
        queue.push(v);
      }
    }
    return {order: order, dist: dist, parent: parent};
  }

  function dfs(graph, start) {
    checkGraph(graph);
    checkStart(graph, start);
    const seen = new Set([start]);
    const parent = {};
    parent[start] = null;
    const order = [start];
    const stack = [{u: start, next: 0}];
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.next >= graph.adj[top.u].length) {
        stack.pop();
        continue;
      }
      const v = graph.adj[top.u][top.next];
      top.next += 1;
      if (seen.has(v)) continue;
      seen.add(v);
      parent[v] = top.u;
      order.push(v);
      stack.push({u: v, next: 0});
    }
    return {order: order, parent: parent};
  }

  function components(graph) {
    checkGraph(graph);
    const id = {};
    const groups = [];
    const seen = new Set();
    for (const root of graph.vertices) {
      if (seen.has(root)) continue;
      const group = [];
      const stack = [root];
      seen.add(root);
      id[root] = groups.length;
      while (stack.length) {
        const u = stack.pop();
        group.push(u);
        for (const v of graph.adj[u]) {
          if (seen.has(v)) continue;
          seen.add(v);
          id[v] = groups.length;
          stack.push(v);
        }
      }
      group.sort();
      groups.push(group);
    }
    return {count: groups.length, id: id, groups: groups};
  }

  function bipartite(graph) {
    checkGraph(graph);
    const color = {};
    for (const root of graph.vertices) {
      if (has(color, root)) continue;
      color[root] = 0;
      const queue = [root];
      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head];
        for (const v of graph.adj[u]) {
          if (!has(color, v)) {
            color[v] = 1 - color[u];
            queue.push(v);
          } else if (color[v] === color[u]) {
            return {ok: false, color: copyObject(color), conflict: [u, v]};
          }
        }
      }
    }
    return {ok: true, color: color, conflict: null};
  }

  function shortestPath(graph, start, goal) {
    checkGraph(graph);
    checkStart(graph, start);
    if (!has(graph.adj, goal)) {
      throw new RangeError('goal vertex is not in the graph: ' + goal);
    }
    const result = bfs(graph, start);
    if (!has(result.dist, goal)) return {distance: -1, path: []};
    const path = [];
    let current = goal;
    while (current !== null) {
      path.push(current);
      current = result.parent[current];
    }
    path.reverse();
    return {distance: result.dist[goal], path: path};
  }

  function bfsFrames(graph, start) {
    checkGraph(graph);
    checkStart(graph, start);
    const dist = {};
    const parent = {};
    dist[start] = 0;
    parent[start] = null;
    const queue = [start];
    let head = 0;
    const order = [];
    const frames = [{
      phase: 'start',
      current: null,
      frontier: queue.slice(head),
      visited: [],
      dist: copyObject(dist),
      parent: copyObject(parent),
      discovered: [],
      message: 'Start at ' + start + ': set d(' + start + ') = 0 and enqueue it.'
    }];
    while (head < queue.length) {
      const u = queue[head];
      head += 1;
      order.push(u);
      const discovered = [];
      for (const v of graph.adj[u]) {
        if (has(dist, v)) continue;
        dist[v] = dist[u] + 1;
        parent[v] = u;
        queue.push(v);
        discovered.push(v);
      }
      let message = 'Pop ' + u + ' (d = ' + dist[u] + '). ';
      if (discovered.length) {
        message += 'Enqueue ' + discovered.map(function (v) {
          return v + ' (d = ' + dist[v] + ')';
        }).join(', ') + '.';
      } else {
        message += 'Every neighbour is already discovered.';
      }
      frames.push({
        phase: 'visit',
        current: u,
        frontier: queue.slice(head),
        visited: order.slice(),
        dist: copyObject(dist),
        parent: copyObject(parent),
        discovered: discovered,
        message: message
      });
    }
    frames.push({
      phase: 'done',
      current: null,
      frontier: [],
      visited: order.slice(),
      dist: copyObject(dist),
      parent: copyObject(parent),
      discovered: [],
      message: 'BFS finished in discovery order ' + order.join(', ') +
        '. Queue order guarantees nondecreasing distance.'
    });
    return frames;
  }

  function dfsFrames(graph, start) {
    checkGraph(graph);
    checkStart(graph, start);
    const seen = new Set([start]);
    const parent = {};
    parent[start] = null;
    const order = [start];
    const stack = [{u: start, next: 0}];
    const frames = [{
      phase: 'start',
      current: start,
      frontier: [start],
      visited: order.slice(),
      parent: copyObject(parent),
      discovered: [start],
      message: 'Start at ' + start + ': mark it visited and push it. ' +
        'The stack is the current path.'
    }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.next >= graph.adj[top.u].length) {
        stack.pop();
        continue;
      }
      const v = graph.adj[top.u][top.next];
      top.next += 1;
      if (seen.has(v)) continue;
      seen.add(v);
      parent[v] = top.u;
      order.push(v);
      stack.push({u: v, next: 0});
      frames.push({
        phase: 'visit',
        current: v,
        frontier: stack.map(function (entry) { return entry.u; }),
        visited: order.slice(),
        parent: copyObject(parent),
        discovered: [v],
        message: 'From ' + top.u + ' take the edge ' + top.u + '–' + v +
          '; ' + v + ' is unvisited, so push it. Stack: ' +
          stack.map(function (entry) { return entry.u; }).join(' → ') + '.'
      });
    }
    frames.push({
      phase: 'done',
      current: null,
      frontier: [],
      visited: order.slice(),
      parent: copyObject(parent),
      discovered: [],
      message: 'DFS finished. Discovery order: ' + order.join(', ') +
        '. A vertex is marked visited only when it is entered, not when it is pushed.'
    });
    return frames;
  }

  Lab.lessons.graphTraversal = {
    GRAPHS: GRAPHS,
    makeGraph: makeGraph,
    adjacencyMatrix: adjacencyMatrix,
    bfs: bfs,
    dfs: dfs,
    components: components,
    bipartite: bipartite,
    shortestPath: shortestPath,
    bfsFrames: bfsFrames,
    dfsFrames: dfsFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountGraphLab(host) {
    const presetSelect = host.querySelector('#graph-traversal-preset');
    const modeSelect = host.querySelector('#graph-traversal-mode');
    const startSelect = host.querySelector('#graph-traversal-start');
    const viewHost = host.querySelector('#graph-traversal-view');
    const frontierHost = host.querySelector('#graph-traversal-frontier');
    const readoutHost = host.querySelector('#graph-traversal-readouts');
    const stepsHost = host.querySelector('#graph-traversal-steps');
    const legendHost = host.querySelector('#graph-traversal-legend');
    const statusEl = host.querySelector('#graph-traversal-status');
    const resetButton = host.querySelector('#graph-traversal-reset');
    if (!presetSelect || !modeSelect || !startSelect || !viewHost ||
        !frontierHost || !readoutHost || !stepsHost) return;

    const graphView = new Lab.GraphView(viewHost, {
      width: 560, height: 340, directed: false
    });

    let frontierKind = null;
    let frontierView = null;

    function ensureFrontier(kind) {
      if (frontierKind === kind && frontierView) return;
      if (frontierView) {
        frontierView.destroy();
        frontierView = null;
      }
      frontierKind = kind;
      frontierView = new Lab.QueueStackView(frontierHost, {
        kind: kind,
        label: kind === 'queue' ? 'Queue: front on the left' : 'Stack: top on the right'
      });
    }

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'current vertex or next to pop', glyph: '●'},
        {role: 'candidate', label: 'in the frontier (queue or stack)', glyph: '○'},
        {role: 'success', label: 'processed vertex or traversal edge', glyph: '✓'},
        {role: 'inactive', label: 'not discovered yet', glyph: '–'},
        {role: 'default', label: 'untraversed edge', glyph: '·'}
      ]));
    }

    let graph = null;
    let graphEdges = [];
    let info = null;
    let mode = 'bfs';
    let start = 'A';

    function edgeKey(a, b) {
      return a < b ? a + '–' + b : b + '–' + a;
    }

    function paint(frame) {
      if (!graph || !frame) return;
      const visited = new Set(frame.visited);
      const frontier = new Set(frame.frontier);
      const tree = new Set();
      for (const vertex of Object.keys(frame.parent)) {
        const parent = frame.parent[vertex];
        if (parent) tree.add(edgeKey(parent, vertex));
      }

      const nodes = graph.vertices.map(function (vertex) {
        let role = 'inactive';
        if (vertex === frame.current) role = 'active';
        else if (frontier.has(vertex)) role = 'candidate';
        else if (visited.has(vertex)) role = 'success';
        let badge;
        if (mode === 'bfs' && has(frame.dist, vertex)) {
          badge = 'd=' + frame.dist[vertex];
        } else if (mode === 'dfs') {
          const index = frame.visited.indexOf(vertex);
          if (index >= 0) badge = '#' + (index + 1);
        }
        return {id: vertex, label: vertex, role: role, badge: badge};
      });

      const edges = [];
      for (const edge of graphEdges) {
        edges.push({
          from: edge[0],
          to: edge[1],
          role: tree.has(edgeKey(edge[0], edge[1])) ? 'success' : 'default'
        });
      }

      ensureFrontier(mode === 'bfs' ? 'queue' : 'stack');
      graphView.update({
        nodes: nodes,
        edges: edges,
        directed: false,
        caption: mode === 'bfs'
          ? 'BFS from ' + start + '. Solid green edges are tree edges; the queue orders the frontier.'
          : 'DFS from ' + start + '. Solid green edges are tree edges; the stack is the current path.'
      });

      const frontierRoles = {};
      frame.frontier.forEach(function (_, index) {
        const next = mode === 'bfs' ? index === 0 : index === frame.frontier.length - 1;
        frontierRoles[index] = next ? 'active' : 'candidate';
      });
      frontierView.update({
        items: frame.frontier,
        roles: frontierRoles,
        caption: mode === 'bfs'
          ? 'Vertices leave the front; newly discovered vertices join the back.'
          : 'The last item is the vertex currently being explored.'
      });

      if (readoutHost) {
        Lab.clear(readoutHost);
        readoutHost.append(Lab.readout({
          label: mode === 'bfs' ? 'processed' : 'visited',
          value: frame.visited.length + ' / ' + graph.vertices.length
        }).root);
        readoutHost.append(Lab.readout({
          label: mode === 'bfs' ? 'queue size' : 'stack depth',
          value: String(frame.frontier.length),
          tone: frame.frontier.length ? 'candidate' : 'default'
        }).root);
        readoutHost.append(Lab.readout({
          label: 'components', value: String(info.components.count)
        }).root);
        readoutHost.append(Lab.readout({
          label: 'bipartite',
          value: info.bipartite.ok ? 'yes' : 'no',
          tone: info.bipartite.ok ? 'success' : 'error'
        }).root);
        if (mode === 'bfs' && frame.current) {
          readoutHost.append(Lab.readout({
            label: 'd(' + frame.current + ')',
            value: String(frame.dist[frame.current]),
            tone: 'active'
          }).root);
        }
      }

      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint,
      explain: function () { return ''; }
    });

    function rebuild(resetStart) {
      const key = has(GRAPHS, presetSelect.value) ? presetSelect.value : 'components';
      const spec = GRAPHS[key];
      graph = makeGraph(spec.vertices, spec.edges);
      graphEdges = spec.edges;
      info = {
        components: components(graph),
        bipartite: bipartite(graph)
      };
      mode = modeSelect.value === 'dfs' ? 'dfs' : 'bfs';
      const previous = resetStart ? null : startSelect.value;
      Lab.clear(startSelect);
      for (const vertex of graph.vertices) {
        startSelect.appendChild(Lab.el('option', {value: vertex, text: vertex}));
      }
      start = previous && graph.vertices.indexOf(previous) >= 0 ? previous : graph.vertices[0];
      startSelect.value = start;
      stepper.setFrames(mode === 'bfs' ? bfsFrames(graph, start) : dfsFrames(graph, start));
    }

    presetSelect.addEventListener('change', function () { rebuild(false); });
    modeSelect.addEventListener('change', function () { rebuild(false); });
    startSelect.addEventListener('change', function () { rebuild(false); });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        presetSelect.value = 'components';
        modeSelect.value = 'bfs';
        rebuild(true);
      });
    }

    rebuild(true);
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('graph-traversal-lab', mountGraphLab);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      const host = document.getElementById('graph-traversal-lab');
      if (host) mountGraphLab(host);
    }, {once: true});
  } else {
    const host = document.getElementById('graph-traversal-lab');
    if (host) mountGraphLab(host);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
