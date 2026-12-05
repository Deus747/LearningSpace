/*!
 * Diagram: dsa/graphs/scc-proof
 * Views: mutual-reachability matrix, Tarjan low-link stepper.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/scc-proof', {
    requires: ['ui', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'reach';
      const SCC = G.PRESETS.scc;

      if (view === 'reach') {
        const data = M.mutualClasses(7, SCC.edges);
        const roles = ['active', 'candidate', 'extra'];
        const grid = el('div', {class: 'dsa-graphs-proofs-matrix', role: 'table', 'aria-label': 'Mutual reachability matrix'});
        grid.style.gridTemplateColumns = 'repeat(8, minmax(1.9rem, auto))';
        grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-head', text: '·'}));
        for (let v = 0; v < 7; v += 1) grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-head', text: String(v)}));
        for (let i = 0; i < 7; i += 1) {
          grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-head', text: String(i)}));
          for (let j = 0; j < 7; j += 1) {
            const value = data.matrix[i][j];
            const role = roles[data.comp[i] % roles.length];
            grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-cell ' + (value ? 'role-' + role : ''), title: 'R[' + i + '][' + j + '] = ' + value, text: String(value)}));
          }
        }
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        side.append(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Equivalence classes'}),
          el('ul', {class: 'dsa-graphs-proofs-list'}, data.groups.map(function (group, i) {
            return el('li', {}, el('span', {class: 'key', text: String(i)}), el('span', {class: 'val', text: '{' + group.join(', ') + '}'}), el('span', {class: 'note', text: group.length + ' vertices'}));
          })),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Cell (i,j) is 1 exactly when i reaches j and j reaches i. The blocks of 1s are the SCCs; the relation is reflexive, symmetric and transitive.'})
        );
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, el('div', {class: 'ui-scroll'}, grid)), side);
        const legend = Lab.legend([
          {role: 'active', label: 'class {0,1,2}', glyph: '■'},
          {role: 'candidate', label: 'class {3,4,5}', glyph: '■'},
          {role: 'extra', label: 'class {6}', glyph: '■'},
          {role: 'inactive', label: 'no mutual reachability (0)', glyph: '·'}
        ]);
        stage.append(panels, legend);
        return {update: function () {}};
      }

      const data = M.tarjanFrames(7, SCC.edges);
      const frames = data.frames;
      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
      const stepperHost = el('div');
      const graphView = new Lab.GraphView(graphHost, {width: 500, height: 260, directed: true, nodeRadius: 17});
      const legend = Lab.legend([
        {role: 'active', label: 'current vertex', glyph: '●'},
        {role: 'candidate', label: 'on Tarjan stack', glyph: '◐'},
        {role: 'success', label: 'popped SCC', glyph: '✓'},
        {role: 'inactive', label: 'undiscovered', glyph: '○'}
      ]);
      let stepper = null;
      function render(frame) {
        const nodes = [];
        for (let v = 0; v < 7; v += 1) {
          const pos = SCC.positions[v];
          nodes.push({id: v, label: String(v), x: pos.x, y: pos.y,
            badge: frame.disc[v] < 0 ? '·' : frame.disc[v] + '/' + frame.low[v],
            role: frame.current === v ? 'active' : frame.comp[v] >= 0 ? 'success' : frame.onStack[v] ? 'candidate' : frame.disc[v] >= 0 ? 'default' : 'inactive'});
        }
        const edges = SCC.edges.map(function (e) {
          const active = frame.activeEdge && frame.activeEdge[0] === e[0] && frame.activeEdge[1] === e[1];
          return {from: e[0], to: e[1], directed: true, role: active ? 'active' : frame.comp[e[0]] >= 0 && frame.comp[e[0]] === frame.comp[e[1]] ? 'success' : 'inactive'};
        });
        graphView.update({nodes: nodes, edges: edges, directed: true});
        const rows = [];
        for (let v = 0; v < 7; v += 1) rows.push(el('tr', {}, el('td', {text: String(v)}), el('td', {class: 'num', text: frame.disc[v] < 0 ? '–' : String(frame.disc[v])}), el('td', {class: 'num', text: frame.low[v] < 0 ? '–' : String(frame.low[v])})));
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Discovery / low-link'}),
          el('table', {class: 'dsa-graphs-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'v'}), el('th', {text: 'disc'}), el('th', {text: 'low'}))), el('tbody', {}, rows)),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Stack: ' + (frame.stack.length ? frame.stack.join('  ') : 'empty') + '. SCCs popped: ' + (frame.sccs.length ? frame.sccs.map(function (g) { return '{' + g.join(',') + '}'; }).join(' ') : 'none') + '.'})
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
