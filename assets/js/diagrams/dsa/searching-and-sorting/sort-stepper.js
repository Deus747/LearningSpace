/*!
 * Diagram: dsa/searching-and-sorting/sort-stepper
 * One dedicated comparison-sort stepper. The algorithm is chosen by the `algorithm`
 * attribute on the diagram div; each page embeds a figure per algorithm.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/sort-stepper', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-sorts'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.sorts;
      const algorithm = String(ctx.props.algorithm || 'insertion');
      const info = {
        insertion: {label: 'Insertion sort', metric: 'Sorted prefix length'},
        merge: {label: 'Merge sort (bottom-up)', metric: 'Run width'},
        'quick-lomuto': {label: 'Quicksort (Lomuto)', metric: 'Pivot value'},
        heap: {label: 'Heapsort', metric: 'Sorted suffix length'}
      }[algorithm] || {label: algorithm, metric: 'Metric'};
      const PRESETS = {
        mixed: [5, 2, 9, 1, 5, 6, 3, 8],
        sorted: [1, 2, 3, 4, 5, 6, 7, 8],
        reversed: [8, 7, 6, 5, 4, 3, 2, 1],
        duplicates: [4, 4, 1, 4, 2, 2, 3, 1]
      };
      const GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};
      const state = {values: PRESETS.mixed.slice()};
      let seedIndex = 0;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-' + algorithm + '-preset'},
        el('option', {value: 'mixed', text: 'Mixed values'}),
        el('option', {value: 'sorted', text: 'Already sorted'}),
        el('option', {value: 'reversed', text: 'Reversed'}),
        el('option', {value: 'duplicates', text: 'Many duplicates'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-' + algorithm + '-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply array'});
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const row = el('div', {class: 'dsa-sort-row', 'aria-label': info.label + ' array'});
      const metric = Lab.readout({label: info.metric, value: '—', tone: 'candidate'});
      const comparisons = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const writes = Lab.readout({label: 'Writes', value: '0', tone: 'extra'});
      const phase = el('p', {class: 'dsa-sort-note dsa-sort-phase', text: 'Start'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});
      let stepper = null;

      function metricFor(frame) {
        if (algorithm === 'insertion' || algorithm === 'heap') {
          let count = 0;
          for (const key of Object.keys(frame.roles)) if (frame.roles[key] === 'success') count += 1;
          return String(count);
        }
        if (algorithm === 'merge') {
          const match = /at width (\d+)/.exec(frame.message);
          return match ? match[1] : '1';
        }
        if (algorithm === 'quick-lomuto') {
          const match = /pivot a\[\d+\] = (-?\d+)/.exec(frame.message);
          return match ? match[1] : '—';
        }
        return '—';
      }

      function render(frame) {
        Lab.clear(row);
        const cells = frame.array;
        if (cells.length === 0) row.append(el('p', {class: 'dsa-sort-empty', text: 'empty array'}));
        cells.forEach(function (value, index) {
          const role = frame.roles[index] || 'default';
          row.append(el('div', {class: 'dsa-sort-cell role-' + role, 'data-index': String(index)},
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: String(index)})
          ));
        });
        metric.set(metricFor(frame));
        comparisons.set(String(frame.comparisons));
        writes.set(String(frame.moves));
        if (algorithm === 'insertion') phase.textContent = frame.done ? 'Sorted' : 'Green: sorted prefix. Amber: key being placed.';
        else if (algorithm === 'merge') phase.textContent = frame.done ? 'Sorted' : 'Green: outside this merge. Blue: the two runs being merged; amber: write position.';
        else if (algorithm === 'quick-lomuto') phase.textContent = frame.done ? 'Sorted' : 'Purple: pivot. Blue: current subarray. Amber: index compared. Green: outside the subarray.';
        else phase.textContent = frame.done ? 'Sorted' : 'Blue: current heap. Green: sorted suffix. Amber: swap pair.';
      }

      function recompute() {
        const frames = S.trace(algorithm, state.values);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 700,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(frames);
          render(frames[0]);
        }
      }

      function applyInput() {
        const parsed = S.parseValues(arrayInput.value, {maxLength: 12, min: -99, max: 999});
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
      random.addEventListener('click', function () {
        const seeds = [11, 23, 37, 41, 59, 67];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(6, 12);
        state.values = Array.from({length: n}, function () { return rng.int(-20, 41); });
        arrayInput.value = state.values.join(', ');
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-' + algorithm + '-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-' + algorithm + '-array'}, el('span', {text: 'Input (≤ 12 integers)'}), arrayInput),
          apply, random
        ),
        error,
        el('div', {class: 'dsa-sort-stage'},
          el('div', {class: 'dsa-sort-rowwrap'}, row),
          el('div', {class: 'dsa-sort-readouts'}, metric.root, comparisons.root, writes.root)
        ),
        phase,
        stepperHost,
        Lab.legend([
          {role: 'success', label: 'final or already sorted', glyph: '✓'},
          {role: 'active', label: 'in the current subproblem', glyph: '●'},
          {role: 'candidate', label: 'compared or written', glyph: '◐'},
          {role: 'extra', label: 'pivot', glyph: '◆'},
          {role: 'inactive', label: 'outside the current range', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
