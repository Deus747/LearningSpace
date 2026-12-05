/*!
 * Diagram: dsa/searching-and-sorting/search-cost
 * Exact lower-bound comparison counts against log2 n, for n up to the slider value.
 * The average is over all n + 1 insertion positions; the worst case is the all-equal path.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/search-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-sorting-search'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.search;
      const state = {maxN: 64};
      const exponent = Lab.slider({
        id: 'dsa-cost-exp', label: 'Largest n shown', min: 1, max: 10, step: 1, value: 6,
        format: function (v) { return 'n = ' + Math.pow(2, Number(v)); }
      });
      const plotHost = el('div', {class: 'dsa-search-plot'});
      const plot = new Lab.LinePlot(plotHost, {height: 300});
      const readWorst = Lab.readout({label: 'Worst case at n', value: '7', tone: 'active'});
      const readAverage = Lab.readout({label: 'Average at n', value: '6.0', tone: 'candidate'});
      const readBound = Lab.readout({label: 'ceil(log2(n+1))', value: '4', tone: 'success'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function recompute() {
        const limit = Math.pow(2, Number(exponent.getValue()));
        const series = S.averageCaseSeries(limit);
        state.maxN = limit;
        const worstPoints = series.map(function (row) { return [Math.log2(row.n), row.worst]; });
        const averagePoints = series.map(function (row) { return [Math.log2(row.n), row.average]; });
        const boundPoints = series.map(function (row) { return [Math.log2(row.n), Math.ceil(Math.log2(row.n + 1))]; });
        const last = series[series.length - 1];
        plot.update({
          series: [
            {name: 'worst-case comparisons', points: worstPoints, role: 'active', markers: true},
            {name: 'average over insertion positions', points: averagePoints, role: 'candidate'},
            {name: 'ceil(log2(n+1)) reference', points: boundPoints, role: 'success', dashed: true}
          ],
          xLabel: 'log₂ n', yLabel: 'comparisons',
          legend: [
            {role: 'active', label: 'worst case (measured)', glyph: '●'},
            {role: 'candidate', label: 'average case (measured)', glyph: '◐'},
            {role: 'success', label: 'ceil(log₂(n+1)) lower bound', glyph: '✓'}
          ]
        });
        readWorst.set(String(last.worst));
        readAverage.set(last.average.toFixed(2));
        readBound.set(String(Math.ceil(Math.log2(last.n + 1))));
        status.textContent = 'At n = ' + last.n + ' the worst case uses ' + last.worst + ' comparisons and the average is ' + last.average.toFixed(2) + '. Doubling n adds one comparison to the worst case and about one to the average; the series is affine in log₂ n.';
      }

      exponent.input.addEventListener('input', recompute);
      stage.append(
        el('div', {class: 'dsa-sort-form'}, exponent.root),
        el('div', {class: 'dsa-search-cost-grid'},
          el('div', {}, plotHost),
          el('div', {class: 'dsa-sort-readouts'}, readWorst.root, readAverage.root, readBound.root)
        ),
        status,
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
