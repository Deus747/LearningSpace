/*!
 * Diagram: dsa/trees/trie-explorer
 * Build a trie from a word list, search a word, or count a prefix. TreeView draws the
 * character edges; terminal nodes carry an "end" badge and the prefix count is live.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/trie-explorer', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-trie'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const T = Lab.dsa.trie;
      const PRESETS = {
        worked: ['car', 'cart', 'cat', 'dog', 'do'],
        prefixes: ['a', 'ab', 'abc', 'abd', 'ac', 'b'],
        animals: ['cat', 'cow', 'dog', 'duck', 'deer', 'fox']
      };
      const state = {words: PRESETS.worked.slice(), query: 'ca', op: 'build'};
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 17, levelHeight: 58, minGap: 10});

      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-trie-preset'},
        el('option', {value: 'worked', text: 'car / cart / cat / dog / do'}),
        el('option', {value: 'prefixes', text: 'Nested prefixes'}),
        el('option', {value: 'animals', text: 'Animal names'})
      );
      const wordsInput = el('input', {type: 'text', id: 'dsa-trie-words', class: 'dsa-tree-input', spellcheck: 'false', value: state.words.join(', ')});
      const opSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-trie-op'},
        el('option', {value: 'build', text: 'Build trie'}),
        el('option', {value: 'search', text: 'Search word'}),
        el('option', {value: 'prefix', text: 'Count prefix'})
      );
      const queryInput = el('input', {type: 'text', id: 'dsa-trie-query', class: 'dsa-tree-input', value: state.query, spellcheck: 'false'});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run'});
      const applyWords = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Load words'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const nodeRead = Lab.readout({label: 'Nodes / terminals', value: '0 / 0', tone: 'active'});
      const countRead = Lab.readout({label: 'Prefix count', value: '0', tone: 'success'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function parseWords(text) {
        const parts = String(text).split(/[\s,]+/).filter(Boolean);
        if (parts.length === 0) return {words: [], error: ''};
        if (parts.length > 8) return {words: null, error: 'At most 8 words.'};
        const words = [];
        for (const word of parts) {
          if (!/^[A-Za-z]{1,8}$/.test(word)) return {words: null, error: '“' + word + '” must be 1–8 letters.'};
          words.push(word.toLowerCase());
        }
        return {words: words, error: ''};
      }

      function nodeState(frame) {
        const path = new Set(frame.path);
        return frame.nodes.map(function (node) {
          let role = 'default';
          if (node.terminal) role = 'success';
          if (path.has(node.id)) role = 'active';
          if (node.id === frame.current) role = frame.done ? 'success' : 'candidate';
          return {id: node.id, label: node.label, parent: node.parent, role: role, badge: node.terminal ? 'end' : ''};
        });
      }

      function render(frame) {
        tree.update({nodes: nodeState(frame), highlightPath: frame.path.slice(), caption: frame.message});
        nodeRead.set(frame.nodes.length + ' / ' + frame.terminals);
        countRead.set(String(frame.count));
      }

      function framesFor() {
        if (state.op === 'search') return T.traceSearch(state.words, state.query);
        if (state.op === 'prefix') return T.tracePrefix(state.words, state.query);
        return T.traceBuild(state.words);
      }

      function recompute() {
        const frames = framesFor();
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
        if (state.op === 'search' || state.op === 'prefix') {
          if (!/^[A-Za-z]{1,8}$/.test(queryInput.value)) { error.textContent = 'Query must be 1–8 letters.'; return; }
          state.query = queryInput.value.toLowerCase();
        }
        error.textContent = '';
        recompute();
      }

      function loadWords() {
        const parsed = parseWords(wordsInput.value);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.words = parsed.words;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const words = PRESETS[preset.value];
        if (!words) return;
        state.words = words.slice();
        wordsInput.value = state.words.join(', ');
        error.textContent = '';
        recompute();
      });
      opSelect.addEventListener('change', function () {
        state.op = opSelect.value;
        queryInput.disabled = state.op === 'build';
      });
      run.addEventListener('click', runOperation);
      applyWords.addEventListener('click', loadWords);
      queryInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runOperation(); });
      wordsInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') loadWords(); });

      opSelect.value = state.op;
      queryInput.disabled = state.op === 'build';

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-trie-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-trie-words'}, el('span', {text: 'Words (≤ 8, letters only)'}), wordsInput),
          applyWords
        ),
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-trie-op'}, el('span', {text: 'Operation'}), opSelect),
          el('label', {class: 'dsa-tree-field', for: 'dsa-trie-query'}, el('span', {text: 'Query / prefix'}), queryInput),
          run
        ),
        error,
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, nodeRead.root, countRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'current character node', glyph: '◐'},
          {role: 'active', label: 'path followed by the operation', glyph: '●'},
          {role: 'success', label: 'terminal word (badge “end”) or completed path', glyph: '✓'},
          {role: 'default', label: 'other trie node', glyph: '○'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
