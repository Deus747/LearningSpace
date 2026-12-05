/*!
 * Diagram: dsa/trees/depth-cost
 * Frames used by the recursive and explicit-stack pre-order on a right chain. The
 * recursive depth equals the chain length; the explicit stack stays at one node.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/depth-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-trees-python'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const P = Lab.dsa.pytrees;
      const LIMIT = 12;
      const data = P.depthSeries(32, LIMIT);
      const state = {n: 12};
      const plotHost = el('div', {});
      const plot = new Lab.LinePlot(plotHost, {width: 620, height: 300});
      const slider = Lab.slider({
        id: 'dsa-depth-n', label: 'Chain length n', min: 1, max: 32, step: 1, value: state.n,
        ticks: [1, 8, 12, 16, 24, 32],
        onInput: function (value) { state.n = Number(value); draw(); }
      });
      const recursiveRead = Lab.readout({label: 'Recursive frames', value: '0', tone: 'error'});
      const stackRead = Lab.readout({label: 'Explicit stack', value: '0', tone: 'success'});
      const verdictRead = Lab.readout({label: 'Against limit 12', value: '–', tone: 'candidate'});

      function draw() {
        const point = data.points[state.n - 1];
        plot.update({
          series: [
            {name: 'recursive call depth', points: data.points.map(function (row) { return [row.n, row.recursive]; }), role: 'error'},
            {name: 'explicit-stack depth', points: data.points.map(function (row) { return [row.n, row.stack]; }), role: 'success'}
          ],
          xLabel: 'chain length n',
          yLabel: 'frames',
          xDomain: [0, 33],
          yDomain: [0, 34],
          hlines: [{y: LIMIT, label: 'limit ' + LIMIT, role: 'candidate'}],
          legend: [
            {role: 'error', label: 'recursive call depth'},
            {role: 'success', label: 'explicit-stack depth'},
            {role: 'candidate', label: 'controlled recursion limit'}
          ]
        });
        recursiveRead.set(String(point.recursive), point.recursive > LIMIT ? 'error' : 'success');
        stackRead.set(String(point.stack), 'success');
        verdictRead.set(point.recursive > LIMIT ? 'RecursionError at ' + point.recursive : 'within limit', point.recursive > LIMIT ? 'error' : 'success');
      }

      slider.input.addEventListener('input', function () { draw(); });

      stage.append(
        el('div', {class: 'dsa-tree-form'}, slider.root),
        plotHost,
        el('div', {class: 'dsa-tree-readouts'}, recursiveRead.root, stackRead.root, verdictRead.root),
        el('p', {class: 'dsa-tree-note', role: 'status', 'aria-live': 'polite', text: 'The limit of 12 is a controlled value set by the page, not the interpreter default; sys.getrecursionlimit() must be queried. The counts are frames, not timings.'})
      );
      draw();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
