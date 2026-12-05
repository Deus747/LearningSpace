/*!
 * Diagram: dsa/searching-and-sorting/pyapi-bisect
 * bisect_left and bisect_right on a list with duplicates: the two insertion points
 * and the binary-search steps that reach them.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/pyapi-bisect', {
    requires: ['core', 'ui', 'dsa-sorting-python'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/pyapi-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.pysort;
      const VALUES = [1, 3, 3, 5, 8];
      const state = {x: 3};
      const xSlider = Lab.slider({id: 'dsa-pyapi-bisect-x', label: 'Search value x', min: 0, max: 9, step: 1, value: 3,
        format: function (v) { return 'x = ' + v; }});
      const rowsHost = el('div', {class: 'dsa-pyapi-bounds'});
      const stepsHost = el('div', {class: 'dsa-pyapi-logwrap dsa-pyapi-bisect-steps'});
      const leftRead = Lab.readout({label: 'bisect_left', value: '—', tone: 'active'});
      const rightRead = Lab.readout({label: 'bisect_right', value: '—', tone: 'candidate'});
      const countRead = Lab.readout({label: 'Equal entries', value: '—', tone: 'success'});
      const note = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function boundRow(name, bound, role) {
        const row = el('div', {class: 'dsa-pyapi-boundrow'});
        const cells = el('div', {class: 'dsa-sort-row'});
        VALUES.forEach(function (value, index) {
          const isInsert = index === bound.index;
          cells.append(el('div', {class: 'dsa-sort-cell role-' + (isInsert ? role : 'inactive')},
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: isInsert ? '⌖' : '–'}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: String(index)})
          ));
        });
        row.append(el('h4', {text: name}), el('div', {class: 'dsa-sort-rowwrap'}, cells));
        return row;
      }

      function render() {
        const x = Number(xSlider.getValue());
        const trace = S.bisectTrace(VALUES, x);
        Lab.clear(rowsHost);
        Lab.clear(stepsHost);
        rowsHost.append(boundRow('bisect_left: first index with value ≥ x', trace.lower, 'active'));
        rowsHost.append(boundRow('bisect_right: first index with value > x', trace.upper, 'candidate'));
        const table = el('table', {class: 'dsa-sort-table dsa-pyapi-table'},
          el('caption', {text: 'binary-search steps for x = ' + x}),
          el('thead', {}, el('tr', {}, el('th', {text: 'bound'}), el('th', {text: 'lo'}), el('th', {text: 'hi'}), el('th', {text: 'mid'}), el('th', {text: 'a[mid]'}), el('th', {text: 'move'})))
        );
        const body = el('tbody');
        for (const entry of [{name: 'left', steps: trace.lower.steps}, {name: 'right', steps: trace.upper.steps}]) {
          if (entry.steps.length === 0) {
            body.append(el('tr', {}, el('td', {text: entry.name}), el('td', {colspan: '5', text: 'empty interval'})));
          }
          entry.steps.forEach(function (step) {
            body.append(el('tr', {},
              el('td', {text: entry.name}),
              el('td', {class: 'dsa-pyapi-num', text: String(step.lo)}),
              el('td', {class: 'dsa-pyapi-num', text: String(step.hi)}),
              el('td', {class: 'dsa-pyapi-num', text: String(step.mid)}),
              el('td', {class: 'dsa-pyapi-num', text: String(step.value)}),
              el('td', {text: step.goLeft ? 'hi = mid' : 'lo = mid + 1'})
            ));
          });
        }
        table.append(body);
        stepsHost.append(table);
        leftRead.set(String(trace.left));
        rightRead.set(String(trace.right));
        const count = trace.right - trace.left;
        countRead.set(String(count));
        const inserted = VALUES.slice();
        inserted.splice(trace.left, 0, x);
        note.textContent = 'For x = ' + x + ' the lower bound is index ' + trace.left + ' and the upper bound index ' + trace.right + '; the list contains ' +
          count + ' value' + (count === 1 ? '' : 's') + ' equal to x. insort_left(x) gives [' + inserted.join(', ') + '], with the new value placed before the equal entries.';
      }

      xSlider.input.addEventListener('input', render);

      stage.append(
        el('div', {class: 'dsa-sort-form'}, xSlider.root),
        rowsHost,
        stepsHost,
        el('div', {class: 'dsa-sort-readouts'}, leftRead.root, rightRead.root, countRead.root),
        note,
        Lab.legend([
          {role: 'active', label: 'lower insertion point', glyph: '⌖'},
          {role: 'candidate', label: 'upper insertion point', glyph: '⌖'},
          {role: 'inactive', label: 'other list entries', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
