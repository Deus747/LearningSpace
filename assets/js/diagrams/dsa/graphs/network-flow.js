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
        four: {name: 'Four-layer network (max flow 23)', n: 6, s: 0, t: 5, edges: G.PRESETS.flow.edges, positions: G.PRESETS.flow.positions},
        two: {name: 'Two disjoint paths (max flow 4)', n: 4, s: 0, t: 3, edges: [[0, 1, 3], [0, 2, 2], [1, 3, 2], [2, 3, 3]], positions: G.circlePositions(4, {width: 480, height: 280})}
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
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
