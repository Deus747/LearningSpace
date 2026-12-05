/*!
 * Diagram: dsa/advanced/numtheory-fib-worst
 * The Fibonacci pairs are the worst case for Euclid: the step count of
 * (F(n+1), F(n)) against the Lamé bound log_phi(F(n+1)), and the actual
 * division chain with all quotients 1 except the last.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/numtheory-fib-worst', {
    requires: ['core', 'ui', 'plots', 'dsa-advanced-numbers', 'dsa-advanced-numtheory-more'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/numtheory-figures'],
    mount: function (host) {
      const T = Lab.dsa.numtheory;
      const el = Lab.el;
      let n = 10;
      let plot = null;
      const plotHost = el('div', {class: 'dsa-numtheory-chart'});
      const plotNote = el('p', {class: 'dsa-adv-note'});
      const chainHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const stepsOut = Lab.readout({label: 'Divisions k', value: '', tone: 'active'});
      const boundOut = Lab.readout({label: 'log_phi(a)', value: '', tone: 'candidate'});
      const ratioOut = Lab.readout({label: 'k / bound', value: '', tone: 'success'});
      const pairOut = Lab.readout({label: 'Pair (a, b)', value: '', tone: 'default'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const nInput = el('input', {type: 'number', min: '4', max: '25', step: '1', value: String(n), 'aria-label': 'Fibonacci index n', on: {change: rebuild}});

      function rebuild() {
        const value = Number(nInput.value);
        if (!Number.isInteger(value) || value < 4 || value > 25) {
          status.textContent = 'n must be an integer in [4, 25].';
          return;
        }
        n = value;
        const w = T.fibWorst(n);
        pairOut.set('(' + w.a + ', ' + w.b + ')');
        stepsOut.set(String(w.steps));
        boundOut.set(w.bound.toFixed(3));
        ratioOut.set((w.steps / w.bound).toFixed(3));
        formula.textContent = 'The pair (F' + (n + 1) + ', F' + n + ') = (' + w.a + ', ' + w.b + ') needs k = ' + w.steps +
          ' divisions, while log_phi(' + w.a + ') = ' + w.bound.toFixed(4) + '.';
        const rows = el('ol', {class: 'dsa-numtheory-term-list'});
        w.divisions.forEach(function (d) {
          rows.append(el('li', {class: 'dsa-numtheory-term'},
            el('span', {text: d.a + ' = ' + d.q + ' x ' + d.b + ' + ' + d.r}),
            el('span', {class: 'dsa-numtheory-pill', text: 'q = ' + d.q})));
        });
        chainHost.replaceChildren(el('h4', {text: 'Division chain for the worst pair'}), rows);
        status.textContent = 'n = ' + n + ': ' + w.steps + ' divisions, bound ' + w.bound.toFixed(3) +
          ', every quotient is 1 except the last (' + w.quotients[w.quotients.length - 1] + ').';
        if (!plot) { plot = new Lab.LinePlot(plotHost, {width: 430, height: 260, legend: true}); plotHost.append(plotNote); }
        const stepsSeries = [], boundSeries = [];
        T.fibSeries(25).forEach(function (row) {
          stepsSeries.push([row.n, row.steps]);
          boundSeries.push([row.n, row.bound]);
        });
        plot.update({
          series: [
            {name: 'divisions k', points: stepsSeries, role: 'active', markers: true},
            {name: 'log_phi(F(n+1))', points: boundSeries, role: 'candidate', dashed: true}
          ],
          xLabel: 'n', yLabel: 'count',
          xDomain: [3, 26], yDomain: [0, 26],
          caption: 'Euclid steps on consecutive Fibonacci pairs against Lamé’s logarithmic bound.'
        });
        plotNote.textContent = 'Solid: divisions used by (F(n+1), F(n)). Dashed: log_phi(F(n+1)). The two curves differ by less than 1 for every plotted n.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Fibonacci presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'n = 8 (34, 21)', on: {click: function () { nInput.value = '8'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 10 (89, 55)', on: {click: function () { nInput.value = '10'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 4 (5, 3)', on: {click: function () { nInput.value = '4'; rebuild(); }}})
      );

      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'n ', nInput), presets),
        el('div', {class: 'dsa-adv-stage'}, plotHost, chainHost),
        el('div', {class: 'dsa-adv-readouts'}, pairOut.root, stepsOut.root, boundOut.root, ratioOut.root),
        formula, status,
        Lab.legend([
          {role: 'active', label: 'measured division count', glyph: '\u25cf'},
          {role: 'candidate', label: 'Lamé bound log_phi a', glyph: '- -'},
          {role: 'success', label: 'ratio k / bound', glyph: '\u2713'}
        ])
      );
      rebuild();
      return {destroy: function () { if (plot) plot.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
