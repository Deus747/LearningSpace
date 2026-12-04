/*!
 * Diagram: dsa/trees/fenwick-index
 * Fenwick tree index structure: each tree[i] covers (i - lowbit(i), i]; prefix queries
 * clear the lowest set bit, updates add it. The strip shows the live tree values.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/fenwick-index', {
    requires: ['core', 'ui', 'rng', 'dsa-trees-range'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const R = Lab.dsa.range;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        sample: [3, 2, -1, 6, 5, 4, -3, 7],
        small: [5, 1, 4, 2],
        negative: [2, -3, 6, -1, 4, 5]
      };
      const state = {values: PRESETS.sample.slice(), mode: 'prefix', i: 7, delta: 4};
      let seedIndex = 0;
      let stepper = null;

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-fen-preset'},
        el('option', {value: 'sample', text: 'Eight values'}),
        el('option', {value: 'small', text: 'Four values'}),
        el('option', {value: 'negative', text: 'Negative values'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-fen-array', class: 'dsa-tree-input', spellcheck: 'false', value: state.values.join(', ')});
      const modeSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-fen-mode'},
        el('option', {value: 'prefix', text: 'Prefix sum'}),
        el('option', {value: 'update', text: 'Point update'})
      );
      const indexInput = el('input', {type: 'number', id: 'dsa-fen-index', class: 'dsa-tree-input', value: state.i, min: 0, max: 16, step: 1});
      const deltaInput = el('input', {type: 'number', id: 'dsa-fen-delta', class: 'dsa-tree-input', value: state.delta, min: -99, max: 99, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run operation'});
      const apply = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Apply array'});
      const random = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const valuesRow = el('div', {class: 'dsa-tree-array'});
      const treeRow = el('div', {class: 'dsa-tree-bits'});
      const sumRead = Lab.readout({label: 'Prefix / total', value: '0', tone: 'success'});
      const bitRead = Lab.readout({label: 'Step', value: '—', tone: 'active'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: null, error: 'Enter at least one integer.'};
        if (parts.length > 16) return {values: null, error: 'At most 16 values.'};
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
        Lab.clear(valuesRow);
        state.values.forEach(function (value, index) {
          valuesRow.append(el('div', {class: 'dsa-tree-cell role-default'},
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: 'a[' + (index + 1) + ']'})
          ));
        });
        Lab.clear(treeRow);
        const visited = new Set(frame.visited);
        for (let index = 1; index < frame.tree.length; index += 1) {
          let role = 'default';
          if (visited.has(index)) role = 'active';
          if (index === frame.i) role = 'candidate';
          if (frame.done && index === frame.visited[frame.visited.length - 1]) role = 'success';
          treeRow.append(el('div', {class: 'dsa-tree-bit role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-tree-bit-value', text: String(frame.tree[index])}),
            el('span', {class: 'dsa-tree-bit-label', text: 'tree[' + index + '] · lowbit ' + R.lowbit(index)})
          ));
        }
        if (state.mode === 'update') {
          sumRead.set(String(R.fenwickPrefix(frame.tree, frame.tree.length - 1)));
          bitRead.set(frame.bit === null ? '—' : String(frame.bit));
        } else {
          sumRead.set(String(frame.sum));
          bitRead.set(frame.bit === null ? '—' : String(frame.bit));
        }
      }

      function recompute() {
        let frames;
        if (state.mode === 'update') frames = R.traceFenwickUpdate(state.values, state.i, state.delta);
        else frames = R.traceFenwickPrefix(state.values, state.i);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 800,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function runOperation() {
        const index = Number(indexInput.value);
        if (!Number.isInteger(index)) { error.textContent = 'Index must be an integer.'; return; }
        if (state.mode === 'prefix' && (index < 0 || index > state.values.length)) {
          error.textContent = 'Prefix index must lie in [0, ' + state.values.length + '].';
          return;
        }
        if (state.mode === 'update' && (index < 1 || index > state.values.length)) {
          error.textContent = 'Update index must lie in [1, ' + state.values.length + '].';
          return;
        }
        const delta = Number(deltaInput.value);
        if (state.mode === 'update' && (!Number.isInteger(delta) || delta < -99 || delta > 99)) {
          error.textContent = 'Delta must be an integer in [−99, 99].';
          return;
        }
        error.textContent = '';
        state.i = index;
        state.delta = delta;
        recompute();
      }

      function applyArray() {
        const parsed = parseValues(arrayInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.values = parsed.values;
        state.i = Math.min(state.i, state.values.length);
        if (state.mode === 'update') state.i = Math.max(1, state.i);
        indexInput.value = String(state.i);
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.values = values.slice();
        state.i = Math.min(state.i, values.length);
        arrayInput.value = state.values.join(', ');
        indexInput.value = String(state.i);
        error.textContent = '';
        recompute();
      });
      modeSelect.addEventListener('change', function () {
        state.mode = modeSelect.value;
        deltaInput.disabled = state.mode !== 'update';
        state.i = state.mode === 'update' ? Math.max(1, Math.min(state.i, state.values.length)) : Math.min(state.i, state.values.length);
        indexInput.value = String(state.i);
        recompute();
      });
      run.addEventListener('click', runOperation);
      apply.addEventListener('click', applyArray);
      indexInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runOperation(); });
      deltaInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runOperation(); });
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyArray(); });
      random.addEventListener('click', function () {
        const seeds = [23, 43, 83, 103];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(4, 13);
        state.values = Array.from({length: n}, function () { return rng.int(-9, 20); });
        state.i = state.mode === 'update' ? rng.int(1, n + 1) : rng.int(0, n + 1);
        state.delta = rng.int(-5, 6);
        arrayInput.value = state.values.join(', ');
        indexInput.value = String(state.i);
        deltaInput.value = String(state.delta);
        error.textContent = '';
        recompute();
      });

      modeSelect.value = state.mode;
      deltaInput.disabled = state.mode !== 'update';

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-fen-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-fen-array'}, el('span', {text: 'Values (≤ 16)'}), arrayInput),
          apply,
          random
        ),
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-fen-mode'}, el('span', {text: 'Operation'}), modeSelect),
          el('label', {class: 'dsa-tree-field', for: 'dsa-fen-index'}, el('span', {text: 'i (prefix count / 1-based index)'}), indexInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-fen-delta'}, el('span', {text: 'Delta (update only)'}), deltaInput),
          run
        ),
        error,
        el('div', {class: 'dsa-count-label'}, el('span', {text: 'values'}), el('span', {text: '1-based'})),
        valuesRow,
        el('div', {class: 'dsa-count-label'}, el('span', {text: 'Fenwick tree'}), el('span', {text: 'tree[i] covers (i − lowbit, i]'})),
        treeRow,
        el('div', {class: 'dsa-tree-readouts'}, sumRead.root, bitRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'index visited by the operation', glyph: '●'},
          {role: 'candidate', label: 'current index i', glyph: '◐'},
          {role: 'success', label: 'last index in the path', glyph: '✓'},
          {role: 'default', label: 'untouched cell', glyph: '○'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
