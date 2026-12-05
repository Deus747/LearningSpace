/*!
 * Diagram: dsa/trees/build-heap
 * Compares bottom-up build (sift down) with top-down repeated insertion (sift up) as
 * the heap prefix grows. Both sides are exact comparison and swap counts from the library.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/build-heap', {
    requires: ['core', 'ui', 'rng', 'dsa-trees-heaps'],
    styles: ['dsa/trees/shared', 'dsa/trees/heap-lab'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const H = Lab.dsa.heaps;
      const PRESETS = {
        ascending: Array.from({length: 15}, function (_, i) { return i + 1; }),
        descending: Array.from({length: 15}, function (_, i) { return 15 - i; }),
        shuffled: [8, 3, 15, 1, 10, 6, 13, 2, 9, 5, 14, 4, 11, 7, 12]
      };
      const state = {values: PRESETS.ascending.slice()};
      let seedIndex = 0;
      let stepper = null;
      let currentFrames = [];
      let maxCount = 1;

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-build-preset'},
        el('option', {value: 'ascending', text: 'Ascending 1 … 15'}),
        el('option', {value: 'descending', text: 'Descending 15 … 1'}),
        el('option', {value: 'shuffled', text: 'Fixed shuffle'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-build-array', class: 'dsa-tree-input', spellcheck: 'false', value: state.values.join(', ')});
      const apply = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Apply array'});
      const random = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const bars = el('div', {class: 'dsa-tree-bars'});
      const tableWrap = el('div', {class: 'dsa-tree-tablewrap'});
      const sizeRead = Lab.readout({label: 'Prefix length', value: '0', tone: 'active'});
      const ratioRead = Lab.readout({label: 'Top-down / bottom-up', value: '—', tone: 'candidate'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: null, error: 'Enter at least one integer.'};
        if (parts.length > 15) return {values: null, error: 'At most 15 values.'};
        const values = [];
        for (const part of parts) {
          if (!/^-?\d+$/.test(part)) return {values: null, error: '“' + part + '” is not an integer.'};
          const value = Number(part);
          if (value < -99 || value > 999) return {values: null, error: 'Values must lie in [−99, 999].'};
          values.push(value);
        }
        return {values: values, error: ''};
      }

      function makeBar(label, value, role) {
        const percent = Math.max(1, Math.round(value / maxCount * 1000) / 10);
        return el('div', {class: 'dsa-tree-bar-row'},
          el('span', {class: 'dsa-tree-bar-label', text: label}),
          el('span', {class: 'dsa-tree-bar-track'},
            el('span', {class: 'dsa-tree-bar-fill role-' + role, style: 'width:' + percent + '%'})
          ),
          el('span', {class: 'dsa-tree-bar-value', text: String(value)})
        );
      }

      function render(frame) {
        Lab.clear(bars);
        bars.append(
          makeBar('Bottom-up comparisons', frame.bottomUp.comparisons, 'active'),
          makeBar('Top-down comparisons', frame.topDown.comparisons, 'candidate'),
          makeBar('Bottom-up swaps', frame.bottomUp.swaps, 'success'),
          makeBar('Top-down swaps', frame.topDown.swaps, 'extra')
        );
        Lab.clear(tableWrap);
        tableWrap.append(el('table', {class: 'dsa-tree-table'},
          el('caption', {text: 'Prefix of length ' + frame.n + ': exact operation counts'}),
          el('thead', {}, el('tr', {},
            el('th', {text: 'n'}), el('th', {text: 'bottom-up comparisons'}), el('th', {text: 'bottom-up swaps'}),
            el('th', {text: 'top-down comparisons'}), el('th', {text: 'top-down swaps'})
          )),
          el('tbody', {}, el('tr', {},
            el('td', {text: String(frame.n)}), el('td', {text: String(frame.bottomUp.comparisons)}), el('td', {text: String(frame.bottomUp.swaps)}),
            el('td', {text: String(frame.topDown.comparisons)}), el('td', {text: String(frame.topDown.swaps)})
          ))
        ));
        sizeRead.set(String(frame.n));
        ratioRead.set(frame.bottomUp.comparisons === 0 ? '—' : (frame.topDown.comparisons / frame.bottomUp.comparisons).toFixed(2));
      }

      function recompute() {
        currentFrames = state.values.map(function (_, index) {
          const n = index + 1;
          const counts = H.buildCounts(state.values.slice(0, n));
          return {
            n: n,
            topDown: counts.topDown,
            bottomUp: counts.bottomUp,
            message: 'Prefix of length ' + n + ': bottom-up uses ' + counts.bottomUp.comparisons + ' comparisons and ' + counts.bottomUp.swaps +
              ' swaps; repeated insertion uses ' + counts.topDown.comparisons + ' comparisons and ' + counts.topDown.swaps + ' swaps.'
          };
        });
        maxCount = 1;
        for (const frame of currentFrames) {
          maxCount = Math.max(maxCount, frame.topDown.comparisons, frame.topDown.swaps, frame.bottomUp.comparisons, frame.bottomUp.swaps);
        }
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: currentFrames,
            autoplayMs: 700,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(currentFrames);
          render(currentFrames[0]);
        }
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
      random.addEventListener('click', function () {
        const seeds = [101, 211, 307, 401];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        state.values = Array.from({length: 15}, function (_, i) { return i + 1; });
        state.values = rng.shuffle(state.values);
        arrayInput.value = state.values.join(', ');
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-build-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-build-array'}, el('span', {text: 'Values (≤ 15)'}), arrayInput),
          apply,
          random
        ),
        error,
        bars,
        tableWrap,
        el('div', {class: 'dsa-tree-readouts'}, sizeRead.root, ratioRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'bottom-up build comparisons', glyph: '●'},
          {role: 'candidate', label: 'top-down insertion comparisons', glyph: '◐'},
          {role: 'success', label: 'bottom-up swaps', glyph: '✓'},
          {role: 'extra', label: 'top-down swaps', glyph: '◆'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
