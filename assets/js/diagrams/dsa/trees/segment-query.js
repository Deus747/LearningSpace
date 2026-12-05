/*!
 * Diagram: dsa/trees/segment-query
 * Segment-tree range query: the recursion marks disjoint, partially covered and
 * canonical nodes; the selected nodes form the decomposition of [l, r).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/segment-query', {
    requires: ['core', 'ui', 'rng', 'tree-viz', 'dsa-trees-range'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const R = Lab.dsa.range;
      const PRESETS = {
        sample: [5, 3, 8, 1, 9, 2, 7, 4],
        negative: [4, -2, 7, 0, -5, 3, 1, 6],
        odd: [2, 5, 1, 4, 3, 6, 0]
      };
      const state = {values: PRESETS.sample.slice(), l: 2, r: 6};
      let seedIndex = 0;
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 19, levelHeight: 62, minGap: 12});

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-seg-preset'},
        el('option', {value: 'sample', text: 'Eight values'}),
        el('option', {value: 'negative', text: 'Negative values'}),
        el('option', {value: 'odd', text: 'Seven values'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-seg-array', class: 'dsa-tree-input', spellcheck: 'false', value: state.values.join(', ')});
      const leftInput = el('input', {type: 'number', id: 'dsa-seg-left', class: 'dsa-tree-input', value: state.l, min: 0, max: 16, step: 1});
      const rightInput = el('input', {type: 'number', id: 'dsa-seg-right', class: 'dsa-tree-input', value: state.r, min: 0, max: 16, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run query'});
      const apply = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Apply array'});
      const random = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const sumRead = Lab.readout({label: 'Query sum', value: '0', tone: 'success'});
      const nodesRead = Lab.readout({label: 'Canonical nodes', value: '0', tone: 'active'});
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
        const selected = new Set(frame.selected);
        const visited = new Set(frame.visited);
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            if (visited.has(node.id)) role = 'active';
            if (selected.has(node.id)) role = 'success';
            if (node.id === frame.current && !frame.done) role = 'candidate';
            return {id: node.id, label: node.label, parent: node.parent, role: role, badge: '[' + node.lo + ',' + node.hi + ')'};
          }),
          caption: frame.message
        });
        sumRead.set(String(frame.sum));
        nodesRead.set(String(frame.selected.length));
      }

      function recompute() {
        const frames = R.traceSegmentQuery(state.values, state.l, state.r);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 800,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function runQuery() {
        const l = Number(leftInput.value);
        const r = Number(rightInput.value);
        if (!Number.isInteger(l) || !Number.isInteger(r) || l < 0 || l > r || r > state.values.length) {
          error.textContent = 'Need integers 0 ≤ l ≤ r ≤ ' + state.values.length + '.';
          return;
        }
        error.textContent = '';
        state.l = l;
        state.r = r;
        recompute();
      }

      function applyArray() {
        const parsed = parseValues(arrayInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.values = parsed.values;
        state.l = Math.min(state.l, state.values.length);
        state.r = Math.min(Math.max(state.r, state.l), state.values.length);
        leftInput.value = String(state.l);
        rightInput.value = String(state.r);
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.values = values.slice();
        state.l = Math.min(2, values.length);
        state.r = Math.min(6, values.length);
        arrayInput.value = state.values.join(', ');
        leftInput.value = String(state.l);
        rightInput.value = String(state.r);
        error.textContent = '';
        recompute();
      });
      run.addEventListener('click', runQuery);
      apply.addEventListener('click', applyArray);
      leftInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runQuery(); });
      rightInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runQuery(); });
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyArray(); });
      random.addEventListener('click', function () {
        const seeds = [17, 37, 71, 97];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(5, 13);
        state.values = Array.from({length: n}, function () { return rng.int(-9, 20); });
        state.l = rng.int(0, n);
        state.r = rng.int(state.l, n + 1);
        arrayInput.value = state.values.join(', ');
        leftInput.value = String(state.l);
        rightInput.value = String(state.r);
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-seg-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-seg-array'}, el('span', {text: 'Array (≤ 16)'}), arrayInput),
          apply,
          random
        ),
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-seg-left'}, el('span', {text: 'l (inclusive)'}), leftInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-seg-right'}, el('span', {text: 'r (exclusive)'}), rightInput),
          run
        ),
        error,
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, sumRead.root, nodesRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node being split or checked', glyph: '◐'},
          {role: 'active', label: 'node visited but not selected', glyph: '●'},
          {role: 'success', label: 'canonical node whose sum is added', glyph: '✓'},
          {role: 'default', label: 'node outside the visit', glyph: '○'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
