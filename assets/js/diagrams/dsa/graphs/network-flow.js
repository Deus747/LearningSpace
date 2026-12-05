/*!
 * Diagram: dsa/graphs/network-flow
 * Edmonds–Karp on a residual network: each frame is one BFS augmenting path, then the final cut.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/network-flow', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      stage.classList.add('dsa-graphs-proofs-managed-legend');
      stage.style.setProperty('--ls-fig-min','620px');
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        four: {name: 'Four-layer (23)', n: 6, s: 0, t: 5, edges: G.PRESETS.flow.edges, positions: G.PRESETS.flow.positions},
        two: {name: 'Two paths (4)', n: 4, s: 0, t: 3, edges: [[0, 1, 3], [0, 2, 2], [1, 3, 2], [2, 3, 3]], positions: G.circlePositions(4, {width: 480, height: 280})}
      };
      let presetKey = 'four';
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Flow network preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });
      const graphHost = el('div');
      const flowOut = el('p', {class: 'ui-formula'});
      const pathOut = el('p', {class: 'ui-formula'});
      const tableHost = el('div');
      const legend = Lab.legend([
        {role: 'active', label: 'augmenting path', glyph: '●'},
        {role: 'success', label: 'edge carrying flow / source side of the cut', glyph: '✓'},
        {role: 'error', label: 'cut edge (saturated)', glyph: '✗'},
        {role: 'candidate', label: 'reverse residual edge used', glyph: '◐'},
        {role: 'inactive', label: 'untouched', glyph: '○'}
      ]);

      function edgeTable(frame) {
        const p = presets[presetKey];
        const body = el('tbody');
        body.append(el('tr', {}, el('th', {text: 'edge'}), el('th', {text: 'capacity'}), el('th', {text: 'residual'}), el('th', {text: 'flow'})));
        for (const e of p.edges) {
          const residual = frame.residual[e[0]][e[1]];
          const flow = e[2] - residual;
          body.append(el('tr', {}, el('td', {text: e[0] + '→' + e[1]}), el('td', {text: String(e[2])}), el('td', {text: String(residual)}), el('td', {text: String(flow)})));
        }
        return body;
      }

      /**
       * GraphView puts every edge's weight at the segment midpoint, so the two
       * arcs of an antiparallel pair (1→2 and 2→1) print one label on top of
       * the other. Move each label a third of the way towards its own source;
       * the pair then sits at two distinct points on the same line, and no
       * other label is touched.
       */
      function spreadCoincidentLabels(view, edges) {
        if (!view || !view.parts || !view.parts.svg) return;
        const svg = view.parts.svg;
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

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true, caption: frame.status});
        flowOut.textContent = 'Flow = ' + frame.flow + (frame.bottleneck === null ? '' : '; bottleneck = ' + frame.bottleneck);
        pathOut.textContent = frame.path ? 'Augmenting path: ' + frame.path.join(' → ') : (frame.cut ? 'Min cut: source side {' + frame.cut.map(function (v, i) { return v ? i : null; }).filter(function (v) { return v !== null; }).join(', ') + '}' : 'No augmenting path found yet.');
        tableHost.replaceChildren(el('table', {class: 'lab-table'}, edgeTable(frame)));
      }

      function rebuild() {
        const p = presets[presetKey];
        frames = G.flowFrames(p.n, p.edges, p.s, p.t, {positions: p.positions, title: 'Edmonds–Karp'});
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-flow-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(el('label', {class: 'ui-check'}, 'Network', presetSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-flow-stepper'});
      stage.append(controls, graphHost, flowOut, pathOut, tableHost, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 260, directed: true, nodeRadius: 17});
      const updateGraph = graphView.update.bind(graphView);
      graphView.update = function (state) {
        updateGraph(state);
        spreadCoincidentLabels(graphView, (state && state.edges) || []);
      };
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
