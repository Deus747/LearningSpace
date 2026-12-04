/*!
 * Diagram: dsa/searching-and-sorting/quickselect
 * Lomuto partition selection: pivot, ≤ region, scan pointer, and the rank that remains
 * inside the active range. Shows why only one side is recursed into.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/quickselect', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-select'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.select;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        worked: [5, 1, 8, 3, 7, 2, 6, 4],
        duplicates: [4, 2, 4, 1, 4, 3, 2, 1],
        reversed: [9, 8, 7, 6, 5, 4, 3, 2, 1]
      };
      const state = {values: PRESETS.worked.slice(), rank: 3};
      let seedIndex = 0;
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-qsel-preset'},
        el('option', {value: 'worked', text: 'Worked example'}),
        el('option', {value: 'duplicates', text: 'Duplicates'}),
        el('option', {value: 'reversed', text: 'Reversed'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-qsel-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const rankInput = el('input', {type: 'number', id: 'dsa-qsel-rank', class: 'dsa-sort-input dsa-sort-small', value: 3, min: 1, max: 12, step: 1});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply input'});
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const row = el('div', {class: 'dsa-sort-row'});
      const comparisons = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const swaps = Lab.readout({label: 'Swaps', value: '0', tone: 'candidate'});
      const answer = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: null, error: 'Enter at least one integer.'};
        if (parts.length > 12) return {values: null, error: 'At most 12 values.'};
        const values = [];
        for (const part of parts) {
          if (!/^-?\d+$/.test(part)) return {values: null, error: '“' + part + '” is not an integer.'};
          const value = Number(part);
          if (value < -99 || value > 999) return {values: null, error: 'Values must lie in [−99, 999].'};
          values.push(value);
        }
        return {values: values, error: ''};
      }

      function render(frame) {
        Lab.clear(row);
        frame.array.forEach(function (value, index) {
          const role = frame.roles[index] || 'default';
          const marks = [];
          if (frame.phase !== 'done' && index === frame.lo) marks.push('lo');
          if (frame.phase !== 'done' && index === frame.hi) marks.push('hi');
          if (index === frame.i && frame.phase !== 'done') marks.push('i');
          if (index === frame.j && frame.phase !== 'done') marks.push('j');
          if (index === frame.pivotIndex && frame.pivotIndex !== null) marks.push('pivot');
          row.append(el('div', {class: 'dsa-sort-cell role-' + role, 'data-index': String(index)},
            el('span', {class: 'dsa-sort-marker', text: marks.join(' · ')}),
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: String(index)})
          ));
        });
        comparisons.set(String(frame.comparisons));
        swaps.set(String(frame.swaps));
        if (frame.done) answer.textContent = 'Rank ' + (state.rank - 1) + ' (1-based rank ' + state.rank + ') is ' + frame.result + '.';
        else answer.textContent = 'Active range [' + frame.lo + ', ' + frame.hi + '] still contains the requested rank.';
      }

      function recompute() {
        const frames = S.traceQuickselect(state.values, state.rank - 1);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 800,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function applyInput() {
        const parsed = parseValues(arrayInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        const rank = Number(rankInput.value);
        if (!Number.isInteger(rank) || rank < 1 || rank > parsed.values.length) {
          error.textContent = 'Rank must be an integer in [1, ' + parsed.values.length + '].';
          return;
        }
        error.textContent = '';
        state.values = parsed.values;
        state.rank = rank;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.values = values.slice();
        state.rank = Math.min(state.rank, values.length);
        arrayInput.value = state.values.join(', ');
        rankInput.value = String(state.rank);
        rankInput.max = String(values.length);
        error.textContent = '';
        recompute();
      });
      apply.addEventListener('click', applyInput);
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      rankInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      random.addEventListener('click', function () {
        const seeds = [7, 19, 41, 73];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(5, 13);
        state.values = Array.from({length: n}, function () { return rng.int(-20, 60); });
        state.rank = rng.int(1, n + 1);
        arrayInput.value = state.values.join(', ');
        rankInput.value = String(state.rank);
        rankInput.max = String(n);
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-qsel-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-qsel-array'}, el('span', {text: 'Values (≤ 12)'}), arrayInput),
          el('label', {class: 'dsa-sort-field', for: 'dsa-qsel-rank'}, el('span', {text: 'Rank (1 = minimum)'}), rankInput),
          apply,
          random
        ),
        error,
        el('div', {class: 'dsa-sort-rowwrap'}, row),
        el('div', {class: 'dsa-sort-readouts'}, comparisons.root, swaps.root),
        answer,
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'inside the active range', glyph: '●'},
          {role: 'candidate', label: 'scan position j', glyph: '◐'},
          {role: 'extra', label: 'pivot', glyph: '◆'},
          {role: 'success', label: 'answer rank', glyph: '✓'},
          {role: 'inactive', label: 'discarded by an earlier partition', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
