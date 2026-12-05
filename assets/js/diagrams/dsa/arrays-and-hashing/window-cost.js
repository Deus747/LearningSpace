/*!
 * Diagram: dsa/arrays-and-hashing/window-cost
 * Pointer moves for the longest-distinct scan against the 2n bound, with the
 * character comparisons of the cubic brute-force scan for comparison. Both
 * counts are measured on the same seeded strings.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/window-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-arrays-window'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/window-figures'],
    mount: function (host) {
      const W = Lab.dsa.window;
      const el = Lab.el;
      const data = W.pointerCostSeries(40, {seed: 5, alphabet: 'abcd'});
      let n = 24;
      const chartHost = el('div', {class: 'dsa-arr-panel'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const movesOut = Lab.readout({label: 'Pointer moves', value: '', tone: 'success'});
      const boundOut = Lab.readout({label: '2n bound', value: '', tone: 'inactive'});
      const bruteOut = Lab.readout({label: 'Brute comparisons', value: '', tone: 'candidate'});
      const chart = new Lab.LinePlot(chartHost, {height: 300});
      const slider = Lab.slider({label: 'String length n', min: 4, max: 40, step: 1, value: n,
        onInput: function (value) { n = value; render(); }});

      function at(series, x) {
        const point = series.find(function (p) { return p[0] === x; });
        return point ? point[1] : 0;
      }

      function render() {
        const moves = at(data.moves, n), brute = at(data.brute, n);
        movesOut.set(String(moves));
        boundOut.set(String(2 * n));
        bruteOut.set(String(brute));
        chart.update({
          series: [
            {name: 'pointer moves', points: data.moves, role: 'success'},
            {name: '2n bound', points: data.bound, role: 'inactive', dashed: true},
            {name: 'brute-force comparisons', points: data.brute, role: 'candidate'}
          ],
          xLabel: 'string length n', yLabel: 'counted operations', xDomain: [1, 40],
          vlines: [{x: n, label: 'n = ' + n, role: 'active'}],
          legend: [
            {role: 'success', label: 'longest-distinct pointer moves', glyph: '\u25cf'},
            {role: 'inactive', label: '2n bound', glyph: '\u2508'},
            {role: 'candidate', label: 'cubic brute-force comparisons', glyph: '\u25b2'}
          ]
        });
        status.textContent = 'n = ' + n + ': the scan moves a pointer ' + moves + ' times (bound 2n = ' + (2 * n) +
          '); the brute-force scan compares characters ' + brute + ' times. Alphabet size 4, seed 5.';
      }

      side.append(el('h4', {text: 'Counts at the marker'}),
        el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, movesOut.root, boundOut.root, bruteOut.root),
        el('p', {class: 'dsa-arr-note', text: 'The green curve is n plus the number of left-pointer shrinks, so it never crosses the dashed 2n line. The amber curve counts character comparisons in the brute-force scan and grows quadratically.'}));
      host.append(
        el('div', {class: 'ui-controls window-fig-controls'}, slider.root),
        el('div', {class: 'dsa-arr-stage'}, chartHost, side),
        status,
        Lab.legend([
          {role: 'success', label: 'pointer moves', glyph: '\u25cf'},
          {role: 'inactive', label: '2n bound', glyph: '\u2508'},
          {role: 'candidate', label: 'brute-force comparisons', glyph: '\u25b2'},
          {role: 'active', label: 'chosen n', glyph: '\u2502'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
