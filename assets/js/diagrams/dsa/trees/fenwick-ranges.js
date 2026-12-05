/*!
 * Diagram: dsa/trees/fenwick-ranges
 * The responsibility interval of every Fenwick cell. Selecting an index shows the
 * cells it covers and the update chain obtained by adding lowbit.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/fenwick-ranges', {
    requires: ['core', 'ui', 'dsa-trees-range'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const R = Lab.dsa.range;
      const VALUES = [3, 2, -1, 6, 5, 4, -3, 7];
      const rows = R.fenwickRanges(VALUES);
      const state = {i: 6};
      const pick = el('select', {class: 'dsa-tree-select', id: 'dsa-fr-index'});
      rows.forEach(function (row) {
        pick.append(el('option', {value: String(row.i), text: 'i = ' + row.i + ' (T = ' + row.value + ')'}));
      });
      const coverRow = el('div', {class: 'dsa-tree-array'});
      const chainRow = el('div', {class: 'dsa-tree-bits'});
      const tableHost = el('div', {class: 'dsa-tree-tablewrap'});
      const bitRead = Lab.readout({label: 'lowbit(i)', value: '0', tone: 'candidate'});
      const coverRead = Lab.readout({label: 'Cover length', value: '0', tone: 'active'});
      const chainRead = Lab.readout({label: 'Update chain length', value: '0', tone: 'extra'});
      const statusNote = el('p', {class: 'dsa-tree-note', role: 'status', 'aria-live': 'polite'});

      function select(i) {
        state.i = i;
        render();
      }

      function render() {
        const selected = rows[state.i - 1];
        pick.value = String(state.i);
        Lab.clear(coverRow);
        VALUES.forEach(function (value, index) {
          const position = index + 1;
          const covered = position > selected.lo && position <= selected.hi;
          const role = position === selected.i ? 'active' : (covered ? 'candidate' : 'inactive');
          coverRow.append(el('div', {class: 'dsa-tree-cell role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: role === 'inactive' ? '–' : (role === 'active' ? '●' : '◐')}),
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: 'a[' + position + ']'})
          ));
        });
        Lab.clear(chainRow);
        selected.chain.forEach(function (index, step) {
          chainRow.append(el('div', {class: 'dsa-tree-bit role-' + (step === 0 ? 'active' : 'extra')},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: step === 0 ? '●' : '◆'}),
            el('span', {class: 'dsa-tree-bit-value', text: String(index)}),
            el('span', {class: 'dsa-tree-bit-label', text: step === 0 ? 'start' : '+lowbit'})
          ));
        });
        Lab.clear(tableHost);
        const table = el('table', {class: 'dsa-tree-table'},
          el('caption', {text: 'T[i] covers (i - lowbit(i), i]; the parent in the update chain is i + lowbit(i).'}),
          el('thead', {}, el('tr', {},
            el('th', {text: 'i'}), el('th', {text: 'T[i]'}), el('th', {text: 'lowbit'}), el('th', {text: 'covers'}), el('th', {text: 'parent'})
          )),
          el('tbody', {}, rows.map(function (row) {
            return el('tr', {class: row.i === state.i ? 'role-active' : ''},
              el('td', {text: (row.i === state.i ? '● ' : '') + row.i}),
              el('td', {text: String(row.value)}),
              el('td', {text: String(row.lowbit)}),
              el('td', {text: '(' + row.lo + ', ' + row.hi + ']'}),
              el('td', {text: row.parent === null ? '—' : String(row.parent)})
            );
          }))
        );
        tableHost.append(table);
        bitRead.set(String(selected.lowbit), 'candidate');
        coverRead.set(String(selected.hi - selected.lo), 'active');
        chainRead.set(String(selected.chain.length), 'extra');
        statusNote.textContent = 'Selected i=' + selected.i + ': T[' + selected.i + '] = ' + selected.value +
          ', lowbit ' + selected.lowbit + ', covers (' + selected.lo + ', ' + selected.hi + ']; update chain ' + selected.chain.join(' → ') + '.';
      }

      pick.addEventListener('change', function () { select(Number(pick.value)); });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-fr-index'}, el('span', {text: 'Fenwick index'}), pick)
        ),
        el('p', {class: 'dsa-tree-note', text: 'array values — amber: covered by the selected cell'}),
        coverRow,
        el('p', {class: 'dsa-tree-note', text: 'update chain — left → right'}),
        chainRow,
        el('div', {class: 'dsa-tree-readouts'}, bitRead.root, coverRead.root, chainRead.root),
        statusNote,
        tableHost,
        Lab.legend([
          {role: 'active', label: 'selected index', glyph: '●'},
          {role: 'candidate', label: 'covered by T[i]', glyph: '◐'},
          {role: 'extra', label: 'next update index', glyph: '◆'},
          {role: 'inactive', label: 'not covered', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
