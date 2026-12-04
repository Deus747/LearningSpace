/*!
 * Diagram: dsa/paradigms/advanced-dp
 * Held–Karp bitmask states and the matrix-chain interval table with its parenthesisation tree.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/advanced-dp', {
    requires: ['ui', 'array-viz', 'tree-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      let mode = 'tsp';
      let instance = 0;
      let frames = [];
      let matrix = null;
      let tree = null;
      let stepper = null;

      const instances = {
        tsp: [
          {name: 'Four cities', w: [[0, 3, 8, 6], [3, 0, 5, 4], [8, 5, 0, 7], [6, 4, 7, 0]]},
          {name: 'Five cities', w: [[0, 2, 9, 10, 1], [2, 0, 6, 4, 5], [9, 6, 0, 3, 8], [10, 4, 3, 0, 7], [1, 5, 8, 7, 0]]}
        ],
        chain: [
          {name: '4 matrices: 10×30×5×60', dims: [10, 30, 5, 60]},
          {name: '5 matrices: 5×10×3×12×5', dims: [5, 10, 3, 12, 5]}
        ]
      };
      let current = instances.tsp[0];

      const controls = el('div', {class: 'lab-controls'});
      const modeSeg = Lab.ui.seg({
        label: 'DP', value: 'tsp',
        items: [{value: 'tsp', label: 'Held–Karp'}, {value: 'chain', label: 'Matrix chain'}],
        onChange: function (value) { mode = value; instance = 0; fillInstances(); rebuild(); }
      });
      const instanceSelect = el('select', {'aria-label': 'Instance'});
      instanceSelect.addEventListener('change', function () { instance = Number(instanceSelect.value); rebuild(); });
      const matrixHost = el('div', {class: 'ui-scroll'});
      const treeHost = el('div', {class: 'ui-scroll'});
      const valueOut = el('p', {class: 'ui-formula'});
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, el('h3', {text: 'DP table'}), matrixHost), el('div', {}, el('h3', {text: 'Parenthesisation'}), treeHost));
      const legend = Lab.legend([
        {role: 'active', label: 'state / interval being filled', glyph: '●'},
        {role: 'success', label: 'optimal split', glyph: '✓'},
        {role: 'inactive', label: 'not filled', glyph: '○'}
      ]);

      function fillInstances() {
        instanceSelect.replaceChildren();
        instances[mode].forEach(function (item, i) { instanceSelect.append(el('option', {value: String(i), text: item.name})); });
        instance = 0;
        instanceSelect.value = '0';
      }

      function buildFrames() {
        current = instances[mode][instance];
        if (mode === 'tsp') {
          const out = P.tspBitmask(current.w);
          return {frames: P.tspFrames(current.w), value: 'tour cost ' + out.cost + ' via ' + out.tour.join('→')};
        }
        const out = P.matrixChain(current.dims);
        return {frames: P.matrixChainFrames(current.dims), value: 'minimum ' + out.cost[0][out.n - 1] + ' multiplications as ' + out.order};
      }

      let valueNow = '';
      function render(frame) {
        matrix.update({
          cells: frame.cells,
          roles: frame.roles,
          rowLabels: frame.rowLabels,
          colLabels: frame.colLabels,
          caption: frame.status
        });
        valueOut.textContent = valueNow;
        if (mode === 'chain') {
          const built = P.matrixChainTree(current.dims);
          tree.update({nodes: built.nodes, caption: 'Each internal node is one multiplication; leaves are A1…An.'});
        } else {
          tree.update({nodes: [], caption: 'No parenthesisation for the travelling-salesman table.'});
        }
      }

      function rebuild() {
        const built = buildFrames();
        frames = built.frames;
        valueNow = built.value;
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-advanced-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(modeSeg.root, el('label', {class: 'ui-check'}, 'Instance', instanceSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-advanced-stepper'});
      stage.append(controls, lower, valueOut, legend, stepperHost);
      matrix = new Lab.MatrixView(matrixHost, {cellWidth: 42, cellHeight: 30, gap: 4});
      tree = new Lab.TreeView(treeHost, {nodeRadius: 14, levelHeight: 48, minGap: 8, width: 420});
      fillInstances();
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (matrix) matrix.destroy(); if (tree) tree.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
