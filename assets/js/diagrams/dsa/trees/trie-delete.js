/*!
 * Diagram: dsa/trees/trie-delete
 * Delete a word with and without pruning. The correct mode removes the childless
 * nonterminal nodes on the way back up; the naive mode leaves them as dead storage.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/trie-delete', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-trie'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const T = Lab.dsa.trie;
      const WORDS = ['car', 'cart', 'cat', 'dog', 'do'];
      const state = {word: 'cat', prune: true};
      let frames = [];
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 58, minGap: 12});
      const wordSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-del-word'},
        el('option', {value: 'cat', text: 'Delete cat (a leaf)'}),
        el('option', {value: 'car', text: 'Delete car (a prefix of cart)'}),
        el('option', {value: 'dog', text: 'Delete dog (a leaf, do remains)'})
      );
      const modeSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-del-mode'},
        el('option', {value: 'prune', text: 'Prune dead nodes (correct)'}),
        el('option', {value: 'keep', text: 'Keep every node (naive)'})
      );
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Delete'});
      const nodeRead = Lab.readout({label: 'Nodes', value: '0', tone: 'active'});
      const pruneRead = Lab.readout({label: 'Nodes pruned', value: '0', tone: 'success'});
      const deadRead = Lab.readout({label: 'Dead nodes', value: '0', tone: 'error'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        const dead = new Set(frame.dead || []);
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            let badge = node.terminal ? 'end' : '';
            if (node.id === 'root') { role = 'extra'; badge = 'root'; }
            else if (dead.has(node.id)) { role = 'error'; badge = 'dead'; }
            return {id: node.id, label: node.label, parent: node.parent, role: role, badge: badge};
          }),
          caption: frame.nodes.length + ' nodes, ' + frame.dead.length + ' dead, ' + frame.pruned + ' pruned'
        });
        nodeRead.set(String(frame.nodes.length), 'active');
        pruneRead.set(String(frame.pruned), 'success');
        deadRead.set(String(frame.dead.length), frame.dead.length ? 'error' : 'default');
      }

      function rebuild() {
        frames = T.traceDelete(WORDS, wordSelect.value, modeSelect.value === 'prune');
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      wordSelect.addEventListener('change', rebuild);
      modeSelect.addEventListener('change', rebuild);
      run.addEventListener('click', rebuild);

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-del-word'}, el('span', {text: 'Word to delete'}), wordSelect),
          el('label', {class: 'dsa-tree-field', for: 'dsa-del-mode'}, el('span', {text: 'Mode'}), modeSelect),
          run
        ),
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, nodeRead.root, pruneRead.root, deadRead.root),
        stepperHost,
        Lab.legend([
          {role: 'success', label: 'pruned / terminal word', glyph: '✓'},
          {role: 'error', label: 'dead node left behind', glyph: '✗'},
          {role: 'extra', label: 'root', glyph: '◆'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
