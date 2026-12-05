/*!
 * Diagram: dsa/trees/invariant
 * A bounds-based BST checker on a valid tree and on a tree that is locally ordered but
 * violates the inherited interval at one node.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/invariant', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-python'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const P = Lab.dsa.pytrees;
      const state = {kind: 'valid'};
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 19, levelHeight: 62, minGap: 14});
      const kind = el('select', {class: 'dsa-tree-select', id: 'dsa-inv-kind'},
        el('option', {value: 'valid', text: 'Valid BST'}),
        el('option', {value: 'broken', text: 'Broken BST (8 under 15)'})
      );
      const logHost = el('div', {class: 'dsa-tree-bars'});
      const statusRead = Lab.readout({label: 'Checker result', value: '–', tone: 'success'});
      const violationRead = Lab.readout({label: 'Violations', value: '0', tone: 'success'});
      const inorderRead = Lab.readout({label: 'Inorder sorted?', value: '–', tone: 'active'});
      const statusNote = el('p', {class: 'dsa-tree-note', role: 'status', 'aria-live': 'polite'});

      function render() {
        const nodes = P.bstNodes(kind.value);
        const check = P.checkBST(nodes);
        const bad = new Set(check.violations.map(function (row) { return row.id; }));
        tree.update({
          nodes: nodes.map(function (node) {
            let role = 'success';
            let badge = '';
            if (node.id === '10') { role = 'extra'; badge = 'root'; }
            if (bad.has(String(node.id))) { role = 'error'; badge = 'violates'; }
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role, badge: badge};
          }),
          caption: check.ok ? 'Every node lies inside its inherited interval' : 'The red node lies outside its inherited interval'
        });
        Lab.clear(logHost);
        if (check.ok) {
          logHost.append(el('p', {class: 'dsa-tree-note', text: 'check(node, low, high): every visited key satisfies low < key < high. The checker returns without a violation.'}));
        } else {
          for (const row of check.violations) {
            logHost.append(el('div', {class: 'dsa-tree-bar-row'},
              el('span', {class: 'dsa-tree-bar-label', text: 'node ' + row.key}),
              el('span', {class: 'dsa-tree-bar-track'},
                el('span', {class: 'dsa-tree-bar-fill role-error', style: 'width:100%'})),
              el('span', {class: 'dsa-tree-bar-value', text: '(' + row.low + ', ' + row.high + ')'})
            ));
          }
          logHost.append(el('p', {class: 'dsa-tree-note', text: 'Node 8 satisfies 8 < 15 locally, but the interval inherited from the root through 10 is (10, 15).'}));
        }
        const sorted = check.inorder.every(function (value, index, array) { return index === 0 || array[index - 1] < value; });
        statusRead.set(check.ok ? 'pass' : 'fail', check.ok ? 'success' : 'error');
        violationRead.set(String(check.violations.length), check.violations.length ? 'error' : 'success');
        inorderRead.set(sorted ? 'yes' : 'no', sorted ? 'success' : 'error');
        statusNote.textContent = check.ok
          ? 'Checker pass: every node lies inside its inherited interval; the inorder sequence is sorted.'
          : 'Checker fail: ' + check.violations.length + ' violation at node ' + check.violations[0].key + ' with interval (' + check.violations[0].low + ', ' + check.violations[0].high + '); the inorder sequence is not sorted.';
      }

      kind.addEventListener('change', render);

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-inv-kind'}, el('span', {text: 'Tree'}), kind)
        ),
        treeHost,
        logHost,
        statusNote,
        el('div', {class: 'dsa-tree-readouts'}, statusRead.root, violationRead.root, inorderRead.root),
        Lab.legend([
          {role: 'error', label: 'node outside its interval', glyph: '✗'},
          {role: 'extra', label: 'root', glyph: '◆'},
          {role: 'success', label: 'accepted node', glyph: '✓'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
