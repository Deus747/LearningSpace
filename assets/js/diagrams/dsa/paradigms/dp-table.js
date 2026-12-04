/*!
 * Diagram: dsa/paradigms/dp-table
 * A cell-by-cell DP filler with dependency arrows: LCS, edit distance, 0/1 knapsack.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/dp-table', {
    requires: ['ui', 'array-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      let mode = 'lcs';
      let instance = 0;
      let frames = [];
      let view = null;
      let stepper = null;

      const instances = {
        lcs: [
          {name: 'ABCBDAB / BDCABA', a: 'ABCBDAB', b: 'BDCABA'},
          {name: 'AGGTAB / GXTXAYB', a: 'AGGTAB', b: 'GXTXAYB'}
        ],
        edit: [
          {name: 'kitten / sitting', a: 'kitten', b: 'sitting'},
          {name: 'flaw / lawn', a: 'flaw', b: 'lawn'}
        ],
        knapsack: [
          {name: 'Weights 1,3,4,5; capacity 7', items: [[1, 1], [3, 4], [4, 5], [5, 7]], cap: 7},
          {name: 'Weights 2,3,4; capacity 5', items: [[2, 3], [3, 4], [4, 5]], cap: 5}
        ]
      };
      let knapsackItems = instances.knapsack[0].items;

      const controls = el('div', {class: 'lab-controls'});
      const modeSeg = Lab.ui.seg({
        label: 'Table', value: 'lcs',
        items: [{value: 'lcs', label: 'LCS'}, {value: 'edit', label: 'Edit distance'}, {value: 'knapsack', label: 'Knapsack'}],
        onChange: function (value) { mode = value; instance = 0; fillInstances(); rebuild(); }
      });
      const instanceSelect = el('select', {'aria-label': 'Instance'});
      instanceSelect.addEventListener('change', function () { instance = Number(instanceSelect.value); rebuild(); });
      const host = el('div', {class: 'ui-scroll'});
      const valueOut = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'cell being filled', glyph: '●'},
        {role: 'success', label: 'traceback path', glyph: '✓'},
        {role: 'candidate', label: 'dependency', glyph: '◐'}
      ]);

      function fillInstances() {
        instanceSelect.replaceChildren();
        const list = instances[mode];
        list.forEach(function (item, i) { instanceSelect.append(el('option', {value: String(i), text: item.name})); });
        instance = 0;
        instanceSelect.value = '0';
      }

      function buildFrames() {
        const item = instances[mode][instance];
        if (mode === 'lcs') return {frames: P.lcsFrames(item.a, item.b), value: P.lcs(item.a, item.b).length};
        if (mode === 'edit') return {frames: P.editFrames(item.a, item.b), value: P.editDistance(item.a, item.b).distance};
        knapsackItems = item.items;
        return {frames: P.knapsackFrames(item.items, item.cap), value: P.knapsack01(item.items, item.cap).value};
      }

      function render(frame) {
        view.update({
          cells: frame.cells,
          roles: frame.roles,
          arrows: frame.arrows,
          rowLabels: frame.rowLabels,
          colLabels: frame.colLabels,
          caption: frame.status
        });
        valueOut.textContent = (mode === 'lcs' ? 'LCS length ' : mode === 'edit' ? 'Edit distance ' : 'Optimum value ') + valueNow;
      }

      let valueNow = 0;
      function rebuild() {
        const built = buildFrames();
        frames = built.frames;
        valueNow = built.value;
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-dp-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(modeSeg.root, el('label', {class: 'ui-check'}, 'Instance', instanceSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-dp-stepper'});
      stage.append(controls, host, valueOut, legend, stepperHost);
      view = new Lab.MatrixView(host, {cellWidth: 44, cellHeight: 34, gap: 4});
      fillInstances();
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (view) view.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
