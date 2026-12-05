/*!
 * Diagram: dsa/graphs/bellman-ford
 * One frame per complete relaxation round; the distance table and the edges updated in that round.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/bellman-ford', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      stage.classList.add('dsa-graphs-proofs-managed-legend');
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        weighted: {name: 'Non-negative network', n: 6, edges: G.PRESETS.weighted.edges, positions: G.PRESETS.weighted.positions},
        negative: {name: 'Negative edge, no negative cycle', n: 4, edges: G.PRESETS.negative.edges, positions: G.PRESETS.negative.positions}
      };
      let presetKey = 'negative';
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });
      const graphHost = el('div');
      const tableHost = el('div');
      const legend = Lab.legend([
        {role: 'active', label: 'source of a relaxation this round', glyph: '●'},
        {role: 'success', label: 'vertex with a finite distance', glyph: '✓'},
        {role: 'inactive', label: 'still unreachable', glyph: '○'},
        {role: 'error', label: 'negative cycle remains', glyph: '✗'}
      ]);

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true});
        const head = el('tr', {}, el('th', {text: 'vertex'}));
        const dist = el('tr', {}, el('th', {text: 'distance'}));
        for (let i = 0; i < frame.dist.length; i += 1) {
          head.append(el('td', {text: String(i)}));
          dist.append(el('td', {text: frame.dist[i] === null ? '∞' : String(frame.dist[i])}));
        }
        const round = el('tr', {}, el('th', {text: 'round'}), el('td', {colspan: String(frame.dist.length), text: String(frame.round) + (frame.changed.length ? '; updated ' + frame.changed.join(', ') : '; no update')}));
        tableHost.replaceChildren(el('table', {class: 'dsa-graphs-proofs-table'}, el('tbody', {}, head, dist, round)));
      }

      function rebuild() {
        const p = presets[presetKey];
        frames = G.bellmanFrames(p.n, p.edges, 0, {positions: p.positions, title: 'Bellman–Ford rounds'});
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-bf-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(el('label', {class: 'ui-check'}, 'Graph', presetSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-bf-stepper'});
      stage.append(controls, graphHost, tableHost, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 540, height: 300, directed: true, nodeRadius: 18});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
