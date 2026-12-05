/*!
 * Diagram: dsa/trees/range-cost
 * One point update and one range sum under three structures, counted in node visits.
 * The prefix-sum array wins queries and loses updates; the two logarithmic structures
 * trade a constant factor for the same asymptotics.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/range-cost', {
    requires: ['core', 'ui', 'dsa-trees-range'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const R = Lab.dsa.range;
      const state = {n: 16, l: 1, r: 15, index: 8};
      const nSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-rc-n'},
        el('option', {value: '4', text: 'n = 4'}), el('option', {value: '8', text: 'n = 8'}),
        el('option', {value: '16', text: 'n = 16'}), el('option', {value: '32', text: 'n = 32'})
      );
      nSelect.value = String(state.n);
      const lInput = el('input', {type: 'number', id: 'dsa-rc-l', class: 'dsa-tree-input', value: state.l, min: 0, max: 16, step: 1});
      const rInput = el('input', {type: 'number', id: 'dsa-rc-r', class: 'dsa-tree-input', value: state.r, min: 0, max: 16, step: 1});
      const indexInput = el('input', {type: 'number', id: 'dsa-rc-i', class: 'dsa-tree-input', value: state.index, min: 0, max: 15, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Compare'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const updateBars = el('div', {class: 'dsa-tree-bars'});
      const queryBars = el('div', {class: 'dsa-tree-bars'});
      const segRead = Lab.readout({label: 'Segment: update / query', value: '–', tone: 'active'});
      const fenRead = Lab.readout({label: 'Fenwick: update / query', value: '–', tone: 'success'});
      const prefixRead = Lab.readout({label: 'Prefix: update / query', value: '–', tone: 'candidate'});

      function bar(label, value, max, role) {
        return el('div', {class: 'dsa-tree-bar-row'},
          el('span', {class: 'dsa-tree-bar-label', text: label}),
          el('span', {class: 'dsa-tree-bar-track'},
            el('span', {class: 'dsa-tree-bar-fill role-' + role, style: 'width:' + Math.max(2, Math.round((value / max) * 100)) + '%'})),
          el('span', {class: 'dsa-tree-bar-value', text: String(value)})
        );
      }

      function render() {
        const values = Array.from({length: state.n}, function (_, i) { return i + 1; });
        const c = R.comparisonCounts(values, state.l, state.r, state.index);
        Lab.clear(updateBars);
        const updateMax = Math.max(c.segmentUpdate, c.fenwickUpdate, c.prefixUpdate, 1);
        updateBars.append(
          bar('segment tree', c.segmentUpdate, updateMax, 'active'),
          bar('Fenwick tree', c.fenwickUpdate, updateMax, 'success'),
          bar('prefix sums', c.prefixUpdate, updateMax, 'candidate')
        );
        Lab.clear(queryBars);
        const queryMax = Math.max(c.segmentQuery, c.fenwickQuery, c.prefixQuery, 1);
        queryBars.append(
          bar('segment tree', c.segmentQuery, queryMax, 'active'),
          bar('Fenwick tree', c.fenwickQuery, queryMax, 'success'),
          bar('prefix sums', c.prefixQuery, queryMax, 'candidate')
        );
        segRead.set(c.segmentUpdate + ' / ' + c.segmentQuery, 'active');
        fenRead.set(c.fenwickUpdate + ' / ' + c.fenwickQuery, 'success');
        prefixRead.set(c.prefixUpdate + ' / ' + c.prefixQuery, 'candidate');
        error.textContent = '';
      }

      function apply() {
        const n = Number(nSelect.value);
        let l = Number(lInput.value);
        let r = Number(rInput.value);
        let index = Number(indexInput.value);
        if (![l, r, index].every(Number.isInteger)) { error.textContent = 'l, r and the update index must be integers.'; return; }
        if (n !== state.n) {
          state.n = n;
          lInput.max = String(n); rInput.max = String(n); indexInput.max = String(n - 1);
          if (l > n) lInput.value = String(n);
          if (r > n) rInput.value = String(n);
          if (index >= n) indexInput.value = String(n - 1);
          l = Number(lInput.value); r = Number(rInput.value); index = Number(indexInput.value);
        }
        if (!(0 <= l && l <= r && r <= n)) { error.textContent = 'Need 0 ≤ l ≤ r ≤ ' + n + '.'; return; }
        if (!(0 <= index && index < n)) { error.textContent = 'The update index must be in [0, ' + (n - 1) + '].'; return; }
        state.l = l; state.r = r; state.index = index;
        render();
      }

      nSelect.addEventListener('change', apply);
      run.addEventListener('click', apply);
      [lInput, rInput, indexInput].forEach(function (input) {
        input.addEventListener('change', apply);
        input.addEventListener('keydown', function (event) { if (event.key === 'Enter') apply(); });
      });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-rc-n'}, el('span', {text: 'Array length'}), nSelect),
          el('label', {class: 'dsa-tree-field', for: 'dsa-rc-l'}, el('span', {text: 'Query l'}), lInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-rc-r'}, el('span', {text: 'Query r (exclusive)'}), rInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-rc-i'}, el('span', {text: 'Update index'}), indexInput),
          run
        ),
        error,
        el('h4', {text: 'Point update: nodes visited'}),
        updateBars,
        el('h4', {text: 'Range sum: nodes visited'}),
        queryBars,
        el('div', {class: 'dsa-tree-readouts'}, segRead.root, fenRead.root, prefixRead.root),
        Lab.legend([
          {role: 'active', label: 'segment tree', glyph: '●'},
          {role: 'success', label: 'Fenwick tree', glyph: '✓'},
          {role: 'candidate', label: 'prefix sums', glyph: '◐'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
