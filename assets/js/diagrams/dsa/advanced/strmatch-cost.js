/*!
 * Diagram: dsa/advanced/strmatch-cost
 * Character comparisons of naive matching, KMP and Z-search on the adversarial
 * family text a^n with pattern a^(m-1)b, against the 2n+m bound.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/strmatch-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-advanced-strings'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const S = Lab.dsa.strings;
      const el = Lab.el;
      let n = 64, m = 4;
      let cost = S.adversarialCost(n, m);
      const chartHost = el('div', {class: 'dsa-adv-chart'});
      const chart = new Lab.BarChart(chartHost, {height: 250});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const naiveOut = Lab.readout({label: 'Naive', value: '', tone: 'error'});
      const kmpOut = Lab.readout({label: 'KMP', value: '', tone: 'success'});
      const zOut = Lab.readout({label: 'Z-search', value: '', tone: 'active'});
      const boundOut = Lab.readout({label: '2n + m bound', value: '', tone: 'inactive'});
      const ratioOut = Lab.readout({label: 'Naive / KMP', value: '', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const nSlider = Lab.slider({
        label: 'Text length n', min: 8, max: 128, step: 8, value: n,
        ticks: [8, 32, 64, 96, 128],
        format: function (value) { return String(value); },
        onInput: function (value) { n = value; redraw(); }
      });
      const mSlider = Lab.slider({
        label: 'Pattern length m', min: 2, max: 16, step: 1, value: m,
        ticks: [2, 6, 10, 16],
        format: function (value) { return String(value); },
        onInput: function (value) { m = value; redraw(); }
      });

      function redraw() {
        cost = S.adversarialCost(n, m);
        chart.update({
          categories: ['naive', 'KMP', 'Z-search', '2n + m'],
          values: [cost.naive, cost.kmp, cost.z, cost.bound],
          tones: ['error', 'success', 'active', 'inactive'],
          valueDigits: 0,
          yMin: 0,
          legend: [
            {role: 'error', label: 'naive', glyph: '\u25a0'},
            {role: 'success', label: 'KMP', glyph: '\u25a0'},
            {role: 'active', label: 'Z-search', glyph: '\u25a0'},
            {role: 'inactive', label: '2n + m', glyph: '\u2500'}
          ],
          caption: 'Character comparisons on text a^' + cost.n + ' and pattern a^' + (cost.m - 1) + 'b.'
        });
        naiveOut.set(String(cost.naive));
        kmpOut.set(String(cost.kmp));
        zOut.set(String(cost.z));
        boundOut.set(String(cost.bound));
        ratioOut.set((cost.kmp > 0 ? cost.naive / cost.kmp : 0).toFixed(2) + '\u00d7');
        formula.textContent = 'Naive performs m(n \u2212 m + 1) = ' + cost.m + '\u00d7' + (cost.n - cost.m + 1) +
          ' = ' + cost.naive + ' comparisons; KMP and Z-search stay under 2n + m = ' + cost.bound + '.';
        status.textContent = 'n = ' + cost.n + ', m = ' + cost.m + ': naive ' + cost.naive + ', KMP ' + cost.kmp +
          ', Z ' + cost.z + ', bound ' + cost.bound + '.';
      }

      host.append(
        el('div', {class: 'dsa-adv-sliders'}, nSlider.root, mSlider.root),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'Character comparisons'}), chartHost,
          el('div', {class: 'dsa-adv-readouts'}, naiveOut.root, kmpOut.root, zOut.root, boundOut.root, ratioOut.root),
          formula),
        status
      );
      redraw();
      return {destroy: function () { chart.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
