/*!
 * Diagram: dsa/trees/generator
 * An in-order generator built from yield from: each frame suspends at its yield while
 * the chain of delegating generator frames stays suspended behind it.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/generator', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-python'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const P = Lab.dsa.pytrees;
      const state = {n: 7};
      let frames = P.traceInorderGenerator(state.n);
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 58, minGap: 12});
      const nSelect = el('select', {class: 'dsa-tree-select', id: 'dsa-gen-n'},
        el('option', {value: '3', text: '3 nodes'}), el('option', {value: '5', text: '5 nodes'}),
        el('option', {value: '7', text: '7 nodes'}), el('option', {value: '9', text: '9 nodes'})
      );
      nSelect.value = String(state.n);
      const chainRow = el('div', {class: 'dsa-tree-bits'});
      const outputRow = el('div', {class: 'dsa-tree-bits'});
      const emittedRead = Lab.readout({label: 'Values emitted', value: '0', tone: 'success'});
      const depthRead = Lab.readout({label: 'Generator chain', value: '0', tone: 'extra'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        const emitted = new Set(frame.output.map(String));
        const chained = new Set(frame.chain.map(function (entry) { return entry.id; }));
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            if (emitted.has(String(node.id))) role = 'success';
            if (chained.has(String(node.id))) role = 'extra';
            if (frame.current !== null && String(node.id) === String(frame.current)) role = 'active';
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role};
          }),
          caption: frame.output.length + ' values emitted'
        });
        Lab.clear(chainRow);
        if (frame.chain.length === 0) {
          chainRow.append(el('p', {class: 'dsa-tree-note', text: 'chain empty'}));
        }
        frame.chain.forEach(function (entry, index) {
          const role = entry.phase === 'yield' ? 'candidate' : 'extra';
          const glyph = entry.phase === 'yield' ? '◐' : '◆';
          chainRow.append(el('div', {class: 'dsa-tree-bit role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: glyph}),
            el('span', {class: 'dsa-tree-bit-value', text: entry.id}),
            el('span', {class: 'dsa-tree-bit-label', text: 'gen ' + entry.phase})
          ));
        });
        Lab.clear(outputRow);
        if (frame.output.length === 0) {
          outputRow.append(el('p', {class: 'dsa-tree-note', text: 'nothing yielded yet'}));
        }
        frame.output.forEach(function (value) {
          outputRow.append(el('div', {class: 'dsa-tree-bit role-success'},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: '✓'}),
            el('span', {class: 'dsa-tree-bit-value', text: String(value)}),
            el('span', {class: 'dsa-tree-bit-label', text: 'yield'})
          ));
        });
        emittedRead.set(String(frame.output.length), 'success');
        depthRead.set(String(frame.chain.length), 'extra');
      }

      function rebuild() {
        frames = P.traceInorderGenerator(state.n);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      nSelect.addEventListener('change', function () { state.n = Number(nSelect.value); rebuild(); });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-gen-n'}, el('span', {text: 'Tree size'}), nSelect)
        ),
        treeHost,
        el('p', {class: 'dsa-tree-note', text: 'suspended generator chain — outer → inner'}),
        chainRow,
        el('p', {class: 'dsa-tree-note', text: 'inorder output — yield order'}),
        outputRow,
        el('div', {class: 'dsa-tree-readouts'}, emittedRead.root, depthRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'current node in the trace', glyph: '●'},
          {role: 'candidate', label: 'frame suspended at a yield', glyph: '◐'},
          {role: 'extra', label: 'suspended delegating frame', glyph: '◆'},
          {role: 'success', label: 'already yielded', glyph: '✓'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
