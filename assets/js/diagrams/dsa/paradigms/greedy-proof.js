/*!
 * Diagram: dsa/paradigms/greedy-proof
 * Views: exchange witness on intervals, greedy versus optimal coin change.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/greedy-proof', {
    requires: ['ui', 'dsa-paradigms', 'dsa-paradigms-more'],
    styles: ['dsa/paradigms/proofs'],
    mount: function (stage, ctx) {
      const M = Lab.dsa.paradigmsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'exchange';

      if (view === 'exchange') {
        const data = M.exchangeView();
        let mode = 'greedy';
        const controls = el('div', {class: 'lab-controls'});
        const seg = Lab.ui.seg({
          label: 'Schedule', value: 'greedy',
          items: [{value: 'greedy', label: 'Greedy'}, {value: 'optimal', label: 'Optimal'}, {value: 'swap', label: 'After swap'}],
          onChange: function (v) { mode = v; render(); }
        });
        const host = el('div', {class: 'ui-scroll'});
        const side = el('div', {class: 'dsa-paradigms-proofs-panel'});
        const panels = el('div', {class: 'dsa-paradigms-proofs-panels'}, host, side);
        const legend = Lab.legend([
          {role: 'success', label: 'interval in the displayed schedule', glyph: '■'},
          {role: 'candidate', label: 'swapped-in interval', glyph: '◆'},
          {role: 'inactive', label: 'not selected', glyph: '○'}
        ]);
        function render() {
          const selected = mode === 'greedy' ? ['A', 'C'] : mode === 'optimal' ? ['B', 'D'] : ['A', 'D'];
          // The panel is about 420px wide at 1366; a 620-unit viewBox shrank the
          // 10–12px labels to 6.8–8.1px. A 440-unit box with 12–13px labels
          // renders them at 11.4–12.4px without moving the timeline into a
          // second row.
          const width = 440;
          const height = 34 + data.intervals.length * 38;
          const svg = Lab.svg('svg', {viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'Interval timeline'});
          const x0 = 34;
          const span = 360;
          const xOf = function (t) { return x0 + ((t - 1) / 6) * span; };
          for (let t = 1; t <= 7; t += 1) {
            const x = xOf(t);
            svg.append(Lab.svg('line', {x1: x, x2: x, y1: 18, y2: height - 6, stroke: 'var(--lab-border)', 'stroke-dasharray': '3 4'}));
            svg.append(Lab.svg('text', {x: x, y: 12, 'text-anchor': 'middle', fill: 'var(--lab-muted)', 'font-size': '12', text: String(t)}));
          }
          data.intervals.forEach(function (it, i) {
            const y = 24 + i * 38;
            const on = selected.indexOf(it.id) >= 0;
            const swapped = mode === 'swap' && it.id === 'A';
            const g = Lab.svg('g', {class: swapped ? 'role-candidate' : on ? 'role-success' : 'role-inactive'});
            g.append(Lab.svg('text', {x: 8, y: y + 15, fill: 'var(--lab-fg)', 'font-size': '13', 'font-weight': '700', text: it.id}));
            g.append(Lab.svg('rect', {x: xOf(it.lo), y: y, width: xOf(it.hi) - xOf(it.lo), height: 20, rx: 4,
              fill: 'var(--role-fill)', stroke: 'var(--role-color)', 'stroke-width': 1}));
            g.append(Lab.svg('text', {x: xOf(it.hi) + 6, y: y + 14, fill: 'var(--lab-muted)', 'font-size': '12', text: '[' + it.lo + ', ' + it.hi + ')'}));
            svg.append(g);
          });
          host.replaceChildren(svg);
          const ids = mode === 'greedy' ? data.greedy.ids : mode === 'optimal' ? data.optimal.ids : ['A', 'D'];
          side.replaceChildren(
            el('p', {class: 'dsa-paradigms-proofs-title', text: mode === 'swap' ? 'Exchange step' : 'Schedule'}),
            Lab.readout({label: 'Intervals', value: String(ids.length)}).root,
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: mode === 'swap'
              ? 'Optimal B is replaced by greedy A. A finishes at 4 ≤ 5 = f(B), so D (starting at 5) remains compatible; the count stays 2.'
              : 'Selected ' + ids.join(', ') + '; count ' + ids.length + '.'}),
            el('p', {class: 'dsa-paradigms-proofs-note', text: 'Earliest finish first selects A [1,4), then C [4,6). The alternative optimum B [2,5), D [5,7) has the same count; exchange keeps feasibility.'})
          );
        }
        controls.append(seg.root);
        stage.append(controls, panels, legend);
        render();
        return {update: render};
      }

      const data = M.coinComparison();
      const panels = el('div', {class: 'dsa-paradigms-proofs-panels'});
      const greedy = el('div', {class: 'dsa-paradigms-proofs-panel'});
      greedy.append(
        el('p', {class: 'dsa-paradigms-proofs-title', text: 'Greedy: largest first'}),
        el('div', {class: 'dsa-paradigms-proofs-chips'}, data.greedy.coins.map(function (c) { return el('span', {class: 'dsa-paradigms-proofs-chip error', text: String(c)}); })),
        Lab.readout({label: 'Coins', value: String(data.greedy.count)}).root,
        el('p', {class: 'dsa-paradigms-proofs-note', text: 'Takes 4 first, then 1 and 1 for the remaining 2.'})
      );
      const optimal = el('div', {class: 'dsa-paradigms-proofs-panel'});
      optimal.append(
        el('p', {class: 'dsa-paradigms-proofs-title', text: 'Optimum: DP'}),
        el('div', {class: 'dsa-paradigms-proofs-chips'}, data.optimal.coins.map(function (c) { return el('span', {class: 'dsa-paradigms-proofs-chip success', text: String(c)}); })),
        Lab.readout({label: 'Coins', value: String(data.optimal.count)}).root,
        el('p', {class: 'dsa-paradigms-proofs-note', text: 'Two 3s total 6; no two-coin solution with 4 exists.'})
      );
      panels.append(greedy, optimal);
      const tableRows = data.table.map(function (v, i) { return el('tr', {}, el('td', {text: String(i)}), el('td', {class: 'num', text: String(v)})); });
      const legend = Lab.legend([
        {role: 'error', label: 'greedy choice (suboptimal total)', glyph: '✗'},
        {role: 'success', label: 'optimal DP choice', glyph: '✓'}
      ]);
      stage.append(panels, el('div', {class: 'ui-scroll'}, el('table', {class: 'dsa-paradigms-proofs-table'},
        el('thead', {}, el('tr', {}, el('th', {text: 'amount'}), el('th', {text: 'min coins'}))), el('tbody', {}, tableRows))), legend);
      return {update: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
