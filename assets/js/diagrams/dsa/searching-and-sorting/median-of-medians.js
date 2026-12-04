/*!
 * Diagram: dsa/searching-and-sorting/median-of-medians
 * Groups of five, their medians, the median of those medians, and the three-way
 * partition that bounds the recursion. The final frame reports the selected rank.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/median-of-medians', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-select'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.select;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        consecutive: Array.from({length: 25}, function (_, i) { return i + 1; }),
        shuffled: [17, 3, 9, 25, 12, 1, 20, 7, 14, 22, 5, 11, 24, 8, 16, 2, 19, 6, 13, 21, 4, 10, 23, 15, 18]
      };
      const state = {values: PRESETS.consecutive.slice(), rank: 13};
      let seedIndex = 0;
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-mom-preset'},
        el('option', {value: 'consecutive', text: '1 … 25'}),
        el('option', {value: 'shuffled', text: 'Shuffled 1 … 25'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-mom-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const rankInput = el('input', {type: 'number', id: 'dsa-mom-rank', class: 'dsa-sort-input dsa-sort-small', value: 13, min: 1, max: 25, step: 1});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply input'});
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const groupsHost = el('div', {class: 'dsa-select-groups'});
      const partitionHost = el('div', {class: 'dsa-select-partition'});
      const groupsRead = Lab.readout({label: 'Groups formed', value: '0', tone: 'active'});
      const pivotRead = Lab.readout({label: 'Pivot (median of medians)', value: '—', tone: 'extra'});
      const answer = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: null, error: 'Enter at least one integer.'};
        if (parts.length > 25) return {values: null, error: 'At most 25 values.'};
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
        Lab.clear(groupsHost);
        frame.groups.forEach(function (group, index) {
          const row = el('div', {class: 'dsa-select-group'},
            el('span', {class: 'dsa-select-group-label', text: 'G' + (index + 1)})
          );
          const median = group[(group.length - 1) >>> 1];
          const medianIndex = (group.length - 1) >>> 1;
          group.forEach(function (value, valueIndex) {
            let role = 'active';
            if (valueIndex === medianIndex) {
              role = frame.pivot !== null && value === frame.pivot ? 'extra' : 'candidate';
            }
            row.append(el('div', {class: 'dsa-sort-cell role-' + role},
              el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
              el('span', {class: 'dsa-sort-value', text: String(value)})
            ));
          });
          if (group.length > 0) row.append(el('span', {class: 'dsa-select-median', text: 'median ' + median}));
          groupsHost.append(row);
        });
        Lab.clear(partitionHost);
        if (frame.pivot !== null) {
          const buckets = [
            {name: 'less than pivot', values: frame.less, role: 'active'},
            {name: 'equal to pivot', values: frame.equal, role: 'success'},
            {name: 'greater than pivot', values: frame.greater, role: 'inactive'}
          ];
          for (const bucket of buckets) {
            partitionHost.append(el('div', {class: 'dsa-select-bucket role-' + bucket.role},
              el('h5', {text: bucket.name + ' (' + bucket.values.length + ')'}),
              el('p', {text: bucket.values.length === 0 ? '—' : bucket.values.join(', ')})
            ));
          }
        }
        groupsRead.set(String(frame.groups.length));
        pivotRead.set(frame.pivot === null ? '—' : String(frame.pivot));
        if (frame.done) answer.textContent = 'The selected value at 1-based rank ' + state.rank + ' is ' + frame.result + '.';
        else if (frame.pivot === null) answer.textContent = 'Take the median of each group of at most five.';
        else answer.textContent = 'The pivot is ' + frame.pivot + '; recurse only into the bucket that contains the requested rank.';
      }

      function recompute() {
        const frames = S.traceMedianOfMedians(state.values, state.rank - 1);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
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
        const seeds = [5, 29, 53, 79];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(11, 26);
        state.values = Array.from({length: n}, function () { return rng.int(0, 100); });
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
          el('label', {class: 'dsa-sort-field', for: 'dsa-mom-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-mom-array'}, el('span', {text: 'Values (≤ 25)'}), arrayInput),
          el('label', {class: 'dsa-sort-field', for: 'dsa-mom-rank'}, el('span', {text: 'Rank (1 = minimum)'}), rankInput),
          apply,
          random
        ),
        error,
        groupsHost,
        partitionHost,
        el('div', {class: 'dsa-sort-readouts'}, groupsRead.root, pivotRead.root),
        answer,
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'group member not selected as a median', glyph: '●'},
          {role: 'candidate', label: 'group median', glyph: '◐'},
          {role: 'extra', label: 'pivot: median of the medians', glyph: '◆'},
          {role: 'success', label: 'values equal to the pivot', glyph: '✓'},
          {role: 'inactive', label: 'values greater than the pivot (the other bucket)', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
