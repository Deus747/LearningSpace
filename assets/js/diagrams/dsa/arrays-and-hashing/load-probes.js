/*!
 * Diagram: dsa/arrays-and-hashing/load-probes
 * Successful-search probes against the load factor: the two analytical
 * curves and seeded linear/double-hashing measurements share one axis.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/load-probes', {
    requires: ['core', 'ui', 'plots', 'dsa-arrays-hash'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const H = Lab.dsa.hashing;
      const el = Lab.el;
      const M = 97;
      let n = 72;
      const chartHost = el('div', {class: 'dsa-arr-panel'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row dsa-arr-readouts'});
      const alphaOut = Lab.readout({label: 'Load factor', value: '0.742', tone: 'active'});
      const linearOut = Lab.readout({label: 'Linear measured', value: '1.972', tone: 'candidate'});
      const doubleOut = Lab.readout({label: 'Double measured', value: '1.958', tone: 'extra'});
      const uniformOut = Lab.readout({label: 'Uniform bound', value: '1.827', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const chart = new Lab.LinePlot(chartHost, {height: 300});
      const slider = Lab.slider({
        label: 'Keys n (m = 97)', min: 8, max: 88, step: 1, value: n,
        onInput: function (value) { n = value; render(); }
      });

      const curve = {chain: [], uniform: [], linear: [], double: []};
      for (let k = 8; k <= 88; k += 4) {
        const alpha = k / M;
        curve.chain.push([alpha, H.chainSuccessful(alpha)]);
        curve.uniform.push([alpha, H.uniformSuccessful(alpha)]);
        curve.linear.push([alpha, H.probeExperiment('linear', M, k, 7).mean]);
        curve.double.push([alpha, H.probeExperiment('double', M, k, 7).mean]);
      }

      function render() {
        const alpha = n / M;
        const chain = H.chainSuccessful(alpha);
        const uniform = H.uniformSuccessful(alpha);
        const linear = H.probeExperiment('linear', M, n, 7).mean;
        const dbl = H.probeExperiment('double', M, n, 7).mean;
        alphaOut.set(alpha.toFixed(3));
        linearOut.set(linear.toFixed(3));
        doubleOut.set(dbl.toFixed(3));
        uniformOut.set(uniform.toFixed(3));
        chart.update({
          series: [
            {name: 'chaining 1 + \u03b1/2', points: curve.chain, role: 'success', dashed: true},
            {name: 'uniform 1/\u03b1 ln(1/(1\u2212\u03b1))', points: curve.uniform, role: 'active', dashed: true},
            {name: 'linear probing (measured)', points: curve.linear, role: 'candidate'},
            {name: 'double hashing (measured)', points: curve.double, role: 'extra', dashed: true}
          ],
          xLabel: 'load factor \u03b1 = n/m', yLabel: 'probes per successful search',
          xDomain: [0, 0.95], yDomain: [1, 4.5],
          vlines: [{x: alpha, label: '\u03b1 = ' + alpha.toFixed(3)}],
          legend: [
            {role: 'success', label: 'chaining 1 + \u03b1/2', glyph: '\u25b2'},
            {role: 'active', label: 'uniform hashing', glyph: '\u25a0'},
            {role: 'candidate', label: 'linear probing, seeded', glyph: '\u25cf'},
            {role: 'extra', label: 'double hashing, seeded', glyph: '\u25c6'}
          ]
        });
        status.textContent = 'n = ' + n + ', m = 97, \u03b1 = ' + alpha.toFixed(3) +
          ': chain ' + chain.toFixed(3) + ', uniform ' + uniform.toFixed(3) +
          ', linear ' + linear.toFixed(3) + ', double ' + dbl.toFixed(3) + ' probes.';
      }

      readouts.className = 'dsa-arr-row dsa-arr-readouts';
      readouts.append(alphaOut.root, uniformOut.root, linearOut.root, doubleOut.root);
      side.append(el('h4', {text: 'At the marker'}), readouts,
        el('p', {class: 'dsa-arr-note', text: 'Curves are analytical for chaining and uniform hashing; the other two points come from inserting seeded keys and searching for each one, m = 97.'}));
      host.append(
        el('div', {class: 'ui-controls'}, slider.root),
        el('div', {class: 'dsa-arr-stage'}, chartHost, side),
        status
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
