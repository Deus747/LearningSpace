/*!
 * Diagram: dsa/analysis/witness-explorer
 * Plots f, g and the envelope c·g, and searches for the n0 from which the
 * inequality holds. The table carries exact values for every n in range.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/witness-explorer', {
    requires: ['plots', 'ui', 'dsa-analysis'],
    mount: function (host) {
      const A = Lab.dsa.analysis;
      const el = Lab.el;
      const state = {f: 'threeN', g: 'n', c: 4, nMax: 16, log: true};

      function selectFor(id, label, value, onChange) {
        const select = el('select', {id: id, 'aria-label': label, on: {change: function () { onChange(select.value); }}},
          A.GROWTH_FUNCTIONS.map(function (entry) {
            return el('option', {value: entry.id, text: entry.label});
          }));
        select.value = value;
        return select;
      }

      const fSelect = selectFor('dsa-witness-f', 'Function f', state.f, function (value) { state.f = value; update(); });
      const gSelect = selectFor('dsa-witness-g', 'Function g', state.g, function (value) { state.g = value; update(); });
      const cSlider = Lab.slider({
        id: 'dsa-witness-c', label: 'Constant c', min: 0.5, max: 8, step: 0.5, value: state.c,
        ticks: [0.5, 2, 4, 8], onInput: function (value) { state.c = value; update(); }
      });
      const logBox = el('input', {
        type: 'checkbox', id: 'dsa-witness-log', checked: true,
        on: {change: function () { state.log = logBox.checked; update(); }}
      });
      const logLabel = el('label', {class: 'ui-check', for: 'dsa-witness-log'}, logBox, ' Log-log axes');

      const plotHost = el('div');
      const witnessedRead = Lab.readout({label: 'Witnessed on n = 1..16', value: '—', tone: 'candidate'});
      const crossoverRead = Lab.readout({label: 'First n with all later rows holding', value: '—', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const plot = new Lab.LinePlot(plotHost, {height: 300, legend: true});

      const presets = el('div', {class: 'ui-controls'},
        [
          {label: 'n² ≤ 4n', f: 'n2', g: 'n', c: 4, n0: 1},
          {label: '3n + 5 ≤ 4n', f: 'threeN', g: 'n', c: 4, n0: 1},
          {label: 'n log n ≤ 8n', f: 'nlog', g: 'n', c: 8, n0: 2},
          {label: '2ⁿ ≤ 8n²', f: 'twoPow', g: 'n2', c: 8, n0: 1}
        ].map(function (preset) {
          return el('button', {
            type: 'button', text: preset.label,
            on: {click: function () {
              state.f = preset.f; state.g = preset.g; state.c = preset.c;
              fSelect.value = preset.f; gSelect.value = preset.g;
              cSlider.setValue(preset.c, {silent: true});
              update();
            }}
          });
        })
      );

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-witness-f', text: 'f'}), fSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-witness-g', text: 'g'}), gSelect),
          cSlider.root, logLabel),
        presets,
        el('div', {class: 'lab-grid'}, witnessedRead.root, crossoverRead.root),
        plotHost,
        status,
        Lab.legend([
          {role: 'active', label: 'f(n)', glyph: '●'},
          {role: 'candidate', label: 'c·g(n), the allowed envelope', glyph: '╌'}
        ])
      );

      function update() {
        const table = A.witnessTable(state.f, state.g, state.c, 1, state.nMax);
        const fLabel = A.GROWTH_FUNCTIONS.filter(function (entry) { return entry.id === state.f; })[0].label;
        const gLabel = A.GROWTH_FUNCTIONS.filter(function (entry) { return entry.id === state.g; })[0].label;
        const rawF = table.rows.map(function (row) { return [row.n, row.f]; });
        const rawG = table.rows.map(function (row) { return [row.n, row.bound]; });
        const series = state.log
          ? [
            {name: 'f = ' + fLabel, points: rawF.map(function (p) { return [Math.log10(p[0]), Math.log10(Math.max(1, p[1]))]; }), role: 'active'},
            {name: 'c·g = ' + state.c + '·' + gLabel, points: rawG.map(function (p) { return [Math.log10(p[0]), Math.log10(Math.max(1, p[1]))]; }), role: 'candidate', dashed: true}
          ]
          : [
            {name: 'f = ' + fLabel, points: rawF, role: 'active'},
            {name: 'c·g = ' + state.c + '·' + gLabel, points: rawG, role: 'candidate', dashed: true}
          ];
        plot.update({
          series: series,
          xLabel: state.log ? 'log₁₀ n' : 'n',
          yLabel: state.log ? 'log₁₀ value' : 'value',
          caption: 'Values are exact for integer n in 1..16; the plot transforms them only for display.'
        });

        witnessedRead.set(table.witnessed ? 'Yes' : 'No', table.witnessed ? 'success' : 'error');
        crossoverRead.set(table.crossover === null ? 'none in range' : String(table.crossover), table.crossover === null ? 'inactive' : 'success');
        status.textContent = 'Envelope ' + state.c + '·' + gLabel + ' against f = ' + fLabel + ' on n = 1 to 16: ' +
          (table.crossover === null
            ? 'the last failure is n = ' + table.lastViolation + ', so no threshold in the range makes every later row hold.'
            : (table.witnessed
              ? 'the inequality holds at every plotted n.'
              : 'the last failure is n = ' + table.lastViolation + '; from n = ' + table.crossover + ' every later row holds.'));
      }

      update();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
