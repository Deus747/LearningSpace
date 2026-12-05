/*!
 * Diagram: dsa/trees/heap-sift
 * A max-heap shown as both a complete tree and an array. Insert, extract-max and
 * build-heap traces show the sift path and the live comparison/swap counters.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/heap-sift', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-heaps'],
    styles: ['dsa/trees/shared', 'dsa/trees/heap-lab'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const H = Lab.dsa.heaps;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        valid: [90, 70, 80, 50, 60, 65, 40],
        built: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        mixed: [9, 8, 7, 1, 2, 3, 4]
      };
      const state = {heap: PRESETS.valid.slice(), op: 'extract', key: 85};
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 19, levelHeight: 62, minGap: 12});

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-heap-preset'},
        el('option', {value: 'valid', text: 'Seven-node max-heap'}),
        el('option', {value: 'built', text: 'Build from 1 … 15'}),
        el('option', {value: 'mixed', text: 'Another heap'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-heap-array', class: 'dsa-tree-input', spellcheck: 'false', value: state.heap.join(', ')});
      const opSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-heap-op'},
        el('option', {value: 'extract', text: 'Extract maximum'}),
        el('option', {value: 'insert', text: 'Insert key'}),
        el('option', {value: 'build', text: 'Build heap'})
      );
      const keyInput = el('input', {type: 'number', id: 'dsa-heap-key', class: 'dsa-tree-input', value: 85, min: -99, max: 999, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run operation'});
      const applyHeap = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Load heap'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const arrayRow = el('div', {class: 'dsa-tree-array'});
      const comparisons = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const swaps = Lab.readout({label: 'Swaps', value: '0', tone: 'candidate'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function parseValues(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {values: [], error: ''};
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

      function render(frame) {
        tree.update({heap: frame.array, roles: frame.roles, caption: frame.message});
        Lab.clear(arrayRow);
        frame.array.forEach(function (value, index) {
          const role = frame.roles[index] || 'default';
          arrayRow.append(el('div', {class: 'dsa-tree-cell role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: String(index)})
          ));
        });
        comparisons.set(String(frame.comparisons));
        swaps.set(String(frame.swaps));
      }

      function framesFor() {
        if (state.op === 'insert') return H.traceInsert(state.heap, state.key);
        if (state.op === 'build') return H.traceBuild(state.heap);
        return H.traceExtractMax(state.heap);
      }

      function recompute(applyToState) {
        if (state.op !== 'build' && !H.isHeap(state.heap)) {
          error.textContent = 'The array is not a max-heap; load a valid heap or choose Build heap.';
          return;
        }
        const frames = framesFor();
        if (applyToState) {
          if (state.op === 'insert') state.heap = frames[frames.length - 1].array;
          if (state.op === 'extract' && frames[frames.length - 1].result !== null) state.heap = frames[frames.length - 1].array;
          if (state.op === 'build') state.heap = frames[frames.length - 1].array;
          arrayInput.value = state.heap.join(', ');
        }
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function runOperation() {
        const key = Number(keyInput.value);
        if (state.op === 'insert' && (!Number.isInteger(key) || key < -99 || key > 999)) {
          error.textContent = 'Key must be an integer in [−99, 999].';
          return;
        }
        if (state.op !== 'build' && state.heap.length === 0 && state.op === 'extract') {
          error.textContent = 'Cannot extract from an empty heap.';
          return;
        }
        if (state.op !== 'build' && !H.isHeap(state.heap)) {
          error.textContent = 'The array is not a max-heap; load a valid heap or choose Build heap.';
          return;
        }
        error.textContent = '';
        state.key = key;
        recompute(true);
      }

      function loadHeap() {
        const parsed = parseValues(arrayInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.heap = parsed.values;
        preset.value = '';
        recompute(false);
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.heap = values.slice();
        arrayInput.value = state.heap.join(', ');
        error.textContent = '';
        recompute(false);
      });
      opSelect.addEventListener('change', function () {
        state.op = opSelect.value;
        keyInput.disabled = state.op !== 'insert';
      });
      run.addEventListener('click', runOperation);
      applyHeap.addEventListener('click', loadHeap);
      keyInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runOperation(); });
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') loadHeap(); });

      opSelect.value = state.op;
      keyInput.disabled = state.op !== 'insert';

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-heap-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-heap-array'}, el('span', {text: 'Heap array (≤ 15)'}), arrayInput),
          applyHeap
        ),
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-heap-op'}, el('span', {text: 'Operation'}), opSelect),
          el('label', {class: 'dsa-tree-field', for: 'dsa-heap-key'}, el('span', {text: 'Key to insert'}), keyInput),
          run
        ),
        error,
        treeHost,
        arrayRow,
        el('div', {class: 'dsa-tree-readouts'}, comparisons.root, swaps.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node compared or moved now', glyph: '◐'},
          {role: 'active', label: 'inside the current heap prefix', glyph: '●'},
          {role: 'success', label: 'final position in the sorted suffix', glyph: '✓'},
          {role: 'inactive', label: 'outside the current prefix', glyph: '–'}
        ])
      );
      recompute(false);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
