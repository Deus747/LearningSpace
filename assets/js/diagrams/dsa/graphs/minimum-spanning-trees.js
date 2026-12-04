/*!
 * Diagram: dsa/graphs/minimum-spanning-trees
 * Kruskal's sorted-edge sweep with a union-find table, and Prim's frontier heap on the same graph.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/minimum-spanning-trees', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        mst: G.PRESETS.mst,
        small: {
          name: 'Four towns',
          n: 4,
          edges: [[0, 1, 1], [1, 2, 2], [2, 3, 3], [0, 3, 10], [0, 2, 5]],
          positions: G.circlePositions(4, {width: 520, height: 320})
        }
      };
      let presetKey = 'mst';
      let preset = presets.mst;
      let algorithm = 'kruskal';
      let start = 0;
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const algoSeg = Lab.ui.seg({
        label: 'Algorithm', value: 'kruskal',
        items: [{value: 'kruskal', label: 'Kruskal'}, {value: 'prim', label: 'Prim'}],
        onChange: function (value) { algorithm = value; rebuild(); }
      });
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () {
        presetKey = presetSelect.value;
        preset = presets[presetKey];
        start = 0;
        fillStarts();
        rebuild();
      });
      const startSelect = el('select', {'aria-label': 'Prim start vertex'});
      function fillStarts() {
        startSelect.replaceChildren();
        for (let i = 0; i < preset.n; i += 1) startSelect.append(el('option', {value: String(i), text: 'Start ' + i}));
        startSelect.value = String(start);
      }
      startSelect.addEventListener('change', function () { start = Number(startSelect.value); rebuild(); });
      const graphHost = el('div');
      const totalOut = el('p', {class: 'ui-formula'});
      const edgeHost = el('div');
      const sideHost = el('div');
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, el('h3', {text: 'Accepted edges'}), edgeHost), el('div', {}, el('h3', {text: 'Structure state'}), sideHost));
      const legend = Lab.legend([
        {role: 'active', label: 'edge being tested / added', glyph: '●'},
        {role: 'candidate', label: 'newest tree vertex', glyph: '◐'},
        {role: 'success', label: 'accepted tree edge or vertex', glyph: '✓'},
        {role: 'error', label: 'rejected edge (cycle)', glyph: '✗'},
        {role: 'inactive', label: 'not in the tree', glyph: '○'}
      ]);

      function edgeRows(frame) {
        const body = el('tbody');
        const rows = [];
        if (algorithm === 'kruskal') {
          for (const index of frame.chosen) {
            const e = preset.edges[index];
            rows.push(el('tr', {}, el('td', {text: e[0] + '–' + e[1]}), el('td', {text: String(e[2])})));
          }
        } else {
          for (const e of frame.chosen) rows.push(el('tr', {}, el('td', {text: e.u + '–' + e.v}), el('td', {text: String(e.w)})));
        }
        if (!rows.length) rows.push(el('tr', {}, el('td', {text: 'none yet'}), el('td', {text: '0'})));
        const head = el('tr', {}, el('th', {text: 'edge'}), el('th', {text: 'weight'}));
        body.append(head);
        for (const row of rows) body.append(row);
        return body;
      }

      function sideTable(frame) {
        if (algorithm === 'kruskal') {
          const head = el('tr', {}, el('th', {text: 'vertex'}), el('th', {text: 'parent'}), el('th', {text: 'rank'}));
          const body = el('tbody', {}, head);
          for (let i = 0; i < frame.parent.length; i += 1) {
            body.append(el('tr', {}, el('td', {text: String(i)}), el('td', {text: String(frame.parent[i])}), el('td', {text: String(frame.rank[i])})));
          }
          return body;
        }
        const head = el('tr', {}, el('th', {text: 'frontier (weight, vertex)'}));
        const body = el('tbody', {}, head);
        const row = el('tr', {}, el('td', {text: frame.heap.length ? frame.heap.map(function (x) { return '(' + x.d + ', ' + x.v + ')'; }).join('  ') : 'empty'}));
        body.append(row);
        return body;
      }

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: false, caption: frame.status});
        totalOut.textContent = 'Total weight ' + frame.weight + ' over ' + frame.chosen.length + ' edges' + (algorithm === 'kruskal' ? '; components left: ' + frame.components : '');
        const table = el('table', {class: 'lab-table'}, edgeRows(frame));
        edgeHost.replaceChildren(table);
        const side = el('table', {class: 'lab-table'}, sideTable(frame));
        sideHost.replaceChildren(side);
      }

      function rebuild() {
        frames = algorithm === 'kruskal'
          ? G.kruskalFrames(preset.n, preset.edges, {positions: preset.positions, title: "Kruskal's algorithm"})
          : G.primFrames(preset.n, preset.edges, start, {positions: preset.positions, title: "Prim's algorithm"});
        startSelect.disabled = algorithm !== 'prim';
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-mst-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(algoSeg.root, el('label', {class: 'ui-check'}, 'Graph', presetSelect), el('label', {class: 'ui-check'}, 'Prim start', startSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-mst-stepper'});
      stage.append(controls, graphHost, totalOut, lower, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 330, directed: false, nodeRadius: 18});
      fillStarts();
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
