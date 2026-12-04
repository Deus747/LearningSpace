/*!
 * Diagram: dsa/paradigms/backtracking-tree
 * The search tree of N-Queens or subset enumeration: consistent nodes, pruned conflicts, solution leaves.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/backtracking-tree', {
    requires: ['ui', 'tree-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      let kind = 'queens';
      let size = 4;
      let frames = [];
      let tree = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const kindSeg = Lab.ui.seg({
        label: 'Search', value: 'queens',
        items: [{value: 'queens', label: 'N-Queens'}, {value: 'subsets', label: 'Subsets'}],
        onChange: function (value) { kind = value; fillSizes(); rebuild(); }
      });
      const sizeSelect = el('select', {'aria-label': 'Problem size'});
      sizeSelect.addEventListener('change', function () { size = Number(sizeSelect.value); rebuild(); });
      const treeHost = el('div', {class: 'ui-scroll'});
      const countsOut = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'node on the current path', glyph: '●'},
        {role: 'candidate', label: 'include decision', glyph: '◐'},
        {role: 'success', label: 'complete solution', glyph: '✓'},
        {role: 'error', label: 'pruned conflict', glyph: '✗'},
        {role: 'inactive', label: 'exclude decision / unvisited', glyph: '○'}
      ]);

      function fillSizes() {
        sizeSelect.replaceChildren();
        if (kind === 'queens') {
          for (const n of [3, 4, 5]) sizeSelect.append(el('option', {value: String(n), text: n + ' queens'}));
          size = Math.min(Math.max(size, 3), 5);
        } else {
          for (const n of [2, 3, 4]) sizeSelect.append(el('option', {value: String(n), text: n + ' items'}));
          size = Math.min(Math.max(size, 2), 4);
        }
        sizeSelect.value = String(size);
      }

      function render(frame) {
        tree.update({nodes: frame.nodes, caption: frame.status});
        const found = frame.solutions !== undefined ? frame.solutions : frame.leaves;
        countsOut.textContent = 'Nodes visited ' + frame.visited + '; pruned ' + (frame.pruned || 0) + '; ' + (kind === 'queens' ? 'solutions' : 'leaves') + ' ' + found + '.';
      }

      function rebuild() {
        frames = kind === 'queens' ? P.nQueensFrames(size) : P.subsetsFrames(Array.from({length: size}, function (_, i) { return i + 1; }));
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-bt-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(kindSeg.root, el('label', {class: 'ui-check'}, 'Size', sizeSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-bt-stepper'});
      stage.append(controls, treeHost, countsOut, legend, stepperHost);
      tree = new Lab.TreeView(treeHost, {nodeRadius: 12, levelHeight: 46, minGap: 8, width: 860});
      fillSizes();
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (tree) tree.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
