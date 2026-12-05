/*!
 * Diagram: dsa/advanced/expect-reservoir-invariant
 * The reservoir induction drawn as a curve: after i items each item is in the
 * reservoir with probability k/i, from 1 at i = k down to k/n after the stream.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/expect-reservoir-invariant', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/expect-figures'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let n = 8, k = 2;
      let plot = null;
      const plotHost = el('div', {class: 'dsa-numtheory-chart'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const kOut = Lab.readout({label: 'Reservoir k', value: '', tone: 'candidate'});
      const nOut = Lab.readout({label: 'Stream n', value: '', tone: 'default'});
      const finalOut = Lab.readout({label: 'Final k / n', value: '', tone: 'success'});
      const startOut = Lab.readout({label: 'At i = k', value: '', tone: 'active'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const nInput = el('input', {type: 'number', min: '3', max: '12', step: '1', value: String(n), 'aria-label': 'Stream length n', on: {change: rebuild}});
      const kInput = el('input', {type: 'number', min: '1', max: '12', step: '1', value: String(k), 'aria-label': 'Reservoir size k', on: {change: rebuild}});

      function rebuild() {
        const nn = Number(nInput.value), kk = Number(kInput.value);
        if (!Number.isInteger(nn) || nn < 3 || nn > 12) { status.textContent = 'n must be an integer in [3, 12].'; return; }
        if (!Number.isInteger(kk) || kk < 1 || kk > nn) { status.textContent = 'k must be an integer in [1, n].'; return; }
        n = nn; k = kk;
        const c = R.inclusionCurve(n, k);
        if (!plot) plot = new Lab.LinePlot(plotHost, {width: 440, height: 240, legend: true});
        plot.update({
          series: [{name: 'inclusion probability k/i', points: c.points, role: 'active', markers: true}],
          hlines: [{y: c.final, label: 'k/n = ' + c.final.toFixed(3), role: 'success'}],
          xLabel: 'items seen i', yLabel: 'probability',
          xDomain: [0, n + 1], yDomain: [0, 1.08],
          caption: 'The reservoir invariant: after i items each item is included with probability k/i.'
        });
        kOut.set(String(k));
        nOut.set(String(n));
        finalOut.set(c.final.toFixed(3));
        startOut.set('1.000');
        formula.textContent = 'After k = ' + k + ' items the probability is 1; after n = ' + n + ' it is k/n = ' + k + '/' + n + ' = ' + c.final.toFixed(4) + '.';
        status.textContent = 'The curve has ' + c.points.length + ' points from i = ' + k + ' to i = ' + n + '; the horizontal line is the final k/n.';
      }

      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'n ', nInput), el('label', {class: 'ui-check'}, 'k ', kInput)),
        el('div', {class: 'dsa-adv-stage'}, plotHost),
        el('div', {class: 'dsa-adv-readouts'}, kOut.root, nOut.root, startOut.root, finalOut.root),
        formula, status,
        Lab.legend([
          {role: 'active', label: 'inclusion probability k/i', glyph: '\u25cf'},
          {role: 'success', label: 'final k/n', glyph: '- -'}
        ])
      );
      rebuild();
      return {destroy: function () { if (plot) plot.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
