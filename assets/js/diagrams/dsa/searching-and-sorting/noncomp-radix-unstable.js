/*!
 * Diagram: dsa/searching-and-sorting/noncomp-radix-unstable
 * The failure demonstration: the same LSD radix algorithm with a stable and an
 * unstable inner pass. The final frames disagree, and only the stable one is sorted.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/noncomp-radix-unstable', {
    requires: ['core', 'ui', 'dsa-sorting-noncomparison'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/noncomp-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const N = Lab.dsa.noncomparison;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        witness: [121, 112],
        problem: [21, 12, 11, 31],
        longer: [170, 45, 75, 90, 802, 24]
      };
      const state = {values: PRESETS.witness.slice()};
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-radixu-preset'},
        el('option', {value: 'witness', text: 'Witness: 121, 112'}),
        el('option', {value: 'problem', text: 'Practice: 21, 12, 11, 31'}),
        el('option', {value: 'longer', text: 'Longer input (6 values)'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-radixu-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply input'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const stableRow = el('div', {class: 'dsa-sort-row'});
      const unstableRow = el('div', {class: 'dsa-sort-row'});
      const passRead = Lab.readout({label: 'Pass / digits', value: '0 / 0', tone: 'active'});
      const stableRead = Lab.readout({label: 'Stable inner pass', value: 'pending', tone: 'active'});
      const unstableRead = Lab.readout({label: 'Unstable inner pass', value: 'pending', tone: 'active'});
      const answer = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length < 2) return {values: null, error: 'Enter at least two integers.'};
        if (parts.length > 6) return {values: null, error: 'At most 6 values.'};
        const values = [];
        for (const part of parts) {
          if (!/^\d+$/.test(part)) return {values: null, error: '“' + part + '” is not a non-negative integer.'};
          const value = Number(part);
          if (value > 999) return {values: null, error: 'Values must be at most 999.'};
          values.push(value);
        }
        return {values: values, error: ''};
      }

      function digitLabel(value, place, digits) {
        if (!digits) return '—';
        return 'd' + N.digitAt(value, place, 10);
      }

      function fill(row, values, role, place, digits) {
        Lab.clear(row);
        values.forEach(function (value, index) {
          row.append(el('div', {class: 'dsa-sort-cell role-' + role},
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: 'a' + index + (digits ? '·' + digitLabel(value, place, digits) : '')})
          ));
        });
      }

      function render(frame) {
        const place = frame.place;
        const digits = frame.pass > 0 ? frame.digits : 0;
        const stableRole = frame.done ? (frame.stableOK ? 'success' : 'error') : 'active';
        const unstableRole = frame.done ? (frame.unstableOK ? 'success' : 'error') : 'active';
        fill(stableRow, frame.stable, stableRole, place, digits);
        fill(unstableRow, frame.unstable, unstableRole, place, digits);
        passRead.set(frame.pass + ' / ' + frame.digits);
        stableRead.set(frame.done ? (frame.stableOK ? 'sorted ✓' : 'not sorted ✗') : 'pending', frame.done ? (frame.stableOK ? 'success' : 'error') : 'active');
        unstableRead.set(frame.done ? (frame.unstableOK ? 'sorted ✓' : 'not sorted ✗') : 'pending', frame.done ? (frame.unstableOK ? 'success' : 'error') : 'active');
        answer.textContent = frame.done
          ? 'At the end of pass ' + frame.digits + ' the stable variant returns [' + frame.stable.join(', ') + '] and the unstable one returns [' + frame.unstable.join(', ') + ']. Only the stable result is sorted.'
          : 'Both variants are processing the digit at place ' + place + '; the stable pass preserves each equal-digit bucket and the unstable pass reverses it.';
      }

      function recompute() {
        const variants = N.radixVariants(state.values, 10);
        const frames = [{
          pass: 0, place: 1, digits: variants.digits, stable: variants.values.slice(), unstable: variants.values.slice(),
          stableOK: false, unstableOK: false, done: false
        }].concat(variants.passes.map(function (pass) {
          return {
            pass: pass.pass, place: pass.place, digits: variants.digits,
            stable: pass.stable, unstable: pass.unstable, stableOK: false, unstableOK: false, done: false
          };
        }));
        frames.push({
          pass: variants.digits, place: Math.pow(10, variants.digits - 1), digits: variants.digits,
          stable: variants.stableResult, unstable: variants.unstableResult,
          stableOK: variants.stableOK, unstableOK: variants.unstableOK, done: true
        });
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: render,
            explain: function (frame) { return frame.done ? 'Verdict after the final pass.' : 'Pass ' + frame.pass + ' of ' + frame.digits + '.'; }
          });
        } else stepper.setFrames(frames);
      }

      function applyInput() {
        const parsed = parseValues(arrayInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.values = parsed.values;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.values = values.slice();
        arrayInput.value = state.values.join(', ');
        error.textContent = '';
        recompute();
      });
      apply.addEventListener('click', applyInput);
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-radixu-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-radixu-array'}, el('span', {text: 'Values 0…999 (2–6, base 10)'}), arrayInput),
          apply
        ),
        error,
        el('div', {class: 'dsa-noncomp-columns'},
          el('div', {class: 'dsa-noncomp-column'},
            el('h4', {text: 'Stable inner pass'}),
            el('div', {class: 'dsa-sort-rowwrap'}, stableRow)
          ),
          el('div', {class: 'dsa-noncomp-column'},
            el('h4', {text: 'Unstable inner pass (each bucket reversed)'}),
            el('div', {class: 'dsa-sort-rowwrap'}, unstableRow)
          )
        ),
        el('div', {class: 'dsa-sort-readouts'}, passRead.root, stableRead.root, unstableRead.root),
        answer,
        stepperHost,
        Lab.legend([
          {role: 'success', label: 'final array is sorted', glyph: '✓'},
          {role: 'error', label: 'final array is not sorted', glyph: '✗'},
          {role: 'active', label: 'pass in progress', glyph: '●'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
