/*!
 * Diagram: dsa/paradigms/memo-vs-table
 * Memoised Fibonacci as a call tree with cache hits, against the tabulation order.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/memo-vs-table', {
    requires: ['ui', 'tree-viz', 'array-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      let n = 6;
      let mode = 'memo';
      let tree = null;
      let array = null;

      const controls = el('div', {class: 'lab-controls'});
      const modeSeg = Lab.ui.seg({
        label: 'View', value: 'memo',
        items: [{value: 'memo', label: 'Call tree'}, {value: 'table', label: 'Table order'}],
        onChange: function (value) { mode = value; update(); }
      });
      const nSelect = el('select', {'aria-label': 'n'});
      for (const value of [5, 6, 7]) nSelect.append(el('option', {value: String(value), text: 'F(' + value + ')'}));
      nSelect.value = '6';
      nSelect.addEventListener('change', function () { n = Number(nSelect.value); update(); });
      const callHost = el('div', {class: 'ui-scroll'});
      const arrayHost = el('div', {class: 'ui-scroll'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, el('h3', {text: 'Memoised recursion'}), callHost), el('div', {}, el('h3', {text: 'Tabulated values'}), arrayHost));
      const legend = Lab.legend([
        {role: 'success', label: 'base case', glyph: '✓'},
        {role: 'candidate', label: 'cache hit', glyph: '◐'},
        {role: 'active', label: 'value built from children', glyph: '●'},
        {role: 'inactive', label: 'not computed', glyph: '○'}
      ]);

      function update() {
        const out = P.fibCallTree(n);
        if (mode === 'memo') {
          tree.update({
            nodes: out.nodes.map(function (node) {
              const copy = {id: node.id, parent: node.parent, label: node.label, badge: node.badge, depth: node.depth};
              if (node.role) copy.role = node.role;
              return copy;
            }),
            caption: 'Every distinct F(k) is computed once; later calls hit the cache.'
          });
          status.textContent = 'Memoised F(' + n + ') = ' + out.value + '; ' + out.calls + ' calls, ' + out.hits + ' cache hits, ' + (out.calls - out.hits) + ' computed states.';
        } else {
          tree.update({nodes: [], caption: 'Table view: values are filled left to right.'});
          status.textContent = 'Tabulated F(' + n + ') = ' + P.fibTable(n).values[n] + '; ' + P.fibTable(n).additions + ' additions, no recursive calls.';
        }
        const tab = P.fibTable(n);
        array.update({
          values: tab.values,
          roles: Object.fromEntries(tab.values.map(function (_, i) { return [i, i <= n ? 'success' : 'inactive']; })),
          badges: Object.fromEntries(tab.values.map(function (_, i) { return [i, 'k=' + i]; })),
          caption: 'Values F(0)…F(' + n + ') in evaluation order.'
        });
      }

      controls.append(modeSeg.root, el('label', {class: 'ui-check'}, 'Index', nSelect));
      stage.append(controls, lower, status, legend);
      tree = new Lab.TreeView(callHost, {nodeRadius: 15, levelHeight: 50, minGap: 10, width: 640});
      array = new Lab.ArrayView(arrayHost, {showIndices: true, wrap: true, maxPerRow: 8});
      update();

      return {
        update: update,
        destroy: function () { if (tree) tree.destroy(); if (array) array.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
