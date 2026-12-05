/*!
 * Diagram: dsa/searching-and-sorting/pyapi-ties
 * The failure demonstration: sorted(..., reverse=True) keeps the input order of equal
 * keys, while sorting ascending and reversing the list turns every tie group around.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/pyapi-ties', {
    requires: ['core', 'ui', 'dsa-sorting-python'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/pyapi-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.pysort;
      const PRESETS = {
        classroom: [
          {name: 'A', grade: 85, city: 'Oslo'},
          {name: 'B', grade: 90, city: 'Lima'},
          {name: 'C', grade: 85, city: 'Berlin'},
          {name: 'D', grade: 90, city: 'Oslo'},
          {name: 'E', grade: 78, city: 'Lima'}
        ],
        duplicates: [
          {name: 'P', grade: 70, city: 'Rome'},
          {name: 'Q', grade: 70, city: 'Oslo'},
          {name: 'R', grade: 70, city: 'Lima'},
          {name: 'S', grade: 80, city: 'Oslo'},
          {name: 'T', grade: 80, city: 'Lima'}
        ]
      };
      const state = {records: PRESETS.classroom.map(function (r) { return Object.assign({}, r); }), key: 'grade'};
      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-pyapi-ties-preset'},
        el('option', {value: 'classroom', text: 'Classroom records'}),
        el('option', {value: 'duplicates', text: 'Three equal grades'})
      );
      const keySelect = el('select', {class: 'dsa-sort-select', id: 'dsa-pyapi-ties-key'},
        el('option', {value: 'grade', text: 'grade'}),
        el('option', {value: 'city', text: 'city'})
      );
      const columns = el('div', {class: 'dsa-pyapi-tiesgrid'});
      const verdict = Lab.readout({label: 'Tie order', value: '—', tone: 'error'});
      const sameRead = Lab.readout({label: 'Same result', value: '—', tone: 'inactive'});
      const note = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function orderTable(title, records, key, tieValues, role) {
        const body = el('tbody');
        records.forEach(function (record) {
          const tied = tieValues.has(String(record[key]));
          body.append(el('tr', {class: tied ? 'dsa-pyapi-tie' : ''},
            el('td', {class: 'dsa-pyapi-num', text: record.name}),
            el('td', {class: 'dsa-pyapi-num', text: String(record[key])}),
            el('td', {class: tied ? 'role-candidate' : '', text: tied ? '◐' : ''})
          ));
        });
        return el('div', {class: 'dsa-pyapi-panel'},
          el('h4', {text: title}),
          el('table', {class: 'dsa-sort-table dsa-pyapi-table'},
            el('thead', {}, el('tr', {}, el('th', {text: 'rec'}), el('th', {text: key}), el('th', {text: ''}))),
            body
          )
        );
      }

      function render() {
        const key = keySelect.value;
        const modes = S.reverseModes(state.records, key);
        const tieValues = new Set(modes.tieGroups.map(function (group) { return String(group.value); }));
        Lab.clear(columns);
        columns.append(
          orderTable('input order', state.records, key, tieValues, 'input'),
          orderTable('reverse=True', modes.reverseTrue, key, tieValues, 'reverse'),
          orderTable('sorted(...)[::-1]', modes.reversedSlice, key, tieValues, 'slice')
        );
        verdict.set(modes.same ? 'preserved' : 'reversed', modes.same ? 'success' : 'error');
        sameRead.set(modes.same ? 'yes' : 'no', modes.same ? 'success' : 'error');
        const tied = Array.from(tieValues).join(', ');
        note.textContent = modes.same
          ? 'With no tie group in the selected key the two descending forms agree.'
          : 'For equal ' + key + ' values ' + tied + ', reverse=True keeps the input order inside each group, while slicing the ascending result reverses each group. The two orders differ at the rows marked ◐.';
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.records = values.map(function (r) { return Object.assign({}, r); });
        render();
      });
      keySelect.addEventListener('change', render);

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-pyapi-ties-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-pyapi-ties-key'}, el('span', {text: 'Key'}), keySelect)
        ),
        columns,
        el('div', {class: 'dsa-sort-readouts'}, verdict.root, sameRead.root),
        note,
        Lab.legend([
          {role: 'candidate', label: 'row in an equal-key group', glyph: '◐'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
