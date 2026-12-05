/*!
 * Diagram: dsa/searching-and-sorting/noncomp-pipeline
 * The prefix-sum invariant of counting sort as slot ownership: pick a key and see
 * the output interval it owns and where each of its occurrences lands.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/noncomp-pipeline', {
    requires: ['core', 'ui', 'dsa-sorting-noncomparison'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/noncomp-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const N = Lab.dsa.noncomparison;
      const VALUES = [4, 2, 2, 8, 3, 3, 1];
      const K = 8;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', inactive: '–', extra: '◆', default: '○'};
      const info = N.prefixIntervals(VALUES, K);
      const state = {key: 2};

      const keySelect = el('select', {class: 'dsa-sort-select', id: 'dsa-noncomp-key'},
        info.keys.map(function (entry) {
          return el('option', {value: String(entry.key), text: 'key ' + entry.key + ' (' + entry.count + ' occurrence' + (entry.count === 1 ? '' : 's') + ')'});
        }));
      keySelect.value = '2';
      const inputRow = el('div', {class: 'dsa-sort-row'});
      const countRow = el('div', {class: 'dsa-sort-row'});
      const prefixRow = el('div', {class: 'dsa-sort-row'});
      const outputRow = el('div', {class: 'dsa-sort-row'});
      const note = el('p', {class: 'dsa-noncomp-note', role: 'status', 'aria-live': 'polite'});
      const ownerRead = Lab.readout({label: 'Owned output slots', value: '[1, 3)', tone: 'success'});
      const placedRead = Lab.readout({label: 'Occurrences placed', value: '2', tone: 'candidate'});
      const checkRead = Lab.readout({label: 'Equal keys keep input order', value: 'yes', tone: 'success'});

      function cell(value, label, role, glyph) {
        return el('div', {class: 'dsa-sort-cell role-' + role},
          el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: glyph || GLYPH[role]}),
          el('span', {class: 'dsa-sort-value', text: String(value)}),
          el('span', {class: 'dsa-sort-index', text: label})
        );
      }

      function render() {
        const key = state.key;
        const entry = info.keys[key];
        const occurrences = info.values.map(function (value, index) { return value === key ? index : -1; }).filter(function (index) { return index >= 0; });
        Lab.clear(inputRow);
        Lab.clear(countRow);
        Lab.clear(prefixRow);
        Lab.clear(outputRow);
        info.values.forEach(function (value, index) {
          const role = value === key ? 'candidate' : 'active';
          inputRow.append(cell(value, 'a[' + index + ']', role));
        });
        info.raw.forEach(function (count, k) {
          countRow.append(cell(count, 'key ' + k, k === key ? 'candidate' : (count > 0 ? 'active' : 'inactive')));
        });
        info.keys.forEach(function (item) {
          const role = item.key === key ? 'success' : (item.count > 0 ? 'active' : 'inactive');
          prefixRow.append(cell('[' + item.start + ',' + item.end + ')', 'key ' + item.key, role));
        });
        for (let position = 0; position < info.values.length; position += 1) {
          const source = info.slots[position];
          const owned = position >= entry.start && position < entry.end;
          const role = owned ? 'success' : 'inactive';
          outputRow.append(el('div', {class: 'dsa-sort-cell role-' + role},
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(info.values[source])}),
            el('span', {class: 'dsa-sort-index', text: '←a' + source})
          ));
        }
        const placementText = entry.placements.length === 0
          ? 'no occurrence'
          : entry.placements.map(function (pair) {
            return 'a[' + pair.inputIndex + '] → slot ' + pair.outputIndex;
          }).join(', ');
        note.textContent = 'Key ' + key + ' has count ' + entry.count + ' and owns slots [' + entry.start + ', ' + entry.end + '). ' +
          'Right-to-left placement gives ' + placementText + '. ' +
          (entry.count > 1 ? 'The first occurrence takes the lower slot, so equal keys keep their input order.' : 'A single occurrence owns one slot.');
        ownerRead.set('[' + entry.start + ', ' + entry.end + ')');
        placedRead.set(String(entry.count), entry.count > 0 ? 'candidate' : 'inactive');
        const ordered = entry.placements.every(function (pair, index) {
          return index === 0 || pair.inputIndex > entry.placements[index - 1].inputIndex;
        });
        checkRead.set(ordered ? 'yes' : 'no', ordered ? 'success' : 'error');
      }

      keySelect.addEventListener('change', function () {
        state.key = Number(keySelect.value);
        render();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-noncomp-key'}, el('span', {text: 'Traced key'}), keySelect)
        ),
        el('div', {class: 'dsa-noncomp-pipeline'},
          el('div', {class: 'dsa-noncomp-block'},
            el('div', {class: 'dsa-noncomp-label'}, el('span', {text: '1 · input'}), el('span', {text: 'read order →'})),
            el('div', {class: 'dsa-sort-rowwrap'}, inputRow)
          ),
          el('div', {class: 'dsa-noncomp-block'},
            el('div', {class: 'dsa-noncomp-label'}, el('span', {text: '2 · raw counts'}), el('span', {text: 'count[key]'})),
            el('div', {class: 'dsa-sort-rowwrap'}, countRow)
          ),
          el('div', {class: 'dsa-noncomp-block'},
            el('div', {class: 'dsa-noncomp-label'}, el('span', {text: '3 · prefix sums as slot ownership'}), el('span', {text: '[start, end) per key'})),
            el('div', {class: 'dsa-sort-rowwrap dsa-noncomp-wide'}, prefixRow)
          ),
          el('div', {class: 'dsa-noncomp-block'},
            el('div', {class: 'dsa-noncomp-label'}, el('span', {text: '4 · output'}), el('span', {text: 'slot ← source index'})),
            el('div', {class: 'dsa-sort-rowwrap'}, outputRow)
          )
        ),
        note,
        el('div', {class: 'dsa-noncomp-verdict'}, ownerRead.root, placedRead.root, checkRead.root),
        Lab.legend([
          {role: 'candidate', label: 'occurrence of the traced key', glyph: '◐'},
          {role: 'success', label: 'slot owned by the traced key', glyph: '✓'},
          {role: 'active', label: 'other key with a positive count', glyph: '●'},
          {role: 'inactive', label: 'empty count or slot owned by another key', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
