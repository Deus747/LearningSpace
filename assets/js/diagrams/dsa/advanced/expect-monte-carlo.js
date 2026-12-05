/*!
 * Diagram: dsa/advanced/expect-monte-carlo
 * Repetition of a one-sided test. The plot uses -log10(error) so that
 * exponential decay is a straight line: per-trial error 1/2 gives 2^-k and
 * Miller–Rabin's per-trial bound 1/4 gives 4^-k.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/expect-monte-carlo', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/expect-figures'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let kMax = 20, k = 10;
      let plot = null;
      const plotHost = el('div', {class: 'dsa-numtheory-chart'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const kOut = Lab.readout({label: 'Trials k', value: '', tone: 'candidate'});
      const halfOut = Lab.readout({label: '2^-k', value: '', tone: 'active'});
      const quarterOut = Lab.readout({label: '4^-k', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const maxSel = el('select', {'aria-label': 'Largest k on the plot', on: {change: rebuild}},
        ...[10, 20, 40].map(function (v) { return el('option', {value: String(v), text: 'k up to ' + v, selected: v === kMax}); }));
      const kInput = el('input', {type: 'number', min: '1', max: '40', step: '1', value: String(k), 'aria-label': 'Selected trials k', on: {input: rebuild}});

      function rebuild() {
        kMax = Number(maxSel.value);
        const value = Number(kInput.value);
        if (!Number.isInteger(value) || value < 1 || value > kMax) {
          status.textContent = 'k must be an integer in [1, ' + kMax + '].';
          return;
        }
        k = value;
        const rows = R.monteCarloCurve(kMax);
        const half = rows.map(function (r) { return [r.k, -Math.log10(r.half)]; });
        const quarter = rows.map(function (r) { return [r.k, -Math.log10(r.quarter)]; });
        if (!plot) plot = new Lab.LinePlot(plotHost, {width: 460, height: 250, legend: true});
        plot.update({
          series: [
            {name: '2^-k (per-trial error 1/2)', points: half, role: 'active', markers: true},
            {name: '4^-k (per-trial error 1/4)', points: quarter, role: 'success', markers: true}
          ],
          vlines: [{x: k, label: 'k = ' + k, role: 'candidate'}],
          xLabel: 'trials k', yLabel: '-log10(error)',
          xDomain: [0, kMax + 1], yDomain: [0, kMax * 0.62 + 1],
          caption: 'Repetition error: exponential decay appears as a straight line on the -log10 scale.'
        });
        const two = Math.pow(2, -k), four = Math.pow(4, -k);
        kOut.set(String(k));
        halfOut.set(k <= 12 ? String(two) : two.toExponential(4));
        quarterOut.set(four.toExponential(4));
        formula.textContent = 'k = ' + k + ': 2^-k = ' + String(two) + '; 4^-k = ' + String(four) + '.';
        status.textContent = 'On the plot a step of one trial adds ' + Math.log10(2).toFixed(3) + ' to -log10(error) for 2^-k and ' +
          Math.log10(4).toFixed(3) + ' for 4^-k; the vertical line is the selected k.';
      }

      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'plot ', maxSel), el('label', {class: 'ui-check'}, 'k ', kInput)),
        el('div', {class: 'dsa-adv-stage'}, plotHost),
        el('div', {class: 'dsa-adv-readouts'}, kOut.root, halfOut.root, quarterOut.root),
        formula, status,
        Lab.legend([
          {role: 'active', label: '2^-k (one-sided error 1/2)', glyph: '\u25cf'},
          {role: 'success', label: '4^-k (Miller–Rabin bound)', glyph: '\u25cf'},
          {role: 'candidate', label: 'selected k', glyph: '- -'}
        ])
      );
      rebuild();
      return {destroy: function () { if (plot) plot.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
