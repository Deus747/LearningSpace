/*!
 * Diagram: dsa/searching-and-sorting/pyapi-cost
 * Comparison counts of CPython's sorted() through a counting key on sorted, reversed
 * and random input, against n log2 n. Values are measured on CPython 3.11.9.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/pyapi-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-sorting-python'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/pyapi-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.pysort;
      const state = {exp: 7};
      const nSlider = Lab.slider({id: 'dsa-pyapi-cost-n', label: 'Largest n', min: 3, max: 11, step: 1, value: state.exp,
        format: function (v) { return 'n ≤ ' + Math.pow(2, Number(v)); }});
      const plotHost = el('div', {});
      const plot = new Lab.LinePlot(plotHost, {height: 310});
      const sortedRead = Lab.readout({label: 'Sorted, n = max', value: '—', tone: 'active'});
      const reversedRead = Lab.readout({label: 'Reversed, n = max', value: '—', tone: 'candidate'});
      const randomRead = Lab.readout({label: 'Random, n = max', value: '—', tone: 'extra'});
      const boundRead = Lab.readout({label: 'n log₂ n at max', value: '—', tone: 'success'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function upto(family, maxN) {
        return S.sortedCounts(family).filter(function (row) { return row.n <= maxN; });
      }

      function recompute() {
        const maxN = Math.pow(2, Number(nSlider.getValue()));
        const sorted = upto('sorted', maxN);
        const reversed = upto('reversed', maxN);
        const random = upto('random', maxN);
        const bound = sorted.map(function (row) { return [row.n, row.n * Math.log2(row.n)]; });
        plot.update({
          series: [
            {name: 'sorted input', points: sorted.map(function (r) { return [r.n, r.comparisons]; }), role: 'active', markers: true},
            {name: 'reversed input', points: reversed.map(function (r) { return [r.n, r.comparisons]; }), role: 'candidate', dashed: true},
            {name: 'random input', points: random.map(function (r) { return [r.n, r.comparisons]; }), role: 'extra', markers: true},
            {name: 'n log₂ n', points: bound, role: 'success', dashed: true}
          ],
          xLabel: 'n', yLabel: 'comparisons',
          legend: true
        });
        const lastSorted = sorted[sorted.length - 1];
        const lastReversed = reversed[reversed.length - 1];
        const lastRandom = random[random.length - 1];
        sortedRead.set(String(lastSorted.comparisons));
        reversedRead.set(String(lastReversed.comparisons));
        randomRead.set(String(lastRandom.comparisons));
        boundRead.set(String(Math.ceil(lastRandom.n * Math.log2(lastRandom.n))));
        status.textContent = 'At n = ' + lastRandom.n + ' the sorted and reversed inputs cost ' + lastSorted.comparisons + ' comparisons each, because Timsort turns each into one run; random input costs ' +
          lastRandom.comparisons + ', below the n log₂ n reference ' + Math.ceil(lastRandom.n * Math.log2(lastRandom.n)) +
          '. Measured on CPython 3.11.9 through a counting key; random values from seed 20240521 + n in [0, 2³⁰).';
      }

      nSlider.input.addEventListener('input', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'}, nSlider.root),
        plotHost,
        el('div', {class: 'dsa-sort-readouts'}, sortedRead.root, reversedRead.root, randomRead.root, boundRead.root),
        status
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
