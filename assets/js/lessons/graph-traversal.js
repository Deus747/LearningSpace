/*!
 * Lesson L03 — Graphs, BFS and DFS.
 *
 * Pure logic (frames, traversals, summaries) lives on
 * `Lab.lessons.graphTraversal` and is unit-tested in Node. DOM wiring is below
 * the Node guard and only runs in the browser.
 *
 * API
 * ---
 * Graph input (plain data):
 *   { nodes: ['A', 'B', ...],
 *     edges: [['A', 'B'], ...]            // or [{from, to}, ...]
 *     directed: false,
 *     positions: {A: {x, y}, ...} }       // optional fixed layout
 *
 * normaliseGraph(graph) -> {nodes, edges:[{from,to}], directed, adj, positions}
 *   nodes and every adjacency list are sorted lexicographically; parallel edges
 *   are removed; self-loops are kept once. Deterministic input handling.
 *
 * graphEdgeKey(graph, from, to) -> string
 *   Canonical key: "u>v" for directed graphs, "u|v" (sorted) otherwise.
 *
 * bfsFrames(graph, start, options?) -> Frame[]
 *   options = {target?: vertex}
 *   Each frame:
 *     {kind:'bfs', current, examined:{from,to}|null, queue:[...],
 *      dist:{v:number}, parent:{v:parent}, order:[discovery order],
 *      treeEdges:[canonical keys], path:[vertices], found, done, target,
 *      start, message}
 *   Vertices are discovered (and marked) when enqueued. If `target` is given,
 *   the trace stops when the target is first discovered and `path` is a
 *   shortest path. The last frame always has done=true.
 *
 * dfsFrames(graph, start) -> Frame[]
 *   Recursive DFS order simulated with an explicit stack. Frames carry
 *     current, examined:{from,to,type:'T'|'B'|'F'|'C'}, stack:[bottom..top],
 *     order, finishOrder, d:{}, f:{}, parent, treeEdges, edgeTypes,
 *     message, done.
 *   Undirected edges are classified once (tree or back), so the reverse
 *   direction of a tree edge does not create a spurious back edge.
 *
 * dfsForest(graph) -> {order, finishOrder, d, f, parent, treeEdges,
 *                      edgeTypes, hasCycle, backEdge}
 *   Visits every component from the lexicographically smallest unvisited
 *   vertex; used for cycle detection and reverse-finish topological order.
 *
 * topologicalOrderDFS(graph) -> string[] | null
 *   Reverse finishing order of a DAG; null if the graph is directed and has a
 *   cycle (or the input is undirected).
 *
 * kahnFrames(graph) -> Frame[]
 *   Kahn's algorithm on a directed graph. Frames carry indegree, queue,
 *   output, current, removedEdges (cumulative canonical keys), remaining,
 *   done, ok ('true'|'false'|null), cycle, message. FIFO queue, adjacency
 *   lists sorted: deterministic, O(V+E) plus trace snapshots.
 *
 * connectedComponents(graph) -> string[][]
 *   Weak components (directed edges are treated as undirected for this
 *   grouping), each component in BFS discovery order, components ordered by
 *   their smallest vertex.
 *
 * bipartiteCheck(graph) -> {bipartite, colors, conflict, components}
 *   2-colouring by BFS over weak adjacency. `conflict` is the first edge whose
 *   endpoints receive the same colour, or null. Self-loops fail.
 *
 * gridBfs(grid, start) -> {dist, parent, order, reachable}
 *   grid: array of rows; 0/undefined open, 1/true/'#'/'X' wall.
 *   start: [row, col]. Keys are "r,c"; neighbours explored up,right,down,left.
 *
 * gridBfsFrames(grid, start, goal) -> Frame[]
 *   Frames carry rows, cols, dist, frontier (queue of keys), current (key),
 *   path ([[r,c],...]), found, done, error, start, goal, message. Stops when
 *   the goal is discovered. Start == goal is a length-0 path; a wall on the
 *   start or goal yields a single error frame; an unreachable goal produces a
 *   final done frame with found=false.
 *
 * reconstructPath(parent, start, goal) -> string[]
 *   Follows parent pointers; [] if the goal is not in the parent map.
 *
 * graphPresets() / graphPreset(id)
 *   The four lab presets: example 7-node undirected, directed with a cycle,
 *   disconnected, tree. `graphPreset` returns a fresh copy.
 *
 * mazePresets() / mazePreset(id)
 *   The three 6x6 lab mazes (open, walled with a gap, unreachable).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const GRID_STEPS = [[-1, 0], [0, 1], [1, 0], [0, -1]];

  function cmp(a, b) {
    const x = String(a);
    const y = String(b);
    return x < y ? -1 : x > y ? 1 : 0;
  }

  function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function clonePlain(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function uniqueSorted(list) {
    const seen = new Set();
    for (const item of list) seen.add(String(item));
    return Array.from(seen).sort(cmp);
  }

  function edgeEnds(edge) {
    if (Array.isArray(edge)) return [edge[0], edge[1]];
    if (edge && typeof edge === 'object') {
      if (edge.from !== undefined && edge.to !== undefined) return [edge.from, edge.to];
      if (edge.u !== undefined && edge.v !== undefined) return [edge.u, edge.v];
    }
    return [undefined, undefined];
  }

  function graphEdgeKey(graph, from, to) {
    const a = String(from);
    const b = String(to);
    if (graph && graph.directed) return a + '>' + b;
    return a <= b ? a + '|' + b : b + '|' + a;
  }

  function normaliseGraph(graph) {
    const spec = graph || {};
    const nodes = uniqueSorted(Array.isArray(spec.nodes) ? spec.nodes : []);
    const nodeSet = new Set(nodes);
    const directed = !!spec.directed;
    const adj = {};
    for (const node of nodes) adj[node] = [];
    const seen = new Set();
    const edges = [];
    const rawEdges = Array.isArray(spec.edges) ? spec.edges : [];

    for (const raw of rawEdges) {
      let from;
      let to;
      const ends = edgeEnds(raw);
      from = ends[0] === undefined || ends[0] === null ? undefined : String(ends[0]);
      to = ends[1] === undefined || ends[1] === null ? undefined : String(ends[1]);
      if (from === undefined || to === undefined || !nodeSet.has(from) || !nodeSet.has(to)) continue;
      if (!directed && from > to) {
        const swap = from;
        from = to;
        to = swap;
      }
      const key = directed ? from + '>' + to : from + '|' + to;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({from: from, to: to});
      adj[from].push(to);
      if (!directed && from !== to) adj[to].push(from);
    }

    for (const node of nodes) adj[node] = uniqueSorted(adj[node]);
    edges.sort(function (a, b) {
      const first = cmp(a.from, b.from);
      return first !== 0 ? first : cmp(a.to, b.to);
    });

    const positions = {};
    const rawPositions = spec.positions && typeof spec.positions === 'object' ? spec.positions : {};
    for (const id of Object.keys(rawPositions)) {
      const point = rawPositions[id];
      if (!point) continue;
      const x = Number(point.x);
      const y = Number(point.y);
      if (Number.isFinite(x) && Number.isFinite(y)) positions[String(id)] = {x: x, y: y};
    }

    return {
      nodes: nodes,
      edges: edges,
      directed: directed,
      adj: adj,
      positions: positions
    };
  }

  function reconstructPath(parent, start, goal) {
    const from = String(start);
    const to = String(goal);
    if (from === to) return [from];
    if (!hasOwn(parent, to)) return [];
    const reversed = [];
    let current = to;
    let guard = 0;
    while (current !== null && current !== undefined) {
      reversed.push(String(current));
      if (String(current) === from) return reversed.reverse();
      current = parent[current];
      guard += 1;
      if (guard > 100000) break;
    }
    return [];
  }

  function errorFrame(kind, message) {
    return {
      kind: kind,
      current: null,
      examined: null,
      queue: [],
      stack: [],
      dist: {},
      parent: {},
      order: [],
      finishOrder: [],
      d: {},
      f: {},
      treeEdges: [],
      edgeTypes: [],
      path: [],
      found: false,
      done: true,
      error: true,
      target: null,
      start: null,
      message: message
    };
  }

  /* ------------------------------------------------------------------ *
   * BFS
   * ------------------------------------------------------------------ */

  function bfsSnapshot(state, current, examined, message, extra) {
    const flags = extra || {};
    return {
      kind: 'bfs',
      current: current === undefined ? null : current,
      examined: examined ? {from: String(examined.from), to: String(examined.to)} : null,
      queue: state.queue.slice(),
      dist: Object.assign({}, state.dist),
      parent: Object.assign({}, state.parent),
      order: state.order.slice(),
      treeEdges: state.treeEdges.slice(),
      path: flags.path ? flags.path.slice() : [],
      found: !!flags.found,
      done: !!flags.done,
      error: false,
      target: state.target,
      start: state.start,
      message: message
    };
  }

  function bfsFrames(graph, start, options) {
    const g = normaliseGraph(graph);
    const opts = options || {};
    if (!g.nodes.length) return [errorFrame('bfs', 'Cannot run BFS on an empty graph.')];
    const startId = start === undefined || start === null ? null : String(start);
    if (startId === null || !hasOwn(g.adj, startId)) {
      return [errorFrame('bfs', 'Start vertex ' + (startId === null ? '(none)' : startId) + ' is not in the graph.')];
    }
    const target = opts.target === undefined || opts.target === null || opts.target === ''
      ? null
      : String(opts.target);
    if (target !== null && !hasOwn(g.adj, target)) {
      return [errorFrame('bfs', 'Target vertex ' + target + ' is not in the graph.')];
    }

    const state = {
      queue: [startId],
      dist: {},
      parent: {},
      order: [startId],
      treeEdges: [],
      target: target,
      start: startId
    };
    state.dist[startId] = 0;
    state.parent[startId] = null;

    if (target === startId) {
      return [bfsSnapshot(state, null, null,
        'Start equals target: ' + startId + ' is reached with distance 0.', {
          found: true, done: true, path: [startId]
        })];
    }

    const frames = [];
    frames.push(bfsSnapshot(state, null, null,
      'Start BFS at ' + startId + ': set dist[' + startId + '] = 0 and enqueue it. The queue is the frontier.',
      {}));

    while (state.queue.length) {
      const u = state.queue.shift();
      const neighbours = g.adj[u].slice();
      const neighbourText = neighbours.length ? neighbours.join(', ') : 'none';
      frames.push(bfsSnapshot(state, u, null,
        'Dequeue ' + u + ' at distance ' + state.dist[u] + '. Examine its neighbours in sorted order: '
        + neighbourText + '.',
        {}));

      for (const v of neighbours) {
        const examined = {from: u, to: v};
        const label = g.directed ? u + '→' + v : u + '–' + v;
        if (!hasOwn(state.dist, v)) {
          state.dist[v] = state.dist[u] + 1;
          state.parent[v] = u;
          state.order.push(v);
          state.treeEdges.push(graphEdgeKey(g, u, v));
          state.queue.push(v);
          if (target !== null && v === target) {
            const path = reconstructPath(state.parent, startId, v);
            return frames.concat([bfsSnapshot(state, u, examined,
              'Examine ' + label + ': ' + v + ' is undiscovered. Set parent[' + v + '] = ' + u
              + ' and dist[' + v + '] = ' + state.dist[v] + '; enqueue ' + v
              + '. Target found: shortest path ' + path.join(' → ') + ' ('
              + (path.length - 1) + ' edges).',
              {found: true, done: true, path: path})]);
          }
          frames.push(bfsSnapshot(state, u, examined,
            'Examine ' + label + ': ' + v + ' is undiscovered. Set parent[' + v + '] = ' + u
            + ' and dist[' + v + '] = ' + state.dist[v] + '; enqueue ' + v + '.',
            {}));
        } else {
          frames.push(bfsSnapshot(state, u, examined,
            'Examine ' + label + ': ' + v + ' is already discovered at distance ' + state.dist[v]
            + '; do not enqueue it again.',
            {}));
        }
      }
    }

    if (target !== null) {
      frames.push(bfsSnapshot(state, null, null,
        'Queue empty. Target ' + target + ' is unreachable from ' + startId
        + '; its distance is infinite.', {done: true, path: []}));
      return frames;
    }

    const last = frames[frames.length - 1];
    last.done = true;
    const summary = g.nodes.map(function (node) {
      return node + '=' + (hasOwn(state.dist, node) ? state.dist[node] : '∞');
    }).join(', ');
    last.message = last.message + ' Queue empty: BFS complete. Distances: ' + summary + '.';
    return frames;
  }

  function bfsSummary(graph, start) {
    const frames = bfsFrames(graph, start);
    const last = frames[frames.length - 1];
    return {
      dist: last.dist || {},
      parent: last.parent || {},
      order: last.order || [],
      treeEdges: last.treeEdges || []
    };
  }

  /* ------------------------------------------------------------------ *
   * DFS
   * ------------------------------------------------------------------ */

  function dfsMessage(g, u, v, code, times) {
    const label = g.directed ? u + '→' + v : u + '–' + v;
    if (code === 'T') {
      return 'Examine ' + label + ': ' + v + ' is white. Tree edge: discover ' + v
        + ' at time ' + times.dv + ' and push it on the stack.';
    }
    if (code === 'B') {
      return 'Examine ' + label + ': ' + v + ' is grey, so it is still on the stack. Back edge: '
        + label + ' closes a cycle.';
    }
    if (code === 'F') {
      return 'Examine ' + label + ': ' + v + ' is black and d[' + u + ']=' + times.du
        + ' < d[' + v + ']=' + times.dv + '. Forward edge: an ancestor points to a finished descendant.';
    }
    return 'Examine ' + label + ': ' + v + ' is black and d[' + u + ']=' + times.du
      + ' > d[' + v + ']=' + times.dv + '. Cross edge: it points to a finished vertex in another subtree.';
  }

  function runDfs(g, roots, collectFrames) {
    const colour = {};
    const d = {};
    const f = {};
    const parent = {};
    const order = [];
    const finishOrder = [];
    const treeEdges = [];
    const edgeTypes = [];
    const frames = [];
    const stack = [];
    const classified = new Set();
    let time = 0;
    let backEdge = null;

    function snapshot(current, examined, message) {
      if (!collectFrames) return null;
      return {
        kind: 'dfs',
        current: current,
        examined: examined ? {from: String(examined.from), to: String(examined.to), type: examined.type} : null,
        stack: stack.map(function (item) { return item.v; }),
        order: order.slice(),
        finishOrder: finishOrder.slice(),
        d: Object.assign({}, d),
        f: Object.assign({}, f),
        parent: Object.assign({}, parent),
        treeEdges: treeEdges.slice(),
        edgeTypes: edgeTypes.map(function (edge) { return Object.assign({}, edge); }),
        queue: [],
        path: [],
        found: false,
        done: false,
        error: false,
        target: null,
        start: roots.length === 1 ? roots[0] : null,
        message: message
      };
    }

    for (const root of roots) {
      if (!hasOwn(g.adj, root) || colour[root] !== undefined) continue;
      parent[root] = null;
      time += 1;
      colour[root] = 'grey';
      d[root] = time;
      order.push(root);
      stack.push({v: root, next: 0});
      if (collectFrames) {
        frames.push(snapshot(root, null,
          'Discover ' + root + ' at time ' + time + '; push it on the stack.'));
      }

      while (stack.length) {
        const top = stack[stack.length - 1];
        const u = top.v;
        const neighbours = g.adj[u] || [];
        if (top.next < neighbours.length) {
          const v = neighbours[top.next];
          top.next += 1;
          const key = graphEdgeKey(g, u, v);
          if (!g.directed && classified.has(key)) continue;
          classified.add(key);

          let code;
          if (colour[v] === undefined) code = 'T';
          else if (colour[v] === 'grey') code = 'B';
          else if (g.directed) code = d[u] < d[v] ? 'F' : 'C';
          else code = 'B';

          if (code === 'T') {
            treeEdges.push(key);
          } else if (code === 'B' && backEdge === null) {
            backEdge = {from: u, to: v};
          }
          edgeTypes.push({from: u, to: v, type: code});

          let discoveredTime = null;
          if (code === 'T') {
            time += 1;
            colour[v] = 'grey';
            d[v] = time;
            parent[v] = u;
            order.push(v);
            stack.push({v: v, next: 0});
            discoveredTime = time;
          }

          if (collectFrames) {
            frames.push(snapshot(u, {from: u, to: v, type: code},
              dfsMessage(g, u, v, code, {
                du: d[u],
                dv: code === 'T' ? discoveredTime : d[v]
              })));
          }
        } else {
          colour[u] = 'black';
          time += 1;
          f[u] = time;
          finishOrder.push(u);
          stack.pop();
          if (collectFrames) {
            frames.push(snapshot(u, null,
              'Finish ' + u + ' at time ' + time + '; colour it black and pop it from the stack.'));
          }
        }
      }
    }

    if (collectFrames && frames.length) {
      const last = frames[frames.length - 1];
      last.done = true;
      last.message = last.message + ' DFS complete.';
    }

    return {
      frames: frames,
      summary: {
        order: order,
        finishOrder: finishOrder,
        d: d,
        f: f,
        parent: parent,
        treeEdges: treeEdges,
        edgeTypes: edgeTypes,
        hasCycle: backEdge !== null,
        backEdge: backEdge
      }
    };
  }

  function dfsFrames(graph, start) {
    const g = normaliseGraph(graph);
    if (!g.nodes.length) return [errorFrame('dfs', 'Cannot run DFS on an empty graph.')];
    const startId = start === undefined || start === null ? null : String(start);
    if (startId === null || !hasOwn(g.adj, startId)) {
      return [errorFrame('dfs', 'Start vertex ' + (startId === null ? '(none)' : startId) + ' is not in the graph.')];
    }
    const result = runDfs(g, [startId], true);
    if (!result.frames.length) return [errorFrame('dfs', 'No DFS frames were produced.')];
    return result.frames;
  }

  function dfsForest(graph) {
    const g = normaliseGraph(graph);
    return runDfs(g, g.nodes, false).summary;
  }

  function topologicalOrderDFS(graph) {
    const g = normaliseGraph(graph);
    if (!g.directed) return null;
    const summary = runDfs(g, g.nodes, false).summary;
    if (summary.hasCycle) return null;
    return summary.finishOrder.slice().reverse();
  }

  /* ------------------------------------------------------------------ *
   * Kahn's algorithm
   * ------------------------------------------------------------------ */

  function kahnSnapshot(state, extra) {
    const flags = extra || {};
    return {
      kind: 'kahn',
      current: flags.current === undefined ? null : flags.current,
      indegree: Object.assign({}, state.indeg),
      queue: state.queue.slice(),
      output: state.output.slice(),
      removedEdges: state.removed.slice(),
      remaining: flags.remaining ? flags.remaining.slice() : [],
      done: !!flags.done,
      ok: flags.ok === undefined ? null : flags.ok,
      cycle: !!flags.cycle,
      message: flags.message,
      dist: {},
      parent: {},
      order: state.output.slice(),
      treeEdges: [],
      edgeTypes: [],
      path: [],
      found: false,
      error: false,
      target: null,
      start: null
    };
  }

  function kahnFrames(graph) {
    const g = normaliseGraph(graph);
    if (!g.directed) {
      return [errorFrame('kahn', "Kahn's algorithm needs a directed graph.")];
    }
    const state = {
      indeg: {},
      queue: [],
      output: [],
      removed: []
    };
    for (const node of g.nodes) state.indeg[node] = 0;
    for (const edge of g.edges) state.indeg[edge.to] += 1;
    state.queue = g.nodes.filter(function (node) { return state.indeg[node] === 0; });

    if (!g.nodes.length) {
      return [kahnSnapshot(state, {
        done: true, ok: true,
        message: 'Empty graph: the topological order is empty.'
      })];
    }

    const frames = [];
    frames.push(kahnSnapshot(state, {
      message: 'Initial in-degrees: ' + g.nodes.map(function (node) {
        return node + '=' + state.indeg[node];
      }).join(', ') + '. Queue of zero-in-degree vertices: '
      + (state.queue.length ? state.queue.join(', ') : 'empty') + '.'
    }));

    while (state.queue.length) {
      const u = state.queue.shift();
      state.output.push(u);
      const relaxed = [];
      for (const v of g.adj[u]) {
        state.indeg[v] -= 1;
        state.removed.push(graphEdgeKey(g, u, v));
        relaxed.push(u + '→' + v + ' (in-degree of ' + v + ' becomes ' + state.indeg[v] + ')');
        if (state.indeg[v] === 0) state.queue.push(v);
      }
      const text = relaxed.length
        ? 'Remove ' + u + ' and output it. Relax ' + relaxed.join(', ') + '.'
        : 'Remove ' + u + ' and output it; it has no outgoing edges.';
      frames.push(kahnSnapshot(state, {
        current: u,
        message: text + ' Queue: ' + (state.queue.length ? state.queue.join(', ') : 'empty') + '.'
      }));
    }

    const remaining = g.nodes.filter(function (node) { return state.indeg[node] > 0; });
    if (remaining.length) {
      frames.push(kahnSnapshot(state, {
        done: true,
        ok: false,
        cycle: true,
        remaining: remaining,
        message: 'Queue empty but ' + remaining.length + ' of ' + g.nodes.length
          + ' vertices still have positive in-degree: ' + remaining.join(', ')
          + '. A directed cycle exists, so no topological order is possible.'
      }));
      return frames;
    }

    const last = frames[frames.length - 1];
    last.done = true;
    last.ok = true;
    last.message = last.message + ' All vertices removed. Topological order: '
      + state.output.join(' → ') + '.';
    return frames;
  }

  function isValidTopologicalOrder(graph, order) {
    const g = normaliseGraph(graph);
    if (!Array.isArray(order) || order.length !== g.nodes.length) return false;
    const position = {};
    order.forEach(function (node, index) { position[String(node)] = index; });
    for (const node of g.nodes) if (!hasOwn(position, node)) return false;
    for (const edge of g.edges) {
      if (!(position[edge.from] < position[edge.to])) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ *
   * Components and bipartiteness
   * ------------------------------------------------------------------ */

  function weakAdjacency(g) {
    const adj = {};
    for (const node of g.nodes) adj[node] = [];
    for (const edge of g.edges) {
      adj[edge.from].push(edge.to);
      if (edge.from !== edge.to) adj[edge.to].push(edge.from);
    }
    for (const node of g.nodes) adj[node] = uniqueSorted(adj[node]);
    return adj;
  }

  function connectedComponents(graph) {
    const g = normaliseGraph(graph);
    const adj = weakAdjacency(g);
    const seen = new Set();
    const components = [];
    for (const start of g.nodes) {
      if (seen.has(start)) continue;
      const queue = [start];
      seen.add(start);
      const component = [];
      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head];
        component.push(u);
        for (const v of adj[u]) {
          if (seen.has(v)) continue;
          seen.add(v);
          queue.push(v);
        }
      }
      components.push(component);
    }
    return components;
  }

  function bipartiteCheck(graph) {
    const g = normaliseGraph(graph);
    const adj = weakAdjacency(g);
    const colors = {};
    let components = 0;
    let conflict = null;
    for (const start of g.nodes) {
      if (hasOwn(colors, start)) continue;
      components += 1;
      colors[start] = 0;
      const queue = [start];
      for (let head = 0; head < queue.length; head += 1) {
        const u = queue[head];
        for (const v of adj[u]) {
          if (!hasOwn(colors, v)) {
            colors[v] = 1 - colors[u];
            queue.push(v);
          } else if (colors[v] === colors[u]) {
            conflict = {from: u, to: v};
            return {bipartite: false, colors: colors, conflict: conflict, components: components};
          }
        }
      }
    }
    return {bipartite: true, colors: colors, conflict: null, components: components};
  }

  /* ------------------------------------------------------------------ *
   * Grid BFS
   * ------------------------------------------------------------------ */

  function gridKey(r, c) {
    return String(r) + ',' + String(c);
  }

  function parseGridKey(key) {
    const parts = String(key).split(',');
    return [Number(parts[0]), Number(parts[1])];
  }

  function gridShape(grid) {
    if (!Array.isArray(grid) || grid.length === 0) return null;
    if (!Array.isArray(grid[0]) || grid[0].length === 0) return null;
    const cols = grid[0].length;
    for (const row of grid) {
      if (!Array.isArray(row) || row.length !== cols) return null;
    }
    return {rows: grid.length, cols: cols};
  }

  function isWall(grid, r, c) {
    const value = grid[r][c];
    return value === 1 || value === true || value === '#' || value === 'X';
  }

  function validCell(shape, cell) {
    if (!Array.isArray(cell) || cell.length < 2) return false;
    const r = Number(cell[0]);
    const c = Number(cell[1]);
    return Number.isInteger(r) && Number.isInteger(c)
      && r >= 0 && r < shape.rows && c >= 0 && c < shape.cols;
  }

  function gridPath(parent, startKey, goalKey) {
    if (!hasOwn(parent, goalKey)) return [];
    const reversed = [];
    let current = goalKey;
    let guard = 0;
    while (current !== null && current !== undefined) {
      reversed.push(current);
      if (current === startKey) {
        return reversed.reverse().map(parseGridKey);
      }
      current = parent[current];
      guard += 1;
      if (guard > 100000) break;
    }
    return [];
  }

  function gridBfs(grid, start) {
    const shape = gridShape(grid);
    if (!shape || !validCell(shape, start)) {
      return {dist: {}, parent: {}, order: [], reachable: 0};
    }
    const sr = Number(start[0]);
    const sc = Number(start[1]);
    if (isWall(grid, sr, sc)) return {dist: {}, parent: {}, order: [], reachable: 0};

    const dist = {};
    const parent = {};
    const order = [];
    const startKey = gridKey(sr, sc);
    dist[startKey] = 0;
    parent[startKey] = null;
    order.push(startKey);
    const queue = [startKey];

    for (let head = 0; head < queue.length; head += 1) {
      const key = queue[head];
      const cell = parseGridKey(key);
      for (const step of GRID_STEPS) {
        const nr = cell[0] + step[0];
        const nc = cell[1] + step[1];
        if (nr < 0 || nr >= shape.rows || nc < 0 || nc >= shape.cols) continue;
        if (isWall(grid, nr, nc)) continue;
        const nextKey = gridKey(nr, nc);
        if (hasOwn(dist, nextKey)) continue;
        dist[nextKey] = dist[key] + 1;
        parent[nextKey] = key;
        order.push(nextKey);
        queue.push(nextKey);
      }
    }
    return {dist: dist, parent: parent, order: order, reachable: order.length};
  }

  function gridSnapshot(state, extra) {
    const flags = extra || {};
    return {
      kind: 'grid',
      rows: state.rows,
      cols: state.cols,
      dist: Object.assign({}, state.dist),
      frontier: state.frontier.slice(),
      current: flags.current === undefined ? null : flags.current,
      path: flags.path ? flags.path.map(function (cell) { return cell.slice(); }) : [],
      found: !!flags.found,
      done: !!flags.done,
      error: !!flags.error,
      start: state.start.slice(),
      goal: state.goal ? state.goal.slice() : null,
      message: flags.message,
      queue: state.frontier.slice(),
      parent: Object.assign({}, state.parent),
      order: state.order.slice(),
      target: null,
      treeEdges: [],
      edgeTypes: [],
      examined: null
    };
  }

  function gridErrorFrame(shape, start, goal, message) {
    return {
      kind: 'grid',
      rows: shape ? shape.rows : 0,
      cols: shape ? shape.cols : 0,
      dist: {},
      frontier: [],
      current: null,
      path: [],
      found: false,
      done: true,
      error: true,
      start: Array.isArray(start) ? start.slice() : null,
      goal: Array.isArray(goal) ? goal.slice() : null,
      message: message,
      queue: [],
      parent: {},
      order: [],
      target: null,
      treeEdges: [],
      edgeTypes: [],
      examined: null
    };
  }

  function gridBfsFrames(grid, start, goal) {
    const shape = gridShape(grid);
    if (!shape) {
      return [gridErrorFrame(null, start, goal, 'The grid must be a non-empty rectangular array of rows.')];
    }
    if (!validCell(shape, start)) {
      return [gridErrorFrame(shape, start, goal, 'The start cell is outside the grid.')];
    }
    const sr = Number(start[0]);
    const sc = Number(start[1]);
    if (isWall(grid, sr, sc)) {
      return [gridErrorFrame(shape, start, goal, 'The start cell is a wall; BFS has nowhere to begin.')];
    }
    const hasGoal = Array.isArray(goal);
    if (hasGoal) {
      if (!validCell(shape, goal)) {
        return [gridErrorFrame(shape, start, goal, 'The goal cell is outside the grid.')];
      }
      if (isWall(grid, Number(goal[0]), Number(goal[1]))) {
        return [gridErrorFrame(shape, start, goal, 'The goal cell is a wall; it can never be reached.')];
      }
    }

    const startKey = gridKey(sr, sc);
    const goalKey = hasGoal ? gridKey(Number(goal[0]), Number(goal[1])) : null;
    const state = {
      rows: shape.rows,
      cols: shape.cols,
      dist: {},
      parent: {},
      order: [startKey],
      frontier: [startKey],
      start: [sr, sc],
      goal: hasGoal ? [Number(goal[0]), Number(goal[1])] : null
    };
    state.dist[startKey] = 0;
    state.parent[startKey] = null;

    if (goalKey !== null && startKey === goalKey) {
      return [gridSnapshot(state, {
        found: true,
        done: true,
        path: [[sr, sc]],
        message: 'Start equals goal: the shortest path has length 0.'
      })];
    }

    const frames = [];
    frames.push(gridSnapshot(state, {
      message: 'Enqueue start ' + cellLabel(sr, sc) + ' with distance 0. Amber cells form the BFS frontier.'
    }));

    while (state.frontier.length) {
      const key = state.frontier.shift();
      const cell = parseGridKey(key);
      const discovered = [];
      let success = false;
      for (const step of GRID_STEPS) {
        const nr = cell[0] + step[0];
        const nc = cell[1] + step[1];
        if (nr < 0 || nr >= shape.rows || nc < 0 || nc >= shape.cols) continue;
        if (isWall(grid, nr, nc)) continue;
        const nextKey = gridKey(nr, nc);
        if (hasOwn(state.dist, nextKey)) continue;
        state.dist[nextKey] = state.dist[key] + 1;
        state.parent[nextKey] = key;
        state.order.push(nextKey);
        state.frontier.push(nextKey);
        discovered.push(cellLabel(nr, nc) + ' at distance ' + state.dist[nextKey]);
        if (goalKey !== null && nextKey === goalKey) {
          const path = gridPath(state.parent, startKey, goalKey);
          frames.push(gridSnapshot(state, {
            current: key,
            found: true,
            done: true,
            path: path,
            message: 'Dequeue ' + cellLabel(cell[0], cell[1]) + ': discover goal ' + cellLabel(nr, nc)
              + ' at distance ' + state.dist[nextKey] + '. Shortest path length: '
              + (state.dist[nextKey]) + ' steps.'
          }));
          success = true;
          break;
        }
      }
      if (success) return frames;
      frames.push(gridSnapshot(state, {
        current: key,
        message: 'Dequeue ' + cellLabel(cell[0], cell[1]) + ' at distance ' + state.dist[key]
          + (discovered.length ? '; discover ' + discovered.join(', ') + '.' : '; no new cells.')
      }));
    }

    if (goalKey !== null) {
      frames.push(gridSnapshot(state, {
        done: true,
        message: 'Queue empty after reaching ' + state.order.length + ' cells. No path exists from '
          + cellLabel(sr, sc) + ' to ' + cellLabel(Number(goal[0]), Number(goal[1])) + '.'
      }));
      return frames;
    }

    frames.push(gridSnapshot(state, {
      done: true,
      message: 'Queue empty: BFS complete, reaching ' + state.order.length + ' of '
        + (shape.rows * shape.cols) + ' cells.'
    }));
    return frames;
  }

  function cellLabel(r, c) {
    return '(' + r + ',' + c + ')';
  }

  /* ------------------------------------------------------------------ *
   * Presets
   * ------------------------------------------------------------------ */

  const GRAPH_PRESETS = [
    {
      id: 'example',
      label: 'Example 7-node undirected',
      start: 'A',
      graph: {
        directed: false,
        nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
        edges: [
          ['A', 'B'], ['A', 'C'], ['B', 'C'], ['B', 'D'], ['B', 'E'],
          ['C', 'F'], ['D', 'G'], ['E', 'G'], ['F', 'G']
        ],
        positions: {
          A: {x: 280, y: 40}, B: {x: 160, y: 130}, C: {x: 400, y: 130},
          D: {x: 70, y: 235}, E: {x: 250, y: 235}, F: {x: 430, y: 235},
          G: {x: 250, y: 335}
        }
      }
    },
    {
      id: 'directed-cycle',
      label: 'Directed graph with a cycle',
      start: 'A',
      graph: {
        directed: true,
        nodes: ['A', 'B', 'C', 'D'],
        edges: [
          ['A', 'B'], ['A', 'D'], ['B', 'C'], ['C', 'A'], ['C', 'D']
        ],
        positions: {
          A: {x: 120, y: 60}, B: {x: 340, y: 60},
          C: {x: 340, y: 250}, D: {x: 120, y: 250}
        }
      }
    },
    {
      id: 'disconnected',
      label: 'Disconnected graph',
      start: 'A',
      graph: {
        directed: false,
        nodes: ['A', 'B', 'C', 'D', 'E', 'F'],
        edges: [
          ['A', 'B'], ['B', 'C'], ['C', 'A'], ['D', 'E']
        ],
        positions: {
          A: {x: 120, y: 80}, B: {x: 260, y: 60}, C: {x: 200, y: 180},
          D: {x: 420, y: 80}, E: {x: 520, y: 160}, F: {x: 400, y: 250}
        }
      }
    },
    {
      id: 'tree',
      label: 'Tree (connected acyclic)',
      start: 'A',
      graph: {
        directed: false,
        nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
        edges: [
          ['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'F'], ['C', 'G']
        ],
        positions: {
          A: {x: 280, y: 40}, B: {x: 160, y: 130}, C: {x: 400, y: 130},
          D: {x: 90, y: 230}, E: {x: 230, y: 230}, F: {x: 330, y: 230},
          G: {x: 470, y: 230}
        }
      }
    }
  ];

  function graphPresets() {
    return GRAPH_PRESETS.map(clonePlain);
  }

  function graphPreset(id) {
    const found = GRAPH_PRESETS.find(function (preset) { return preset.id === String(id); });
    return found ? clonePlain(found) : null;
  }

  const MAZE_PRESETS = [
    {
      id: 'open',
      label: 'Open 6×6 grid',
      start: [0, 0],
      goal: [5, 5],
      cells: [
        [0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0]
      ]
    },
    {
      id: 'gap',
      label: 'Wall with a single gap',
      start: [0, 0],
      goal: [5, 5],
      cells: [
        [0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [1, 1, 1, 0, 1, 1],
        [0, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 0],
        [0, 0, 0, 0, 0, 0]
      ]
    },
    {
      id: 'unreachable',
      label: 'Unreachable goal',
      start: [0, 0],
      goal: [5, 5],
      cells: [
        [0, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0]
      ]
    }
  ];

  function mazePresets() {
    return MAZE_PRESETS.map(clonePlain);
  }

  function mazePreset(id) {
    const found = MAZE_PRESETS.find(function (preset) { return preset.id === String(id); });
    return found ? clonePlain(found) : null;
  }

  lessons.graphTraversal = {
    GRID_STEPS: GRID_STEPS,
    normaliseGraph: normaliseGraph,
    graphEdgeKey: graphEdgeKey,
    bfsFrames: bfsFrames,
    bfsSummary: bfsSummary,
    reconstructPath: reconstructPath,
    dfsFrames: dfsFrames,
    dfsForest: dfsForest,
    topologicalOrderDFS: topologicalOrderDFS,
    kahnFrames: kahnFrames,
    isValidTopologicalOrder: isValidTopologicalOrder,
    connectedComponents: connectedComponents,
    bipartiteCheck: bipartiteCheck,
    gridBfs: gridBfs,
    gridBfsFrames: gridBfsFrames,
    graphPresets: graphPresets,
    graphPreset: graphPreset,
    mazePresets: mazePresets,
    mazePreset: mazePreset
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;

  if (typeof document === 'undefined') return;

  /* ------------------------------------------------------------------ *
   * DOM wiring — main graph lab
   * ------------------------------------------------------------------ */

  function lastFrame(frames) {
    return frames && frames.length ? frames[frames.length - 1] : null;
  }

  function buildGraphState(graph, frame) {
    const kind = frame && frame.kind;
    const treeSet = new Set((frame && frame.treeEdges) || []);
    const typeMap = new Map();
    ((frame && frame.edgeTypes) || []).forEach(function (edge) {
      typeMap.set(graphEdgeKey(graph, edge.from, edge.to), edge.type);
    });
    const queueSet = new Set((frame && frame.queue) || []);
    const stackSet = new Set((frame && frame.stack) || []);
    const pathSet = new Set((frame && frame.path) || []);
    const pathEdges = new Set();
    if (frame && frame.path && frame.path.length > 1) {
      for (let i = 1; i < frame.path.length; i += 1) {
        pathEdges.add(graphEdgeKey(graph, frame.path[i - 1], frame.path[i]));
      }
    }
    const examinedKey = frame && frame.examined
      ? graphEdgeKey(graph, frame.examined.from, frame.examined.to)
      : null;

    const nodes = graph.nodes.map(function (id) {
      let role = 'default';
      if (frame && frame.current === id) role = 'active';
      else if (pathSet.has(id)) role = 'success';
      else if (kind === 'bfs' && queueSet.has(id)) role = 'candidate';
      else if (kind === 'dfs' && stackSet.has(id)) role = 'candidate';
      else if (kind === 'bfs' && frame.dist && hasOwn(frame.dist, id)) role = 'inactive';
      else if (kind === 'dfs' && frame.d && hasOwn(frame.d, id)) role = 'inactive';
      else if (frame && frame.target === id) role = 'extra';
      const node = {id: id, label: id, role: role};
      if (kind === 'bfs' && frame.dist && hasOwn(frame.dist, id)) {
        node.badge = 'd=' + frame.dist[id];
      } else if (kind === 'dfs' && frame.d && hasOwn(frame.d, id)) {
        const finish = frame.f && hasOwn(frame.f, id) ? frame.f[id] : '…';
        node.badge = 'd' + frame.d[id] + '/f' + finish;
      }
      const position = graph.positions[id];
      if (position) {
        node.x = position.x;
        node.y = position.y;
      }
      return node;
    });

    const edges = graph.edges.map(function (edge) {
      const key = graphEdgeKey(graph, edge.from, edge.to);
      let role = 'default';
      if (pathEdges.has(key)) role = 'success';
      else if (examinedKey !== null && key === examinedKey) role = 'candidate';
      else if (treeSet.has(key)) role = 'active';
      else if (kind === 'dfs' && typeMap.has(key)) {
        const type = typeMap.get(key);
        role = type === 'B' ? 'error' : type === 'F' ? 'extra' : type === 'C' ? 'candidate' : 'inactive';
      } else if (kind === 'bfs' || kind === 'dfs') {
        role = 'inactive';
      }
      const out = {from: edge.from, to: edge.to, role: role};
      if (kind === 'dfs' && typeMap.has(key)) {
        const type = typeMap.get(key);
        if (type !== 'T') out.weight = type;
      }
      return out;
    });

    const pointers = [];
    if (frame && frame.start) pointers.push({id: frame.start, label: 'start'});
    if (frame && frame.target) pointers.push({id: frame.target, label: 'target'});

    return {nodes: nodes, edges: edges, directed: graph.directed, pointers: pointers};
  }

  Lab.mount('#graph-lab', function (root) {
    const presetSel = root.querySelector('#graph-preset');
    const startSel = root.querySelector('#graph-start');
    const algoSel = root.querySelector('#graph-algorithm');
    const targetSel = root.querySelector('#graph-target');
    const stage = root.querySelector('#graph-stage');
    const compareBtn = root.querySelector('#graph-compare-toggle');
    const compareBox = root.querySelector('#graph-compare');
    const compareBfsHost = root.querySelector('#compare-bfs-host');
    const compareDfsHost = root.querySelector('#compare-dfs-host');
    const compareBfsText = root.querySelector('#compare-bfs-order');
    const compareDfsText = root.querySelector('#compare-dfs-order');
    const stepHost = root.querySelector('#graph-step-host');
    if (!presetSel || !startSel || !algoSel || !targetSel || !stage || !stepHost) return;

    graphPresets().forEach(function (preset) {
      presetSel.append(Lab.el('option', {value: preset.id, text: preset.label}));
    });

    const graphMount = Lab.el('div');
    const graphCard = Lab.card({
      title: 'Traversal state',
      body: graphMount,
      caption: 'The graph state is redrawn for every recorded frame.'
    });
    const sideMount = Lab.el('div');
    const sideCard = Lab.card({
      title: 'Frontier, order and result',
      body: sideMount,
      caption: 'Queue (BFS) or stack (DFS), discovery order, and the distance or d/f badge meaning.'
    });
    stage.append(graphCard, sideCard);

    const queueMount = Lab.el('div');
    const orderLine = Lab.el('p', {class: 'lab-card-caption'});
    const visitedReadout = Lab.readout({label: 'Discovered', value: '–'});
    const pathReadout = Lab.readout({label: 'Shortest path length', value: '–'});
    const badgeNote = Lab.el('p', {
      class: 'lab-card-caption',
      text: 'Badges: d[v] is the BFS distance; d/f are DFS discovery and finish times. '
        + 'Amber marks the frontier or the edge being examined; green marks the shortest path; '
        + 'red marks a back edge; purple marks a forward edge.'
    });
    sideMount.append(queueMount, orderLine, visitedReadout.root, pathReadout.root, badgeNote);
    const pathLabel = pathReadout.root.querySelector('.lab-readout-label');

    const graphView = new Lab.GraphView(graphMount, {
      width: 560, height: 360, nodeRadius: 20, margin: 44
    });
    let queueKind = null;
    let queueView = null;

    function ensureQueueView(kind, label) {
      if (queueView && queueKind === kind) return;
      if (queueView) queueView.destroy();
      queueView = new Lab.QueueStackView(queueMount, {kind: kind, label: label});
      queueKind = kind;
    }

    function selectedPreset() {
      return graphPreset(presetSel.value) || graphPreset('example');
    }

    function makeFrames() {
      const preset = selectedPreset();
      const start = startSel.value || preset.start;
      if (algoSel.value === 'dfs') return dfsFrames(preset.graph, start);
      const target = targetSel.value ? {target: targetSel.value} : undefined;
      return bfsFrames(preset.graph, start, target);
    }

    function rebuildNodeSelects() {
      const preset = selectedPreset();
      const nodes = preset.graph.nodes.slice().sort(cmp);
      startSel.replaceChildren();
      targetSel.replaceChildren();
      nodes.forEach(function (node) {
        startSel.append(Lab.el('option', {value: node, text: node}));
      });
      startSel.value = nodes.indexOf(preset.start) >= 0 ? preset.start : nodes[0];
      targetSel.append(Lab.el('option', {value: '', text: 'None'}));
      nodes.forEach(function (node) {
        if (node !== startSel.value) targetSel.append(Lab.el('option', {value: node, text: node}));
      });
      targetSel.value = '';
    }

    function updateCaption() {
      const preset = selectedPreset();
      const graph = normaliseGraph(preset.graph);
      const start = startSel.value || preset.start;
      const algo = algoSel.value === 'dfs' ? 'DFS' : 'BFS';
      const caption = (graph.directed ? 'Directed' : 'Undirected') + ' graph · '
        + graph.nodes.length + ' vertices · ' + graph.edges.length + ' edges · start ' + start
        + ' · ' + algo + ' · badges show '
        + (algo === 'BFS' ? 'distance d[v]' : 'discovery/finish time d/f') + '.';
      const captionEl = graphCard.querySelector('.lab-card-caption');
      if (captionEl) captionEl.textContent = caption;
    }

    function render(frame) {
      const preset = selectedPreset();
      const graph = normaliseGraph(preset.graph);
      const isDfs = frame && frame.kind === 'dfs';
      if (isDfs) ensureQueueView('stack', 'DFS stack (bottom → top)');
      else ensureQueueView('queue', 'BFS queue (front → back)');
      graphView.update(buildGraphState(graph, frame || {}));

      if (isDfs) {
        const stack = (frame && frame.stack) || [];
        const roles = {};
        if (stack.length) roles[stack.length - 1] = 'active';
        queueView.update({items: stack, roles: roles, label: 'DFS stack (bottom → top)'});
      } else {
        const queue = (frame && frame.queue) || [];
        const roles = {};
        if (queue.length) roles[0] = 'active';
        queueView.update({items: queue, roles: roles, label: 'BFS queue (front → back)'});
      }

      const order = (frame && frame.order) || [];
      const finish = (frame && frame.finishOrder) || [];
      orderLine.textContent = order.length
        ? 'Discovery order: ' + order.join(' → ') + (finish.length ? ' · finish order: ' + finish.join(' → ') : '')
        : 'No vertices discovered yet.';
      visitedReadout.set(order.length + ' / ' + graph.nodes.length,
        order.length === graph.nodes.length ? 'success' : 'default');

      if (isDfs) {
        if (pathLabel) pathLabel.textContent = 'Stack depth';
        pathReadout.set(String(((frame && frame.stack) || []).length), 'default');
      } else {
        if (pathLabel) pathLabel.textContent = 'Shortest path length';
        if (frame && frame.found) {
          pathReadout.set(String(Math.max(0, (frame.path || []).length - 1)) + ' edges', 'success');
        } else if (frame && frame.done && frame.target) {
          pathReadout.set('unreachable', 'error');
        } else {
          pathReadout.set('–', 'default');
        }
      }
      updateCaption();
    }

    let compareBfsView = null;
    let compareDfsView = null;

    function renderCompare() {
      if (!compareBox || compareBox.hidden || !compareBfsHost || !compareDfsHost || !compareBfsText || !compareDfsText) return;
      if (!compareBfsView) {
        compareBfsView = new Lab.GraphView(compareBfsHost, {
          width: 380, height: 260, nodeRadius: 15, margin: 34
        });
        compareDfsView = new Lab.GraphView(compareDfsHost, {
          width: 380, height: 260, nodeRadius: 15, margin: 34
        });
      }
      const preset = selectedPreset();
      const graph = normaliseGraph(preset.graph);
      const start = startSel.value || preset.start;
      const bfsLast = lastFrame(bfsFrames(preset.graph, start));
      const dfsLast = lastFrame(dfsFrames(preset.graph, start));
      if (bfsLast) compareBfsView.update(buildGraphState(graph, bfsLast));
      if (dfsLast) compareDfsView.update(buildGraphState(graph, dfsLast));
      compareBfsText.textContent = 'Discovery order: ' + (bfsLast ? bfsLast.order.join(' → ') : '–')
        + '. Distances: ' + (bfsLast ? graph.nodes.map(function (node) {
          return node + '=' + (hasOwn(bfsLast.dist, node) ? bfsLast.dist[node] : '∞');
        }).join(', ') : '–') + '.';
      compareDfsText.textContent = 'Discovery order: ' + (dfsLast ? dfsLast.order.join(' → ') : '–')
        + '. Finish order: ' + (dfsLast ? dfsLast.finishOrder.join(' → ') : '–') + '.';
    }

    const stepper = Lab.Stepper(stepHost, {
      frames: makeFrames,
      render: render,
      explain: function (frame) { return frame.message; },
      autoplayMs: 900
    });

    function refresh() {
      targetSel.disabled = algoSel.value === 'dfs';
      stepper.setFrames(makeFrames);
      renderCompare();
    }

    presetSel.addEventListener('change', function () {
      rebuildNodeSelects();
      refresh();
    });
    startSel.addEventListener('change', function () {
      const preset = selectedPreset();
      const nodes = preset.graph.nodes.slice().sort(cmp);
      const previous = targetSel.value;
      targetSel.replaceChildren();
      targetSel.append(Lab.el('option', {value: '', text: 'None'}));
      nodes.forEach(function (node) {
        if (node !== startSel.value) targetSel.append(Lab.el('option', {value: node, text: node}));
      });
      targetSel.value = previous && previous !== startSel.value ? previous : '';
      refresh();
    });
    algoSel.addEventListener('change', refresh);
    targetSel.addEventListener('change', refresh);

    if (compareBtn && compareBox) {
      compareBtn.addEventListener('click', function () {
        const opening = compareBox.hidden;
        compareBox.hidden = !opening;
        compareBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        compareBtn.textContent = opening ? 'Hide BFS vs DFS comparison' : 'Show BFS vs DFS comparison';
        if (opening) renderCompare();
      });
    }

    rebuildNodeSelects();
    refresh();
  });

  /* ------------------------------------------------------------------ *
   * DOM wiring — grid maze lab
   * ------------------------------------------------------------------ */

  Lab.mount('#grid-bfs-lab', function (root) {
    const presetSel = root.querySelector('#maze-preset');
    const gridEl = root.querySelector('#maze-grid');
    const stepHost = root.querySelector('#maze-step-host');
    const editStatus = root.querySelector('#maze-edit-status');
    const clearBtn = root.querySelector('#maze-clear');
    const pathReadout = Lab.readout({label: 'Shortest path', value: '–'});
    const exploredReadout = Lab.readout({label: 'Cells reached', value: '–'});
    const readouts = root.querySelector('#maze-readouts');
    if (!presetSel || !gridEl || !stepHost) return;
    if (readouts) readouts.append(pathReadout.root, exploredReadout.root);

    mazePresets().forEach(function (preset) {
      presetSel.append(Lab.el('option', {value: preset.id, text: preset.label}));
    });

    let cells = [];
    let start = [0, 0];
    let goal = [0, 0];
    let stepper = null;

    function loadPreset(id) {
      const preset = mazePreset(id) || mazePreset('open');
      cells = preset.cells.map(function (row) { return row.slice(); });
      start = preset.start.slice();
      goal = preset.goal.slice();
    }

    function frames() {
      return gridBfsFrames(cells, start, goal);
    }

    function key(r, c) {
      return r + ',' + c;
    }

    function toggleWall(r, c) {
      if ((r === start[0] && c === start[1]) || (r === goal[0] && c === goal[1])) {
        if (editStatus) editStatus.textContent = 'The start S and goal G stay open. Choose another cell.';
        return;
      }
      cells[r][c] = cells[r][c] ? 0 : 1;
      if (editStatus) editStatus.textContent = 'Cell (' + r + ',' + c + ') is now '
        + (cells[r][c] ? 'a wall' : 'open') + '. Frames rebuilt from the start.';
      stepper.setFrames(frames);
    }

    function renderFrame(frame) {
      if (!frame) return;
      const wallSet = new Set();
      for (let r = 0; r < cells.length; r += 1) {
        for (let c = 0; c < cells[r].length; c += 1) {
          if (cells[r][c]) wallSet.add(key(r, c));
        }
      }
      const pathSet = new Set((frame.path || []).map(function (cell) { return key(cell[0], cell[1]); }));
      const frontierSet = new Set(frame.frontier || []);
      const goalKey = key(goal[0], goal[1]);
      const startKey = key(start[0], start[1]);

      Lab.clear(gridEl);
      for (let r = 0; r < cells.length; r += 1) {
        for (let c = 0; c < cells[r].length; c += 1) {
          const k = key(r, c);
          const wall = wallSet.has(k);
          let role = 'default';
          if (wall) role = 'inactive';
          else if (frame.found && pathSet.has(k)) role = 'success';
          else if (frame.current === k) role = 'active';
          else if (frame.error) role = 'error';
          else if (frontierSet.has(k)) role = 'candidate';
          else if (hasOwn(frame.dist, k)) role = 'default';
          else if (k === goalKey && frame.done && !frame.found) role = 'error';
          else if (k === goalKey || k === startKey) role = 'extra';

          const button = Lab.el('button', {
            type: 'button',
            class: 'maze-cell role-' + role,
            dataset: {r: String(r), c: String(c)}
          });
          if (wall) button.setAttribute('aria-pressed', 'true');
          else button.setAttribute('aria-pressed', 'false');
          const tag = r === start[0] && c === start[1] ? 'S'
            : r === goal[0] && c === goal[1] ? 'G' : '';
          if (tag) button.append(Lab.el('span', {class: 'maze-tag', text: tag}));
          const distance = frame.dist && hasOwn(frame.dist, k) ? frame.dist[k] : '';
          button.append(Lab.el('span', {class: 'maze-num', text: String(distance)}));
          const bits = ['Row ' + (r + 1) + ', column ' + (c + 1)];
          if (tag === 'S') bits.push('start');
          if (tag === 'G') bits.push('goal');
          if (wall) bits.push('wall; activate to open');
          else if (frame.dist && hasOwn(frame.dist, k)) bits.push('distance ' + frame.dist[k]);
          if (pathSet.has(k) && frame.found) bits.push('on the shortest path');
          button.setAttribute('aria-label', bits.join(', '));
          gridEl.append(button);
        }
      }

      const reached = Object.keys(frame.dist || {}).length;
      exploredReadout.set(String(reached), reached === cells.length * cells[0].length ? 'success' : 'default');
      if (frame.error) {
        pathReadout.set('invalid maze', 'error');
      } else if (frame.found) {
        pathReadout.set(String(Math.max(0, (frame.path || []).length - 1)) + ' steps', 'success');
      } else if (frame.done && frame.goal) {
        pathReadout.set('no path', 'error');
      } else {
        pathReadout.set('–', 'default');
      }
    }

    gridEl.addEventListener('keydown', function (event) {
      if (!/^Arrow(Up|Right|Down|Left)$/.test(event.key)) return;
      const button = event.target.closest('.maze-cell');
      if (!button) return;
      const r = Number(button.dataset.r);
      const c = Number(button.dataset.c);
      const delta = {ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowDown: [1, 0], ArrowLeft: [0, -1]}[event.key];
      const nr = r + delta[0];
      const nc = c + delta[1];
      if (nr < 0 || nr >= cells.length || nc < 0 || nc >= cells[0].length) return;
      const next = gridEl.querySelector('.maze-cell[data-r="' + nr + '"][data-c="' + nc + '"]');
      if (next) {
        event.preventDefault();
        next.focus();
      }
    });

    gridEl.addEventListener('click', function (event) {
      const button = event.target.closest('.maze-cell');
      if (!button) return;
      toggleWall(Number(button.dataset.r), Number(button.dataset.c));
    });

    presetSel.addEventListener('change', function () {
      loadPreset(presetSel.value);
      if (editStatus) editStatus.textContent = 'Loaded preset: ' + presetSel.options[presetSel.selectedIndex].text + '.';
      stepper.setFrames(frames);
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        for (let r = 0; r < cells.length; r += 1) {
          for (let c = 0; c < cells[r].length; c += 1) cells[r][c] = 0;
        }
        if (editStatus) editStatus.textContent = 'All walls cleared. Frames rebuilt from the start.';
        stepper.setFrames(frames);
      });
    }

    loadPreset(presetSel.value || 'open');
    stepper = Lab.Stepper(stepHost, {
      frames: frames,
      render: renderFrame,
      explain: function (frame) { return frame.message; },
      autoplayMs: 700
    });
    if (editStatus) editStatus.textContent = 'Click or press Enter on a cell to toggle a wall. Arrow keys move focus.';
  });

  /* ------------------------------------------------------------------ *
   * DOM wiring — Kahn topological-sort lab
   * ------------------------------------------------------------------ */

  Lab.mount('#toposort-lab', function (root) {
    const presetSel = root.querySelector('#topo-preset');
    const graphHost = root.querySelector('#topo-graph-host');
    const queueHost = root.querySelector('#topo-queue-host');
    const outputHost = root.querySelector('#topo-output');
    const stepHost = root.querySelector('#topo-step-host');
    if (!presetSel || !graphHost || !queueHost || !outputHost || !stepHost) return;

    const topoPresets = [
      {
        id: 'dag',
        label: 'DAG: 7 vertices, two sources',
        graph: {
          directed: true,
          nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
          edges: [
            ['A', 'C'], ['B', 'C'], ['B', 'E'], ['C', 'D'],
            ['D', 'F'], ['E', 'F'], ['F', 'G']
          ],
          positions: {
            A: {x: 70, y: 70}, B: {x: 70, y: 190},
            C: {x: 190, y: 70}, E: {x: 190, y: 190},
            D: {x: 310, y: 70}, F: {x: 430, y: 130},
            G: {x: 540, y: 130}
          }
        }
      },
      {
        id: 'cycle',
        label: 'Directed cycle with a source',
        graph: {
          directed: true,
          nodes: ['A', 'B', 'C', 'D', 'E'],
          edges: [
            ['D', 'A'], ['A', 'B'], ['B', 'C'], ['C', 'A'],
            ['C', 'E'], ['D', 'E']
          ],
          positions: {
            A: {x: 210, y: 70}, B: {x: 380, y: 70}, C: {x: 295, y: 200},
            D: {x: 60, y: 70}, E: {x: 500, y: 210}
          }
        }
      }
    ];

    topoPresets.forEach(function (preset) {
      presetSel.append(Lab.el('option', {value: preset.id, text: preset.label}));
    });

    const graphView = new Lab.GraphView(graphHost, {
      width: 560, height: 320, nodeRadius: 20, margin: 44
    });
    const queueView = new Lab.QueueStackView(queueHost, {kind: 'queue', label: 'Zero in-degree queue'});
    const outputReadout = Lab.readout({label: 'Topological order', value: '–'});
    outputHost.append(outputReadout.root);

    function currentPreset() {
      return topoPresets.find(function (preset) { return preset.id === presetSel.value; }) || topoPresets[0];
    }

    function frames() {
      return kahnFrames(currentPreset().graph);
    }

    function render(frame) {
      const preset = currentPreset();
      const graph = normaliseGraph(preset.graph);
      if (!frame) return;
      const output = Array.isArray(frame.output) ? frame.output : [];
      const outputSet = new Set(output);
      const remainingSet = new Set(frame.remaining || []);
      const removedSet = new Set(frame.removedEdges || []);
      const outgoing = new Set();
      if (frame.current) {
        for (const v of graph.adj[frame.current] || []) outgoing.add(frame.current + '>' + v);
      }
      const failed = frame.done && frame.ok === false;
      const nodes = graph.nodes.map(function (id) {
        let role = 'default';
        if (frame.current === id) role = 'active';
        else if (outputSet.has(id)) role = 'success';
        else if (failed && remainingSet.has(id)) role = 'error';
        else if (frame.indegree && frame.indegree[id] === 0) role = 'candidate';
        else if (removedSet.size) role = 'inactive';
        const node = {id: id, label: id, role: role};
        if (frame.indegree && hasOwn(frame.indegree, id)) node.badge = 'in=' + frame.indegree[id];
        const position = graph.positions[id];
        if (position) {
          node.x = position.x;
          node.y = position.y;
        }
        return node;
      });
      const edges = graph.edges.map(function (edge) {
        const k = edge.from + '>' + edge.to;
        let role = 'default';
        if (outgoing.has(k)) role = 'candidate';
        else if (removedSet.has(k)) role = 'inactive';
        else if (failed && remainingSet.has(edge.from) && remainingSet.has(edge.to)) role = 'error';
        return {from: edge.from, to: edge.to, role: role};
      });
      graphView.update({nodes: nodes, edges: edges, directed: true});
      queueView.update({
        items: frame.queue || [],
        roles: frame.queue && frame.queue.length ? {0: 'active'} : {},
        label: 'Zero in-degree queue (front → back)'
      });
      if (frame.done && frame.ok === true) {
        outputReadout.set(output.join(' → ') || 'empty', 'success');
      } else if (failed) {
        outputReadout.set(output.length ? output.join(' → ') + ' (incomplete)' : 'cycle detected', 'error');
      } else {
        outputReadout.set(output.length ? output.join(' → ') : '–', 'default');
      }
    }

    const stepper = Lab.Stepper(stepHost, {
      frames: frames,
      render: render,
      explain: function (frame) { return frame.message; },
      autoplayMs: 900
    });

    presetSel.addEventListener('change', function () {
      stepper.setFrames(frames);
    });
    stepper.setFrames(frames);
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
