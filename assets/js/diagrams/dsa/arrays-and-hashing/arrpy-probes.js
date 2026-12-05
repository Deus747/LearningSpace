/*!
 * Diagram: dsa/arrays-and-hashing/arrpy-probes
 * Probe-count histogram for the page's open-addressing model: keys hash to
 * key mod capacity, linear probing, doubling at load 2/3. Every successful
 * lookup after the seeded inserts contributes one bar.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/arrpy-probes', {
    requires: ['core', 'ui', 'plots', 'dsa-arrays-python-lab'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/arrpy-figures'],
    mount: function (host) {
      const L = Lab.dsa.arraysLab;
      const el = Lab.el;
      let seed = 5, inserts = 24;
      const chartHost = el('div', {class: 'dsa-arr-panel'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const meanOut = Lab.readout({label: 'Mean probes', value: '', tone: 'active'});
      const maxOut = Lab.readout({label: 'Max probes', value: '', tone: 'candidate'});
      const loadOut = Lab.readout({label: 'Load factor', value: '', tone: 'extra'});
      const expectedOut = Lab.readout({label: 'Uniform-hashing reference', value: '', tone: 'inactive'});
      const chart = new Lab.BarChart(chartHost, {height: 280});
      const seedSeg = Lab.ui.seg({
        label: 'Seed', value: 5,
        items: [{value: 1, label: '1'}, {value: 2, label: '2'}, {value: 3, label: '3'}, {value: 4, label: '4'}, {value: 5, label: '5'}],
        onChange: function (value) { seed = Number(value); render(); }
      });
      const slider = Lab.slider({label: 'Inserts', min: 12, max: 32, step: 1, value: inserts,
        onInput: function (value) { inserts = value; render(); }});

      function render() {
        const h = L.probeHistogram(seed, inserts, {capacity: 8, maxLoad: 2 / 3, keyRange: 40});
        const maxProbe = h.max;
        const categories = [];
        const values = [];
        for (let p = 1; p <= maxProbe; p += 1) {
          categories.push(String(p));
          const bin = h.bins.find(function (b) { return b.probes === p; });
          values.push(bin ? bin.count : 0);
        }
        meanOut.set(h.mean.toFixed(2));
        maxOut.set(String(h.max));
        loadOut.set(h.load.toFixed(3));
        expectedOut.set(h.expectedUniform.toFixed(2));
        chart.update({
          categories: categories,
          values: values,
          tones: values.map(function (_, i) { return i === values.length - 1 && values[i] > 0 ? 'candidate' : 'active'; }),
          valueDigits: 0,
          yMin: 0,
          yMax: Math.max.apply(null, values) + 1,
          caption: 'probes per successful lookup (' + h.size + ' keys in ' + h.capacity + ' slots)',
          legend: []
        });
        status.textContent = 'Seed ' + seed + ', ' + inserts + ' inserts: ' + h.size + ' live keys in ' + h.capacity +
          ' slots (load ' + h.load.toFixed(3) + '), mean ' + h.mean.toFixed(2) + ' probes, maximum ' + h.max +
          '; the uniform-hashing reference is ' + h.expectedUniform.toFixed(2) + '.';
      }

      side.append(el('h4', {text: 'Measured probes'}),
        el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, meanOut.root, maxOut.root, loadOut.root, expectedOut.root),
        el('p', {class: 'dsa-arr-note', text: 'Each bar counts successful lookups that needed exactly that many slot inspections. The model hash is key mod capacity, with linear probing and doubling at load 2/3; the reference is the uniform-hashing successful-search estimate (1/\u03b1) ln(1/(1-\u03b1)), not a guarantee for this hash.'}));
      host.append(
        el('div', {class: 'ui-controls'}, seedSeg.root, slider.root),
        el('div', {class: 'dsa-arr-stage'}, chartHost, side),
        status,
        Lab.legend([
          {role: 'active', label: 'lookups needing this many probes', glyph: '\u25ac'},
          {role: 'candidate', label: 'longest observed probe chain', glyph: '\u25b2'},
          {role: 'success', label: 'single-probe majority', glyph: '\u2713'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
