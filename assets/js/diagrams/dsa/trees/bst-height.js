/*!
 * Diagram: dsa/trees/bst-height
 * Height against n for sorted insertion, seeded random insertion orders and
 * the log2 n reference line.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bst-height', {
    requires: ['core', 'ui', 'plots', 'dsa-trees-bst'],
    styles: ['dsa/trees/shared', 'dsa/trees/bst-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.bst;
      const SEEDS = [11, 23, 37, 41, 53];
      const sizes = Lab.range(1, 65);
      const rows = B.heightSeries(sizes, SEEDS);
      let n = 15;

      const plotHost = el('div', {class: 'bst-lab-plot'});
      const plot = new Lab.LinePlot(plotHost, {height: 300});
      const sortedRead = Lab.readout({label: 'Sorted height', value: '0', tone: 'error'});
      const randomRead = Lab.readout({label: 'Random mean', value: '0', tone: 'active'});
      const logRead = Lab.readout({label: 'log₂ n', value: '0', tone: 'success'});
      const ratioRead = Lab.readout({label: 'Sorted / random', value: '—', tone: 'candidate'});
      const note = el('p', {class: 'bst-lab-note', text: 'Random height is the mean over the five fixed seeds ' + SEEDS.join(', ') + '; it is not an average over all insertion orders.'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      const slider = Lab.slider({
        id: 'bst-height-n', label: 'Number of keys n', min: 1, max: 64, step: 1, value: n,
        ticks: [1, 16, 32, 48, 64],
        format: function (value) { return 'n = ' + value; },
        onInput: function (value) { n = value; render(); }
      });

      function render() {
        const row = rows[n - 1];
        plot.update({
          series: [
            {name: 'sorted insertion', role: 'error', dashed: true, points: rows.map(function (r) { return [r.n, r.sorted]; })},
            {name: 'random order (mean of 5 seeds)', role: 'active', markers: true, points: rows.map(function (r) { return [r.n, r.random]; })},
            {name: 'log₂ n', role: 'success', dashed: true, points: rows.map(function (r) { return [r.n, r.log2]; })}
          ],
          xLabel: 'n (keys)', yLabel: 'height (edges)',
          xDomain: [1, 64], yDomain: [0, 63],
          vlines: [{x: n, role: 'candidate'}],
          legend: true
        });
        sortedRead.set(String(row.sorted));
        randomRead.set(Lab.fmt(row.random, 2));
        logRead.set(Lab.fmt(row.log2, 2));
        ratioRead.set(row.random > 0 ? Lab.fmt(row.sorted / row.random, 2) : '—');
        status.textContent = 'n = ' + n + ': sorted height ' + row.sorted + ', random mean ' + Lab.fmt(row.random, 2) + ', log2 n ' + Lab.fmt(row.log2, 2) + '.';
      }

      stage.append(
        el('div', {class: 'dsa-tree-form'}, slider.root),
        plotHost,
        el('div', {class: 'bst-lab-readouts'}, sortedRead.root, randomRead.root, logRead.root, ratioRead.root),
        note,
        status
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
