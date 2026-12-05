/*!
 * Diagram: dsa/arrays-and-hashing/prefix-cost
 * Exact arithmetic-operation counts for answering q range queries: one
 * preprocessing pass plus one subtraction per query, against summing each
 * queried range directly. Sliders choose n and q; the chart plots all q.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/prefix-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-arrays-prefix'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/prefix-figures'],
    mount: function (host) {
      const P = Lab.dsa.prefix;
      const el = Lab.el;
      let n = 16, q = 16;
      const chartHost = el('div', {class: 'dsa-arr-panel'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const prefixOut = Lab.readout({label: 'Prefix operations', value: '', tone: 'success'});
      const directOut = Lab.readout({label: 'Direct operations', value: '', tone: 'candidate'});
      const ratioOut = Lab.readout({label: 'Direct / prefix', value: '', tone: 'active'});
      const avgOut = Lab.readout({label: 'Mean range length', value: '', tone: 'extra'});
      const chart = new Lab.LinePlot(chartHost, {height: 300});
      const nSlider = Lab.slider({label: 'Array length n', min: 4, max: 64, step: 1, value: n,
        onInput: function (value) { n = value; render(); }});
      const qSlider = Lab.slider({label: 'Queries q', min: 0, max: 64, step: 1, value: q,
        onInput: function (value) { q = value; render(); }});

      function series() {
        const prefixPoints = [], directPoints = [];
        for (let count = 0; count <= 64; count += 1) {
          const cost = P.queryCost(n, count, 7);
          prefixPoints.push([count, cost.prefixOps]);
          directPoints.push([count, cost.directOps]);
        }
        return {prefixPoints: prefixPoints, directPoints: directPoints};
      }

      function render() {
        const cost = P.queryCost(n, q, 7);
        const data = series();
        prefixOut.set(String(cost.prefixOps));
        directOut.set(String(cost.directOps));
        ratioOut.set(cost.directOps ? (cost.directOps / cost.prefixOps).toFixed(2) + '\u00d7' : '\u2014');
        avgOut.set(cost.avgLength.toFixed(2));
        chart.update({
          series: [
            {name: 'prefix array: n - 1 + q', points: data.prefixPoints, role: 'success'},
            {name: 'direct summation of each range', points: data.directPoints, role: 'candidate'}
          ],
          xLabel: 'queries q', yLabel: 'additions and subtractions', xDomain: [0, 64],
          vlines: [{x: q, label: 'q = ' + q, role: 'active'}],
          legend: [
            {role: 'success', label: 'precompute P, then P[r] - P[l]', glyph: '\u25cf'},
            {role: 'candidate', label: 'sum each range directly', glyph: '\u25b2'}
          ]
        });
        let breakEven = null;
        for (let count = 0; count <= 64; count += 1) {
          const c = P.queryCost(n, count, 7);
          if (c.directOps >= c.prefixOps) { breakEven = count; break; }
        }
        status.textContent = 'n = ' + n + ', q = ' + q + ': prefix method ' + cost.prefixOps +
          ' operations, direct summation ' + cost.directOps + '; the direct method first catches up at q = ' +
          (breakEven === null ? 'beyond 64' : breakEven) + '.';
      }

      side.append(el('h4', {text: 'Operation counts at the marker'}),
        el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, prefixOut.root, directOut.root, ratioOut.root, avgOut.root),
        el('p', {class: 'dsa-arr-note', text: 'The prefix curve has slope 1; the direct curve has slope equal to the mean queried range length. Both counts are exact additions and subtractions, not timings.'}));
      host.append(
        el('div', {class: 'ui-controls'}, nSlider.root, qSlider.root,
          el('span', {class: 'prefix-fig-note', text: 'Ranges are drawn from a fixed seed (7).'})),
        el('div', {class: 'dsa-arr-stage'}, chartHost, side),
        status,
        Lab.legend([
          {role: 'success', label: 'prefix method: n - 1 + q', glyph: '\u25cf'},
          {role: 'candidate', label: 'direct summation: sum of range lengths', glyph: '\u25b2'},
          {role: 'active', label: 'chosen q', glyph: '\u2502'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
