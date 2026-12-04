/*!
 * Diagram: dsa/searching-and-sorting/stability-explorer
 * Stable multi-key sorting: apply the secondary key first, then the primary key, and
 * observe that equal primary keys keep the order established by the secondary pass.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/stability-explorer', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-python'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.pysort;
      const FIELDS = [
        {id: 'grade', label: 'grade'},
        {id: 'city', label: 'city'},
        {id: 'name', label: 'name'}
      ];
      const PRESETS = {
        classroom: [
          {name: 'A', grade: 85, city: 'Oslo'},
          {name: 'B', grade: 90, city: 'Lima'},
          {name: 'C', grade: 85, city: 'Berlin'},
          {name: 'D', grade: 90, city: 'Oslo'},
          {name: 'E', grade: 78, city: 'Lima'}
        ],
        ties: [
          {name: 'P', grade: 70, city: 'Rome'},
          {name: 'Q', grade: 70, city: 'Oslo'},
          {name: 'R', grade: 70, city: 'Lima'},
          {name: 'S', grade: 80, city: 'Oslo'},
          {name: 'T', grade: 80, city: 'Lima'}
        ],
        mixed: [
          {name: 'M', grade: 92, city: 'Berlin'},
          {name: 'N', grade: 75, city: 'Berlin'},
          {name: 'O', grade: 92, city: 'Oslo'},
          {name: 'P', grade: 75, city: 'Lima'},
          {name: 'Q', grade: 88, city: 'Lima'},
          {name: 'R', grade: 88, city: 'Berlin'}
        ]
      };
      const state = {records: PRESETS.classroom.map(function (r) { return Object.assign({}, r); }), primary: 'grade', secondary: 'city'};
      let seedIndex = 0;
      let stepper = null;

      function fieldSelect(id, value) {
        const select = el('select', {class: 'dsa-sort-select', id: id},
          FIELDS.map(function (field) { return el('option', {value: field.id, text: field.label}); }));
        select.value = value;
        return select;
      }

      const primarySelect = fieldSelect('dsa-stab-primary', state.primary);
      const secondarySelect = fieldSelect('dsa-stab-secondary', state.secondary);
      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-stab-preset'},
        el('option', {value: 'classroom', text: 'Classroom records'}),
        el('option', {value: 'ties', text: 'Many equal grades'}),
        el('option', {value: 'mixed', text: 'Mixed ties'})
      );
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const tableWrap = el('div', {class: 'dsa-sort-tablewrap'});
      const passRead = Lab.readout({label: 'Stable pass', value: '0 / 2', tone: 'active'});
      const tieRead = Lab.readout({label: 'Tie groups in this pass', value: '0', tone: 'candidate'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function renderTable(frame) {
        Lab.clear(tableWrap);
        const ties = {};
        for (const group of frame.ties) {
          for (const index of group.indices) ties[index] = String(group.value);
        }
        const table = el('table', {class: 'dsa-sort-table'},
          el('caption', {text: frame.key === null ? 'Input order' : 'After the stable pass on ' + frame.key}),
          el('thead', {}, el('tr', {},
            el('th', {text: 'position'}), el('th', {text: 'name'}), el('th', {text: 'grade'}), el('th', {text: 'city'}), el('th', {text: frame.key === null ? 'order' : 'tie on ' + frame.key})
          ))
        );
        const body = el('tbody');
        frame.records.forEach(function (record, index) {
          const tied = Object.prototype.hasOwnProperty.call(ties, index);
          body.append(el('tr', {},
            el('td', {class: 'dsa-sort-num', text: String(index + 1)}),
            el('td', {text: record.name}),
            el('td', {class: 'dsa-sort-num', text: String(record.grade)}),
            el('td', {text: record.city}),
            el('td', {class: tied ? 'role-candidate' : '', text: tied ? '◐ ' + ties[index] : '—'})
          ));
        });
        table.append(body);
        tableWrap.append(table);
        passRead.set(frame.pass + ' / ' + frame.keys.length);
        tieRead.set(String(frame.ties.length));
      }

      function recompute() {
        state.primary = primarySelect.value;
        state.secondary = secondarySelect.value;
        if (state.primary === state.secondary) {
          error.textContent = 'Choose two different keys; equal keys make the secondary pass vacuous.';
          return;
        }
        error.textContent = '';
        const frames = S.traceMultiKey(state.records, [state.primary, state.secondary]);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
            render: renderTable,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.records = values.map(function (r) { return Object.assign({}, r); });
        error.textContent = '';
        recompute();
      });
      primarySelect.addEventListener('change', recompute);
      secondarySelect.addEventListener('change', recompute);
      random.addEventListener('click', function () {
        const seeds = [2, 13, 31, 47];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const cities = ['Berlin', 'Lima', 'Oslo', 'Rome'];
        const n = rng.int(5, 8);
        state.records = Array.from({length: n}, function (_, i) {
          return {
            name: String.fromCharCode(65 + i),
            grade: rng.int(70, 96),
            city: cities[rng.int(0, cities.length)]
          };
        });
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-stab-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-stab-primary'}, el('span', {text: 'Primary key'}), primarySelect),
          el('label', {class: 'dsa-sort-field', for: 'dsa-stab-secondary'}, el('span', {text: 'Secondary key'}), secondarySelect),
          random
        ),
        error,
        tableWrap,
        el('div', {class: 'dsa-sort-readouts'}, passRead.root, tieRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'row in a tie group of the current pass', glyph: '◐'},
          {role: 'active', label: 'current pass', glyph: '●'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
