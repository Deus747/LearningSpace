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
      const state = {f: 'threeN', g: 'n', c: 4, n0: 1, nMax: 16, log: true, showAll: false};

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
      const n0Slider = Lab.slider({
        id: 'dsa-witness-n0', label: 'Start n₀', min: 1, max: 8, step: 1, value: state.n0,
        onInput: function (value) { state.n0 = value; update(); }
      });
      const logBox = el('input', {
        type: 'checkbox', id: 'dsa-witness-log', checked: true,
        on: {change: function () { state.log = logBox.checked; update(); }}
      });
      const logLabel = el('label', {class: 'ui-check', for: 'dsa-witness-log'}, logBox, ' Log-log axes');
      const allBox = el('input', {type: 'checkbox', id: 'dsa-witness-all', on: {change: function () { state.showAll = allBox.checked; update(); }}});
      const allLabel = el('label', {class: 'ui-check', for: 'dsa-witness-all'}, allBox, ' All rows');

      const plotHost = el('div');
      const tableHost = el('div', {class: 'ui-scroll'});
      const witnessedRead = Lab.readout({label: 'Witnessed', value: '—', tone: 'candidate'});
      const crossoverRead = Lab.readout({label: 'First n with all later rows holding', value: '—', tone: 'success'});
      const rowsRead = Lab.readout({label: 'Rows checked', value: '—', tone: 'active'});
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
              state.f = preset.f; state.g = preset.g; state.c = preset.c; state.n0 = preset.n0;
              fSelect.value = preset.f; gSelect.value = preset.g;
              cSlider.setValue(preset.c, {silent: true}); n0Slider.setValue(preset.n0, {silent: true});
              update();
            }}
          });
        })
      );

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-witness-f', text: 'f'}), fSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-witness-g', text: 'g'}), gSelect),
          cSlider.root, n0Slider.root, logLabel, allLabel),
        presets,
        el('div', {class: 'lab-grid'}, witnessedRead.root, crossoverRead.root, rowsRead.root),
        plotHost,
        tableHost,
        status,
        Lab.legend([
          {role: 'active', label: 'f(n)', glyph: '●'},
          {role: 'candidate', label: 'c·g(n), the allowed envelope', glyph: '╌'},
          {role: 'success', label: 'rows where f(n) ≤ c·g(n)', glyph: '✓'},
          {role: 'error', label: 'rows where the inequality fails', glyph: '⨯'}
        ])
      );

      function fmtValue(value, id) {
        if (Math.abs(value) >= 1000) return Lab.fmt(value, 0);
        return Lab.fmt(value, 4);
      }

      function update() {
        const table = A.witnessTable(state.f, state.g, state.c, state.n0, state.nMax);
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
          caption: 'Values are exact for integer n in the table; the plot transforms them only for display.'
        });

        const visible = state.showAll ? table.rows : table.rows.slice(0, 8);
        const rows = visible.map(function (row) {
          return el('tr', {class: row.holds ? 'role-success' : 'role-error'},
            el('td', {text: String(row.n)}),
            el('td', {text: fmtValue(row.f, state.f)}),
            el('td', {text: fmtValue(row.g, state.g)}),
            el('td', {text: fmtValue(row.bound, state.g)}),
            el('td', {text: row.holds ? '✓ holds' : '⨯ fails'}));
        });
        tableHost.replaceChildren(
          el('table', null,
            el('thead', null, el('tr', null,
              el('th', {text: 'n'}), el('th', {text: 'f(n)'}), el('th', {text: 'g(n)'}), el('th', {text: 'c·g(n)'}), el('th', {text: 'test'}))),
            el('tbody', null, rows))
        );
        if (!state.showAll && table.rows.length > 8) {
          tableHost.appendChild(el('p', {class: 'lab-status', text: 'Table shows 8 of ' + table.rows.length + ' rows; tick “All rows” to show every n.'}));
        }

        witnessedRead.set(table.witnessed ? 'Yes' : 'No', table.witnessed ? 'success' : 'error');
        crossoverRead.set(table.crossover === null ? 'none in range' : String(table.crossover), table.crossover === null ? 'inactive' : 'success');
        rowsRead.set(String(table.rows.length), 'active');
        status.textContent = 'Claim f = O(g) with f = ' + fLabel + ', g = ' + gLabel + ', c = ' + state.c + ', n₀ = ' + state.n0 +
          ': ' + (table.witnessed ? 'every n from ' + state.n0 + ' to ' + state.nMax + ' satisfies f ≤ c·g.' : 'at least one n fails; the last failure is n = ' + table.lastViolation + '.') +
          (table.crossover === null ? '' : ' The first n from which every later row holds is ' + table.crossover + '.');
      }

      update();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
