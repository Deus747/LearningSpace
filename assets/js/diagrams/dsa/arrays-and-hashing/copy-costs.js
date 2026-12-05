/*!
 * Diagram: dsa/arrays-and-hashing/copy-costs
 * Character copies for building a string from unit parts by repeated `+=`
 * against one `join`, as the number of parts grows; a marker gives the exact
 * counts at the chosen n.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/copy-costs', {
    requires: ['core', 'ui', 'plots', 'dsa-arrays'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const el = Lab.el;
      let n = 40;
      let logScale = false;
      const chartHost = el('div', {class: 'dsa-arr-panel'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row'});
      const concatOut = Lab.readout({label: '+= copies', value: '820', tone: 'candidate'});
      const joinOut = Lab.readout({label: 'join copies', value: '40', tone: 'success'});
      const ratioOut = Lab.readout({label: 'Ratio', value: '20.5', tone: 'active'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const chart = new Lab.LinePlot(chartHost, {height: 300});
      const slider = Lab.slider({
        label: 'Parts n', min: 4, max: 120, step: 1, value: n,
        onInput: function (value) { n = value; render(); }
      });
      const logToggle = el('input', {type: 'checkbox', checked: false,
        on: {change: function (event) { logScale = event.target.checked; render(); }}});
      const logLabel = el('label', {class: 'ui-check'}, logToggle, ' log\u2081\u2080 copies');

      function series() {
        const upto = 120;
        const concat = [];
        const join = [];
        for (let m = 1; m <= upto; m += 1) {
          const parts = new Array(m).fill('x');
          const c = A.concatCost(parts);
          const j = A.joinCost(parts);
          concat.push([m, logScale ? Math.log10(Math.max(1, c)) : c]);
          join.push([m, logScale ? Math.log10(Math.max(1, j)) : j]);
        }
        return {concat, join};
      }

      function render() {
        const parts = new Array(n).fill('x');
        const c = A.concatCost(parts);
        const j = A.joinCost(parts);
        concatOut.set(String(c));
        joinOut.set(String(j));
        ratioOut.set((c / j).toFixed(1));
        const data = series();
        chart.update({
          series: [
            {name: 's = s + part', points: data.concat, role: 'candidate', markers: false},
            {name: "''.join(parts)", points: data.join, role: 'success', markers: false}
          ],
          xLabel: 'parts n', yLabel: logScale ? 'log\u2081\u2080 copies' : 'copies',
          xDomain: [1, 120],
          vlines: [{x: n, label: 'n = ' + n, role: 'active'}],
          legend: [
            {role: 'candidate', label: 'repeated +=', glyph: '\u25cf'},
            {role: 'success', label: 'one join', glyph: '\u25b2'}
          ]
        });
        status.textContent = 'n = ' + n + ': repeated += copies ' + c + ' characters, join copies ' + j +
          '; ratio ' + (c / j).toFixed(1) + '.';
      }

      readouts.className = 'dsa-arr-row dsa-arr-readouts';
      side.append(el('h4', {text: 'At the marker'}), readouts,
        el('p', {class: 'dsa-arr-note', text: 'The dashed vertical line marks n. The amber curve is quadratic in n; the green line is linear.'}));
      readouts.append(concatOut.root, joinOut.root, ratioOut.root);
      host.append(
        el('div', {class: 'ui-controls'}, slider.root, logLabel),
        el('div', {class: 'dsa-arr-stage'}, chartHost, side),
        status
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
