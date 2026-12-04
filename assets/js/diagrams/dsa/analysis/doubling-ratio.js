/*!
 * Diagram: dsa/analysis/doubling-ratio
 * Compares three membership implementations by operation counts. The table
 * reports T(2n)/T(n); the fit reports the log-log slope.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/doubling-ratio', {
    requires: ['plots', 'ui', 'dsa-analysis'],
    mount: function (host) {
      const A = Lab.dsa.analysis;
      const el = Lab.el;
      const state = {id: 'list', maxN: 1024, log: true};

      const implSelect = el('select', {
        id: 'dsa-ratio-impl', 'aria-label': 'Implementation in the table',
        on: {change: function () { state.id = implSelect.value; update(); }}
      }, A.MEMBERSHIP_IMPLEMENTATIONS.map(function (entry) {
        return el('option', {value: entry.id, text: entry.label});
      }));
      const maxSlider = Lab.slider({
        id: 'dsa-ratio-max', label: 'Largest n', min: 128, max: 4096, step: 128, value: state.maxN,
        ticks: [128, 1024, 2048, 4096],
        onInput: function (value) { state.maxN = value; update(); }
      });
      const logBox = el('input', {
        type: 'checkbox', id: 'dsa-ratio-log', checked: true,
        on: {change: function () { state.log = logBox.checked; update(); }}
      });
      const logLabel = el('label', {class: 'ui-check', for: 'dsa-ratio-log'}, logBox, ' Log-log axes');

      const presets = el('div', {class: 'ui-controls'},
        [256, 1024, 4096].map(function (value) {
          return el('button', {
            type: 'button', text: 'n max = ' + value,
            on: {click: function () { state.maxN = value; maxSlider.setValue(value, {silent: true}); update(); }}
          });
        }));
      const plotHost = el('div');
      const tableHost = el('div', {class: 'ui-scroll'});
      const listFitRead = Lab.readout({label: 'list fitted exponent', value: '—', tone: 'active'});
      const bisectFitRead = Lab.readout({label: 'binary search fitted exponent', value: '—', tone: 'candidate'});
      const hashFitRead = Lab.readout({label: 'hash fitted exponent', value: '—', tone: 'extra'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const plot = new Lab.LinePlot(plotHost, {height: 300, legend: true});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-ratio-impl', text: 'Table implementation'}), implSelect),
          maxSlider.root, logLabel),
        presets,
        el('div', {class: 'lab-grid'}, listFitRead.root, bisectFitRead.root, hashFitRead.root),
        plotHost,
        tableHost,
        status,
        Lab.legend([
          {role: 'active', label: 'list scan', glyph: '●'},
          {role: 'candidate', label: 'binary search on a sorted list', glyph: '╌'},
          {role: 'extra', label: 'hash lookup (one probe)', glyph: '┈'}
        ])
      );

      function ns() {
        const values = [];
        let n = 32;
        while (n <= state.maxN) { values.push(n); n *= 2; }
        if (values[values.length - 1] !== state.maxN) values.push(state.maxN);
        return values;
      }

      function update() {
        const values = ns();
        const listRaw = values.map(function (n) { return {x: n, y: A.membershipCount('list', n)}; });
        const bisectRaw = values.map(function (n) { return {x: n, y: A.membershipCount('bisect', n)}; });
        const hashRaw = values.map(function (n) { return {x: n, y: A.membershipCount('hash', n)}; });
        const toPlot = function (points) {
          return state.log
            ? points.map(function (p) { return {x: Math.log10(p.x), y: Math.log10(Math.max(1, p.y))}; })
            : points;
        };
        plot.update({
          series: [
            {name: 'list scan', points: toPlot(listRaw), role: 'active', markers: true},
            {name: 'binary search', points: toPlot(bisectRaw), role: 'candidate', dashed: true, markers: true},
            {name: 'hash lookup', points: toPlot(hashRaw), role: 'extra', markers: true}
          ],
          xLabel: state.log ? 'log₁₀ n' : 'n',
          yLabel: state.log ? 'log₁₀ operation count' : 'operation count',
          caption: 'Counts are worst-case formulas for the selected models; no timing is measured.'
        });
        const listFit = A.logLogFit(listRaw);
        const bisectFit = A.logLogFit(bisectRaw);
        const hashFit = A.logLogFit(hashRaw);
        listFitRead.set(listFit.slope.toFixed(3), 'active');
        bisectFitRead.set(bisectFit.slope.toFixed(3), 'candidate');
        hashFitRead.set(hashFit.slope.toFixed(3), 'extra');

        const rows = A.doublingTable(state.id, values).map(function (row) {
          return el('tr', null,
            el('td', {text: String(row.n)}),
            el('td', {text: String(row.count)}),
            el('td', {text: row.ratio === null ? '—' : row.ratio.toFixed(4)}));
        });
        tableHost.replaceChildren(
          el('table', null,
            el('thead', null, el('tr', null, el('th', {text: 'n'}), el('th', {text: 'count'}), el('th', {text: 'ratio T(2n)/T(n)'}))),
            el('tbody', null, rows))
        );
        status.textContent = 'Selected model: ' + A.MEMBERSHIP_IMPLEMENTATIONS.filter(function (entry) { return entry.id === state.id; })[0].label +
          '. At the largest n = ' + values[values.length - 1] + ' the count is ' +
          A.membershipCount(state.id, values[values.length - 1]) + '. Fitted exponents: list ' +
          listFit.slope.toFixed(3) + ', binary search ' + bisectFit.slope.toFixed(3) + ', hash ' + hashFit.slope.toFixed(3) + '.';
      }

      implSelect.value = state.id;
      update();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
