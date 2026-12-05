/*!
 * Diagram: dsa/searching-and-sorting/stability-failure
 * Insertion sort and selection sort on the same labelled records. Insertion keeps equal
 * keys in input order; selection's swap reverses them.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/stability-failure', {
    requires: ['core', 'ui', 'dsa-sorting-sorts'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.sorts;
      const PRESETS = {
        three: [{key: 2, payload: 'a'}, {key: 2, payload: 'b'}, {key: 1, payload: 'c'}],
        four: [{key: 2, payload: 'a'}, {key: 1, payload: 'b'}, {key: 2, payload: 'c'}, {key: 1, payload: 'd'}]
      };
      const state = {preset: 'three'};
      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-stab-preset'},
        el('option', {value: 'three', text: 'Two equal keys, one smaller'}),
        el('option', {value: 'four', text: 'Two pairs of equal keys'})
      );
      preset.value = state.preset;
      const body = el('div', {class: 'dsa-stability'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stableRead = Lab.readout({label: 'Insertion output', value: '—', tone: 'success'});
      const unstableRead = Lab.readout({label: 'Selection output', value: '—', tone: 'error'});

      function chips(records, role) {
        return el('div', {class: 'dsa-stability-row'},
          records.map(function (record) {
            return el('span', {class: 'dsa-stability-chip role-' + role, title: 'key ' + record.key + ', payload ' + record.payload},
              el('span', {class: 'dsa-stability-key', text: String(record.key)}),
              el('span', {class: 'dsa-stability-payload', text: record.payload})
            );
          }));
      }

      function panel(title, demo, algorithm, role) {
        const out = demo[algorithm];
        const isStable = demo[algorithm + 'Stable'];
        return el('div', {class: 'dsa-stability-panel' + (isStable ? '' : ' is-broken')},
          el('h5', {text: title}),
          el('p', {class: 'dsa-stability-caption', text: 'input'}),
          chips(demo.input, 'inactive'),
          el('p', {class: 'dsa-stability-caption', text: 'output'}),
          chips(out, role),
          el('span', {class: 'dsa-search-verdict ' + (isStable ? 'is-ok' : 'is-bad'),
            text: isStable ? '✓ equal keys keep their input order' : '✗ equal keys reversed by a swap'})
        );
      }

      function render() {
        const demo = S.stabilityDemo(PRESETS[state.preset]);
        Lab.clear(body);
        body.append(
          panel('Insertion sort', demo, 'insertion', 'success'),
          panel('Selection sort', demo, 'selection', 'error')
        );
        stableRead.set(demo.insertion.map(function (r) { return r.key + r.payload; }).join(' '));
        unstableRead.set(demo.selection.map(function (r) { return r.key + r.payload; }).join(' '));
        const firstBroken = demo.selection.filter(function (record, index) {
          const same = demo.input.filter(function (r) { return r.key === record.key; });
          return same.length > 1;
        });
        status.textContent = 'Both algorithms sort by key only. Insertion shifts on the strict comparison, so equal keys never cross. Selection swaps the minimum of the suffix into place; for the key ' + (firstBroken[0] ? firstBroken[0].key : '2') + ' the equal payloads leave in the opposite order.';
      }

      preset.addEventListener('change', function () { state.preset = preset.value; render(); });
      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-stab-preset'}, el('span', {text: 'Input records'}), preset)
        ),
        body,
        el('div', {class: 'dsa-sort-readouts'}, stableRead.root, unstableRead.root),
        status,
        Lab.legend([
          {role: 'success', label: 'stable output', glyph: '✓'},
          {role: 'error', label: 'equal keys reversed', glyph: '✗'},
          {role: 'inactive', label: 'input order', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
