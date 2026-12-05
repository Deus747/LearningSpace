/*!
 * Diagram: dsa/graphs/flow-proof
 * Views: flow conservation, bipartite matching as flow, Ford–Fulkerson worst case.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/flow-proof', {
    requires: ['ui', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'conservation';
      stage.classList.add('dsa-graphs-proofs-managed-legend');

      /**
       * Edge weights sit at the segment midpoint, so the two arcs of an
       * antiparallel pair (1→2 and 2→1) print their flow/capacity labels on top
       * of each other. Put both labels a third of the way towards their own
       * source instead: same arcs, two readable positions.
       */
      function spreadCoincidentLabels(graphView, edges) {
        if (!graphView || !graphView.parts || !graphView.parts.svg) return;
        const svg = graphView.parts.svg;
        const texts = Array.from(svg.querySelectorAll('text.lab-graph-weight'));
        const boxes = Array.from(svg.querySelectorAll('rect.lab-graph-weight-bg'));
        const weighted = edges.filter(function (e) { return e.weight !== undefined && e.weight !== null && String(e.weight) !== ''; });
        const positions = {};
        for (const group of svg.querySelectorAll('.lab-graph-node')) {
          const match = /translate\(\s*(-?[\d.]+)[,\s]+(-?[\d.]+)\s*\)/.exec(group.getAttribute('transform') || '');
          if (match) positions[group.getAttribute('data-id')] = {x: Number(match[1]), y: Number(match[2])};
        }
        function place(index, t) {
          const e = weighted[index];
          const a = positions[String(e.from)];
          const b = positions[String(e.to)];
          const text = texts[index];
          const box = boxes[index];
          if (!a || !b || !text || !box) return;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t;
          text.setAttribute('x', String(x));
          text.setAttribute('y', String(y));
          const width = Number(box.getAttribute('width')) || 18;
          box.setAttribute('x', String(x - width / 2));
          box.setAttribute('y', String(y - 10));
        }
        const handled = new Set();
        weighted.forEach(function (e, i) {
          const reverse = weighted.findIndex(function (f) { return f.from === e.to && f.to === e.from; });
          if (reverse <= i) return;
          place(i, 0.37);
          place(reverse, 0.37);
          handled.add(i);
          handled.add(reverse);
        });
        // Crossing arcs can share an exact midpoint (0→4 and 1→3 in the
        // matching figure); fan those labels apart along their own segments.
        const groups = new Map();
        weighted.forEach(function (e, i) {
          if (handled.has(i)) return;
          const a = positions[String(e.from)];
          const b = positions[String(e.to)];
          if (!a || !b) return;
          const key = Math.round((a.x + b.x) / 2) + ',' + Math.round((a.y + b.y) / 2);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(i);
        });
        groups.forEach(function (items) {
          if (items.length < 2) return;
          items.forEach(function (i, k) {
            place(i, 0.5 + (k - (items.length - 1) / 2) * 0.28);
          });
        });
      }

      if (view === 'conservation') {
        const flow = G.PRESETS.flow;
        const data = M.flowConservation(flow.n, flow.edges, 0, 5);
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const graphView = new Lab.GraphView(graphHost, {width: 520, height: 270, directed: true, nodeRadius: 17});
        const updateGraph = graphView.update.bind(graphView);
        graphView.update = function (state) {
          updateGraph(state);
          spreadCoincidentLabels(graphView, (state && state.edges) || []);
        };
        const legend = Lab.legend([
          {role: 'active', label: 'source or sink', glyph: '●'},
          {role: 'success', label: 'internal vertex, in = out', glyph: '✓'},
          {role: 'candidate', label: 'edge label flow / capacity', glyph: '◐'}
        ]);
        const nodes = [];
        for (let v = 0; v < flow.n; v += 1) {
          const pos = flow.positions[v];
          nodes.push({id: v, label: String(v), x: pos.x, y: pos.y, role: v === 0 || v === 5 ? 'active' : 'success'});
        }
        const edges = flow.edges.map(function (e) {
          const f = Math.max(0, data.result.flow[e[0]][e[1]]);
          return {from: e[0], to: e[1], weight: f + '/' + e[2], directed: true, role: f > 0 ? 'candidate' : 'inactive'};
        });
        graphView.update({nodes: nodes, edges: edges, directed: true});
        const rows = data.rows.filter(function (r) { return r.v !== 0 && r.v !== 5; }).map(function (r) {
          return el('tr', {}, el('td', {text: String(r.v)}), el('td', {class: 'num', text: String(r.inflow)}), el('td', {class: 'num', text: String(r.outflow)}), el('td', {text: r.conserved ? '✓' : '✗'}));
        });
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Conservation per internal vertex'}),
          Lab.readout({label: 'Flow value', value: String(data.maxflow)}).root,
          el('table', {class: 'dsa-graphs-proofs-table'},
            el('thead', {}, el('tr', {}, el('th', {text: 'v'}), el('th', {text: 'in'}), el('th', {text: 'out'}), el('th', {text: '='}))),
            el('tbody', {}, rows)),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Source out = ' + data.rows[0].outflow + ', sink in = ' + data.rows[5].inflow + '; every internal vertex balances.'})
        );
        stage.append(panels, legend);
        return {update: function () {}, destroy: function () { graphView.destroy(); }};
      }

      if (view === 'matching') {
        const data = M.matchingNetwork();
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const graphView = new Lab.GraphView(graphHost, {width: 500, height: 280, directed: true, nodeRadius: 17});
        const updateGraph = graphView.update.bind(graphView);
        graphView.update = function (state) {
          updateGraph(state);
          spreadCoincidentLabels(graphView, (state && state.edges) || []);
        };
        const legend = Lab.legend([
          {role: 'active', label: 'source 6 / sink 7', glyph: '●'},
          {role: 'success', label: 'matched pair (unit flow)', glyph: '✓'},
          {role: 'inactive', label: 'unit-capacity non-matching edge', glyph: '○'}
        ]);
        const nodes = [];
        for (let v = 0; v < data.n; v += 1) {
          const pos = data.positions[v];
          nodes.push({id: v, label: String(v), x: pos.x, y: pos.y, role: v === data.s || v === data.t ? 'active' : 'default'});
        }
        const matched = new Set(data.matching.map(function (p) { return p[0] + '>' + p[1]; }));
        const matchedLeft = new Set(data.matching.map(function (p) { return p[0]; }));
        const matchedRight = new Set(data.matching.map(function (p) { return p[1]; }));
        const edges = data.edges.map(function (e) {
          const isMatch = matched.has(e[0] + '>' + e[1]) ||
            (e[0] === data.s && matchedLeft.has(e[1])) ||
            (e[1] === data.t && matchedRight.has(e[0]));
          return {from: e[0], to: e[1], weight: 1, directed: true, role: isMatch ? 'success' : 'inactive'};
        });
        graphView.update({nodes: nodes, edges: edges, directed: true});
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Matching as unit flow'}),
          Lab.readout({label: 'Matching size', value: String(data.matching.length)}).root,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Matched pairs: ' + data.matching.map(function (p) { return p[0] + '–' + p[1]; }).join(', ') + '; max flow ' + data.result.maxflow + ', min cut ' + data.result.cutValue + '.'}),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Each left and right vertex has capacity 1, so an integral flow selects a set of vertex-disjoint pairs.'})
        );
        stage.append(panels, legend);
        return {update: function () {}, destroy: function () { graphView.destroy(); }};
      }

      // FF worst case
      const data = M.ffBad();
      const controls = el('div', {class: 'lab-controls'});
      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
      const graphView = new Lab.GraphView(graphHost, {width: 460, height: 240, directed: true, nodeRadius: 17});
      const legend = Lab.legend([
        {role: 'active', label: 'source 0 / sink 3', glyph: '●'},
        {role: 'candidate', label: 'unit middle edge', glyph: '◐'},
        {role: 'inactive', label: 'large-capacity edge (label = capacity)', glyph: '○'}
      ]);
      const nodes = [0, 1, 2, 3].map(function (v) {
        return {id: v, label: String(v), x: data.positions[v].x, y: data.positions[v].y, role: v === 0 || v === 3 ? 'active' : 'default'};
      });
      const edges = data.edges.map(function (e) {
        return {from: e[0], to: e[1], weight: e[2], directed: true, role: e[2] === 1 ? 'candidate' : 'inactive'};
      });
      graphView.update({nodes: nodes, edges: edges, directed: true});
      side.replaceChildren(
        el('p', {class: 'dsa-graphs-proofs-title', text: 'Augmentations on the same network'}),
        el('div', {class: 'dsa-graphs-proofs-bars'},
          el('div', {class: 'dsa-graphs-proofs-bar-row'}, el('span', {text: 'Ford–Fulkerson'}), el('span', {class: 'dsa-graphs-proofs-bar'}, el('span', {class: 'dsa-graphs-proofs-bar', style: {display: 'block', width: '100%', background: 'var(--lab-error)', border: '1px solid var(--lab-error)'}})), el('span', {class: 'dsa-graphs-proofs-bar-val', text: '2000'})),
          el('div', {class: 'dsa-graphs-proofs-bar-row'}, el('span', {text: 'Edmonds–Karp'}), el('span', {class: 'dsa-graphs-proofs-bar'}, el('span', {class: 'dsa-graphs-proofs-bar', style: {display: 'block', width: '0.1%', background: 'var(--lab-success)', border: '1px solid var(--lab-success)'}})), el('span', {class: 'dsa-graphs-proofs-bar-val', text: '2'}))),
        el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Both algorithms reach value 2000. The adversarial alternating paths use the unit edge 1↔2 one unit at a time, so Ford–Fulkerson needs 2000 augmentations; Edmonds–Karp needs 2.'}),
        el('p', {class: 'dsa-graphs-proofs-note', text: 'Capacities: 0→1 and 0→2 are 1000, 1→2 is 1, 1→3 and 2→3 are 1000. The alternating path choice is the worst case for the augmenting-path method.'})
      );
      stage.append(controls, panels, legend);
      return {update: function () {}, destroy: function () { graphView.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
