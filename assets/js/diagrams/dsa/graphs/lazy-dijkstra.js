/*!
 * Diagram: dsa/graphs/lazy-dijkstra
 * The heap history of a lazy-deletion Dijkstra: queued, settled and stale entries.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/lazy-dijkstra', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        weighted: {name: 'Weighted network', n: 6, edges: G.PRESETS.weighted.edges, positions: G.PRESETS.weighted.positions},
        layered: {name: 'Six-vertex layered graph', n: 6, edges: [[0, 1, 2], [0, 2, 10], [1, 2, 3], [1, 3, 8], [2, 3, 1], [3, 4, 2], [4, 5, 1], [2, 5, 12]], positions: G.PRESETS.weighted.positions}
      };
      let presetKey = 'layered';
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });
      const graphHost = el('div');
      const heapHost = el('div');
      const distHost = el('div', {class: 'ui-scroll'});
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, el('h3', {text: 'Heap history (last 10)'}), heapHost), el('div', {}, el('h3', {text: 'Final distances'}), distHost));
      const legend = Lab.legend([
        {role: 'success', label: 'entry settled', glyph: '✓'},
        {role: 'candidate', label: 'entry queued', glyph: '◐'},
        {role: 'error', label: 'stale entry discarded', glyph: '✗'},
        {role: 'active', label: 'vertex being processed', glyph: '●'}
      ]);

      function buildFrames() {
        return G.dijkstraFrames(presets[presetKey].n, presets[presetKey].edges, 0, {positions: presets[presetKey].positions, title: 'Lazy Dijkstra'});
      }

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true, caption: frame.status});
        const hist = frame.history.slice(-10);
        const list = el('ol', {class: 'dsa-graphs-heap-list'});
        for (const item of hist) {
          list.append(el('li', {
            class: 'role-' + (item.state === 'stale' ? 'error' : item.state === 'settled' ? 'success' : 'candidate'),
            text: '(' + item.d + ', v' + item.v + ') — ' + item.state
          }));
        }
        if (!hist.length) list.append(el('li', {text: 'empty'}));
        heapHost.replaceChildren(list);
        const stale = frame.history.filter(function (x) { return x.state === 'stale'; }).length;
        const pushes = frame.history.length;
        const dist = el('table', {class: 'lab-table'});
        const head = el('tr', {}, el('th', {text: 'vertex'}));
        const row = el('tr', {}, el('th', {text: 'dist'}));
        for (let i = 0; i < frame.dist.length; i += 1) {
          head.append(el('td', {text: String(i)}));
          row.append(el('td', {text: frame.dist[i] === null ? '∞' : String(frame.dist[i])}));
        }
        dist.append(el('tbody', {}, head, row));
        distHost.replaceChildren(el('p', {class: 'ui-formula', text: 'pushes ' + pushes + ', stale pops ' + stale + ', heap size ' + frame.heap.length}), el('div', {class: 'ui-scroll'}, dist));
      }

      function rebuild() {
        frames = buildFrames();
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-lazy-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(el('label', {class: 'ui-check'}, 'Graph', presetSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-lazy-stepper'});
      stage.append(controls, graphHost, lower, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 330, directed: true, nodeRadius: 18});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
