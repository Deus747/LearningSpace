/*!
 * Diagram: dsa/arrays-and-hashing/alias-grid
 * `[[0]*3]*3` against a comprehension: click a cell to mutate the grid and
 * watch whether the rows share one inner list object.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/alias-grid', {
    requires: ['core', 'ui', 'dsa-arrays'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const el = Lab.el;
      const state = {mode: 'shared', mutations: [], next: 1};
      const gridHost = el('div', {class: 'dsa-arr-panel'});
      const refHost = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row'});
      const changedOut = Lab.readout({label: 'Cells changed by one click', value: '3', tone: 'candidate'});
      const rowIdsOut = Lab.readout({label: 'Distinct row objects', value: '1', tone: 'error'});
      const valueOut = Lab.readout({label: 'Last value written', value: '7', tone: 'active'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const legendHost = el('div');

      const modeSeg = Lab.ui.seg({
        label: 'Construction', value: 'shared',
        items: [{value: 'shared', label: '[[0]*3]*3'}, {value: 'independent', label: 'comprehension'}],
        onChange: function (value) { state.mode = value; reset(); }
      });
      const resetBtn = el('button', {type: 'button', text: 'Reset grid', on: {click: reset}});

      function model() {
        return A.aliasRows({mode: state.mode, rows: 3, cols: 3, mutations: state.mutations});
      }

      function reset() {
        state.mutations = [];
        state.next = 1;
        show();
      }

      function click(r, c) {
        state.mutations.push({r: r, c: c, value: state.next});
        state.next += 1;
        show();
      }

      function show() {
        const m = model();
        gridHost.replaceChildren(el('h4', {text: 'Grid after ' + state.mutations.length + ' write(s)'}));
        const table = el('div', {class: 'dsa-arr-rows'});
        const last = state.mutations.length ? state.mutations[state.mutations.length - 1] : null;
        m.rows.forEach(function (row, r) {
          const rowEl = el('div', {class: 'dsa-arr-row'});
          rowEl.append(el('span', {class: 'dsa-arr-bucket-label', text: 'row ' + r}));
          row.forEach(function (value, c) {
            const changedCell = last && (m.shared ? c === last.c : (r === last.r && c === last.c));
            rowEl.append(el('button', {
              type: 'button', class: 'dsa-arr-cell dsa-arr-clickable role-' + (changedCell ? 'candidate' : 'active'), text: String(value),
              'aria-label': 'Row ' + r + ', column ' + c + ': set to ' + state.next,
              on: {click: function () { click(r, c); }}
            }));
          });
          table.append(rowEl);
        });
        gridHost.append(table);

        refHost.replaceChildren(el('h4', {text: 'Row references'}));
        const unique = new Map();
        m.rowIds.forEach(function (id, r) {
          if (!unique.has(id)) unique.set(id, []);
          unique.get(id).push(r);
        });
        unique.forEach(function (rows, id) {
          const box = el('div', {class: 'dsa-arr-ref'},
            el('span', {class: 'dsa-arr-ref-name', text: 'list object #' + id}),
            el('span', {class: 'dsa-arr-ref-rows', text: 'referenced by grid[' + rows.join('], grid[') + ']'}),
            el('span', {class: 'dsa-arr-ref-value', text: '[' + m.rows[rows[0]].join(', ') + ']'}));
          refHost.append(box);
        });
        refHost.append(el('p', {class: 'dsa-arr-note', text: m.shared
          ? 'One inner list, three references: every row sees the same write.'
          : 'Three inner lists: a write reaches exactly one row.'}));

        const changed = state.mutations.length ? (m.shared ? 3 : 1) : 0;
        changedOut.set(String(changed), m.shared ? 'error' : 'candidate');
        rowIdsOut.set(String(unique.size), m.shared ? 'error' : 'success');
        valueOut.set(state.mutations.length ? String(state.mutations[state.mutations.length - 1].value) : '0');
        status.textContent = state.mutations.length === 0
          ? 'No writes yet. Click a cell to assign a value.'
          : 'Writing ' + state.mutations[state.mutations.length - 1].value + ' changed ' + changed +
            ' cell(s); the grid holds ' + unique.size + ' row object(s).';
      }

      readouts.className = 'dsa-arr-row dsa-arr-readouts';
      readouts.append(changedOut.root, rowIdsOut.root, valueOut.root);
      legendHost.append(Lab.legend([
        {role: 'active', label: 'clickable cell', glyph: '\u25a1'},
        {role: 'candidate', label: 'changed copy', glyph: '\u00d7'},
        {role: 'error', label: 'shared object', glyph: '\u21bb'}
      ]));
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root, resetBtn),
        legendHost,
        el('div', {class: 'dsa-arr-stage'}, gridHost, refHost),
        readouts,
        status
      );
      show();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
