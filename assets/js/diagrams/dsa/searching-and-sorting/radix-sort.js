/*!
 * Diagram: dsa/searching-and-sorting/radix-sort
 * LSD radix sort: one stable counting pass per digit, least significant first.
 * Shows the current array, the digit being bucketed, the bucket counts and the pass output.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/radix-sort', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-noncomparison'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const N = Lab.dsa.noncomparison;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        decimal: {values: [170, 45, 75, 90, 802, 24, 2, 66], base: 10},
        quaternary: {values: [15, 3, 12, 0, 7, 9], base: 4},
        binary: {values: [13, 2, 9, 6, 1, 12], base: 2}
      };
      const state = {values: PRESETS.decimal.values.slice(), base: 10};
      let seedIndex = 0;
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-radix-preset'},
        el('option', {value: 'decimal', text: 'Decimal example (base 10)'}),
        el('option', {value: 'quaternary', text: 'Small keys (base 4)'}),
        el('option', {value: 'binary', text: 'Binary digits (base 2)'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-radix-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const baseSelect = el('select', {class: 'dsa-sort-select', id: 'dsa-radix-base'},
        el('option', {value: '10', text: '10'}),
        el('option', {value: '4', text: '4'}),
        el('option', {value: '2', text: '2'})
      );
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply input'});
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const arrayRow = el('div', {class: 'dsa-sort-row'});
      const countRow = el('div', {class: 'dsa-count-row'});
      const outputRow = el('div', {class: 'dsa-sort-row'});
      const passRead = Lab.readout({label: 'Pass / digits', value: '0 / 0', tone: 'active'});
      const phaseRead = Lab.readout({label: 'Phase', value: 'start', tone: 'success'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: null, error: 'Enter at least one integer.'};
        if (parts.length > 8) return {values: null, error: 'At most 8 values.'};
        const values = [];
        for (const part of parts) {
          if (!/^\d+$/.test(part)) return {values: null, error: '“' + part + '” is not a non-negative integer.'};
          const value = Number(part);
          if (value > 999) return {values: null, error: 'Values must be at most 999.'};
          values.push(value);
        }
        return {values: values, error: ''};
      }

      function cell(value, index, role, sub) {
        return el('div', {class: 'dsa-sort-cell role-' + role},
          el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
          el('span', {class: 'dsa-sort-value', text: String(value)}),
          el('span', {class: 'dsa-sort-index', text: sub})
        );
      }

      function render(frame) {
        Lab.clear(arrayRow);
        Lab.clear(countRow);
        Lab.clear(outputRow);
        const place = Math.pow(state.base, Math.max(0, frame.pass - 1));
        frame.array.forEach(function (value, index) {
          let role = 'active';
          if (frame.done) role = 'success';
          else if (index === frame.index) role = 'candidate';
          else if (frame.phase === 'place' && index > frame.index && frame.index !== null) role = 'inactive';
          const digit = frame.pass >= 1 ? N.digitAt(value, place, state.base) : '—';
          arrayRow.append(cell(value, index, role, frame.pass >= 1 ? 'a' + index + '·d' + digit : 'a' + index));
        });
        frame.counts.forEach(function (count, digit) {
          let role = 'inactive';
          if (frame.done) role = 'success';
          else if (digit === frame.key) role = 'candidate';
          else if (count > 0) role = 'active';
          countRow.append(el('div', {class: 'dsa-count-cell role-' + role},
            el('span', {class: 'dsa-count-key', text: 'digit ' + digit}),
            el('span', {class: 'dsa-count-value', text: String(count)}),
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]})
          ));
        });
        if (frame.output === null) {
          frame.array.forEach(function (_, index) {
            outputRow.append(el('div', {class: 'dsa-sort-cell role-inactive dsa-count-empty'},
              el('span', {class: 'dsa-sort-value', text: '–'}),
              el('span', {class: 'dsa-sort-index', text: String(index)})
            ));
          });
        } else {
          frame.output.forEach(function (value, index) {
            const role = value === null ? 'inactive' : 'success';
            outputRow.append(el('div', {class: 'dsa-sort-cell role-' + role + (value === null ? ' dsa-count-empty' : '')},
              el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
              el('span', {class: 'dsa-sort-value', text: value === null ? '–' : String(value)}),
              el('span', {class: 'dsa-sort-index', text: String(index)})
            ));
          });
        }
        passRead.set(frame.pass + ' / ' + frame.digits);
        phaseRead.set(frame.phase);
      }

      function recompute() {
        state.base = Number(baseSelect.value);
        const frames = N.traceRadix(state.values, state.base);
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
        const base = Number(baseSelect.value);
        if ([2, 4, 10].indexOf(base) < 0) { error.textContent = 'Choose base 2, 4 or 10.'; return; }
        const parsed = parseValues(arrayInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.base = base;
        state.values = parsed.values;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const chosen = PRESETS[preset.value];
        if (!chosen) return;
        state.values = chosen.values.slice();
        state.base = chosen.base;
        arrayInput.value = state.values.join(', ');
        baseSelect.value = String(chosen.base);
        error.textContent = '';
        recompute();
      });
      baseSelect.addEventListener('change', function () { recompute(); });
      apply.addEventListener('click', applyInput);
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      random.addEventListener('click', function () {
        const seeds = [13, 31, 47, 61];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(5, 9);
        state.values = Array.from({length: n}, function () { return rng.int(0, 1000); });
        arrayInput.value = state.values.join(', ');
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-radix-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field dsa-radix-field', for: 'dsa-radix-array'}, el('span', {text: 'Values 0…999 (≤ 8)'}), arrayInput),
          el('label', {class: 'dsa-sort-field', for: 'dsa-radix-base'}, el('span', {text: 'Base'}), baseSelect),
          apply,
          random
        ),
        error,
        el('div', {class: 'dsa-count-block'},
          el('div', {class: 'dsa-count-label'}, el('span', {text: 'current array'}), el('span', {text: 'digit at this place'})),
          el('div', {class: 'dsa-sort-rowwrap'}, arrayRow)
        ),
        el('div', {class: 'dsa-count-block'},
          el('div', {class: 'dsa-count-label'}, el('span', {text: 'bucket counts'}), el('span', {text: 'digit →'})),
          countRow
        ),
        el('div', {class: 'dsa-count-block'},
          el('div', {class: 'dsa-count-label'}, el('span', {text: 'stable pass output'}), el('span', {text: 'index →'})),
          el('div', {class: 'dsa-sort-rowwrap'}, outputRow)
        ),
        el('div', {class: 'dsa-sort-readouts'}, passRead.root, phaseRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'element or bucket processed now', glyph: '◐'},
          {role: 'active', label: 'bucket with positive count', glyph: '●'},
          {role: 'success', label: 'placed in the current pass', glyph: '✓'},
          {role: 'inactive', label: 'empty slot or already read', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
