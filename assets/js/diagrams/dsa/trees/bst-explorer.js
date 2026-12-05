/*!
 * Diagram: dsa/trees/bst-explorer
 * Insert, search, delete and traverse a binary search tree. The tree is drawn with
 * Lab.TreeView; each step highlights the comparison path and the node just reached.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bst-explorer', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-bst'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const B = Lab.dsa.bst;
      const PRESETS = {
        textbook: [50, 30, 70, 20, 40, 60, 80, 35, 45, 65],
        sorted: [10, 20, 30, 40, 50, 60, 70],
        balanced: [40, 20, 60, 10, 30, 50, 70, 5, 15, 25, 35]
      };
      const state = {keys: PRESETS.textbook.slice(), op: 'traverse', key: 55, traversal: 'in'};
      let stepper = null;
      let tree = null;

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-bst-preset'},
        el('option', {value: 'textbook', text: 'Textbook tree (10 nodes)'}),
        el('option', {value: 'sorted', text: 'Degenerate sorted chain'}),
        el('option', {value: 'balanced', text: 'Balanced 11 nodes'})
      );
      const opSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-bst-op'},
        el('option', {value: 'insert', text: 'Insert'}),
        el('option', {value: 'search', text: 'Search'}),
        el('option', {value: 'delete', text: 'Delete'}),
        el('option', {value: 'traverse', text: 'Traverse'})
      );
      const keyInput = el('input', {type: 'number', id: 'dsa-bst-key', class: 'dsa-tree-input', value: 55, min: -99, max: 999, step: 1});
      const orderSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-bst-order'},
        el('option', {value: 'in', text: 'in-order'}),
        el('option', {value: 'pre', text: 'pre-order'}),
        el('option', {value: 'post', text: 'post-order'}),
        el('option', {value: 'level', text: 'level-order'})
      );
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run operation'});
      const reset = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Reset preset'});
      const sequence = el('input', {type: 'text', id: 'dsa-bst-sequence', class: 'dsa-tree-input', spellcheck: 'false', value: state.keys.join(', ')});
      const applyTree = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Build tree'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const nodesRead = Lab.readout({label: 'Nodes', value: '0', tone: 'active'});
      const orderRead = Lab.readout({label: 'In-order', value: '—', tone: 'success'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      tree = new Lab.TreeView(treeHost, {nodeRadius: 19, levelHeight: 64, minGap: 14});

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
          if (seen.has(key)) return {keys: null, error: 'Duplicate key ' + key + '; this tree rejects duplicates.'};
          seen.add(key);
          keys.push(key);
        }
        return {keys: keys, error: ''};
      }

      function nodeState(frame) {
        const visited = new Set(frame.visited);
        return frame.nodes.map(function (node) {
          let role = 'default';
          if (visited.has(node.id)) role = 'active';
          if (node.id === frame.current) role = frame.done ? 'success' : 'candidate';
          if (frame.kind === 'delete' && frame.done && node.id === frame.current) role = 'success';
          return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role};
        });
      }

      function render(frame) {
        tree.update({
          nodes: nodeState(frame),
          highlightPath: frame.path.slice(),
          caption: frame.message
        });
        const root = B.build(frame.nodes.map(function (node) { return Number(node.label); }).sort(function (a, b) { return a - b; }));
        nodesRead.set(String(frame.nodes.length));
        orderRead.set(frame.nodes.length === 0 ? '—' : B.inorder(root).join(', '));
      }

      function framesFor() {
        if (state.op === 'traverse') return B.traceTraversal(state.keys, state.traversal);
        if (state.op === 'search') return B.traceSearch(state.keys, state.key);
        if (state.op === 'delete') return B.traceDelete(state.keys, state.key);
        return B.traceInsert(state.keys, state.key);
      }

      function recompute(applyToState) {
        const frames = framesFor();
        if (applyToState) {
          if (state.op === 'insert' && frames[frames.length - 1].result === true && state.keys.indexOf(state.key) < 0) state.keys.push(state.key);
          if (state.op === 'delete' && frames[frames.length - 1].result === true) state.keys = state.keys.filter(function (k) { return k !== state.key; });
          sequence.value = state.keys.join(', ');
        }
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
        const key = Number(keyInput.value);
        if (state.op !== 'traverse' && (!Number.isInteger(key) || key < -99 || key > 999)) {
          error.textContent = 'Key must be an integer in [−99, 999].';
          return;
        }
        if (state.op !== 'traverse' && state.op !== 'insert' && state.keys.indexOf(key) < 0) {
          error.textContent = 'Key ' + key + ' is not in the tree; the search or deletion is shown as absent.';
        } else {
          error.textContent = '';
        }
        state.key = key;
        recompute(true);
      }

      function buildFromSequence() {
        const parsed = parseKeys(sequence.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.keys = parsed.keys;
        preset.value = '';
        recompute(false);
      }

      preset.addEventListener('change', function () {
        const keys = PRESETS[preset.value];
        if (!keys) return;
        state.keys = keys.slice();
        sequence.value = state.keys.join(', ');
        error.textContent = '';
        recompute(false);
      });
      opSelect.addEventListener('change', function () {
        state.op = opSelect.value;
        keyInput.disabled = state.op === 'traverse';
        orderSelect.disabled = state.op !== 'traverse';
      });
      orderSelect.addEventListener('change', function () { state.traversal = orderSelect.value; });
      run.addEventListener('click', runOperation);
      keyInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runOperation(); });
      applyTree.addEventListener('click', buildFromSequence);
      sequence.addEventListener('keydown', function (event) { if (event.key === 'Enter') buildFromSequence(); });
      reset.addEventListener('click', function () {
        state.keys = PRESETS.textbook.slice();
        sequence.value = state.keys.join(', ');
        error.textContent = '';
        recompute(false);
      });

      opSelect.value = state.op;
      orderSelect.value = state.traversal;
      keyInput.disabled = state.op === 'traverse';
      orderSelect.disabled = state.op !== 'traverse';

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-bst-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-bst-sequence'}, el('span', {text: 'Insertion sequence (≤ 15)'}), sequence),
          applyTree,
          reset
        ),
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-bst-op'}, el('span', {text: 'Operation'}), opSelect),
          el('label', {class: 'dsa-tree-field', for: 'dsa-bst-key'}, el('span', {text: 'Key'}), keyInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-bst-order'}, el('span', {text: 'Traversal'}), orderSelect),
          run
        ),
        error,
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, nodesRead.root, orderRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node compared now', glyph: '◐'},
          {role: 'active', label: 'node on the search or traversal path', glyph: '●'},
          {role: 'success', label: 'inserted, found or visited node', glyph: '✓'},
          {role: 'default', label: 'other node', glyph: '○'}
        ])
      );
      recompute(false);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
