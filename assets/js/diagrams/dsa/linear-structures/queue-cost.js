/*!
 * Diagram: dsa/linear-structures/queue-cost
 * Element moves for n enqueues and n dequeues: list.pop(0) is quadratic,
 * while a block deque and a circular buffer move no elements.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/queue-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-linear-queues-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const Q = Lab.dsa.queueModels;
      const el = Lab.el;
      let n = 24;

      const chartHost = el('div', {class: 'dsa-lin-panel'});
      const side = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const listOut = Lab.readout({label: 'list.pop(0) moves', value: '', tone: 'candidate'});
      const dequeOut = Lab.readout({label: 'deque moves', value: '0', tone: 'success'});
      const ringOut = Lab.readout({label: 'ring moves', value: '0', tone: 'active'});
      const worstOut = Lab.readout({label: 'Worst list shift', value: '', tone: 'extra'});
      const chart = new Lab.LinePlot(chartHost, {height: 300});

      const slider = Lab.slider({
        label: 'Queue length n', min: 4, max: 100, step: 1, value: n,
        onInput: function (value) { n = value; render(); }
      });

      function render() {
        const row = Q.queueCosts(n);
        const series = Q.queueCostSeries(100);
        listOut.set(String(row.listMoves));
        dequeOut.set(String(row.dequeMoves));
        ringOut.set(String(row.ringMoves));
        worstOut.set(String(row.listWorstDequeue));
        chart.update({
          series: [
            {name: 'list.pop(0) element moves', points: series.map(function (r) { return [r.n, r.listMoves]; }), role: 'candidate', markers: false},
            {name: 'deque and ring element moves', points: series.map(function (r) { return [r.n, r.dequeMoves]; }), role: 'success', markers: false}
          ],
          xLabel: 'queue length n', yLabel: 'element moves for n dequeue',
          xDomain: [1, 100], yDomain: [0, 4950],
          vlines: [{x: n, label: 'n = ' + n, role: 'active'}],
          legend: [
            {role: 'candidate', label: 'list.pop(0): n(n\u22121)/2 moves', glyph: '\u25cf'},
            {role: 'success', label: 'deque and ring: 0 moves', glyph: '\u25b2'}
          ]
        });
        status.textContent = 'n = ' + n + ': list.pop(0) moves ' + row.listMoves +
          ' references; collections.deque and the circular buffer move 0 (the worst list dequeue shifts ' +
          row.listWorstDequeue + ').';
      }

      side.append(
        el('h4', {text: 'At the marker'}),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, listOut.root, dequeOut.root, ringOut.root, worstOut.root),
        el('p', {class: 'dsa-lin-note', text: 'The count is for n enqueues followed by n dequeues of an n-item queue. A block deque and a circular buffer update indices; a Python list shifts the remaining references on every pop(0).'})
      );

      host.append(
        el('div', {class: 'ui-controls'}, slider.root),
        el('div', {class: 'dsa-lin-stage'}, chartHost, side),
        status
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
