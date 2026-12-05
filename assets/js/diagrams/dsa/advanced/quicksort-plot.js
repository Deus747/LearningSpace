/*!
 * Diagram: dsa/advanced/quicksort-plot
 * Randomised quicksort on a seeded permutation: partition frames with a
 * comparison counter, plus the derived expectation 2(n+1)H_n - 4n as a curve.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/quicksort-plot', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let n = 8, seed = 3, values = [];
      let frames = [];
      let plot = null;
      const cells = el('div', {class: 'dsa-adv-cells'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const compOut = Lab.readout({label: 'Comparisons so far', value: '0', tone: 'active'});
      const expectedOut = Lab.readout({label: 'Expected', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      const plotHost = el('div', {class: 'dsa-adv-panel'});
      let stepper = null;

      function permutation(size, s) {
        const rng = Lab.rng(s);
        const a = Array.from({length: size}, (_, i) => i + 1);
        return rng.shuffle(a);
      }

      function rebuild() {
        const size = Number(nInput.value);
        if (!Number.isInteger(size) || size < 2 || size > 24) { status.textContent = 'n must be an integer in [2, 24].'; return; }
        n = size;
        values = permutation(n, 100 + seed);
        frames = R.quicksortTrace(values, seed);
        stepper.setFrames(frames);
        const expected = R.expectedComparisons(n);
        expectedOut.set(expected.toFixed(2));
        formula.textContent = 'E[C] = 2(n+1)H_n - 4n = 2 x ' + (n + 1) + ' x H_' + n + ' - ' + (4 * n) + ' = ' + expected.toFixed(4) +
          '; this run uses ' + frames[frames.length - 1].comparisons + '.';
        status.textContent = 'n = ' + n + ', seed ' + seed + ': expected ' + expected.toFixed(2) + ' comparisons.';
      }

      function render(frame) {
        cells.replaceChildren();
        values.forEach(function (value, i) {
          let role = 'default';
          if (i === frame.pivotIndex) role = 'success';
          else if (i >= frame.lo && i <= frame.hi) role = 'active';
          if (i < frame.lo || i > frame.hi) role = 'inactive';
          cells.append(el('div', {class: 'dsa-adv-cell role-' + role},
            el('b', {text: String(frame.values[i])}), el('small', {text: String(i)})));
        });
        compOut.set(String(frame.comparisons));
        if (!plot) {
          plot = new Lab.LinePlot(plotHost, {width: 380, height: 190, legend: true});
        }
        const curve = [];
        for (let size = 1; size <= 24; size += 1) curve.push([size, R.expectedComparisons(size)]);
        plot.update({
          series: [
            {name: 'derived expectation', points: curve, role: 'success', dashed: true},
            {name: 'this run', points: [[n, frames[frames.length - 1].comparisons]], role: 'active', markers: true}
          ],
          xLabel: 'n', yLabel: 'comparisons',
          xDomain: [0, 25], yDomain: [0, Math.max(20, R.expectedComparisons(24) * 1.15)],
          caption: 'Randomised quicksort comparison count against 2(n+1)H_n - 4n.'
        });
      }

      const nInput = el('input', {
        type: 'number', min: '2', max: '24', step: '1', value: String(n),
        'aria-label': 'Array length n', on: {input: function () { rebuild(); }}
      });
      const seedSeg = Lab.ui.seg({
        label: 'Seed', value: 3,
        items: [{value: 1, label: '1'}, {value: 3, label: '3'}, {value: 7, label: '7'}],
        onChange: function (value) { seed = Number(value); rebuild(); }
      });

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Quicksort presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'n = 8', on: {click: function () { nInput.value = '8'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 16', on: {click: function () { nInput.value = '16'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 24', on: {click: function () { nInput.value = '24'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'n ', nInput), seedSeg.root, presets),
        el('div', {class: 'dsa-adv-stage'},
          el('div', {class: 'dsa-adv-panel'}, el('h4', {text: 'Array'}), cells,
            el('div', {class: 'dsa-adv-readouts'}, compOut.root, expectedOut.root), formula),
          plotHost),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current partition range / this run', glyph: '\u25cf'},
          {role: 'success', label: 'pivot after partition / derived curve', glyph: '\u2713'},
          {role: 'inactive', label: 'outside the current range', glyph: '\u00b7'}
        ])
      );

      plotHost.append(el('h4', {text: 'Comparisons against the expectation'}));
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 800,
        labels: {prev: 'Previous partition', next: 'Next partition', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); if (plot) plot.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
