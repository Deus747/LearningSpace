/*!
 * Diagram: dsa/trees/trie-radix
 * Contract maximal non-branching, nonterminal chains one frame at a time. Node labels
 * are the incoming edge labels, so a contracted path shows its whole substring.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/trie-radix', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-trie'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const T = Lab.dsa.trie;
      const PRESETS = {
        worked: ['car', 'cart', 'cat', 'dog', 'do'],
        stems: ['inter', 'internal', 'internet', 'interval', 'into'],
        nested: ['a', 'ab', 'abc', 'abd', 'ac']
      };
      const state = {preset: 'worked'};
      let frames = T.traceCompress(PRESETS[state.preset]);
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 19, levelHeight: 62, minGap: 16});
      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-radix-preset'},
        el('option', {value: 'worked', text: 'car / cart / cat / dog / do'}),
        el('option', {value: 'stems', text: 'Shared stems'}),
        el('option', {value: 'nested', text: 'Nested prefixes'})
      );
      const nodeRead = Lab.readout({label: 'Nodes', value: '0', tone: 'active'});
      const edgeRead = Lab.readout({label: 'Edges', value: '0', tone: 'extra'});
      const terminalRead = Lab.readout({label: 'Terminal words', value: '0', tone: 'success'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            let badge = node.terminal ? 'end' : '';
            if (node.id === 'root') { role = 'extra'; badge = 'root'; }
            else if (node.terminal) role = 'success';
            if (frame.current !== null && node.id === frame.current) role = 'active';
            return {id: node.id, label: node.label, parent: node.parent, role: role, badge: badge};
          }),
          caption: frame.count + ' nodes, ' + frame.edges + ' edges, ' + frame.terminals + ' terminal words'
        });
        nodeRead.set(String(frame.count), 'active');
        edgeRead.set(String(frame.edges), 'extra');
        terminalRead.set(String(frame.terminals), 'success');
      }

      function rebuild() {
        frames = T.traceCompress(PRESETS[preset.value]);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      preset.addEventListener('change', rebuild);

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-radix-preset'}, el('span', {text: 'Word list'}), preset)
        ),
        treeHost,
        el('div', {class: 'dsa-tree-readouts'}, nodeRead.root, edgeRead.root, terminalRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'endpoint of the last contraction', glyph: '●'},
          {role: 'success', label: 'terminal word', glyph: '✓'},
          {role: 'extra', label: 'root', glyph: '◆'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
