/*!
 * Diagram: dsa/searching-and-sorting/selection-bands
 * The three bands of one Lomuto partition and the side quickselect retains for the
 * requested rank. Rounds come from the existing quickselect trace.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/selection-bands', {
    requires: ['core', 'ui', 'dsa-sorting-select'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/selection-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.select;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};
      const VALUES = [5, 1, 8, 3, 7, 2, 6, 4];
      const state = {rank: 3};
      let rounds = [];
      let round = 0;

      const rankInput = el('input', {type: 'number', id: 'dsa-selection-band-rank', class: 'dsa-sort-input dsa-sort-small', value: 3, min: 1, max: VALUES.length, step: 1});
      const roundSlider = Lab.slider({id: 'dsa-selection-band-round', label: 'Partition round', min: 0, max: 2, step: 1, value: 0,
        format: function (v) { return 'round ' + (Number(v) + 1) + ' / ' + rounds.length; }});
      const row = el('div', {class: 'dsa-sort-row'});
      const bands = el('div', {class: 'dsa-selection-bands'});
      const pivotRead = Lab.readout({label: 'Pivot', value: '—', tone: 'extra'});
      const indexRead = Lab.readout({label: 'Pivot index q', value: '—', tone: 'active'});
      const retainedRead = Lab.readout({label: 'Retained range', value: '—', tone: 'candidate'});
      const rankRead = Lab.readout({label: 'Rank inside it', value: '—', tone: 'success'});
      const note = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function recompute() {
        const rank = Number(rankInput.value);
        if (!Number.isInteger(rank) || rank < 1 || rank > VALUES.length) {
          note.textContent = 'Rank must be an integer in [1, ' + VALUES.length + '].';
          return;
        }
        state.rank = rank;
        rounds = S.traceQuickselect(VALUES, rank - 1).filter(function (frame) { return frame.phase === 'partition-done'; });
        roundSlider.input.max = String(Math.max(0, rounds.length - 1));
        roundSlider.setValue(Math.min(round, rounds.length - 1), {silent: true});
        round = Number(roundSlider.getValue());
        render();
      }

      function render() {
        const frame = rounds[round];
        if (!frame) return;
        Lab.clear(row);
        Lab.clear(bands);
        const k = state.rank - 1;
        const q = frame.pivotIndex;
        const retainedLeft = k < q && q !== k;
        const retainedHi = retainedLeft ? q - 1 : frame.hi;
        const retainedLo = retainedLeft ? frame.lo : q + 1;
        const answered = q === k;
        frame.array.forEach(function (value, index) {
          let role;
          if (answered && index === q) role = 'success';
          else if (index === q) role = 'extra';
          else if (index < frame.lo || index > frame.hi) role = 'inactive';
          else if (retainedLeft ? index < q : index > q) role = 'candidate';
          else role = 'inactive';
          const marks = [];
          if (index === q) marks.push('q');
          if (!answered && index === frame.lo) marks.push('lo');
          if (!answered && index === frame.hi) marks.push('hi');
          row.append(el('div', {class: 'dsa-sort-cell role-' + role, 'data-index': String(index)},
            el('span', {class: 'dsa-sort-marker', text: marks.join(' · ')}),
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: String(index)})
          ));
          const band = index === q ? 'pivot' : (index < q ? '≤ p' : '> p');
          const bandRole = index === q ? 'extra' : (answered ? 'inactive' : (retainedLeft ? (index < q ? 'candidate' : 'inactive') : (index > q ? 'candidate' : 'inactive')));
          bands.append(el('div', {class: 'dsa-selection-bandcell role-' + bandRole, text: band}));
        });
        pivotRead.set(String(frame.pivotValue));
        indexRead.set(String(q));
        if (answered) {
          retainedRead.set('none: q = k');
          rankRead.set('answer ' + frame.array[q]);
          note.textContent = 'The pivot ' + frame.pivotValue + ' lands at q = ' + q + ', which equals the 0-based rank k = ' + k + '. The answer is ' + frame.array[q] + '; no side is retained.';
        } else if (retainedLeft) {
          retainedRead.set('[' + retainedLo + ', ' + retainedHi + ']');
          rankRead.set(String(k - retainedLo));
          note.textContent = 'The pivot ' + frame.pivotValue + ' lands at q = ' + q + ', to the right of rank k = ' + k + '. The left band [' + retainedLo + ', ' + retainedHi + '] is retained; the right band and the pivot are discarded.';
        } else {
          retainedRead.set('[' + retainedLo + ', ' + retainedHi + ']');
          rankRead.set(String(k - retainedLo));
          note.textContent = 'The pivot ' + frame.pivotValue + ' lands at q = ' + q + ', to the left of rank k = ' + k + '. The right band [' + retainedLo + ', ' + retainedHi + '] is retained with local rank ' + (k - retainedLo) + '.';
        }
      }

      rankInput.addEventListener('change', function () { round = 0; recompute(); });
      roundSlider.input.addEventListener('input', function () { round = Number(roundSlider.getValue()); render(); });
      rankInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') { round = 0; recompute(); } });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-selection-band-rank'}, el('span', {text: 'Rank (1 = minimum)'}), rankInput),
          roundSlider.root
        ),
        el('div', {class: 'dsa-selection-bandwrap'},
          el('div', {class: 'dsa-sort-rowwrap'}, row),
          bands
        ),
        el('div', {class: 'dsa-sort-readouts'}, pivotRead.root, indexRead.root, retainedRead.root, rankRead.root),
        note,
        Lab.legend([
          {role: 'candidate', label: 'band retained for the next round', glyph: '◐'},
          {role: 'extra', label: 'pivot, final at q', glyph: '◆'},
          {role: 'success', label: 'answer rank', glyph: '✓'},
          {role: 'inactive', label: 'discarded band or outside the active range', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
