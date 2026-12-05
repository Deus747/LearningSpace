/*!
 * Diagram: dsa/trees/seg-build
 * Bottom-up segment-tree build with every node's half-open range, and a point update
 * that recomputes exactly the root-to-leaf path.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/seg-build', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-range'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const R = Lab.dsa.range;
      const VALUES = [5, 3, 8, 1, 9, 2, 7, 4];
      const state = {mode: 'build'};
      let frames = [];
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 19, levelHeight: 60, minGap: 12});
      const mode = el('select', {class: 'dsa-tree-select', id: 'dsa-build-mode'},
        el('option', {value: 'build', text: 'Build bottom-up'}),
        el('option', {value: 'update4', text: 'Point update a[4] ← 6'}),
        el('option', {value: 'update0', text: 'Point update a[0] ← 2'})
      );
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run'});
      const arrayRow = el('div', {class: 'dsa-tree-array'});
      const rootRead = Lab.readout({label: 'Root sum', value: '0', tone: 'success'});
      const workRead = Lab.readout({label: 'Nodes computed', value: '0', tone: 'active'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        const active = new Set(frame.computed || frame.visited || []);
        const current = frame.current;
        let currentRange = null;
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            if (active.has(node.id)) role = 'success';
            if (node.id === current) { role = 'candidate'; currentRange = [node.lo, node.hi]; }
            return {id: node.id, label: node.label, parent: node.parent, role: role, badge: '[' + node.lo + ',' + node.hi + ')'};
          }),
          caption: frame.message
        });
        Lab.clear(arrayRow);
        const shown = VALUES.slice();
        if (mode.value === 'update4') shown[4] = 6;
        if (mode.value === 'update0') shown[0] = 2;
        shown.forEach(function (value, index) {
          let role = 'inactive';
          if (currentRange && index >= currentRange[0] && index < currentRange[1]) role = 'candidate';
          arrayRow.append(el('div', {class: 'dsa-tree-cell role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: role === 'candidate' ? '◐' : '–'}),
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: 'a[' + index + ']'})
          ));
        });
        const rootSum = frame.rootSum !== undefined ? frame.rootSum : frame.sum;
        rootRead.set(String(rootSum), 'success');
        workRead.set(String(active.size), 'active');
      }

      function rebuild() {
        if (mode.value === 'build') frames = R.traceBuild(VALUES);
        else if (mode.value === 'update4') frames = R.traceSegmentUpdate(VALUES, 4, 6);
        else frames = R.traceSegmentUpdate(VALUES, 0, 2);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 850,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      mode.addEventListener('change', rebuild);
      run.addEventListener('click', rebuild);

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-build-mode'}, el('span', {text: 'Operation'}), mode),
          run
        ),
        treeHost,
        el('p', {class: 'dsa-tree-note', text: 'array — current range highlighted'}),
        arrayRow,
        el('div', {class: 'dsa-tree-readouts'}, rootRead.root, workRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'recomputed ancestor', glyph: '●'},
          {role: 'success', label: 'node finalised', glyph: '✓'},
          {role: 'candidate', label: 'node handled now', glyph: '◐'},
          {role: 'inactive', label: 'outside the current range', glyph: '–'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
