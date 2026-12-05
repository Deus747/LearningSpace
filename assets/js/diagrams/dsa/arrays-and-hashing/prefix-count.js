/*!
 * Diagram: dsa/arrays-and-hashing/prefix-count
 * Counting subarrays of sum k with a prefix map. Each frame adds one prefix,
 * looks up P - k in the map and accumulates the number of earlier matches.
 * The seed toggle removes P[0] and shows the undercount it causes.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/prefix-count', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-prefix'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/prefix-figures'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const P = Lab.dsa.prefix;
      const el = Lab.el;
      let values = [1, 2, 3, -3, 1, 1, 1];
      let k = 3, seedEmpty = true;
      let frames = [];
      const arrayCells = el('div', {class: 'dsa-arr-cells'});
      const prefixCells = el('div', {class: 'dsa-arr-cells prefix-fig-prefix-cells'});
      const mapHost = el('div', {class: 'prefix-fig-map'});
      const pairHost = el('div', {class: 'prefix-fig-pairs'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const runOut = Lab.readout({label: 'P[j+1]', value: '', tone: 'active'});
      const needOut = Lab.readout({label: 'P - k', value: '', tone: 'candidate'});
      const hitOut = Lab.readout({label: 'Earlier matches', value: '', tone: 'extra'});
      const totalOut = Lab.readout({label: 'Subarrays counted', value: '', tone: 'success'});
      let stepper = null;

      const arrayInput = el('input', {type: 'text', value: values.join(', '), size: '24',
        'aria-label': 'Array values, at most 12 integers', on: {change: function () { rebuild(); }}});
      const kInput = el('input', {type: 'number', value: String(k), min: '-20', max: '20', step: 1,
        'aria-label': 'Target sum k', on: {input: function () { rebuild(); }}});
      const seedBox = el('input', {type: 'checkbox', checked: true,
        on: {change: function (event) { seedEmpty = event.target.checked; rebuild(); }}});

      function pairLabel(pair) {
        return '[' + (pair[0] + 1) + ', ' + (pair[1] + 1) + ')';
      }

      function drawPairs(frame) {
        const result = P.countSubarraysSumK(values, k);
        const pairs = result.pairs.filter(function (pair) { return seedEmpty || pair[0] !== -1; });
        pairHost.replaceChildren();
        pairs.forEach(function (pair) {
          const ends = frame && frame.j >= 0 && pair[1] === frame.j;
          pairHost.append(el('span', {class: 'prefix-fig-pair role-' + (ends ? 'success' : 'default')},
            el('b', {text: pairLabel(pair)})));
        });
        pairHost.append(el('span', {class: 'prefix-fig-pair-note', text: seedEmpty
          ? result.count + ' subarrays; seed P\u2080 = 0'
          : pairs.length + ' subarrays; P\u2080 omitted (was ' + result.count + ')'}));
      }

      function render(frame) {
        arrayCells.replaceChildren();
        values.forEach(function (value, i) {
          const role = frame.j === i ? 'active' : frame.j >= 0 && i < frame.j ? 'inactive' : 'default';
          arrayCells.append(el('div', {class: 'dsa-arr-cell role-' + role},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
        const prefix = P.prefixSums(values);
        prefixCells.replaceChildren();
        for (let i = 0; i <= Math.min(frame.prefixIndex, values.length); i += 1) {
          prefixCells.append(el('div', {class: 'dsa-arr-cell role-' + (i === frame.prefixIndex ? 'success' : 'default')},
            el('b', {text: String(prefix[i])}), el('small', {text: 'P' + i})));
        }
        mapHost.replaceChildren();
        if (frame.map.length === 0) {
          mapHost.append(el('span', {class: 'prefix-fig-empty-map', text: 'map is empty; no earlier prefix'}));
        }
        frame.map.forEach(function (entry) {
          const role = entry[0] === frame.need ? 'candidate' : entry[0] === frame.running ? 'success' : 'extra';
          mapHost.append(el('span', {class: 'prefix-fig-map-chip role-' + role},
            el('b', {text: String(entry[0])}), el('small', {text: '\u00d7' + entry[1]})));
        });
        runOut.set(String(frame.running));
        needOut.set(String(frame.need));
        hitOut.set(String(frame.hits));
        totalOut.set(String(frame.total));
        formula.textContent = 'P[' + frame.prefixIndex + '] = ' + frame.running + '; P \u2212 k = ' + frame.need +
          '; map[' + frame.need + '] = ' + frame.hits + '; total = ' + frame.total;
        drawPairs(frame);
      }

      function rebuild() {
        const parsed = A.parseIntList(arrayInput.value, {min: -30, max: 30, maxLen: 12});
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        const target = Number(kInput.value);
        if (!Number.isInteger(target) || Math.abs(target) > 60) { status.textContent = 'k must be an integer in [-60, 60].'; return; }
        values = parsed.values;
        k = target;
        frames = P.countFrames(values, k, {seedEmpty: seedEmpty});
        stepper.setFrames(frames);
        status.textContent = 'Counting subarrays of ' + JSON.stringify(values) + ' with sum ' + k +
          (seedEmpty ? '; the map starts at {0: 1}.' : '; P[0] is omitted, so starts at index 0 are lost.');
        render(frames[0]);
      }

      function preset(arr, target, seed) {
        values = arr.slice(); k = target; seedEmpty = seed;
        arrayInput.value = arr.join(', '); kInput.value = String(target); seedBox.checked = seed;
        frames = P.countFrames(values, k, {seedEmpty: seedEmpty});
        stepper.setFrames(frames);
        render(frames[0]);
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls prefix-fig-controls'},
          el('label', {class: 'ui-check'}, 'Array ', arrayInput),
          el('label', {class: 'ui-check'}, 'k ', kInput),
          el('label', {class: 'ui-check'}, seedBox, ' seed P\u2080 = 0'),
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Counting presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: 'Worked example', on: {click: function () { preset([1, 2, 3, -3, 1, 1, 1], 3, true); }}}),
            el('button', {type: 'button', text: 'Missing P\u2080', on: {click: function () { preset([1, 2, 3, -3, 1, 1, 1], 3, false); }}}),
            el('button', {type: 'button', text: 'Zero target', on: {click: function () { preset([0, 0, 0], 0, true); }}})
          )),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Array and prefix built so far'}), arrayCells, prefixCells),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Prefix map: value \u00d7 count'}), mapHost,
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, runOut.root, needOut.root, hitOut.root, totalOut.root),
            formula)),
        el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Subarrays counted'}), pairHost),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current array element', glyph: '\u25b8'},
          {role: 'success', label: 'current prefix P[j+1] / ended here', glyph: '\u2713'},
          {role: 'candidate', label: 'map key P[j+1] - k', glyph: '\u25c6'},
          {role: 'extra', label: 'other stored prefixes', glyph: '\u00b7'},
          {role: 'inactive', label: 'already scanned', glyph: '\u2205'}
        ])
      );
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 700,
        labels: {prev: 'Previous prefix', next: 'Next prefix', reset: 'Before the scan'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
