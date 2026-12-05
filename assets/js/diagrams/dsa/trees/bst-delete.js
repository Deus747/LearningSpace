/*!
 * Diagram: dsa/trees/bst-delete
 * The three deletion cases on one tree, with the in-order successor highlighted
 * while it is located, copied, and then spliced out.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bst-delete', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-bst'],
    styles: ['dsa/trees/shared', 'dsa/trees/bst-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.bst;
      const KEYS = [50, 30, 70, 20, 40, 60, 80, 35, 45, 65];
      const CASES = [
        {value: 20, label: '20 — leaf'},
        {value: 60, label: '60 — one child'},
        {value: 30, label: '30 — two children'},
        {value: 50, label: '50 — root, two children'},
        {value: 66, label: '66 — absent'}
      ];
      let key = 20;
      let frames = B.traceDeleteCase(KEYS, key);
      let stepper = null;

      const select = el('select', {class: 'dsa-tree-select bst-lab-select', id: 'bst-del-case'},
        CASES.map(function (item) { return el('option', {value: String(item.value), text: item.label}); })
      );
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 62, minGap: 12});
      const caseRead = Lab.readout({label: 'Case', value: '—', tone: 'candidate'});
      const successorRead = Lab.readout({label: 'Successor', value: '—', tone: 'extra'});
      const comparisonsRead = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const nodesRead = Lab.readout({label: 'Nodes', value: '10', tone: 'default'});
      const inorderStrip = el('div', {class: 'bst-lab-output', 'aria-label': 'In-order sequence of the current tree'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function labelOf(frame, id) {
        if (id === null) return '—';
        const node = frame.nodes.find(function (item) { return item.id === id; });
        return node ? node.label : '—';
      }

      function render(frame) {
        if (!frame) return;
        const onPath = new Set(frame.path);
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            let badge;
            if (onPath.has(node.id)) role = 'active';
            if (node.id === frame.current) {
              role = frame.done ? 'success' : 'candidate';
              if (!frame.done) badge = 'del';
            }
            if (node.id === frame.successor) { role = 'extra'; badge = 'succ'; }
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role, badge: badge};
          }),
          highlightPath: frame.path.slice()
        });
        caseRead.set(frame.caseName || (frame.done && frame.result === null ? 'absent' : '—'));
        successorRead.set(frame.successorKey !== undefined ? String(frame.successorKey) : labelOf(frame, frame.successor));
        comparisonsRead.set(String(frame.comparisons));
        nodesRead.set(String(frame.nodes.length));
        inorderStrip.replaceChildren.apply(inorderStrip, frame.inorder.map(function (value) {
          return el('span', {class: 'bst-lab-chip ' + (frame.done ? 'role-success' : 'role-default'), text: String(value)});
        }));
      }

      function recalc() {
        frames = B.traceDeleteCase(KEYS, key);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 800,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(frames);
        }
        stepper.goTo(0);
      }

      select.addEventListener('change', function () { key = Number(select.value); recalc(); });
      select.value = String(key);
      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'bst-del-case'}, el('span', {text: 'Delete key'}), select)
        ),
        treeHost,
        el('div', {class: 'bst-lab-readouts'}, caseRead.root, successorRead.root, comparisonsRead.root, nodesRead.root),
        el('div', {class: 'bst-lab-strip-label'}, el('span', {class: 'bst-lab-kicker', text: 'In-order sequence now'})),
        inorderStrip,
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node to delete', glyph: '◐'},
          {role: 'active', label: 'search path', glyph: '●'},
          {role: 'extra', label: 'in-order successor', glyph: '◆'},
          {role: 'success', label: 'final tree', glyph: '✓'}
        ])
      );
      recalc();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
