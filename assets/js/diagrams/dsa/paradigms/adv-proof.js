/*!
 * Diagram: dsa/paradigms/adv-proof
 * Views: Held–Karp state lattice, matrix-chain split tree, tree independent-set decisions.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  const W = [[0, 3, 8, 6], [3, 0, 5, 4], [8, 5, 0, 7], [6, 4, 7, 0]];

  Lab.diagram.define('dsa/paradigms/adv-proof', {
    requires: ['ui', 'tree-viz', 'dsa-paradigms', 'dsa-paradigms-more'],
    styles: ['dsa/paradigms/proofs'],
    mount: function (stage, ctx) {
      const M = Lab.dsa.paradigmsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'bitmask';
      stage.classList.add('dsa-paradigms-proofs-managed-legend');

      function readouts(items) {
        return el('div', {class: 'dsa-paradigms-proofs-readouts'}, items.map(function (item) {
          return Lab.readout({label: item[0], value: item[1]}).root;
        }));
      }

      if (view === 'bitmask') {
        const data = M.tspLattice(W);
        const groups = {};
        data.states.forEach(function (s) { (groups[s.pop] = groups[s.pop] || []).push(s); });
        const width = 620;
        const height = 360;
        const svg = Lab.svg('svg', {viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'Held–Karp state lattice'});
        const position = {};
        Object.keys(groups).forEach(function (pop) {
          const list = groups[pop];
          const x = 70 + (Number(pop) - 1) * 150;
          list.forEach(function (s, i) {
            const y = 50 + i * ((height - 100) / Math.max(1, list.length - 1 || 1)) - (list.length === 1 ? 80 : 0);
            position[s.id] = {x: x, y: y};
          });
        });
        const tour = data.checked.tour;
        const tourEdges = new Set();
        let mask = 1;
        for (let i = 1; i < tour.length; i += 1) {
          const last = tour[i - 1];
          const next = tour[i];
          if (next === 0) break;
          mask |= 1 << next;
          tourEdges.add((mask ^ (1 << next)) + ':' + last + '>' + (mask + ':' + next));
        }
        for (const t of data.transitions) {
          const a = position[t.from];
          const b = position[t.to];
          if (!a || !b) continue;
          const onTour = tourEdges.has(t.from + '>' + t.to);
          svg.append(Lab.svg('line', {x1: a.x + 16, y1: a.y, x2: b.x - 18, y2: b.y,
            stroke: onTour ? 'var(--lab-success)' : 'var(--lab-border)', 'stroke-width': onTour ? 2.4 : 1,
            'stroke-dasharray': onTour ? '' : '3 4'}));
        }
        data.states.forEach(function (s) {
          const p = position[s.id];
          const onTour = tour.indexOf(s.last) >= 0 && (s.mask & 1);
          const g = Lab.svg('g', {class: onTour ? 'role-success' : 'role-inactive'});
          g.append(Lab.svg('circle', {cx: p.x, cy: p.y, r: 15, fill: 'var(--role-fill)', stroke: 'var(--role-color)', 'stroke-width': 1.2}));
          g.append(Lab.svg('text', {x: p.x, y: p.y + 4, 'text-anchor': 'middle', fill: 'var(--lab-fg)', 'font-size': '10', 'font-weight': '700', text: String(s.mask) + '|' + s.last}));
          svg.append(g);
        });
        Object.keys(groups).forEach(function (pop) {
          svg.append(Lab.svg('text', {x: 70 + (Number(pop) - 1) * 150, y: 20, 'text-anchor': 'middle', fill: 'var(--lab-muted)', 'font-size': '10', text: 'popcount ' + pop}));
        });
        const legend = Lab.legend([
          {role: 'success', label: 'state on the optimal tour 0→3→2→1→0', glyph: '●'},
          {role: 'inactive', label: 'other reachable (mask, last) state', glyph: '○'}
        ]);
        stage.append(readouts([['States', String(data.count)], ['Transitions', String(data.transitions.length)], ['Optimum', String(data.checked.cost)]]), el('div', {class: 'ui-scroll'}, svg), legend,
          el('p', {class: 'dsa-paradigms-proofs-note', text: 'Labels are mask|last in decimal: 13 states contain vertex 0 and end at a visited vertex other than 0, except the single start state {0}. Each state extends by one unvisited city; the optimal tour costs ' + data.checked.cost + ' ' + data.checked.tour.join('→') + '.'}));
        return {update: function () {}};
      }

      if (view === 'matrix-chain') {
        const data = M.matrixChainView([10, 30, 5, 60]);
        const host = el('div');
        const tree = new Lab.TreeView(host, {nodeRadius: 15, levelHeight: 62, minGap: 8, width: 620});
        tree.update({nodes: data.tree.nodes, caption: 'Split tree for the optimal parenthesisation ' + data.order + '.'});
        const side = el('div', {class: 'dsa-paradigms-proofs-panel'});
        side.append(
          el('p', {class: 'dsa-paradigms-proofs-title', text: 'Interval DP result'}),
          Lab.readout({label: 'Scalar multiplications', value: String(data.minCost)}).root,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Optimal parenthesisation: ' + data.order}),
          el('p', {class: 'dsa-paradigms-proofs-note', text: 'The root split is at k = 2: (A1A2)A3. The table cell [1][3] holds ' + data.minCost + '; the brute-force oracle returns the same value.'})
        );
        const legend = Lab.legend([
          {role: 'active', label: 'multiplication node', glyph: '×'},
          {role: 'success', label: 'leaf matrix A1–A6', glyph: '■'}
        ]);
        stage.append(el('div', {class: 'dsa-paradigms-proofs-panels'}, host, side), legend);
        return {update: function () {}, destroy: function () { tree.destroy(); }};
      }

      const data = M.treeDPView([-1, 0, 0, 1, 1, 2, 2], [3, 2, 1, 10, 1, 4, 2]);
      const host = el('div');
      const tree = new Lab.TreeView(host, {nodeRadius: 18, levelHeight: 64, minGap: 10, width: 620});
      tree.update({nodes: data.nodes, caption: 'Badge T = take, S = skip; green nodes are in the chosen independent set.'});
      const side = el('div', {class: 'dsa-paradigms-proofs-panel'});
      side.append(
        el('p', {class: 'dsa-paradigms-proofs-title', text: 'Tree DP'}),
        Lab.readout({label: 'Maximum weight', value: String(data.value)}).root,
        el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Chosen vertices: {' + data.result.chosen.join(', ') + '}; no two are adjacent.'}),
        el('p', {class: 'dsa-paradigms-proofs-note', text: 'take[v] = w(v) + Σ skip[child]; skip[v] = Σ max(take[child], skip[child]). At the root, max(20, 17) = 20.'})
      );
      const legend = Lab.legend([
        {role: 'success', label: 'chosen vertex (take)', glyph: '✓'},
        {role: 'inactive', label: 'excluded vertex (skip)', glyph: '○'}
      ]);
      stage.append(el('div', {class: 'dsa-paradigms-proofs-panels'}, host, side), legend);
      return {update: function () {}, destroy: function () { tree.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
