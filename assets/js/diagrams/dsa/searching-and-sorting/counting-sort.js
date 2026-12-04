/*!
 * Diagram: dsa/searching-and-sorting/counting-sort
 * Count, prefix-sum and stable-placement phases on a bounded integer key range.
 * The bucket row shows the live counts; the output row is filled from the right.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/counting-sort', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-noncomparison'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const N = Lab.dsa.noncomparison;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        worked: {values: [4, 2, 2, 8, 3, 3, 1], k: 8},
        small: {values: [0, 1, 1, 0, 2, 1], k: 2},
        wide: {values: [9, 0, 5, 9, 3, 7, 1], k: 9}
      };
      const state = {values: PRESETS.worked.values.slice(), k: 8};
      let seedIndex = 0;
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-count-preset'},
        el('option', {value: 'worked', text: 'Worked example (k = 8)'}),
        el('option', {value: 'small', text: 'Small range (k = 2)'}),
        el('option', {value: 'wide', text: 'All decades (k = 9)'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-count-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const kInput = el('input', {type: 'number', id: 'dsa-count-k', class: 'dsa-sort-input dsa-sort-small', value: 8, min: 1, max: 12, step: 1});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply input'});
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const inputRow = el('div', {class: 'dsa-sort-row'});
      const countRow = el('div', {class: 'dsa-count-row'});
      const outputRow = el('div', {class: 'dsa-sort-row'});
      const phase = Lab.readout({label: 'Phase', value: 'start', tone: 'active'});
      const outputRead = Lab.readout({label: 'Placed', value: '0 / 0', tone: 'success'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function parseValues(text, k) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: null, error: 'Enter at least one integer.'};
        if (parts.length > 12) return {values: null, error: 'At most 12 values.'};
        const values = [];
        for (const part of parts) {
          if (!/^\d+$/.test(part)) return {values: null, error: '“' + part + '” is not a non-negative integer.'};
          const value = Number(part);
          if (value > k) return {values: null, error: 'Every key must be at most k = ' + k + '.'};
          values.push(value);
        }
        return {values: values, error: ''};
      }

      function render(frame) {
        Lab.clear(inputRow);
        Lab.clear(countRow);
        Lab.clear(outputRow);
        inputRow.setAttribute('aria-label', 'Input array');
        frame.source.forEach(function (value, index) {
          let role = 'active';
          if (frame.done) role = 'success';
          else if (index === frame.index) role = 'candidate';
          else if (frame.phase === 'place' && index > frame.index && frame.index !== null) role = 'inactive';
          inputRow.append(el('div', {class: 'dsa-sort-cell role-' + role},
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: 'a[' + index + ']'})
          ));
        });
        frame.counts.forEach(function (value, key) {
          let role = 'inactive';
          if (frame.done) role = value > 0 ? 'success' : 'inactive';
          else if (key === frame.key) role = 'candidate';
          else if (value > 0) role = 'active';
          countRow.append(el('div', {class: 'dsa-count-cell role-' + role},
            el('span', {class: 'dsa-count-key', text: 'key ' + key}),
            el('span', {class: 'dsa-count-value', text: String(value)}),
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]})
          ));
        });
        const out = frame.output;
        if (out === null) {
          frame.source.forEach(function (_, index) {
            outputRow.append(el('div', {class: 'dsa-sort-cell role-inactive dsa-count-empty'},
              el('span', {class: 'dsa-sort-value', text: '–'}),
              el('span', {class: 'dsa-sort-index', text: String(index)})
            ));
          });
        } else {
          out.forEach(function (value, index) {
            const role = value === null ? 'inactive' : 'success';
            outputRow.append(el('div', {class: 'dsa-sort-cell role-' + role + (value === null ? ' dsa-count-empty' : '')},
              el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
              el('span', {class: 'dsa-sort-value', text: value === null ? '–' : String(value)}),
              el('span', {class: 'dsa-sort-index', text: String(index)})
            ));
          });
        }
        phase.set(frame.phase);
        const filled = out === null ? 0 : out.filter(function (v) { return v !== null; }).length;
        outputRead.set(filled + ' / ' + frame.source.length);
      }

      function recompute() {
        const frames = N.traceCounting(state.values, state.k);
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
        const k = Number(kInput.value);
        if (!Number.isInteger(k) || k < 1 || k > 12) { error.textContent = 'k must be an integer in [1, 12].'; return; }
        const parsed = parseValues(arrayInput.value, k);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.k = k;
        state.values = parsed.values;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const chosen = PRESETS[preset.value];
        if (!chosen) return;
        state.values = chosen.values.slice();
        state.k = chosen.k;
        arrayInput.value = state.values.join(', ');
        kInput.value = String(state.k);
        error.textContent = '';
        recompute();
      });
      apply.addEventListener('click', applyInput);
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      kInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      random.addEventListener('click', function () {
        const seeds = [3, 17, 29, 43];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const k = rng.int(3, 10);
        const n = rng.int(6, 12);
        state.k = k;
        state.values = Array.from({length: n}, function () { return rng.int(0, k + 1); });
        arrayInput.value = state.values.join(', ');
        kInput.value = String(k);
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-count-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-count-array'}, el('span', {text: 'Keys (≤ 12 integers)'}), arrayInput),
          el('label', {class: 'dsa-sort-field', for: 'dsa-count-k'}, el('span', {text: 'Largest key k'}), kInput),
          apply,
          random
        ),
        error,
        el('div', {class: 'dsa-count-block'},
          el('div', {class: 'dsa-count-label'}, el('span', {text: 'Input'}), el('span', {text: 'read order →'})),
          el('div', {class: 'dsa-sort-rowwrap'}, inputRow)
        ),
        el('div', {class: 'dsa-count-block'},
          el('div', {class: 'dsa-count-label'}, el('span', {text: 'counts / prefix sums'}), el('span', {text: 'key →'})),
          countRow
        ),
        el('div', {class: 'dsa-count-block'},
          el('div', {class: 'dsa-count-label'}, el('span', {text: 'output'}), el('span', {text: 'stable placement'})),
          el('div', {class: 'dsa-sort-rowwrap'}, outputRow)
        ),
        el('div', {class: 'dsa-sort-readouts'}, phase.root, outputRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'element or key processed now', glyph: '◐'},
          {role: 'active', label: 'bucket with positive count or value waiting', glyph: '●'},
          {role: 'success', label: 'placed or sorted', glyph: '✓'},
          {role: 'inactive', label: 'zero count, empty slot, or already read', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
