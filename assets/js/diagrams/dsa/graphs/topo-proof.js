/*!
 * Diagram: dsa/graphs/topo-proof
 * Views: back-edge cycle witness, topological-order counts, longest path in a DAG.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  const DAG = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5]];

  Lab.diagram.define('dsa/graphs/topo-proof', {
    requires: ['ui', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'cycle';
      stage.classList.add('dsa-graphs-proofs-managed-legend');

      if (view === 'cycle') {
        const controls = el('div', {class: 'lab-controls'});
        const box = el('input', {type: 'checkbox', id: 'dsa-topo-cycle'});
        const label = el('label', {class: 'ui-check', for: 'dsa-topo-cycle'}, box, ' Add edge 3→1');
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const graphView = new Lab.GraphView(graphHost, {width: 520, height: 280, directed: true, nodeRadius: 17});
        const legend = Lab.legend([
          {role: 'success', label: 'tree edge', glyph: '✓'},
          {role: 'error', label: 'back edge / cycle', glyph: '✗'},
          {role: 'active', label: 'vertex on the cycle', glyph: '●'},
          {role: 'inactive', label: 'other edge', glyph: '○'}
        ]);
        function render() {
          const edges = box.checked ? DAG.concat([[3, 1]]) : DAG;
          const data = M.cycleWitness(6, edges);
          const nodes = [];
          for (let v = 0; v < 6; v += 1) {
            const pos = G.PRESETS.dag.positions[v];
            nodes.push({id: v, label: String(v), x: pos.x, y: pos.y,
              role: data.hasCycle && data.cycle.indexOf(v) >= 0 ? 'active' : 'default'});
          }
          const drawn = edges.map(function (e) {
            let role = 'inactive';
            if (data.backEdge && e[0] === data.backEdge.u && e[1] === data.backEdge.v) role = 'error';
            else if (data.hasCycle && data.cycle.some(function (v, i) { return i + 1 < data.cycle.length && data.cycle[i] === e[0] && data.cycle[i + 1] === e[1]; })) role = 'error';
            else if (data.disc[e[0]] < data.disc[e[1]] && data.fin[e[0]] > data.fin[e[1]]) role = 'success';
            return {from: e[0], to: e[1], directed: true, role: role};
          });
          graphView.update({nodes: nodes, edges: drawn, directed: true});
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Cycle test'}),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: data.hasCycle
              ? 'Back edge ' + data.backEdge.u + '→' + data.backEdge.v + '; cycle ' + data.cycle.join(' → ') + '. No topological order exists.'
              : 'No back edge: every edge goes from lower to higher finishing order, so a topological order exists.'}),
            el('p', {class: 'dsa-graphs-proofs-note', text: box.checked
              ? 'The added edge 3→1 returns to a grey ancestor in the DFS from 0; the graph is cyclic.'
              : 'The default six-vertex build DAG has seven edges and no back edge.'})
          );
        }
        box.addEventListener('change', render);
        controls.append(label);
        stage.append(controls, panels, legend);
        render();
        return {update: render, destroy: function () { graphView.destroy(); }};
      }

      if (view === 'orders') {
        const dags = {
          chain: {name: 'Chain 0→1→2', n: 3, edges: [[0, 1], [1, 2]]},
          fork: {name: 'Fork 0→{1,2,3}', n: 4, edges: [[0, 1], [0, 2], [0, 3]]},
          diamond: {name: 'Diamond 0→1,2→3', n: 4, edges: [[0, 1], [0, 2], [1, 3], [2, 3]]},
          build: {name: 'Build DAG (6 vertices)', n: 6, edges: DAG}
        };
        let key = 'build';
        const controls = el('div', {class: 'lab-controls'});
        const select = el('select', {'aria-label': 'DAG'});
        Object.keys(dags).forEach(function (k) { select.append(el('option', {value: k, text: dags[k].name})); });
        select.value = key;
        const bars = el('div', {class: 'dsa-graphs-proofs-bars'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const note = el('p', {class: 'dsa-graphs-proofs-note'});
        function render() {
          const counts = {};
          let max = 1;
          Object.keys(dags).forEach(function (k) {
            const d = dags[k];
            counts[k] = G.countTopoOrders(d.n, d.edges);
            max = Math.max(max, counts[k]);
          });
          bars.replaceChildren();
          Object.keys(dags).forEach(function (k) {
            bars.append(el('div', {class: 'dsa-graphs-proofs-bar-row'},
              el('span', {text: dags[k].name}),
              el('span', {class: 'dsa-graphs-proofs-bar', style: {display: 'block'}}, el('span', {class: 'dsa-graphs-proofs-bar', style: {display: 'block', width: (100 * counts[k] / max) + '%', background: k === key ? 'var(--lab-active)' : 'var(--lab-inactive-fill)', border: '1px solid ' + (k === key ? 'var(--lab-active)' : 'var(--lab-inactive)')}})),
              el('span', {class: 'dsa-graphs-proofs-bar-val', text: String(counts[k])})
            ));
          });
          const d = dags[key];
          const order = G.topoKahn(d.n, d.edges).order;
          status.textContent = d.name + ': ' + counts[key] + ' topological order(s). One order is ' + order.join(' → ') + '.';
          note.textContent = 'Counts are exact enumerations of the subset recurrence; the six-vertex build DAG has ' + counts.build + '.';
        }
        select.addEventListener('change', function () { key = select.value; render(); });
        controls.append(el('label', {class: 'ui-check'}, 'DAG', select));
        stage.append(controls, bars, status, note, Lab.legend([
          {role: 'active', label: 'selected DAG: exact count', glyph: '■'},
          {role: 'inactive', label: 'other DAGs on the same count scale', glyph: '□'}
        ]));
        render();
        return {update: render};
      }

      // longest path
      const frames = M.longestPathFrames(6, DAG, 0, {positions: G.PRESETS.dag.positions}).frames;
      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
      const stepperHost = el('div');
      const legend = Lab.legend([
        {role: 'active', label: 'vertex processed in topological order', glyph: '●'},
        {role: 'success', label: 'relaxing edge / predecessor', glyph: '✓'},
        {role: 'inactive', label: 'already processed', glyph: '–'}
      ]);
      const graphView = new Lab.GraphView(graphHost, {width: 520, height: 280, directed: true, nodeRadius: 17});
      let stepper = null;
      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true});
        const rows = [];
        for (let v = 0; v < 6; v += 1) {
          rows.push(el('tr', {}, el('td', {text: String(v)}), el('td', {class: 'num', text: frame.dist[v] === null ? '−∞' : String(frame.dist[v])}), el('td', {class: 'num', text: frame.parent[v] < 0 ? '–' : String(frame.parent[v])})));
        }
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Longest distance from 0'}),
          el('table', {class: 'dsa-graphs-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'v'}), el('th', {text: 'dist'}), el('th', {text: 'parent'}))), el('tbody', {}, rows)),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Topological order: ' + frames[frames.length - 1].order.join(', ') + '. Each vertex is final when processed.'})
        );
      }
      stage.append(panels, legend, stepperHost);
      stepper = Lab.Stepper(stepperHost, {
        frames: frames,
        render: render,
        explain: function (frame) { return frame.status; }
      });
      return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); graphView.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
