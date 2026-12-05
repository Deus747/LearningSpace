/*!
 * Diagram: dsa/trees/bal-height
 * Height against n under sorted insertion: a plain BST is a chain, AVL stays
 * near logφ n and red-black stays within twice its black-height.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bal-height', {
    requires: ['core', 'ui', 'plots', 'dsa-trees-balanced'],
    styles: ['dsa/trees/shared', 'dsa/trees/bal-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.balanced;
      const rows = B.balancedHeightSeries(64);
      let n = 15;

      const plotHost = el('div');
      const plot = new Lab.LinePlot(plotHost, {height: 300});
      const bstRead = Lab.readout({label: 'Plain BST', value: '14', tone: 'error'});
      const avlRead = Lab.readout({label: 'AVL', value: '3', tone: 'active'});
      const rbRead = Lab.readout({label: 'Red-black', value: '5', tone: 'extra'});
      const logRead = Lab.readout({label: 'log₂ n', value: '3.91', tone: 'success'});
      const note = el('p', {class: 'bal-lab-note', text: 'Keys 1…n are inserted in increasing order, the adversarial order for a plain BST. Red-black heights come from the insertion fix-up with the root kept black.'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      const slider = Lab.slider({
        id: 'bal-height-n', label: 'Number of keys n', min: 1, max: 64, step: 1, value: n,
        ticks: [1, 16, 32, 48, 64],
        format: function (value) { return 'n = ' + value; },
        onInput: function (value) { n = value; render(); }
      });

      function render() {
        const row = rows[n - 1];
        const log2 = Math.log2(n);
        plot.update({
          series: [
            {name: 'plain BST (sorted insertion)', role: 'error', dashed: true, points: rows.map(function (r) { return [r.n, r.bst]; })},
            {name: 'AVL', role: 'active', markers: true, points: rows.map(function (r) { return [r.n, r.avl]; })},
            {name: 'red-black', role: 'extra', dashed: true, points: rows.map(function (r) { return [r.n, r.rb]; })},
            {name: 'log₂ n', role: 'success', dashed: true, points: rows.map(function (r) { return [r.n, Math.log2(r.n)]; })}
          ],
          xLabel: 'n (keys)', yLabel: 'height (edges)',
          xDomain: [1, 64], yDomain: [0, 63],
          vlines: [{x: n, role: 'candidate'}],
          legend: true
        });
        bstRead.set(String(row.bst));
        avlRead.set(String(row.avl));
        rbRead.set(String(row.rb));
        logRead.set(log2.toFixed(2));
        status.textContent = 'n = ' + n + ': plain BST ' + row.bst + ', AVL ' + row.avl + ', red-black ' + row.rb + ', log2 n ' + log2.toFixed(2) + '.';
      }

      stage.append(
        el('div', {class: 'dsa-tree-form'}, slider.root),
        plotHost,
        el('div', {class: 'bal-lab-readouts'}, bstRead.root, avlRead.root, rbRead.root, logRead.root),
        note,
        status
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
