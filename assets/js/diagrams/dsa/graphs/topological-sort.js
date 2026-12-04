/*!
 * Diagram: dsa/graphs/topological-sort
 * Kahn's in-degree peeling and the reverse-finishing-time order on the same DAG.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/topological-sort', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        dag: {name: 'Build DAG (6 vertices)', n: 6, edges: G.PRESETS.dag.edges, positions: G.PRESETS.dag.positions},
        cycle: {name: 'Cyclic graph (4 vertices)', n: 4, edges: [[0, 1], [1, 2], [2, 0], [2, 3]], positions: G.circlePositions(4, {width: 480, height: 280})}
      };
      let presetKey = 'dag';
      let algorithm = 'kahn';
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const algoSeg = Lab.ui.seg({
        label: 'Algorithm', value: 'kahn',
        items: [{value: 'kahn', label: "Kahn (in-degree)"}, {value: 'dfs', label: 'DFS finish times'}],
        onChange: function (value) { algorithm = value; rebuild(); }
      });
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });

      const graphHost = el('div');
      const orderOut = el('p', {class: 'ui-formula'});
      const table = el('table', {class: 'lab-table'});
      const tableHost = el('div', {class: 'ui-scroll'});
      const legend = Lab.legend([
        {role: 'active', label: 'vertex removed / placed now', glyph: '●'},
        {role: 'extra', label: 'ready in the queue', glyph: '◆'},
        {role: 'success', label: 'already removed', glyph: '✓'},
        {role: 'error', label: 'cycle remains', glyph: '✗'},
        {role: 'inactive', label: 'not yet ready', glyph: '○'}
      ]);

      function rows(frame) {
        const out = [];
        if (algorithm === 'kahn') {
          const head = el('tr', {}, el('th', {text: 'vertex'}));
          const initial = el('tr', {}, el('th', {text: 'initial in-degree'}));
          const current = el('tr', {}, el('th', {text: 'current in-degree'}));
          for (let i = 0; i < frame.initial.length; i += 1) {
            head.append(el('td', {text: String(i)}));
            initial.append(el('td', {text: String(frame.initial[i])}));
            current.append(el('td', {text: frame.order.indexOf(i) >= 0 ? '✓' : String(frame.indegree[i])}));
          }
          out.push(head, initial, current);
          out.push(el('tr', {}, el('th', {text: 'queue'}), el('td', {colspan: String(frame.initial.length), text: frame.queue.length ? frame.queue.join(', ') : 'empty'})));
        } else {
          const head = el('tr', {}, el('th', {text: 'vertex'}));
          const finish = el('tr', {}, el('th', {text: 'finish time'}));
          const placed = el('tr', {}, el('th', {text: 'in order'}));
          for (let i = 0; i < frame.finish.length; i += 1) {
            head.append(el('td', {text: String(i)}));
            finish.append(el('td', {text: String(frame.finish[i])}));
            const at = frame.order.indexOf(i);
            placed.append(el('td', {text: at < 0 ? '–' : String(at + 1)}));
          }
          out.push(head, finish, placed);
        }
        return out;
      }

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true, caption: frame.status});
        orderOut.textContent = 'Order so far: ' + (frame.order.length ? frame.order.join(' → ') : 'empty');
        table.replaceChildren(el('tbody', {}, rows(frame)));
        tableHost.replaceChildren(table);
      }

      function rebuild() {
        const p = presets[presetKey];
        frames = algorithm === 'kahn'
          ? G.topoKahnFrames(p.n, p.edges, {positions: p.positions, title: "Kahn's algorithm"})
          : G.topoDfsFrames(p.n, p.edges, {positions: p.positions, title: 'DFS finishing order'});
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-topo-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(algoSeg.root, el('label', {class: 'ui-check'}, 'Graph', presetSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-topo-stepper'});
      stage.append(controls, graphHost, orderOut, tableHost, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 330, directed: true, nodeRadius: 18});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
