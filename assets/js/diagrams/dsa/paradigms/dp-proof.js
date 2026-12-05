/*!
 * Diagram: dsa/paradigms/dp-proof
 * Views: Fibonacci call counts, knapsack traceback table, LIS patience piles.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/dp-proof', {
    requires: ['ui', 'plots', 'array-viz', 'dsa-paradigms', 'dsa-paradigms-more'],
    styles: ['dsa/paradigms/proofs'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const M = Lab.dsa.paradigmsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'fib';

      if (view === 'fib') {
        let n = 10;
        const controls = el('div', {class: 'lab-controls'});
        const plotHost = el('div');
        const readouts = el('div', {class: 'dsa-paradigms-proofs-readouts'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {width: 620, height: 300});
        const slider = Lab.slider({
          id: 'dsa-dp-fib-n', label: 'n', min: 2, max: 14, step: 1, value: n,
          format: function (v) { return 'F(' + v + ')'; }
        });
        function render() {
          const data = M.fibSeries(14);
          const rows = data.rows.filter(function (r) { return r.n <= n; });
          plot.update({
            series: [
              {name: 'naive calls', role: 'error', points: rows.map(function (r) { return [r.n, r.naive]; }), markers: true},
              {name: 'memo calls', role: 'success', points: rows.map(function (r) { return [r.n, r.memo]; }), markers: true}
            ],
            xLabel: 'n', yLabel: 'calls', xMin: 2, xMax: n
          });
          const at = rows[rows.length - 1];
          readouts.replaceChildren(
            Lab.readout({label: 'Naive calls', value: String(at.naive)}).root,
            Lab.readout({label: 'Memo calls', value: String(at.memo)}).root,
            Lab.readout({label: 'Cache hits', value: String(at.hits)}).root
          );
          status.textContent = 'At n = ' + n + ': naive ' + at.naive + ' calls, memoised ' + at.memo + ' calls, ' + at.hits + ' cache hits.';
        }
        slider.input.addEventListener('input', function () { n = Number(slider.input.value); render(); });
        controls.append(slider.root);
        stage.append(controls, readouts, status, plotHost, el('p', {class: 'dsa-paradigms-proofs-note', text: 'The naive count obeys C(n) = C(n−1) + C(n−2) + 1; the memoised count is 2n−1 calls because each n from 2 upward is solved once after its two children.'}));
        render();
        return {update: render, destroy: function () { plot.destroy(); }};
      }

      if (view === 'knapsack') {
        const data = M.knapsackTrace([[2, 3], [3, 4], [4, 5], [5, 6]], 5);
        const host = el('div');
        const view0 = new Lab.MatrixView(host, {cellWidth: 54, cellHeight: 38, gap: 8});
        const roles = {};
        data.cells.forEach(function (cell) {
          const r = cell[0];
          const c = cell[1];
          if (r >= 0) roles[r + ',' + c] = cell[2] === 'take' ? 'success' : 'candidate';
        });
        view0.update({
          cells: data.table,
          roles: roles,
          rowLabels: ['0', 'w2/v3', 'w3/v4', 'w4/v5', 'w5/v6'],
          colLabels: ['0', '1', '2', '3', '4', '5'],
          caption: 'Rows are the first i items; columns are capacity. Amber cells are traceback steps, green cells take the item.'
        });
        const side = el('div', {class: 'dsa-paradigms-proofs-panel'});
        side.append(
          el('p', {class: 'dsa-paradigms-proofs-title', text: 'Traceback'}),
          Lab.readout({label: 'Optimum value', value: String(data.value)}).root,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Chosen items: ' + data.chosen.map(function (i) { return 'item ' + (i + 1) + ' (w' + data.items[i][0] + ', v' + data.items[i][1] + ')'; }).join(', ') + '.'}),
          el('p', {class: 'dsa-paradigms-proofs-note', text: 'From (4,5): skip item 4, skip item 3, take item 2 at (2,5), take item 1 at (1,2). Capacity 5, value 3 + 4 = 7.'})
        );
        const legend = Lab.legend([
          {role: 'success', label: 'traceback takes this item', glyph: '✓'},
          {role: 'candidate', label: 'traceback skips this item', glyph: '◐'}
        ]);
        stage.append(el('div', {class: 'dsa-paradigms-proofs-panels'}, el('div', {class: 'ui-scroll'}, host), side), legend);
        return {update: function () {}, destroy: function () { view0.destroy(); }};
      }

      // LIS
      const data = M.lisPiles([10, 9, 2, 5, 3, 7, 101, 18]);
      const frames = data.history;
      const pilesHost = el('div');
      const readouts = el('div', {class: 'dsa-paradigms-proofs-readouts'});
      const stepperHost = el('div');
      const legend = Lab.legend([
        {role: 'active', label: 'pile top (smallest ending value of its length)', glyph: '●'},
        {role: 'success', label: 'current number placed on this pile', glyph: '✓'},
        {role: 'inactive', label: 'other pile entries', glyph: '○'}
      ]);
      let stepper = null;
      function render(frame) {
        pilesHost.replaceChildren();
        const piles = el('div', {class: 'dsa-paradigms-proofs-piles'});
        frame.piles.forEach(function (pile, i) {
          const col = el('div', {class: 'dsa-paradigms-proofs-pile'});
          col.append(el('span', {class: 'dsa-paradigms-proofs-pile-label', text: 'L' + (i + 1)}));
          pile.slice().reverse().forEach(function (v, j) {
            const top = j === 0;
            col.append(el('span', {class: 'dsa-paradigms-proofs-chip' + (top ? ' active' : '') + (i === frame.pile && v === frame.x ? ' success' : ''), text: String(v)}));
          });
          piles.append(col);
        });
        pilesHost.append(piles);
        readouts.replaceChildren(
          Lab.readout({label: 'Piles', value: String(frame.piles.length)}).root,
          Lab.readout({label: 'Placed', value: String(frame.x)}).root
        );
      }
      stage.append(readouts, pilesHost, legend, stepperHost);
      stepper = Lab.Stepper(stepperHost, {
        frames: frames,
        render: render,
        explain: function (frame) { return 'Place ' + frame.x + ' on pile ' + (frame.pile + 1) + ', the first pile whose top is at least ' + frame.x + '.'; }
      });
      return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
