/*!
 * Diagram: dsa/trees/trie-autocomplete
 * Follow a typed prefix to its subtree, highlight every completion, and rank the
 * stored words under it by weight (then lexicographically).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/trie-autocomplete', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-trie'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const T = Lab.dsa.trie;
      const PRESETS = {
        worked: {
          words: ['car', 'cart', 'cat', 'cargo', 'dog', 'do', 'dove', 'dart'],
          weights: {car: 5, cart: 3, cat: 9, cargo: 2, dog: 4, do: 1, dove: 7, dart: 6}
        },
        stems: {
          words: ['inter', 'internal', 'internet', 'interval', 'into'],
          weights: {inter: 8, internal: 6, internet: 4, interval: 7, into: 2}
        }
      };
      const state = {preset: 'worked', prefix: 'ca'};
      let frames = [];
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 58, minGap: 12});
      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-auto-preset'},
        el('option', {value: 'worked', text: 'C and d words'}),
        el('option', {value: 'stems', text: 'Shared stems'})
      );
      const prefixInput = el('input', {type: 'text', id: 'dsa-auto-prefix', class: 'dsa-tree-input', value: state.prefix, spellcheck: 'false'});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Complete'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const countRead = Lab.readout({label: 'Completions', value: '0', tone: 'success'});
      const topRead = Lab.readout({label: 'Top weight', value: '0', tone: 'candidate'});
      const resultRows = el('div', {class: 'dsa-tree-bars'});
      const resultTitle = el('h4', {text: 'Ranked completions'});
      const resultSide = el('div', {class: 'dsa-tree-side'}, resultTitle, resultRows);
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        const path = new Set(frame.path || []);
        const subtree = new Set(frame.subtree || []);
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            let badge = node.terminal ? 'end' : '';
            if (node.id === 'root') { role = 'extra'; badge = 'root'; }
            else if (subtree.has(node.id)) role = 'success';
            if (path.has(node.id)) role = 'active';
            return {id: node.id, label: node.label, parent: node.parent, role: role, badge: badge};
          }),
          caption: frame.done ? 'Subtree under “' + state.prefix + '” highlighted' : 'Following the prefix'
        });
        Lab.clear(resultRows);
        if (frame.results) {
          const results = frame.results;
          const maxWeight = Math.max(1, Math.max.apply(null, results.map(function (row) { return row.weight; })));
          if (results.length === 0) {
            resultRows.append(el('p', {class: 'dsa-tree-note', text: 'No stored word has this prefix.'}));
          }
          results.forEach(function (row, index) {
            resultRows.append(el('div', {class: 'dsa-tree-bar-row'},
              el('span', {class: 'dsa-tree-bar-label', text: (index + 1) + '. ' + row.word}),
              el('span', {class: 'dsa-tree-bar-track'},
                el('span', {class: 'dsa-tree-bar-fill role-candidate',
                  style: 'width:' + Math.max(3, Math.round((row.weight / maxWeight) * 100)) + '%'})),
              el('span', {class: 'dsa-tree-bar-value', text: 'w=' + row.weight})
            ));
          });
          countRead.set(String(results.length), 'success');
          topRead.set(results.length ? String(results[0].weight) : '0', 'candidate');
          resultTitle.textContent = 'Ranked completions of “' + state.prefix + '”';
        } else {
          resultRows.append(el('p', {class: 'dsa-tree-note', text: 'Step to the last frame to rank the completions.'}));
          countRead.set('—', 'success');
          topRead.set('—', 'candidate');
        }
      }

      function rebuild() {
        const presetData = PRESETS[preset.value];
        frames = T.traceAutocomplete(presetData.words, presetData.weights, state.prefix);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function apply() {
        const text = prefixInput.value.trim();
        if (!/^[a-z]{1,6}$/.test(text)) {
          error.textContent = 'The prefix must be 1 to 6 lowercase letters.';
          return;
        }
        error.textContent = '';
        state.prefix = text;
        rebuild();
        stepper.goTo(stepper.total - 1);
      }

      preset.addEventListener('change', function () { state.prefix = prefixInput.value.trim() || 'ca'; rebuild(); });
      run.addEventListener('click', apply);
      prefixInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') apply(); });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-auto-preset'}, el('span', {text: 'Word set'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-auto-prefix'}, el('span', {text: 'Typed prefix'}), prefixInput),
          run
        ),
        error,
        el('div', {class: 'dsa-tree-columns'},
          el('div', {class: 'dsa-tree-side'}, treeHost),
          resultSide
        ),
        el('div', {class: 'dsa-tree-readouts'}, countRead.root, topRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'prefix path', glyph: '●'},
          {role: 'success', label: 'completion in the subtree', glyph: '✓'},
          {role: 'candidate', label: 'rank by weight', glyph: '◐'},
          {role: 'extra', label: 'root', glyph: '◆'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
