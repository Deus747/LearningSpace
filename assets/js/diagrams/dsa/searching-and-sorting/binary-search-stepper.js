/*!
 * Diagram: dsa/searching-and-sorting/binary-search-stepper
 * Half-open binary search over an editable sorted array, with lower-bound, upper-bound
 * and membership modes. Each frame shows [lo, hi), the midpoint and the comparison count.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/binary-search-stepper', {
    requires: ['core', 'ui', 'dsa-sorting-search'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.search;
      const {seg} = Lab.ui;

      const PRESETS = {
        duplicates: {values: [1, 3, 3, 5, 8, 8, 8, 10, 12, 15], target: 8},
        distinct: {values: [2, 4, 6, 8, 10, 12, 14], target: 9},
        equal: {values: [1, 1, 1, 1, 1], target: 1},
        empty: {values: [], target: 5}
      };
      const ROLE_GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};
      const state = {values: PRESETS.duplicates.values.slice(), target: 8, variant: 'lower'};
      let frames = [];
      let stepper = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-bsearch-preset'},
        el('option', {value: 'duplicates', text: 'Duplicates: 8 occurs three times'}),
        el('option', {value: 'distinct', text: 'Distinct values, target absent'}),
        el('option', {value: 'equal', text: 'All values equal'}),
        el('option', {value: 'empty', text: 'Empty array'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-bsearch-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const targetInput = el('input', {type: 'number', id: 'dsa-bsearch-target', class: 'dsa-sort-input dsa-sort-small', value: 8, min: -99, max: 999, step: 1});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply input'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const row = el('div', {class: 'dsa-sort-row', 'aria-label': 'Array cells'});
      const result = Lab.readout({label: 'Result index', value: '—', tone: 'success'});
      const count = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const variant = seg({
        label: 'Query',
        items: [
          {value: 'lower', label: 'lower bound'},
          {value: 'upper', label: 'upper bound'},
          {value: 'membership', label: 'membership'}
        ],
        value: state.variant,
        onChange: function (value) { state.variant = value; recompute(); }
      });

      function roleFor(index, frame) {
        if (frame.done) {
          if (frame.result === index) return 'success';
          return 'inactive';
        }
        if (index === frame.mid) return 'candidate';
        if (index < frame.lo || index >= frame.hi) return 'inactive';
        return 'active';
      }

      function markersFor(index, frame) {
        const marks = [];
        if (!frame.done) {
          if (index === frame.lo) marks.push('lo');
          if (index === frame.hi - 1 && frame.hi > frame.lo) marks.push('hi−1');
          if (index === frame.mid) marks.push('mid');
        } else if (frame.result === index) {
          marks.push('answer');
        }
        return marks.join(' · ');
      }

      function renderFrame(frame) {
        Lab.clear(row);
        row.setAttribute('aria-label', 'Array of ' + frame.array.length + ' sorted values; positions ' + frame.lo + ' to ' + frame.hi + ' remain.');
        if (frame.array.length === 0) {
          row.append(el('p', {class: 'dsa-sort-empty', text: 'Empty array: the insertion point is index 0.'}));
        }
        frame.array.forEach(function (value, index) {
          const role = roleFor(index, frame);
          const cell = el('div', {class: 'dsa-sort-cell role-' + role, 'data-index': String(index)},
            el('span', {class: 'dsa-sort-marker', text: markersFor(index, frame)}),
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: ROLE_GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: String(index)})
          );
          row.append(cell);
        });
        count.set(String(frame.comparisons));
        if (frame.done) {
          if (state.variant === 'membership' && frame.result < 0) result.set('absent', 'error');
          else result.set(String(frame.result), 'success');
        } else {
          result.set('—', 'default');
        }
      }

      function buildFrames() {
        if (state.variant === 'upper') return S.traceUpperBound(state.values, state.target);
        if (state.variant === 'membership') return S.traceMembership(state.values, state.target);
        return S.traceLowerBound(state.values, state.target);
      }

      function recompute() {
        frames = buildFrames();
        if (stepper) stepper.setFrames(frames);
        else {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: renderFrame,
            explain: function (frame) { return frame.message; }
          });
        }
      }

      function applyInput() {
        const parsed = S.parseIntegers(arrayInput.value, {maxLength: 16, min: -99, max: 999});
        if (parsed.error) { error.textContent = parsed.error; return; }
        if (!S.checkSorted(parsed.values)) { error.textContent = 'Values must be nondecreasing for binary search.'; return; }
        const target = Number(targetInput.value);
        if (!Number.isInteger(target) || target < -99 || target > 999) {
          error.textContent = 'Target must be an integer in [−99, 999].';
          return;
        }
        error.textContent = '';
        state.values = parsed.values;
        state.target = target;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const chosen = PRESETS[preset.value];
        if (!chosen) return;
        state.values = chosen.values.slice();
        state.target = chosen.target;
        arrayInput.value = state.values.join(', ');
        targetInput.value = String(state.target);
        error.textContent = '';
        recompute();
      });
      apply.addEventListener('click', applyInput);
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      targetInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });

      const stepperHost = el('div', {class: 'dsa-sort-stepper'});
      const inputs = el('div', {class: 'dsa-sort-form'},
        el('label', {class: 'dsa-sort-field', for: 'dsa-bsearch-preset'}, el('span', {text: 'Preset'}), preset),
        el('label', {class: 'dsa-sort-field', for: 'dsa-bsearch-array'}, el('span', {text: 'Sorted array (≤ 16 integers)'}), arrayInput),
        el('label', {class: 'dsa-sort-field', for: 'dsa-bsearch-target'}, el('span', {text: 'Target'}), targetInput),
        apply
      );

      stage.append(
        inputs,
        error,
        variant.root,
        el('div', {class: 'dsa-sort-stage'},
          el('div', {class: 'dsa-sort-rowwrap'}, row),
          el('div', {class: 'dsa-sort-readouts'}, count.root, result.root)
        ),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'inside the current half-open range [lo, hi)', glyph: '●'},
          {role: 'candidate', label: 'midpoint compared in this step', glyph: '◐'},
          {role: 'success', label: 'answer index', glyph: '✓'},
          {role: 'inactive', label: 'excluded from the range', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
