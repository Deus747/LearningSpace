/*!
 * Diagram: dsa/trees/red-black
 * Red-black insertion: attach a red leaf, recolour when the uncle is red, and rotate
 * when it is black. Every node carries an R/B badge, so colour is never the only cue.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/red-black', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-balanced'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const B = Lab.dsa.balanced;
      const PRESETS = {
        recolour: {keys: [10, 20, 30], key: 5},
        rotate: {keys: [10, 20], key: 30},
        leftRight: {keys: [10, 20], key: 15}
      };
      const state = {keys: PRESETS.recolour.keys.slice(), key: PRESETS.recolour.key};
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 20, levelHeight: 66, minGap: 14});

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-rb-preset'},
        el('option', {value: 'recolour', text: 'Recolour (red uncle)'}),
        el('option', {value: 'rotate', text: 'Right-right rotation'}),
        el('option', {value: 'leftRight', text: 'Right-left rotation'})
      );
      const sequence = el('input', {type: 'text', id: 'dsa-rb-sequence', class: 'dsa-tree-input', spellcheck: 'false', value: state.keys.join(', ')});
      const keyInput = el('input', {type: 'number', id: 'dsa-rb-key', class: 'dsa-tree-input', value: state.key, min: -99, max: 999, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Insert key'});
      const applyTree = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Build tree'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const actionRead = Lab.readout({label: 'Action', value: 'start', tone: 'candidate'});
      const heightRead = Lab.readout({label: 'Height', value: '0', tone: 'active'});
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

      function nodeState(frame) {
        const onPath = new Set(frame.path);
        return frame.nodes.map(function (node) {
          let role = node.color === 'red' ? 'extra' : 'default';
          if (onPath.has(node.id)) role = 'active';
          if (node.id === frame.current) role = frame.done ? 'success' : 'candidate';
          return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role, badge: node.color === 'red' ? 'R' : 'B'};
        });
      }

      function render(frame) {
        tree.update({nodes: nodeState(frame), caption: frame.message});
        actionRead.set(frame.action);
        heightRead.set(String(heightOfNodes(frame.nodes)));
      }

      function recompute() {
        const frames = B.traceRbInsert(state.keys, state.key);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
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

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-rb-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-rb-sequence'}, el('span', {text: 'Existing keys (≤ 15)'}), sequence),
          el('label', {class: 'dsa-tree-field', for: 'dsa-rb-key'}, el('span', {text: 'Key to insert'}), keyInput),
          applyTree,
          run
        ),
        error,
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, actionRead.root, heightRead.root),
        stepperHost,
        Lab.legend([
          {role: 'extra', label: 'red node (badge R)', glyph: 'R'},
          {role: 'default', label: 'black node (badge B)', glyph: 'B'},
          {role: 'candidate', label: 'node being fixed', glyph: '◐'},
          {role: 'active', label: 'search path', glyph: '●'},
          {role: 'success', label: 'insertion complete', glyph: '✓'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
