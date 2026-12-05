/*!
 * Diagram: dsa/advanced/expect-pivot-dist
 * Comparison counts of randomised quicksort over independent seeds on sorted
 * input, as a frequency polygon against the closed-form expectation and the
 * first-element pivot's fixed quadratic count.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/expect-pivot-dist', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/expect-figures'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let n = 8, trials = 200, seed = 5;
      let plot = null;
      const plotHost = el('div', {class: 'dsa-numtheory-chart'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const meanOut = Lab.readout({label: 'Mean over seeds', value: '', tone: 'active'});
      const expOut = Lab.readout({label: 'E[C_n]', value: '', tone: 'success'});
      const fixedOut = Lab.readout({label: 'First pivot', value: '', tone: 'error'});
      const rangeOut = Lab.readout({label: 'Min / max', value: '', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const nInput = el('input', {type: 'number', min: '6', max: '16', step: '1', value: String(n), 'aria-label': 'Number of keys n', on: {change: rebuild}});
      const trialsSel = el('select', {'aria-label': 'Trials', on: {change: rebuild}},
        ...[100, 200, 400].map(function (t) { return el('option', {value: String(t), text: t + ' trials', selected: t === trials}); }));
      const seedSeg = Lab.ui.seg({
        label: 'Seed base', value: 5,
        items: [{value: 5, label: '5'}, {value: 11, label: '11'}],
        onChange: function (value) { seed = Number(value); rebuild(); }
      });

      function rebuild() {
        const size = Number(nInput.value);
        trials = Number(trialsSel.value);
        if (!Number.isInteger(size) || size < 6 || size > 16) {
          status.textContent = 'n must be an integer in [6, 16].';
          return;
        }
        n = size;
        const d = R.comparisonDistribution(n, trials, seed);
        const bins = {};
        d.counts.forEach(function (c) { bins[c] = (bins[c] || 0) + 1; });
        const keys = Object.keys(bins).map(Number).sort(function (a, b) { return a - b; });
        const points = keys.map(function (c) { return [c, bins[c] / trials]; });
        const maxFreq = Math.max.apply(null, keys.map(function (c) { return bins[c] / trials; }));
        if (!plot) plot = new Lab.LinePlot(plotHost, {width: 460, height: 260, legend: true});
        plot.update({
          series: [
            {name: 'frequency over ' + trials + ' seeds', points: points, role: 'active', markers: true}
          ],
          vlines: [
            {x: d.mean, label: 'mean ' + d.mean.toFixed(2), role: 'candidate'},
            {x: d.fixedCount, label: String(d.fixedCount), role: 'error'}
          ],
          xLabel: 'comparisons', yLabel: 'frequency',
          xDomain: [Math.max(0, d.min - 3), Math.max(30, d.fixedCount + 2)],
          yDomain: [0, Math.max(0.25, maxFreq * 1.18)],
          caption: 'Sorted input: frequency of comparison counts over independent seeds, with the mean and the first-element pivot count.'
        });
        meanOut.set(d.mean.toFixed(3));
        expOut.set(d.expected.toFixed(3));
        fixedOut.set(String(d.fixedCount));
        rangeOut.set(d.min + ' / ' + d.max);
        formula.textContent = 'n = ' + n + ', sorted input: randomised mean ' + d.mean.toFixed(3) + ' versus E[C] = ' + d.expected.toFixed(3) +
          '; first-element pivot always uses ' + d.fixedCount + ' = ' + n + ' x ' + (n - 1) + ' / 2 comparisons.';
        status.textContent = 'Over ' + trials + ' seeds the randomised count ranges ' + d.min + ' to ' + d.max +
          ', far below the fixed first-element pivot count of ' + d.fixedCount + '.';
      }

      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'n ', nInput), el('label', {class: 'ui-check'}, 'runs ', trialsSel), seedSeg.root),
        el('div', {class: 'dsa-adv-stage'}, plotHost),
        el('div', {class: 'dsa-adv-readouts'}, meanOut.root, expOut.root, fixedOut.root, rangeOut.root),
        formula, status,
        Lab.legend([
          {role: 'active', label: 'randomised frequency', glyph: '\u25cf'},
          {role: 'candidate', label: 'mean over seeds', glyph: '- -'},
          {role: 'error', label: 'first-element pivot', glyph: '\u2717'},
          {role: 'success', label: 'E[C_n] readout', glyph: '\u2713'}
        ])
      );
      rebuild();
      return {destroy: function () { if (plot) plot.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
