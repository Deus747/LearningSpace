/*!
 * Diagram: dsa/linear-structures/list-cost-map
 * Insertion at index i: dynamic-array suffix shifts against the singly linked
 * list's walk to the predecessor plus two next-field rewrites. Counted model.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/list-cost-map', {
    requires: ['core', 'ui', 'plots', 'dsa-linear-lists-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const M = Lab.dsa.listModels;
      const el = Lab.el;
      let n = 16;
      let index = 8;

      const chartHost = el('div', {class: 'dsa-lin-panel'});
      const side = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const chart = new Lab.LinePlot(chartHost, {height: 300});
      const arrayOut = Lab.readout({label: 'Array shifts', value: '', tone: 'candidate'});
      const visitsOut = Lab.readout({label: 'List visits', value: '', tone: 'active'});
      const writesOut = Lab.readout({label: 'List rewrites', value: '2', tone: 'success'});
      const tieOut = Lab.readout({label: 'Crossing index', value: '', tone: 'extra'});

      const nSlider = Lab.slider({
        label: 'List length n', min: 4, max: 40, step: 1, value: n,
        onInput: function (value) {
          n = value;
          indexSlider.input.max = String(n);
          if (indexSlider.getValue() > n) indexSlider.setValue(n, {silent: true});
          index = indexSlider.getValue();
          render();
        }
      });
      const indexSlider = Lab.slider({
        label: 'Insertion index i', min: 0, max: 40, step: 1, value: index,
        onInput: function (value) { index = Math.min(value, n); render(); }
      });

      function render() {
        const rows = M.insertCostMap(n);
        const row = rows[index];
        const tie = Math.max(0, Math.floor((n - 2) / 2));
        arrayOut.set(String(row.arrayWrites));
        visitsOut.set(String(row.listVisits));
        writesOut.set(String(row.listWrites));
        tieOut.set(String(tie));
        chart.update({
          series: [
            {name: 'array suffix shifts', points: rows.map(function (r) { return [r.index, r.arrayWrites]; }), role: 'candidate', markers: false},
            {name: 'list walk + rewrites', points: rows.map(function (r) { return [r.index, r.listTotal]; }), role: 'active', markers: false},
            {name: 'list rewrites (predecessor held)', points: rows.map(function (r) { return [r.index, r.listWrites]; }), role: 'success', dashed: true, markers: false}
          ],
          xLabel: 'insertion index i', yLabel: 'counted operations',
          xDomain: [0, n], yDomain: [0, n + 2],
          vlines: [{x: index, label: 'i = ' + index, role: 'active'}],
          legend: [
            {role: 'candidate', label: 'array: n \u2212 i shifts', glyph: '\u25cf'},
            {role: 'active', label: 'list: i visits + 2 rewrites', glyph: '\u25b2'},
            {role: 'success', label: 'list: 2 rewrites', glyph: '\u25cb'}
          ]
        });
        status.textContent = 'n = ' + n + ', i = ' + index + ': array shifts ' + row.arrayWrites +
          '; list walks ' + row.listVisits + ' nodes and rewrites 2 next fields, ' + row.listTotal +
          ' operations; ' + ((n - 2) % 2 === 0
            ? 'the curves tie at i = ' + tie + '.'
            : 'the curves cross between i = ' + tie + ' and i = ' + (tie + 1) + '.');
      }

      side.append(
        el('h4', {text: 'At the marker'}),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, arrayOut.root, visitsOut.root, writesOut.root, tieOut.root),
        el('p', {class: 'dsa-lin-note', text: 'Array insertion shifts a[i..n-1] one cell right. The singly linked list walks from the head to node i\u22121, then rewrites pred.next and new.next. With a predecessor reference already held, only the two rewrites remain.'})
      );

      host.append(
        el('div', {class: 'ui-controls'}, nSlider.root, indexSlider.root),
        el('div', {class: 'dsa-lin-stage'}, chartHost, side),
        status
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
