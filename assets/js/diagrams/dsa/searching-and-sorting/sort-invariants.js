/*!
 * Diagram: dsa/searching-and-sorting/sort-invariants
 * Four invariant regions side by side: the sorted prefix of insertion sort, the final
 * prefix of selection sort, the two sorted runs of merge sort, and the partition of
 * quicksort. Selecting an algorithm explains what its coloured regions certify.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/sort-invariants', {
    requires: ['core', 'ui'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const ROWS = [
        {
          id: 'insertion', label: 'Insertion sort',
          cells: [
            {v: 1, role: 'success'}, {v: 3, role: 'success'}, {v: 5, role: 'success'},
            {v: 2, role: 'candidate'}, {v: 9, role: 'inactive'}, {v: 6, role: 'inactive'},
            {v: 4, role: 'inactive'}, {v: 8, role: 'inactive'}
          ],
          tags: [{span: 3, text: 'sorted prefix', role: 'success'}, {span: 1, text: 'key', role: 'candidate'}, {span: 4, text: 'not examined', role: 'inactive'}],
          invariant: 'At the start of iteration i, a[0..i) is sorted and contains the original first i elements; a[i..n) is unchanged. Inserting a[i] into the prefix restores the statement for i+1.'
        },
        {
          id: 'selection', label: 'Selection sort',
          cells: [
            {v: 1, role: 'success'}, {v: 2, role: 'success'}, {v: 3, role: 'success'},
            {v: 9, role: 'active'}, {v: 5, role: 'active'}, {v: 4, role: 'candidate'},
            {v: 8, role: 'active'}, {v: 6, role: 'active'}
          ],
          tags: [{span: 3, text: 'final prefix', role: 'success'}, {span: 5, text: 'suffix scanned for its minimum', role: 'active'}],
          invariant: 'a[0..i) holds the i smallest elements in sorted order; the minimum of a[i..n) is swapped into position i. The suffix is not sorted, only searched.'
        },
        {
          id: 'merge', label: 'Merge sort',
          cells: [
            {v: 1, role: 'success'}, {v: 4, role: 'success'}, {v: 3, role: 'extra'}, {v: 8, role: 'extra'},
            {v: 2, role: 'candidate'}, {v: 5, role: 'active'}, {v: 6, role: 'active'}, {v: 9, role: 'active'}
          ],
          tags: [{span: 2, text: 'merged output', role: 'success'}, {span: 2, text: 'left run', role: 'extra'}, {span: 1, text: 'write', role: 'candidate'}, {span: 3, text: 'right run', role: 'active'}],
          invariant: 'Before a merge, each run is individually sorted. The two fronts are compared and the smaller is written to the output; ties take the left run, which is what makes the merge stable.'
        },
        {
          id: 'quick-lomuto', label: 'Quicksort (Lomuto)',
          cells: [
            {v: 1, role: 'success'}, {v: 3, role: 'success'}, {v: 5, role: 'success'},
            {v: 8, role: 'candidate'}, {v: 6, role: 'active'}, {v: 4, role: 'extra'},
            {v: 9, role: 'active'}, {v: 7, role: 'active'}
          ],
          tags: [{span: 3, text: '≤ pivot', role: 'success'}, {span: 1, text: 'next write', role: 'candidate'}, {span: 1, text: 'pivot', role: 'extra'}, {span: 3, text: '> pivot or unprocessed', role: 'active'}],
          invariant: 'During Lomuto partition, a[lo..i) ≤ pivot, a[i..j) > pivot, and a[j..hi] is unprocessed; the pivot sits at hi. The final swap puts the pivot between the two regions.'
        }
      ];
      const state = {selected: 'insertion'};
      const select = el('select', {class: 'dsa-sort-select', id: 'dsa-invariants-select'},
        ROWS.map(function (row) { return el('option', {value: row.id, text: row.label}); }));
      select.value = state.selected;
      const list = el('div', {class: 'dsa-invariant-list'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function render() {
        Lab.clear(list);
        const chosen = ROWS.filter(function (row) { return row.id === state.selected; })[0];
        ROWS.forEach(function (row) {
          const wrap = el('div', {class: 'dsa-invariant-row' + (row.id === state.selected ? ' is-selected' : '')});
          const head = el('button', {type: 'button', class: 'dsa-invariant-name', text: row.label, 'aria-pressed': row.id === state.selected ? 'true' : 'false'});
          head.addEventListener('click', function () { state.selected = row.id; select.value = row.id; render(); });
          const cells = el('div', {class: 'dsa-invariant-cells', 'aria-hidden': 'true'},
            row.cells.map(function (cell) {
              return el('span', {class: 'dsa-sort-cell role-' + cell.role}, el('span', {class: 'dsa-sort-value', text: String(cell.v)}));
            }));
          const tags = el('div', {class: 'dsa-invariant-tags'},
            row.tags.map(function (tag) {
              return el('span', {class: 'dsa-invariant-tag role-' + tag.role, style: {flexGrow: String(tag.span)}}, tag.text);
            }));
          wrap.append(head, el('div', {class: 'dsa-invariant-body'}, cells, tags));
          list.append(wrap);
        });
        status.textContent = chosen.invariant;
      }

      select.addEventListener('change', function () { state.selected = select.value; render(); });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-invariants-select'}, el('span', {text: 'Invariant to inspect'}), select)
        ),
        list,
        status,
        Lab.legend([
          {role: 'success', label: 'fixed or already merged', glyph: '✓'},
          {role: 'candidate', label: 'key, boundary or write position', glyph: '◐'},
          {role: 'active', label: 'current subproblem or scan', glyph: '●'},
          {role: 'extra', label: 'left run or pivot', glyph: '◆'},
          {role: 'inactive', label: 'not examined yet', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
