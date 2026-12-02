/*!
 * Lesson logic — DSA 18: topological sorting and cycle detection.
 *
 * Pure API (Node-safe, no DOM):
 *   GRAPHS -> {dag, cycle}; each {label, vertices, edges}
 *       Directed edges are [from, to] pairs; vertices are A–F.
 *   makeDigraph(vertices, edges) -> {vertices, edges, adj, indegree}
 *       `adj[v]` is sorted; `indegree` counts incoming edges.
 *   kahn(graph) -> {order, indegree, processed, cyclic}
 *       FIFO removal of indegree-zero vertices; `indegree` is the final copy.
 *   dfsTopological(graph) -> {order, finish, color, cycle}
 *       Colour DFS. `finish` is postorder; `order` reverses it when acyclic.
 *       On a cycle, `order` is [] and `cycle` is a closed vertex path.
 *   directedCycle(graph) -> string[] | null
 *   undirectedCycle(vertices, edges) -> boolean
 *       Simple undirected graphs only: skips the single parent edge.
 *   kahnFrames(graph) -> frame[]
 *   dfsFrames(graph) -> frame[]
 *       Kahn frames: {phase, current, order, frontier, indegree, edgeRoles,
 *                     cycle?, remaining?, message}
 *       DFS frames:  {phase, current, color, stack, finish, parent, backEdge,
 *                     cycle, order?, message}
 *       phase is 'start' | 'visit' | 'done' for Kahn,
 *       'start' | 'enter' | 'finish' | 'done' for DFS, plus 'cycle' and
 *       'back' where a cycle is found. Every snapshot is an independent copy.
 *
 * DOM (requires core.js and tree-viz.js):
 *   Mounts #topological-sort-lab once: algorithm/graph selects, Lab.GraphView,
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
    dag: {
      label: 'DAG',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      edges: [
        ['A', 'C'], ['B', 'C'], ['B', 'D'],
        ['C', 'E'], ['D', 'F'], ['E', 'F']
      ]
    },
    cycle: {
      label: 'DAG plus E → A',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      edges: [
        ['A', 'C'], ['B', 'C'], ['B', 'D'],
        ['C', 'E'], ['D', 'F'], ['E', 'F'], ['E', 'A']
      ]
    }
  };

  function makeDigraph(vertices, edges) {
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
    const ordered = vertices.slice().sort();
    const adj = {};
    const indegree = {};
    for (const vertex of ordered) {
      adj[vertex] = [];
      indegree[vertex] = 0;
    }
    for (const edge of edges) {
      if (!Array.isArray(edge) || edge.length !== 2) {
        throw new TypeError('each edge must be a [from, to] pair');
      }
      const u = edge[0];
      const v = edge[1];
      if (!seen.has(u) || !seen.has(v)) {
        throw new RangeError('edge endpoint is not a vertex: ' + u + '→' + v);
      }
      adj[u].push(v);
      indegree[v] += 1;
    }
    for (const vertex of ordered) adj[vertex].sort();
    return {vertices: ordered, edges: edges.slice(), adj: adj, indegree: indegree};
  }

  function checkGraph(graph) {
    if (!graph || !Array.isArray(graph.vertices) || !graph.adj ||
        !graph.indegree || typeof graph.adj !== 'object') {
      throw new TypeError('graph must be {vertices, adj, indegree}');
    }
    return graph;
  }

  function edgeKey(u, v) {
    return u + '>' + v;
  }

  function buildCycle(u, v, parent) {
    const path = [u];
    let current = u;
    while (current !== v) {
      current = parent[current];
      if (current === undefined || current === null) return [v, u, v];
      path.push(current);
    }
    path.reverse();
    path.push(v);
    return path;
  }

  function kahn(graph) {
    checkGraph(graph);
    const indegree = copyObject(graph.indegree);
    const queue = graph.vertices.filter(function (vertex) {
      return indegree[vertex] === 0;
    });
    const order = [];
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      order.push(u);
      for (const v of graph.adj[u]) {
        indegree[v] -= 1;
        if (indegree[v] === 0) queue.push(v);
      }
    }
    return {
      order: order,
      indegree: indegree,
      processed: order.length,
      cyclic: order.length < graph.vertices.length
    };
  }

  function dfsTopological(graph) {
    checkGraph(graph);
    const color = {};
    for (const vertex of graph.vertices) color[vertex] = 'white';
    const parent = {};
    const finish = [];
    let cycle = null;

    function visit(u) {
      color[u] = 'gray';
      for (const v of graph.adj[u]) {
        if (cycle) return;
        if (color[v] === 'white') {
          parent[v] = u;
          visit(v);
          if (cycle) return;
        } else if (color[v] === 'gray') {
          cycle = buildCycle(u, v, parent);
          return;
        }
      }
      color[u] = 'black';
      finish.push(u);
    }

    for (const root of graph.vertices) {
      if (color[root] !== 'white') continue;
      visit(root);
      if (cycle) break;
    }
    return {
      order: cycle ? [] : finish.slice().reverse(),
      finish: finish,
      color: color,
      cycle: cycle
    };
  }

  function directedCycle(graph) {
    return dfsTopological(graph).cycle;
  }

  function undirectedCycle(vertices, edges) {
    if (!Array.isArray(vertices)) throw new TypeError('vertices must be an array');
    if (!Array.isArray(edges)) throw new TypeError('edges must be an array');
    const seenVertices = new Set();
    for (const vertex of vertices) {
      if (typeof vertex !== 'string' || vertex.length === 0) {
        throw new TypeError('each vertex must be a non-empty string');
      }
      if (seenVertices.has(vertex)) throw new RangeError('duplicate vertex: ' + vertex);
      seenVertices.add(vertex);
    }
    const ordered = vertices.slice().sort();
    const adj = {};
    for (const vertex of ordered) adj[vertex] = [];
    for (const edge of edges) {
      if (!Array.isArray(edge) || edge.length !== 2) {
        throw new TypeError('each edge must be a [from, to] pair');
      }
      const u = edge[0];
      const v = edge[1];
      if (!seenVertices.has(u) || !seenVertices.has(v)) {
        throw new RangeError('edge endpoint is not a vertex: ' + u + '–' + v);
      }
      adj[u].push(v);
      if (v !== u) adj[v].push(u);
    }
    for (const vertex of ordered) adj[vertex].sort();

    const seen = new Set();
    for (const root of ordered) {
      if (seen.has(root)) continue;
      seen.add(root);
      const stack = [{u: root, parent: null, next: 0}];
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.next >= adj[top.u].length) {
          stack.pop();
          continue;
        }
        const v = adj[top.u][top.next];
        top.next += 1;
        if (v === top.parent) continue;
        if (seen.has(v)) return true;
        seen.add(v);
        stack.push({u: v, parent: top.u, next: 0});
      }
    }
    return false;
  }

  function kahnFrames(graph) {
    checkGraph(graph);
    const indegree = copyObject(graph.indegree);
    const queue = graph.vertices.filter(function (vertex) {
      return indegree[vertex] === 0;
    });
    const order = [];
    const edgeRoles = {};
    const frames = [{
      phase: 'start',
      current: null,
      order: [],
      frontier: queue.slice(),
      indegree: copyObject(indegree),
      edgeRoles: {},
      message: graph.vertices.length === 0
        ? 'The graph is empty; the topological order is empty.'
        : queue.length
          ? 'Initial queue (indegree 0): ' + queue.join(', ') + '.'
          : 'No vertex has indegree 0; every vertex is blocked by an incoming edge.'
    }];
    for (let head = 0; head < queue.length; head += 1) {
      const u = queue[head];
      order.push(u);
      const freed = [];
      for (const v of graph.adj[u]) {
        indegree[v] -= 1;
        edgeRoles[edgeKey(u, v)] = 'success';
        if (indegree[v] === 0) {
          queue.push(v);
          freed.push(v);
        }
      }
      frames.push({
        phase: 'visit',
        current: u,
        order: order.slice(),
        frontier: queue.slice(head + 1),
        indegree: copyObject(indegree),
        edgeRoles: copyObject(edgeRoles),
        message: 'Remove ' + u + ' and delete its outgoing edges. ' +
          (freed.length ? 'New indegree-0 vertices: ' + freed.join(', ') + '.' : 'No new source appears.')
      });
    }
    const cyclic = order.length < graph.vertices.length;
    let cycle = null;
    let remaining = [];
    if (cyclic) {
      remaining = graph.vertices.filter(function (vertex) {
        return order.indexOf(vertex) < 0;
      });
      cycle = directedCycle(graph);
      if (cycle) {
        for (let i = 0; i < cycle.length - 1; i += 1) {
          edgeRoles[edgeKey(cycle[i], cycle[i + 1])] = 'error';
        }
      }
    }
    frames.push({
      phase: cyclic ? 'cycle' : 'done',
      current: null,
      order: order.slice(),
      frontier: [],
      indegree: copyObject(indegree),
      edgeRoles: copyObject(edgeRoles),
      cycle: cycle,
      remaining: remaining,
      message: cyclic
        ? 'Queue empty after ' + order.length + ' of ' + graph.vertices.length +
          ' vertices. ' + remaining.join(', ') + ' still have positive indegree, so a cycle exists' +
          (cycle ? ': ' + cycle.join(' → ') + '.' : '.')
        : graph.vertices.length === 0
          ? 'The graph is empty; the topological order is empty.'
          : 'All ' + order.length + ' vertices removed. Topological order: ' + order.join(', ') + '.'
    });
    return frames;
  }

  function dfsFrames(graph) {
    checkGraph(graph);
    const color = {};
    for (const vertex of graph.vertices) color[vertex] = 'white';
    const parent = {};
    const finish = [];
    const stack = [];
    let cycle = null;
    const frames = [{
      phase: 'start',
      current: null,
      color: copyObject(color),
      stack: [],
      finish: [],
      parent: {},
      backEdge: null,
      cycle: null,
      message: 'All vertices are white. Enter each unvisited root in sorted order.'
    }];

    function visit(u) {
      color[u] = 'gray';
      stack.push(u);
      frames.push({
        phase: 'enter',
        current: u,
        color: copyObject(color),
        stack: stack.slice(),
        finish: finish.slice(),
        parent: copyObject(parent),
        backEdge: null,
        cycle: null,
        message: 'Enter ' + u + ': paint it gray and push it on the recursion stack.'
      });
      for (const v of graph.adj[u]) {
        if (cycle) return;
        if (color[v] === 'white') {
          parent[v] = u;
          visit(v);
          if (cycle) return;
        } else if (color[v] === 'gray') {
          cycle = buildCycle(u, v, parent);
          frames.push({
            phase: 'back',
            current: u,
            color: copyObject(color),
            stack: stack.slice(),
            finish: finish.slice(),
            parent: copyObject(parent),
            backEdge: [u, v],
            cycle: cycle.slice(),
            message: 'Edge ' + u + ' → ' + v + ' points to a gray ancestor. ' +
              'This back edge proves the cycle ' + cycle.join(' → ') + '.'
          });
          return;
        }
      }
      color[u] = 'black';
      finish.push(u);
      stack.pop();
      frames.push({
        phase: 'finish',
        current: null,
        color: copyObject(color),
        stack: stack.slice(),
        finish: finish.slice(),
        parent: copyObject(parent),
        backEdge: null,
        cycle: null,
        message: 'Finish ' + u + ': paint it black and append it to the finish order. ' +
          'Its outgoing edges are fully explored.'
      });
    }

    for (const root of graph.vertices) {
      if (color[root] !== 'white') continue;
      visit(root);
      if (cycle) break;
    }

    if (cycle) {
      frames.push({
        phase: 'cycle',
        current: null,
        color: copyObject(color),
        stack: stack.slice(),
        finish: finish.slice(),
        parent: copyObject(parent),
        backEdge: null,
        cycle: cycle.slice(),
        order: [],
        message: 'A back edge exists, so the graph is not a DAG. No topological order exists; ' +
          'for example ' + cycle.join(' → ') + ' returns to its start.'
      });
    } else if (graph.vertices.length === 0) {
      frames.push({
        phase: 'done',
        current: null,
        color: copyObject(color),
        stack: [],
        finish: [],
        parent: {},
        backEdge: null,
        cycle: null,
        order: [],
        message: 'The graph is empty; there is nothing to visit and the order is empty.'
      });
    } else {
      const order = finish.slice().reverse();
      frames.push({
        phase: 'done',
        current: null,
        color: copyObject(color),
        stack: [],
        finish: finish.slice(),
        parent: copyObject(parent),
        backEdge: null,
        cycle: null,
        order: order,
        message: 'No back edge. Finish order ' + finish.join(', ') +
          ' reversed is ' + order.join(', ') + ', a valid topological order.'
      });
    }
    return frames;
  }

  Lab.lessons.topologicalSort = {
    GRAPHS: GRAPHS,
    makeDigraph: makeDigraph,
    kahn: kahn,
    dfsTopological: dfsTopological,
    directedCycle: directedCycle,
    undirectedCycle: undirectedCycle,
    kahnFrames: kahnFrames,
    dfsFrames: dfsFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountTopoLab(host) {
    const algorithmSelect = host.querySelector('#topological-sort-algorithm');
    const graphSelect = host.querySelector('#topological-sort-graph');
    const viewHost = host.querySelector('#topological-sort-view');
    const frontierHost = host.querySelector('#topological-sort-frontier');
    const readoutHost = host.querySelector('#topological-sort-readouts');
    const stepsHost = host.querySelector('#topological-sort-steps');
    const legendHost = host.querySelector('#topological-sort-legend');
    const statusEl = host.querySelector('#topological-sort-status');
    const resetButton = host.querySelector('#topological-sort-reset');
    if (!algorithmSelect || !graphSelect || !viewHost || !frontierHost ||
        !readoutHost || !stepsHost) return;

    const graphView = new Lab.GraphView(viewHost, {
      width: 560, height: 340, directed: true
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
        label: kind === 'queue' ? 'Kahn queue: front on the left' : 'Recursion stack: top on the right'
      });
    }

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'current vertex or next to process', glyph: '●'},
        {role: 'candidate', label: 'waiting in the queue or on the stack', glyph: '○'},
        {role: 'success', label: 'removed from the graph or finished', glyph: '✓'},
        {role: 'inactive', label: 'not reached yet', glyph: '–'},
        {role: 'error', label: 'back edge, cycle vertex or blocked vertex', glyph: '✗'}
      ]));
    }

    let graph = null;
    let graphEdges = [];
    let mode = 'kahn';

    function cycleEdges(cycle) {
      const keys = new Set();
      if (!Array.isArray(cycle)) return keys;
      for (let i = 0; i < cycle.length - 1; i += 1) {
        keys.add(edgeKey(cycle[i], cycle[i + 1]));
      }
      return keys;
    }

    function paint(frame) {
      if (!graph || !frame) return;
      ensureFrontier(mode === 'kahn' ? 'queue' : 'stack');
      const onCycle = cycleEdges(frame.cycle);
      const ordered = new Set(frame.order || []);
      const frontier = new Set(frame.frontier || frame.stack || []);
      const remaining = new Set(frame.remaining || []);

      const nodes = graph.vertices.map(function (vertex) {
        let role = 'inactive';
        let badge;
        if (mode === 'kahn') {
          badge = 'in=' + frame.indegree[vertex];
          if (vertex === frame.current) role = 'active';
          else if (ordered.has(vertex)) role = 'success';
          else if (frontier.has(vertex)) role = 'candidate';
          else if (frame.phase === 'cycle' && remaining.has(vertex)) role = 'error';
        } else {
          badge = String(frame.color[vertex]).charAt(0).toUpperCase();
          if (frame.phase === 'cycle' && frame.cycle && frame.cycle.indexOf(vertex) >= 0) {
            role = 'error';
          } else if (vertex === frame.current) {
            role = 'active';
          } else if (frame.color[vertex] === 'gray') {
            role = 'candidate';
          } else if (frame.color[vertex] === 'black') {
            role = 'success';
          }
        }
        return {id: vertex, label: vertex, role: role, badge: badge};
      });

      const treeEdges = new Set();
      if (mode === 'dfs' && frame.parent) {
        for (const vertex of Object.keys(frame.parent)) {
          const parent = frame.parent[vertex];
          if (parent) treeEdges.add(edgeKey(parent, vertex));
        }
      }

      const edges = graphEdges.map(function (edge) {
        const key = edgeKey(edge[0], edge[1]);
        let role = 'default';
        if (onCycle.has(key)) role = 'error';
        else if (mode === 'kahn' && frame.edgeRoles && frame.edgeRoles[key]) {
          role = frame.edgeRoles[key];
        } else if (mode === 'dfs' && treeEdges.has(key)) {
          role = 'success';
        }
        if (mode === 'dfs' && frame.backEdge &&
            frame.backEdge[0] === edge[0] && frame.backEdge[1] === edge[1]) {
          role = 'error';
        }
        return {from: edge[0], to: edge[1], role: role};
      });

      graphView.update({
        nodes: nodes,
        edges: edges,
        directed: true,
        caption: mode === 'kahn'
          ? 'Kahn: remove an indegree-0 vertex, then delete its outgoing edges. Badges show current indegrees.'
          : 'DFS colours: W = white (undiscovered), G = gray (on the stack), B = black (finished).'
      });

      const items = mode === 'kahn' ? frame.frontier : frame.stack;
      const roles = {};
      items.forEach(function (_, index) {
        const next = mode === 'kahn' ? index === 0 : index === items.length - 1;
        roles[index] = next ? 'active' : 'candidate';
      });
      frontierView.update({
        items: items,
        roles: roles,
        caption: mode === 'kahn'
          ? 'FIFO order: the front is removed next; newly freed vertices join the back.'
          : 'The stack is the current gray path; the top is the active call.'
      });

      if (readoutHost) {
        Lab.clear(readoutHost);
        if (mode === 'kahn') {
          readoutHost.append(Lab.readout({
            label: 'removed', value: orderLength(frame) + ' / ' + graph.vertices.length
          }).root);
          readoutHost.append(Lab.readout({
            label: 'queue', value: String((frame.frontier || []).length),
            tone: (frame.frontier || []).length ? 'candidate' : 'default'
          }).root);
          readoutHost.append(Lab.readout({
            label: 'queue order', value: (frame.order || []).join(' ') || '—',
            tone: (frame.order || []).length ? 'active' : 'default'
          }).root);
        } else {
          readoutHost.append(Lab.readout({
            label: 'finished', value: (frame.finish || []).length + ' / ' + graph.vertices.length
          }).root);
          readoutHost.append(Lab.readout({
            label: 'stack depth', value: String((frame.stack || []).length),
            tone: (frame.stack || []).length ? 'candidate' : 'default'
          }).root);
          readoutHost.append(Lab.readout({
            label: 'finish order', value: (frame.finish || []).join(' ') || '—',
            tone: (frame.finish || []).length ? 'active' : 'default'
          }).root);
        }
        readoutHost.append(Lab.readout({
          label: 'topological order',
          value: frame.order && frame.order.length ? frame.order.join(' ') : '—',
          tone: frame.order && frame.order.length ? 'success' : 'inactive'
        }).root);
        readoutHost.append(Lab.readout({
          label: 'cycle found',
          value: frame.phase === 'cycle' || frame.phase === 'back' ? 'yes'
            : frame.phase === 'done' ? 'no' : '—',
          tone: frame.phase === 'cycle' || frame.phase === 'back' ? 'error' : 'default'
        }).root);
      }

      if (statusEl) statusEl.textContent = frame.message;
    }

    function orderLength(frame) {
      return frame.order ? frame.order.length : 0;
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint,
      explain: function () { return ''; }
    });

    function rebuild() {
      const key = has(GRAPHS, graphSelect.value) ? graphSelect.value : 'dag';
      const spec = GRAPHS[key];
      graph = makeDigraph(spec.vertices, spec.edges);
      graphEdges = spec.edges;
      mode = algorithmSelect.value === 'dfs' ? 'dfs' : 'kahn';
      ensureFrontier(mode === 'kahn' ? 'queue' : 'stack');
      stepper.setFrames(mode === 'kahn' ? kahnFrames(graph) : dfsFrames(graph));
    }

    algorithmSelect.addEventListener('change', rebuild);
    graphSelect.addEventListener('change', rebuild);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        algorithmSelect.value = 'kahn';
        graphSelect.value = 'dag';
        rebuild();
      });
    }

    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('topological-sort-lab', mountTopoLab);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      const host = document.getElementById('topological-sort-lab');
      if (host) mountTopoLab(host);
    }, {once: true});
  } else {
    const host = document.getElementById('topological-sort-lab');
    if (host) mountTopoLab(host);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
