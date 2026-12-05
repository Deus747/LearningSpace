/*!
 * Diagram: dsa/graphs/py-views
 * Views: adjacency dict layout, iterative-DFS stack, union-find arrays.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  const TRAVERSAL = [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5], [5, 6]];
  const PATH = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]];

  Lab.diagram.define('dsa/graphs/py-views', {
    requires: ['ui', 'array-viz', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'adjacency';
      stage.classList.add('dsa-graphs-proofs-managed-legend');

      if (view === 'adjacency') {
        const data = M.adjacencyView(7, TRAVERSAL, false);
        const readouts = el('div', {class: 'dsa-graphs-proofs-readouts'}, [
          Lab.readout({label: 'Vertices', value: '7'}).root,
          Lab.readout({label: 'List entries', value: String(data.counts.listEntries)}).root,
          Lab.readout({label: 'Max degree', value: String(data.counts.maxDegree)}).root,
          Lab.readout({label: 'Lookup d[2]', value: String(data.rows[2].neighbours.length)}).root
        ]);
        const list = el('ul', {class: 'dsa-graphs-proofs-list'});
        for (const row of data.rows) {
          list.append(el('li', {class: row.v === 2 ? 'role-active' : ''},
            el('span', {class: 'key', text: 'd[' + row.v + ']'}),
            el('span', {class: 'val', text: '[' + row.neighbours.map(function (nb) { return nb[0]; }).join(', ') + ']'}),
            el('span', {class: 'note', text: row.neighbours.length + ' neighbours'})
          ));
        }
        const note = el('p', {class: 'dsa-graphs-proofs-note', text: 'A dict of lists stores 2m = 16 entries for 8 undirected edges; the row for vertex 2 has four neighbours, and len(d[2]) is O(1).'});
        const legend = Lab.legend([
          {role: 'active', label: 'row used by the lookup example', glyph: '●'},
          {role: 'inactive', label: 'other adjacency rows', glyph: '○'}
        ]);
        stage.append(readouts, el('div', {class: 'ui-scroll'}, list), note, legend);
        return {update: function () {}};
      }

      if (view === 'dfs-stack') {
        const data = M.iterativeDfsFrames(7, PATH, 0);
        const frames = data.frames;
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const stepperHost = el('div');
        const graphView = new Lab.GraphView(graphHost, {width: 480, height: 230, directed: false, nodeRadius: 16});
        const legend = Lab.legend([
          {role: 'active', label: 'vertex just discovered', glyph: '●'},
          {role: 'candidate', label: 'on the explicit stack', glyph: '◐'},
          {role: 'success', label: 'finished', glyph: '✓'},
          {role: 'inactive', label: 'undiscovered', glyph: '○'}
        ]);
        const positions = {0: {x: 60, y: 115}, 1: {x: 130, y: 115}, 2: {x: 200, y: 115}, 3: {x: 270, y: 115}, 4: {x: 340, y: 115}, 5: {x: 410, y: 115}, 6: {x: 470, y: 115}};
        let stepper = null;
        function render(frame) {
          const on = new Set(frame.stack);
          const nodes = [];
          for (let v = 0; v < 7; v += 1) {
            nodes.push({id: v, label: String(v), x: positions[v].x, y: positions[v].y,
              badge: frame.disc[v] < 0 ? '·' : frame.disc[v] + '/' + (frame.fin[v] < 0 ? '…' : frame.fin[v]),
              role: frame.active === v ? 'active' : frame.fin[v] >= 0 ? 'success' : on.has(v) ? 'candidate' : 'inactive'});
          }
          const edges = PATH.map(function (e) { return {from: e[0], to: e[1], role: 'inactive'}; });
          graphView.update({nodes: nodes, edges: edges, directed: false});
          const rows = [];
          for (let v = 0; v < 7; v += 1) rows.push(el('tr', {}, el('td', {text: String(v)}), el('td', {class: 'num', text: frame.disc[v] < 0 ? '–' : String(frame.disc[v])}), el('td', {class: 'num', text: frame.fin[v] < 0 ? '…' : String(frame.fin[v])})));
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Explicit stack'}),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Stack bottom → top: ' + (frame.stack.length ? frame.stack.join('  ') : 'empty')}),
            el('table', {class: 'dsa-graphs-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'v'}), el('th', {text: 'disc'}), el('th', {text: 'fin'}))), el('tbody', {}, rows)),
            el('p', {class: 'dsa-graphs-proofs-note', text: 'Recursion depth is the stack length; the path of seven vertices never exceeds seven frames.'})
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

      // union-find
      const data = M.ufView(6, [[0, 1], [2, 3], [1, 2], [4, 5]]);
      const frames = data.steps;
      const parentHost = el('div');
      const rankHost = el('div');
      const readouts = el('div', {class: 'dsa-graphs-proofs-readouts'});
      const note = el('p', {class: 'dsa-graphs-proofs-note'});
      const stepperHost = el('div');
      let parentView = null;
      let rankView = null;
      let stepper = null;
      const legend = Lab.legend([
        {role: 'success', label: 'root (parent[i] = i)', glyph: '✓'},
        {role: 'candidate', label: 'vertex just unioned', glyph: '◐'},
        {role: 'inactive', label: 'non-root', glyph: '○'}
      ]);
      function render(frame) {
        const roots = new Set(frame.parent.map(function (p, i) {
          let r = i;
          while (frame.parent[r] !== r) r = frame.parent[r];
          return r;
        }));
        const proles = {};
        frame.parent.forEach(function (p, i) { proles[i] = p === i ? 'success' : 'inactive'; });
        if (frame.pair) { proles[frame.pair[0]] = 'candidate'; proles[frame.pair[1]] = 'candidate'; }
        parentView.update({values: frame.parent, roles: proles, caption: 'parent[i]'});
        rankView.update({values: frame.rank, caption: 'rank[i]', roles: {}});
        readouts.replaceChildren(
          Lab.readout({label: 'Components', value: String(frame.components)}).root,
          Lab.readout({label: 'Roots', value: String(roots.size)}).root
        );
        note.textContent = frame.status;
      }
      stage.append(readouts, el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, el('p', {class: 'dsa-graphs-proofs-title', text: 'Parent array'}), parentHost), el('div', {}, el('p', {class: 'dsa-graphs-proofs-title', text: 'Rank array'}), rankHost)), note, legend, stepperHost);
      parentView = new Lab.ArrayView(parentHost, {showIndices: true});
      rankView = new Lab.ArrayView(rankHost, {showIndices: true});
      stepper = Lab.Stepper(stepperHost, {
        frames: frames,
        render: render,
        explain: function (frame) { return frame.status; }
      });
      return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); parentView.destroy(); rankView.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
