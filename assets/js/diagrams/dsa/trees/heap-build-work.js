/*!
 * Diagram: dsa/trees/heap-build-work
 * The O(n) build-heap accounting: nodes at height h contribute h sift-down
 * levels each, and the sum over heights is bounded by 2n comparisons.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/heap-build-work', {
    requires: ['core', 'ui', 'plots', 'dsa-trees-heaps'],
    styles: ['dsa/trees/shared', 'dsa/trees/heap-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const H = Lab.dsa.heaps;
      let n = 15;

      const slider = Lab.slider({
        id: 'heap-work-n', label: 'Heap size n', min: 1, max: 31, step: 1, value: n,
        ticks: [1, 8, 15, 24, 31],
        format: function (value) { return 'n = ' + value; },
        onInput: function (value) { n = value; render(); }
      });
      const barsHost = el('div', {class: 'heap-lab-bars'});
      const bars = new Lab.BarChart(barsHost, {height: 240});
      const workRead = Lab.readout({label: 'Total levels Σ h·count', value: '11', tone: 'active'});
      const compRead = Lab.readout({label: 'Comparisons (≤ 2 per level)', value: '22', tone: 'candidate'});
      const boundRead = Lab.readout({label: '2n bound', value: '30', tone: 'success'});
      const heightRead = Lab.readout({label: 'Heap height', value: '3', tone: 'extra'});
      const table = el('table', {class: 'heap-lab-table'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function render() {
        const work = H.buildWork(n);
        const categories = work.rows.map(function (row) { return 'h=' + row.height; });
        const values = work.rows.map(function (row) { return row.work; });
        bars.update({
          categories: categories,
          values: values,
          tones: values.map(function (value) { return value > 0 ? 'active' : 'inactive'; }),
          valueDigits: 0,
          yMin: 0,
          yMax: Math.max(4, Math.max.apply(null, values)),
          caption: 'Contribution h × count of nodes at height h to the bottom-up sift total'
        });
        const rows = [el('tr', {}, el('th', {text: 'Height h'}), el('th', {text: 'Nodes at h'}), el('th', {text: 'Work h × count'}))];
        for (const row of work.rows) {
          rows.push(el('tr', {},
            el('td', {text: String(row.height)}),
            el('td', {text: String(row.count)}),
            el('td', {text: String(row.work)})
          ));
        }
        rows.push(el('tr', {},
          el('td', {text: 'total'}),
          el('td', {text: String(n)}),
          el('td', {text: String(work.totalWork)})
        ));
        table.replaceChildren.apply(table, rows);
        workRead.set(String(work.totalWork));
        compRead.set(String(work.comparisons));
        boundRead.set(String(work.bound));
        heightRead.set(String(work.height));
        status.textContent = 'n = ' + n + ': ' + work.totalWork + ' levels of sift-down, at most ' + work.comparisons + ' comparisons, and 2n = ' + work.bound + ', so the linear bound holds with ' + (work.bound - work.comparisons) + ' comparisons to spare.';
      }

      stage.append(
        el('div', {class: 'dsa-tree-form'}, slider.root),
        barsHost,
        el('div', {class: 'heap-lab-readouts'}, workRead.root, compRead.root, boundRead.root, heightRead.root),
        el('div', {class: 'dsa-tree-tablewrap'}, table),
        status,
        Lab.legend([
          {role: 'active', label: 'h × (nodes at height h)', glyph: '●'},
          {role: 'inactive', label: 'leaves contribute 0', glyph: '–'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
