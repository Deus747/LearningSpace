/*!
 * Diagram: dsa/analysis/witness-rows
 * The exact ledger behind the witness search: one row per n with f(n), g(n),
 * c·g(n) and the inequality test, plus the first n from which every later row holds.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/witness-rows', {
    requires: ['ui', 'dsa-analysis'],
    styles: ['dsa/analysis/witness-rows'],
    mount: function (host) {
      const A = Lab.dsa.analysis;
      const el = Lab.el;
      const state = {f: 'threeN', g: 'n', c: 4, n0: 1, nMax: 16, showAll: false};

      function selectFor(id, label, value, onChange) {
        const select = el('select', {id: id, 'aria-label': label, on: {change: function () { onChange(select.value); }}},
          A.GROWTH_FUNCTIONS.map(function (entry) {
            return el('option', {value: entry.id, text: entry.label});
          }));
        select.value = value;
        return select;
      }

      const fSelect = selectFor('dsa-wrows-f', 'Function f', state.f, function (value) { state.f = value; update(); });
      const gSelect = selectFor('dsa-wrows-g', 'Function g', state.g, function (value) { state.g = value; update(); });
      const cSlider = Lab.slider({
        id: 'dsa-wrows-c', label: 'Constant c', min: 0.5, max: 8, step: 0.5, value: state.c,
        ticks: [0.5, 2, 4, 8], onInput: function (value) { state.c = value; update(); }
      });
      const n0Slider = Lab.slider({
        id: 'dsa-wrows-n0', label: 'Start n₀', min: 1, max: 8, step: 1, value: state.n0,
        onInput: function (value) { state.n0 = value; update(); }
      });
      const allBox = el('input', {type: 'checkbox', id: 'dsa-wrows-all', on: {change: function () { state.showAll = allBox.checked; update(); }}});
      const allLabel = el('label', {class: 'ui-check', for: 'dsa-wrows-all'}, allBox, ' All rows');

      const tableHost = el('div', {class: 'ui-scroll'});
      const witnessedRead = Lab.readout({label: 'Witnessed', value: '—', tone: 'candidate'});
      const crossoverRead = Lab.readout({label: 'First n with all later rows holding', value: '—', tone: 'success'});
      const rowsRead = Lab.readout({label: 'Rows checked', value: '—', tone: 'active'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-wrows-f', text: 'f'}), fSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-wrows-g', text: 'g'}), gSelect),
          cSlider.root, n0Slider.root, allLabel),
        el('div', {class: 'lab-grid', style: {gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))'}},
          witnessedRead.root, crossoverRead.root, rowsRead.root),
        tableHost,
        status,
        Lab.legend([
          {role: 'success', label: 'row where f(n) ≤ c·g(n)', glyph: '✓'},
          {role: 'error', label: 'row where the inequality fails', glyph: '⨯'}
        ])
      );

      function fmtValue(value) {
        if (Math.abs(value) >= 1000) return Lab.fmt(value, 0);
        return Lab.fmt(value, 4);
      }

      function update() {
        const table = A.witnessTable(state.f, state.g, state.c, state.n0, state.nMax);
        const fLabel = A.GROWTH_FUNCTIONS.filter(function (entry) { return entry.id === state.f; })[0].label;
        const gLabel = A.GROWTH_FUNCTIONS.filter(function (entry) { return entry.id === state.g; })[0].label;

        const visible = state.showAll ? table.rows : table.rows.slice(0, 8);
        const rows = visible.map(function (row) {
          return el('tr', {class: row.holds ? 'role-success' : 'role-error'},
            el('td', {text: String(row.n)}),
            el('td', {text: fmtValue(row.f)}),
            el('td', {text: fmtValue(row.g)}),
            el('td', {text: fmtValue(row.bound)}),
            el('td', {text: row.holds ? '✓ holds' : '⨯ fails'}));
        });
        tableHost.replaceChildren(
          el('table', {class: 'dsa-wrows-table'},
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
        status.textContent = 'f = ' + fLabel + ', g = ' + gLabel + ', c = ' + state.c + ', n₀ = ' + state.n0 + ': ' +
          (table.witnessed ? 'every row is green.' : 'the last red row is n = ' + table.lastViolation + '.') +
          (table.crossover === null
            ? ' No threshold in 1..16 makes every later row hold.'
            : ' From n = ' + table.crossover + ' every later row holds.');
      }

      update();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
