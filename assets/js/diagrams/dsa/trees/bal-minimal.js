/*!
 * Diagram: dsa/trees/bal-minimal
 * The minimal AVL trees N(h): every level is as sparse as the balance rule
 * allows, so the node counts follow the Fibonacci recurrence.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bal-minimal', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-balanced'],
    styles: ['dsa/trees/shared', 'dsa/trees/bal-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.balanced;
      let h = 3;

      const slider = Lab.slider({
        id: 'bal-min-h', label: 'Height h', min: 0, max: 6, step: 1, value: h,
        ticks: [0, 1, 2, 3, 4, 5, 6],
        format: function (value) { return 'h = ' + value; },
        onInput: function (value) { h = value; render(); }
      });
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 17, levelHeight: 56, minGap: 10});
      const countRead = Lab.readout({label: 'Nodes N(h)', value: '7', tone: 'active'});
      const fibRead = Lab.readout({label: 'F(h+3) − 1', value: '7', tone: 'extra'});
      const boundRead = Lab.readout({label: 'h + 1', value: '4', tone: 'candidate'});
      const logRead = Lab.readout({label: 'logφ(N+2)', value: '4.00', tone: 'success'});
      const table = el('table', {class: 'bal-lab-table'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function render() {
        const root = B.minimalAvlTree(h);
        const nodes = B.toMinimalNodes(root);
        tree.update({
          nodes: nodes.map(function (node) {
            const bad = Math.abs(node.bf) > 1;
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, badge: 'h' + node.height, role: bad ? 'error' : 'default'};
          })
        });
        const n = B.minimalAvlNodes(h);
        countRead.set(String(n));
        fibRead.set(String(n));
        boundRead.set(String(h + 1));
        const logValue = Math.log(n + 2) / Math.log((1 + Math.sqrt(5)) / 2);
        logRead.set(logValue.toFixed(3));
        const rows = [el('tr', {}, el('th', {text: 'h'}), el('th', {text: 'N(h)'}), el('th', {text: 'F(h+3) − 1'}), el('th', {text: 'h + 1'}), el('th', {text: 'logφ(N+2)'}))];
        for (let level = 0; level <= 6; level += 1) {
          const count = B.minimalAvlNodes(level);
          const bound = Math.log(count + 2) / Math.log((1 + Math.sqrt(5)) / 2);
          rows.push(el('tr', {class: level === h ? 'is-bad' : ''},
            el('td', {text: String(level)}),
            el('td', {text: String(count)}),
            el('td', {text: String(count)}),
            el('td', {text: String(level + 1)}),
            el('td', {text: bound.toFixed(3)})
          ));
        }
        table.replaceChildren.apply(table, rows);
        status.textContent = 'N(' + h + ') = ' + n + ' nodes, the minimum for height ' + h + '; the bound reads h + 1 = ' + (h + 1) + ' ≤ logφ(N + 2) = ' + logValue.toFixed(3) + '.';
      }

      stage.append(
        el('div', {class: 'dsa-tree-form'}, el('div', {class: 'bal-lab-slider'}, slider.root)),
        treeHost,
        el('div', {class: 'bal-lab-readouts'}, countRead.root, fibRead.root, boundRead.root, logRead.root),
        el('div', {class: 'dsa-tree-tablewrap'}, table),
        status,
        Lab.legend([
          {role: 'default', label: 'minimal AVL node, badge h = height in edges', glyph: '○'},
          {role: 'error', label: 'balance violation (none in a minimal tree)', glyph: '✗'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
