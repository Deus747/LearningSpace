/*!
 * Diagram: dsa/arrays-and-hashing/clustering
 * Occupancy strip and run-length profile for linear probing against double
 * hashing on the same seeded keys.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/clustering', {
    requires: ['core', 'ui', 'dsa-arrays-hash'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const H = Lab.dsa.hashing;
      const el = Lab.el;
      const M = 97;
      let mode = 'linear';
      let n = 75;
      const stripHost = el('div', {class: 'dsa-arr-panel dsa-arr-span'});
      const runsHost = el('div', {class: 'dsa-arr-panel dsa-arr-span'});
      const readouts = el('div', {class: 'dsa-arr-row dsa-arr-readouts'});
      const loadOut = Lab.readout({label: 'Load', value: '0.773', tone: 'active'});
      const runsOut = Lab.readout({label: 'Runs', value: '9', tone: 'extra'});
      const longestOut = Lab.readout({label: 'Longest run', value: '39', tone: 'candidate'});
      const meanOut = Lab.readout({label: 'Mean', value: '8.33', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const legendHost = el('div');

      const modeSeg = Lab.ui.seg({
        label: 'Probe policy', value: 'linear',
        items: [{value: 'linear', label: 'Linear probing'}, {value: 'double', label: 'Double hashing'}],
        onChange: function (value) { mode = value; show(); }
      });
      const slider = Lab.slider({
        label: 'Keys n (m = 97)', min: 20, max: 80, step: 1, value: n,
        onInput: function (value) { n = value; show(); }
      });

      function show() {
        const exp = H.clusterExperiment(mode, M, n, 3);
        loadOut.set((n / M).toFixed(3));
        runsOut.set(String(exp.runs.length));
        longestOut.set(String(exp.longest));
        meanOut.set(exp.mean.toFixed(2));

        stripHost.replaceChildren(el('h4', {text: 'Slots 0\u201396: ' + (mode === 'linear' ? 'linear probing' : 'double hashing')}));
        const scroll = el('div', {class: 'ui-scroll dsa-arr-scroll'});
        const strip = el('div', {class: 'dsa-arr-strip', role: 'img',
          'aria-label': exp.occupied.filter(Boolean).length + ' of 97 slots occupied; longest run ' + exp.longest});
        exp.occupied.forEach(function (bit, index) {
          const cell = el('span', {
            class: 'dsa-arr-slot dsa-arr-bit' + (bit ? ' role-active' : ' role-inactive'),
            title: 'slot ' + index + (bit ? ' occupied' : ' empty'),
            'aria-label': 'slot ' + index + (bit ? ' occupied' : ' empty')
          });
          strip.append(cell);
        });
        scroll.append(strip);
        stripHost.append(scroll, el('p', {class: 'dsa-arr-note', text: 'Slots run left to right; filled squares are occupied, hollow dots empty. The strip scrolls horizontally if the panel is narrow.'}));

        runsHost.replaceChildren(el('h4', {text: 'Longest runs'}));
        const top = exp.runs.slice().sort(function (a, b) { return b - a; }).slice(0, 7);
        top.forEach(function (length, i) {
          const width = exp.longest ? Math.max(2, Math.round(100 * length / exp.longest)) : 0;
          runsHost.append(el('div', {class: 'dsa-arr-bar'},
            el('span', {text: 'run ' + (i + 1)}),
            el('i', {style: 'width:' + width + '%'}),
            el('span', {text: String(length)})));
        });
        if (!top.length) runsHost.append(el('p', {class: 'dsa-arr-note', text: 'No occupied slots.'}));
        status.textContent = (mode === 'linear' ? 'Linear probing' : 'Double hashing') + ' with ' + n +
          ' keys: ' + exp.runs.length + ' runs, longest ' + exp.longest + ', mean ' + exp.mean.toFixed(2) +
          ' at load ' + (n / M).toFixed(3) + '.';
      }

      readouts.append(loadOut.root, runsOut.root, longestOut.root, meanOut.root);
      legendHost.append(Lab.legend([
        {role: 'active', label: 'occupied slot', glyph: '\u25a0'},
        {role: 'inactive', label: 'empty slot', glyph: '\u00b7'},
        {role: 'candidate', label: 'longest run (readout)', glyph: '\u2500'}
      ]));
      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Load presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'n = 25', on: {click: function () {
          n = 25; slider.setValue(25); show();
        }}}),
        el('button', {type: 'button', text: 'n = 75', on: {click: function () {
          n = 75; slider.setValue(75); show();
        }}})
      );
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root, slider.root, presets),
        legendHost,
        el('div', {class: 'dsa-arr-stage'}, stripHost, runsHost),
        readouts,
        status
      );
      show();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
