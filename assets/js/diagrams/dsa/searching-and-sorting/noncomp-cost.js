/*!
 * Diagram: dsa/searching-and-sorting/noncomp-cost
 * Operation counts of counting sort and radix sort against the n log2 n comparison
 * bound, for chosen n, key range k and digit count d.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/noncomp-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-sorting-noncomparison'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/noncomp-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const N = Lab.dsa.noncomparison;
      const BASE = 256;
      const state = {nExp: 6, k: 64, d: 4};
      const plotHost = el('div', {});
      const plot = new Lab.BarChart(plotHost, {height: 300});
      const countRead = Lab.readout({label: 'Counting 2n + k', value: '—', tone: 'active'});
      const radixRead = Lab.readout({label: 'Radix d(2n + b), b = 256', value: '—', tone: 'extra'});
      const boundRead = Lab.readout({label: 'n log₂ n', value: '—', tone: 'success'});
      const ratioRead = Lab.readout({label: 'Best / n log₂ n', value: '—', tone: 'candidate'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const nSlider = Lab.slider({id: 'dsa-noncomp-cost-n', label: 'Input size n', min: 3, max: 12, step: 1, value: state.nExp,
        format: function (v) { return 'n = ' + Math.pow(2, Number(v)); }});
      const kSlider = Lab.slider({id: 'dsa-noncomp-cost-k', label: 'Key range k', min: 0, max: 4096, step: 32, value: state.k,
        format: function (v) { return 'k = ' + v; }});
      const dSlider = Lab.slider({id: 'dsa-noncomp-cost-d', label: 'Radix digits d', min: 1, max: 8, step: 1, value: state.d,
        format: function (v) { return 'd = ' + v; }});

      function recompute() {
        const n = Math.pow(2, Number(nSlider.getValue()));
        const k = Number(kSlider.getValue());
        const d = Number(dSlider.getValue());
        const row = N.operationCounts(n, k, d, BASE);
        plot.update({
          categories: ['counting', 'radix', 'n log₂ n'],
          values: [row.counting, row.radix, row.comparison],
          tones: ['active', 'extra', 'success'],
          legend: [
            {role: 'active', label: 'counting 2n + k'},
            {role: 'extra', label: 'radix d(2n + b)'},
            {role: 'success', label: 'n log₂ n bound'}
          ],
          valueDigits: 0,
          yMin: 0,
          caption: 'Operations at n = ' + n + ', k = ' + k + ', d = ' + d + ', b = ' + BASE + '.'
        });
        countRead.set(String(row.counting));
        radixRead.set(String(row.radix));
        boundRead.set(String(row.comparison));
        const best = Math.min(row.counting, row.radix);
        ratioRead.set(row.comparison > 0 ? (best / row.comparison).toFixed(2) + '×' : '—');
        const winner = row.counting <= row.radix ? 'counting sort' : 'radix sort';
        const versus = best < row.comparison ? 'below' : (best > row.comparison ? 'above' : 'equal to');
        status.textContent = 'At n = ' + n + ', counting sort costs 2n + k = 2·' + n + ' + ' + k + ' = ' + row.counting +
          ' operations and radix sort costs d(2n + b) = ' + d + '(2·' + n + ' + ' + BASE + ') = ' + row.radix +
          '; the smaller, ' + winner + ', is ' + versus + ' the n log₂ n = ' + row.comparison + ' comparison bound. ' +
          'Radix sort uses d passes over the key, so d must stay small: for 32-bit keys in base 256, d = 4.';
      }

      nSlider.input.addEventListener('input', recompute);
      kSlider.input.addEventListener('input', recompute);
      dSlider.input.addEventListener('input', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'}, nSlider.root, kSlider.root, dSlider.root),
        plotHost,
        el('div', {class: 'dsa-noncomp-verdict'}, countRead.root, radixRead.root, boundRead.root, ratioRead.root),
        status
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
