/*!
 * Diagram: dsa/trees/avl-insert
 * AVL insertion with the four rotation cases. Each node shows its balance factor;
 * frames stop after each rotation so the shape change is visible.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/avl-insert', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-balanced'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const B = Lab.dsa.balanced;
      const PRESETS = {
        lr: {keys: [30, 20, 10, 25], key: 28},
        rr: {keys: [10, 20, 30], key: 40},
        ll: {keys: [50, 40, 60, 30], key: 20},
        recolourFree: {keys: [50, 30, 70, 20, 40, 60, 80], key: 65}
      };
      const state = {keys: PRESETS.lr.keys.slice(), key: PRESETS.lr.key};
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 20, levelHeight: 66, minGap: 14});

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-avl-preset'},
        el('option', {value: 'lr', text: 'Left-right rotation'}),
        el('option', {value: 'rr', text: 'Right-right rotation'}),
        el('option', {value: 'll', text: 'Left-left rotation'}),
        el('option', {value: 'recolourFree', text: 'Insertion without rotation'})
      );
      const sequence = el('input', {type: 'text', id: 'dsa-avl-sequence', class: 'dsa-tree-input', spellcheck: 'false', value: state.keys.join(', ')});
      const keyInput = el('input', {type: 'number', id: 'dsa-avl-key', class: 'dsa-tree-input', value: state.key, min: -99, max: 999, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Insert key'});
      const applyTree = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Build tree'});
      const reset = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Reset preset'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const heightRead = Lab.readout({label: 'Height', value: '0', tone: 'active'});
      const rotationRead = Lab.readout({label: 'Rotation', value: 'none', tone: 'extra'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function parseKeys(text) {
        const parts = String(text).trim().split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {keys: [], error: ''};
        if (parts.length > 15) return {keys: null, error: 'At most 15 keys.'};
        const keys = [];
        const seen = new Set();
        for (const part of parts) {
          if (!/^-?\d+$/.test(part)) return {keys: null, error: '“' + part + '” is not an integer.'};
          const key = Number(part);
          if (key < -99 || key > 999) return {keys: null, error: 'Keys must lie in [−99, 999].'};
          if (seen.has(key)) return {keys: null, error: 'Duplicate key ' + key + '.'};
          seen.add(key);
          keys.push(key);
        }
        return {keys: keys, error: ''};
      }

      function nodeState(frame) {
        return frame.nodes.map(function (node) {
          let role = 'default';
          if (node.id === frame.current) role = frame.done ? 'success' : 'candidate';
          return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role, badge: 'bf=' + node.bf};
        });
      }

      function heightOfNodes(nodes) {
        const parent = {};
        for (const node of nodes) parent[node.id] = node.parent;
        let best = -1;
        for (const node of nodes) {
          let depth = 0;
          let cursor = node.parent;
          while (cursor !== null) { depth += 1; cursor = parent[cursor]; }
          if (depth > best) best = depth;
        }
        return best;
      }

      function render(frame) {
        tree.update({nodes: nodeState(frame), caption: frame.message});
        heightRead.set(String(heightOfNodes(frame.nodes)));
        rotationRead.set(frame.rotation === null ? 'none' : frame.rotation);
      }

      function recompute() {
        const frames = B.traceAvlInsert(state.keys, state.key);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function runInsert() {
        const key = Number(keyInput.value);
        if (!Number.isInteger(key) || key < -99 || key > 999) { error.textContent = 'Key must be an integer in [−99, 999].'; return; }
        if (state.keys.indexOf(key) >= 0) { error.textContent = 'Key ' + key + ' is already present.'; return; }
        error.textContent = '';
        state.key = key;
        recompute();
        state.keys.push(key);
        sequence.value = state.keys.join(', ');
      }

      function buildTree() {
        const parsed = parseKeys(sequence.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.keys = parsed.keys;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const chosen = PRESETS[preset.value];
        if (!chosen) return;
        state.keys = chosen.keys.slice();
        state.key = chosen.key;
        sequence.value = state.keys.join(', ');
        keyInput.value = String(state.key);
        error.textContent = '';
        recompute();
      });
      run.addEventListener('click', runInsert);
      applyTree.addEventListener('click', buildTree);
      keyInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runInsert(); });
      sequence.addEventListener('keydown', function (event) { if (event.key === 'Enter') buildTree(); });
      reset.addEventListener('click', function () {
        state.keys = PRESETS.lr.keys.slice();
        state.key = PRESETS.lr.key;
        sequence.value = state.keys.join(', ');
        keyInput.value = String(state.key);
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-avl-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-avl-sequence'}, el('span', {text: 'Existing keys (≤ 15)'}), sequence),
          el('label', {class: 'dsa-tree-field', for: 'dsa-avl-key'}, el('span', {text: 'Key to insert'}), keyInput),
          applyTree,
          run,
          reset
        ),
        error,
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, heightRead.root, rotationRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node being rebalanced or inserted', glyph: '◐'},
          {role: 'success', label: 'inserted key', glyph: '✓'},
          {role: 'default', label: 'balanced node; badge gives its balance factor', glyph: '○'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
