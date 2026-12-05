/*!
 * Diagram: dsa/trees/bst-valid
 * Valid against invalid trees: every locally correct child pair can still hide
 * a descendant on the wrong side of an ancestor. The violating pair and the
 * inversion in the in-order sequence are highlighted together.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bst-valid', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-bst'],
    styles: ['dsa/trees/shared', 'dsa/trees/bst-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.bst;
      const SPECS = {
        valid: {key: 50, left: {key: 30, left: {key: 20}, right: {key: 40}}, right: {key: 70, left: {key: 60}, right: {key: 80}}},
        left: {key: 10, left: {key: 5, right: {key: 12}}},
        right: {key: 10, right: {key: 20, left: {key: 5}}}
      };
      let preset = 'valid';

      const seg = Lab.ui.seg({
        label: 'Tree', value: preset,
        items: [
          {value: 'valid', label: 'Valid'},
          {value: 'left', label: 'Invalid: 12 left of 10'},
          {value: 'right', label: 'Invalid: 5 right of 10'}
        ],
        onChange: function (value) { preset = value; render(); }
      });
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 20, levelHeight: 62, minGap: 14});
      const panel = el('div', {class: 'bst-lab-panel'});
      const verdictRead = Lab.readout({label: 'In-order sorted', value: 'yes', tone: 'success'});
      const pairsRead = Lab.readout({label: 'Violating pairs', value: '0', tone: 'error'});
      const strip = el('div', {class: 'bst-lab-output', 'aria-label': 'In-order sequence'});
      const message = el('p', {class: 'bst-lab-note'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function render() {
        const info = B.violationsOf(B.fromSpec(SPECS[preset]));
        const ancestors = new Set(info.pairs.map(function (pair) { return pair.ancestor; }));
        const descendants = new Set(info.pairs.map(function (pair) { return pair.descendant; }));
        tree.update({
          nodes: info.nodes.map(function (node) {
            let role = 'default';
            let badge;
            if (ancestors.has(node.id)) { role = 'candidate'; badge = 'pair'; }
            if (descendants.has(node.id)) { role = 'error'; badge = '✗'; }
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role, badge: badge};
          })
        });
        const chips = [];
        info.inorder.forEach(function (value, index) {
          const bad = index === info.inversion || index === info.inversion + 1;
          chips.push(el('span', {class: 'bst-lab-chip ' + (bad ? 'role-error' : info.sorted ? 'role-success' : 'role-default'), text: String(value)}));
          if (index + 1 < info.inorder.length) {
            const isBad = index === info.inversion;
            chips.push(el('span', {class: 'bst-lab-arrow' + (isBad ? ' is-bad' : ''), text: isBad ? '>' : '<'}));
          }
        });
        strip.replaceChildren.apply(strip, chips);
        verdictRead.set(info.sorted ? 'yes' : 'no', info.sorted ? 'success' : 'error');
        pairsRead.set(String(info.pairs.length), info.pairs.length ? 'error' : 'success');
        message.textContent = info.pairs.length === 0
          ? 'Every node is on the correct side of every ancestor; the in-order sequence is increasing with no inversion.'
          : info.pairs.map(function (pair) { return pair.message; }).join(' ');
        status.textContent = info.sorted
          ? 'Valid BST: the in-order sequence is strictly increasing.'
          : 'Invalid BST: the in-order sequence has an inversion, so the global invariant fails even though every parent-child pair is locally ordered.';
      }

      panel.append(
        el('p', {class: 'bst-lab-kicker', text: 'Verdict'}),
        el('div', {class: 'bst-lab-readouts'}, verdictRead.root, pairsRead.root),
        el('p', {class: 'bst-lab-kicker', text: 'In-order sequence'}, el('span', {class: 'bst-lab-note', text: ''})),
        strip,
        message
      );
      stage.append(
        el('div', {class: 'dsa-tree-form'}, seg.root),
        el('div', {class: 'bst-lab-grid'}, treeHost, panel),
        status,
        Lab.legend([
          {role: 'candidate', label: 'ancestor of the violating pair', glyph: '◐'},
          {role: 'error', label: 'descendant on the wrong side', glyph: '✗'},
          {role: 'success', label: 'sorted in-order run (valid tree)', glyph: '✓'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
