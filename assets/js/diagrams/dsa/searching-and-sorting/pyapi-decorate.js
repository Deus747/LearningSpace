/*!
 * Diagram: dsa/searching-and-sorting/pyapi-decorate
 * Decorate-sort-undecorate: the key function runs once per record, the pairs sort by
 * the stored key, and undecorating drops the keys.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/pyapi-decorate', {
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
        ties: [
          {name: 'P', grade: 70, city: 'Rome'},
          {name: 'Q', grade: 70, city: 'Oslo'},
          {name: 'R', grade: 70, city: 'Lima'},
          {name: 'S', grade: 80, city: 'Oslo'},
          {name: 'T', grade: 80, city: 'Lima'}
        ]
      };
      const state = {records: PRESETS.classroom.map(function (r) { return Object.assign({}, r); }), key: 'grade'};
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-pyapi-dec-preset'},
        el('option', {value: 'classroom', text: 'Classroom records'}),
        el('option', {value: 'ties', text: 'Many equal grades'})
      );
      const keySelect = el('select', {class: 'dsa-sort-select', id: 'dsa-pyapi-dec-key'},
        el('option', {value: 'grade', text: 'grade'}),
        el('option', {value: 'city', text: 'city'})
      );
      const panels = el('div', {class: 'dsa-pyapi-columns'});
      const callsRead = Lab.readout({label: 'Key calls', value: '0', tone: 'candidate'});
      const recordsRead = Lab.readout({label: 'Records', value: '5', tone: 'active'});
      const note = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function panel(title, subtitle) {
        const body = el('div', {class: 'dsa-pyapi-panelbody'});
        const root = el('div', {class: 'dsa-pyapi-panel'},
          el('h4', {text: title}),
          el('p', {class: 'dsa-pyapi-sub', text: subtitle}),
          body
        );
        return {root: root, body: body};
      }

      function table(records, key, highlightTies) {
        const tieValues = {};
        if (highlightTies) for (const group of S.tieGroups(records, key)) for (const index of group.indices) tieValues[index] = group.value;
        const body = el('tbody');
        records.forEach(function (record, index) {
          const tied = Object.prototype.hasOwnProperty.call(tieValues, index);
          body.append(el('tr', {class: tied ? 'dsa-pyapi-tie' : ''},
            el('td', {text: record.name}),
            el('td', {class: 'dsa-pyapi-num', text: String(record[key])}),
            el('td', {class: tied ? 'role-candidate' : '', text: tied ? '◐' : ''})
          ));
        });
        return el('table', {class: 'dsa-sort-table dsa-pyapi-table'},
          el('thead', {}, el('tr', {}, el('th', {text: 'rec'}), el('th', {text: key}), el('th', {text: ''}))),
          body
        );
      }

      function render(frame) {
        Lab.clear(panels);
        const recordsPanel = panel('1 · records', 'input order');
        recordsPanel.body.append(table(frame.records, state.key, true));
        const decoratePanel = panel('2 · decorate', frame.keyCalls + ' key calls');
        if (frame.pairs.length > 0) {
          const list = el('div', {class: 'dsa-pyapi-pairs'});
          frame.pairs.forEach(function (pair) {
            list.append(el('span', {class: 'dsa-pyapi-pair'},
              el('span', {text: pair.record.name}),
              el('span', {class: 'dsa-pyapi-arrow', text: '→'}),
              el('span', {class: 'dsa-pyapi-keyval', text: String(pair.keyValue)})
            ));
          });
          decoratePanel.body.append(list);
        } else decoratePanel.body.append(el('p', {class: 'dsa-pyapi-empty', text: 'not decorated yet'}));
        const sortPanel = panel('3 · sort pairs', 'stable on the key');
        if (frame.phase === 'sort' || frame.phase === 'undecorate') {
          const list = el('div', {class: 'dsa-pyapi-pairs'});
          frame.pairs.forEach(function (pair) {
            list.append(el('span', {class: 'dsa-pyapi-pair is-sorted'},
              el('span', {text: pair.record.name}),
              el('span', {class: 'dsa-pyapi-keyval', text: String(pair.keyValue)})
            ));
          });
          sortPanel.body.append(list);
        } else sortPanel.body.append(el('p', {class: 'dsa-pyapi-empty', text: 'waiting for the keys'}));
        const outPanel = panel('4 · undecorate', 'drop the keys');
        if (frame.phase === 'undecorate') {
          const names = el('div', {class: 'dsa-pyapi-pairs'});
          frame.records.forEach(function (record) {
            names.append(el('span', {class: 'dsa-pyapi-pair is-final', text: record.name}));
          });
          outPanel.body.append(names);
        } else outPanel.body.append(el('p', {class: 'dsa-pyapi-empty', text: '—'}));
        panels.append(recordsPanel.root, decoratePanel.root, sortPanel.root, outPanel.root);
        callsRead.set(String(frame.keyCalls));
        recordsRead.set(String(frame.records.length));
        note.textContent = frame.message;
      }

      function recompute() {
        state.key = keySelect.value;
        const frames = S.decorateTrace(state.records, state.key);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.records = values.map(function (r) { return Object.assign({}, r); });
        recompute();
      });
      keySelect.addEventListener('change', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-pyapi-dec-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-pyapi-dec-key'}, el('span', {text: 'Key function'}), keySelect)
        ),
        panels,
        el('div', {class: 'dsa-sort-readouts'}, callsRead.root, recordsRead.root),
        note,
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'equal-key group (a tie)', glyph: '◐'},
          {role: 'active', label: 'record in input order', glyph: '●'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
