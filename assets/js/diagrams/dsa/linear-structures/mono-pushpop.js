/*!
 * Diagram: dsa/linear-structures/mono-pushpop
 * Push/pop accounting: n pushes plus at most n pops, against the 2n bound,
 * for increasing, decreasing and seeded value families.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/mono-pushpop', {
    requires: ['core', 'ui', 'plots', 'dsa-linear-monotonic'],
    styles: ['dsa/linear-structures/linear', 'dsa/linear-structures/mono'],
    mount: function (host) {
      const M = Lab.dsa.monotonic;
      const el = Lab.el;
      let family = 'increasing';
      let n = 16;
      let load = M.pushPopWorkload(n, family);
      const chartHost = el('div');
      const chart = new Lab.BarChart(chartHost, {height: 250});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const pushOut = Lab.readout({label: 'Pushes', value: '', tone: 'extra'});
      const popOut = Lab.readout({label: 'Pops', value: '', tone: 'candidate'});
      const totalOut = Lab.readout({label: 'Total operations', value: '', tone: 'active'});
      const boundOut = Lab.readout({label: '2n bound', value: '', tone: 'inactive'});
      const ratioOut = Lab.readout({label: 'Total / n', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-lin-formula'});

      const familySeg = Lab.ui.seg({
        label: 'Value family', value: family,
        items: [
          {value: 'increasing', label: 'increasing'},
          {value: 'decreasing', label: 'decreasing'},
          {value: 'sawtooth', label: 'sawtooth'},
          {value: 'seeded', label: 'seeded'}
        ],
        onChange: function (value) { family = value; redraw(); }
      });
      const nSlider = Lab.slider({
        label: 'Array length n', min: 8, max: 64, step: 8, value: n,
        ticks: [8, 24, 40, 64],
        format: function (value) { return String(value); },
        onInput: function (value) { n = value; redraw(); }
      });

      function redraw() {
        load = M.pushPopWorkload(n, family);
        chart.update({
          categories: ['pushes', 'pops', 'total', '2n'],
          values: [load.pushes, load.pops, load.total, load.bound],
          tones: ['extra', 'candidate', 'active', 'inactive'],
          valueDigits: 0,
          yMin: 0,
          legend: [
            {role: 'extra', label: 'pushes', glyph: '\u25a0'},
            {role: 'candidate', label: 'pops', glyph: '\u25a0'},
            {role: 'active', label: 'total', glyph: '\u25a0'},
            {role: 'inactive', label: '2n bound', glyph: '\u2500'}
          ],
          caption: family + ' values, n = ' + load.n + '.'
        });
        pushOut.set(String(load.pushes));
        popOut.set(String(load.pops));
        totalOut.set(String(load.total));
        boundOut.set(String(load.bound));
        ratioOut.set((load.total / load.n).toFixed(2));
        formula.textContent = 'Each of the ' + load.n + ' indices is pushed once and popped at most once, so ' +
          load.total + ' \u2264 2\u00b7' + load.n + ' = ' + load.bound + '.';
        status.textContent = family + ': pushes ' + load.pushes + ', pops ' + load.pops + ', total ' + load.total + ' of ' + load.bound + '.';
      }

      host.append(
        el('div', {class: 'ui-controls'}, familySeg.root),
        el('div', {class: 'mono-panel'}, el('h4', {text: 'Stack operations'}), nSlider.root, chartHost,
          el('div', {class: 'mono-readouts'}, pushOut.root, popOut.root, totalOut.root, boundOut.root, ratioOut.root),
          formula),
        status
      );
      redraw();
      return {destroy: function () { chart.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
