/*!
 * Diagram: dsa/graphs/mst-proof
 * Views: cut property, sorted Kruskal list, equal-weight MST pair.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/mst-proof', {
    requires: ['ui', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'cut';
      const MST = G.PRESETS.mst.edges;
      stage.classList.add('dsa-graphs-proofs-managed-legend');

      if (view === 'cut') {
        const cuts = {
          left: {name: 'S = {0,1,2}', side: [true, true, true, false, false, false]},
          right: {name: 'S = {0,4,5}', side: [true, false, false, false, true, true]}
        };
        let key = 'left';
        const controls = el('div', {class: 'lab-controls'});
        const select = el('select', {'aria-label': 'Cut'});
        Object.keys(cuts).forEach(function (k) { select.append(el('option', {value: k, text: cuts[k].name})); });
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const graphView = new Lab.GraphView(graphHost, {width: 520, height: 280, directed: false, nodeRadius: 17});
        const legend = Lab.legend([
          {role: 'success', label: 'vertex in S', glyph: '✓'},
          {role: 'inactive', label: 'vertex in T', glyph: '○'},
          {role: 'candidate', label: 'edge crossing the cut', glyph: '◐'},
          {role: 'active', label: 'light crossing edge (safe)', glyph: '●'}
        ]);
        function render() {
          const cut = cuts[key];
          const cp = M.cutProperty(6, MST, cut.side);
          const nodes = [];
          for (let v = 0; v < 6; v += 1) {
            const pos = G.PRESETS.mst.positions[v];
            nodes.push({id: v, label: String(v), x: pos.x, y: pos.y, role: cut.side[v] ? 'success' : 'inactive'});
          }
          const edges = MST.map(function (e) {
            const crossing = cut.side[e[0]] !== cut.side[e[1]];
            const light = cp.light && cp.light.u === e[0] && cp.light.v === e[1];
            return {from: e[0], to: e[1], weight: e[2], role: light ? 'active' : crossing ? 'candidate' : 'default'};
          });
          graphView.update({nodes: nodes, edges: edges, directed: false});
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Cut and light edge'}),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Light crossing edge ' + cp.light.u + '–' + cp.light.v + ' of weight ' + cp.light.w + ' is safe: some MST contains it.'}),
            el('table', {class: 'dsa-graphs-proofs-table'},
              el('thead', {}, el('tr', {}, el('th', {text: 'crossing edge'}), el('th', {text: 'weight'}))),
              el('tbody', {}, cp.crossing.map(function (e) { return el('tr', {}, el('td', {text: e.u + '–' + e.v}), el('td', {class: 'num', text: String(e.w)})); }))),
            el('p', {class: 'dsa-graphs-proofs-note', text: cp.crossing.length + ' crossing edges, total ' + cp.sum + '; |S| = ' + cp.inside + ', |T| = ' + (6 - cp.inside) + '.'})
          );
        }
        select.addEventListener('change', function () { key = select.value; render(); });
        controls.append(el('label', {class: 'ui-check'}, 'Cut', select));
        stage.append(controls, panels, legend);
        render();
        return {update: render, destroy: function () { graphView.destroy(); }};
      }

      if (view === 'kruskal-list') {
        const frames = M.kruskalListFrames(6, MST);
        const host = el('div', {class: 'ui-scroll'});
        const readouts = el('div', {class: 'dsa-graphs-proofs-readouts'});
        const stepperHost = el('div');
        let stepper = null;
        function render(frame) {
          readouts.replaceChildren(
            Lab.readout({label: 'Total weight', value: String(frame.weight)}).root,
            Lab.readout({label: 'Components', value: String(frame.components)}).root,
            Lab.readout({label: 'Accepted', value: String(frame.chosen.length)}).root
          );
          const rows = frame.order.map(function (e) {
            const glyph = e.state === 'success' ? '✓' : e.state === 'error' ? '✗' : e.state === 'active' ? '▶' : '·';
            return el('tr', {class: 'role-' + (e.state === 'success' ? 'success' : e.state === 'error' ? 'error' : e.state === 'active' ? 'active' : 'inactive')},
              el('td', {text: glyph + ' ' + e.u + '–' + e.v}), el('td', {class: 'num', text: String(e.w)}), el('td', {text: e.state}));
          });
          host.replaceChildren(el('table', {class: 'dsa-graphs-proofs-table'},
            el('thead', {}, el('tr', {}, el('th', {text: 'edge (sorted)'}), el('th', {text: 'weight'}), el('th', {text: 'decision'}))),
            el('tbody', {}, rows)));
        }
        stage.append(readouts, host, el('p', {class: 'dsa-graphs-proofs-note', text: 'Edges are scanned in nondecreasing weight; accepted edges join two components and rejected edges close a cycle.'}),
          Lab.legend([
            {role: 'success', label: 'accepted: the edge joins two components', glyph: '✓'},
            {role: 'error', label: 'rejected: both ends are already connected', glyph: '✗'},
            {role: 'active', label: 'edge the scan is testing', glyph: '▶'},
            {role: 'inactive', label: 'not yet scanned', glyph: '·'}
          ]),
          stepperHost);
        stepper = Lab.Stepper(stepperHost, {
          frames: frames,
          render: render,
          explain: function (frame) { return frame.status; }
        });
        return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); }};
      }

      // equal weights
      const data = M.equalMSTs();
      let tree = 0;
      const controls = el('div', {class: 'lab-controls'});
      const seg = Lab.ui.seg({
        label: 'Spanning tree', value: 'A',
        items: [{value: 'A', label: 'Tree A'}, {value: 'B', label: 'Tree B'}],
        onChange: function (v) { tree = v === 'A' ? 0 : 1; render(); }
      });
      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
      const graphView = new Lab.GraphView(graphHost, {width: 420, height: 260, directed: false, nodeRadius: 18});
      const legend = Lab.legend([
        {role: 'success', label: 'edge in the displayed spanning tree', glyph: '✓'},
        {role: 'inactive', label: 'omitted edge', glyph: '○'}
      ]);
      function render() {
        const chosen = new Set(data.trees[tree].edges);
        const nodes = [0, 1, 2, 3].map(function (v) {
          return {id: v, label: String(v), x: data.positions[v].x, y: data.positions[v].y, role: 'default'};
        });
        const edges = data.edges.map(function (e, i) {
          return {from: e[0], to: e[1], weight: e[2], role: chosen.has(i) ? 'success' : 'inactive'};
        });
        graphView.update({nodes: nodes, edges: edges, directed: false});
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Two minimum spanning trees'}),
          Lab.readout({label: 'Total weight', value: String(data.trees[tree].weight)}).root,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Tree ' + data.trees[tree].name + ' uses edges ' + data.trees[tree].edges.map(function (i) { return data.edges[i][0] + '–' + data.edges[i][1]; }).join(', ') + '; weight ' + data.trees[tree].weight + '.'}),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'All four edges have weight 1. Both trees omit one different edge and have the same weight, so the MST is not unique.'})
        );
      }
      controls.append(seg.root);
      stage.append(controls, panels, legend);
      render();
      return {update: render, destroy: function () { graphView.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
