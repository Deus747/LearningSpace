/*!
 * Diagram: dsa/arrays-and-hashing/prefix-running-total
 * The prefix array drawn as a running-total polyline. A range query is the
 * vertical distance P[r] - P[l]; negative dips are visible as descents.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/prefix-running-total', {
    requires: ['core', 'ui', 'plots', 'dsa-arrays-prefix'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/prefix-figures'],
    mount: function (host) {
      const P = Lab.dsa.prefix;
      const el = Lab.el;
      const svg = Lab.svg;
      let values = [3, 1, 4, 1, 5, 9, 2, 6];
      let lo = 2, hi = 6;
      const chart = svg('svg', {class: 'prefix-fig-chart', viewBox: '0 0 620 250', role: 'img',
        'aria-label': 'Running total of the array with a range query drawn as a height difference'});
      const cells = el('div', {class: 'dsa-arr-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const pLo = Lab.readout({label: 'P[l]', value: '', tone: 'candidate'});
      const pHi = Lab.readout({label: 'P[r]', value: '', tone: 'success'});
      const diff = Lab.readout({label: 'P[r] - P[l]', value: '', tone: 'active'});
      const loSlider = Lab.slider({label: 'l', min: 0, max: 8, step: 1, value: lo,
        onInput: function (value) { lo = Math.min(value, hi); loSlider.setValue(lo, {silent: true}); render(); }});
      const hiSlider = Lab.slider({label: 'r', min: 0, max: 8, step: 1, value: hi,
        onInput: function (value) { hi = Math.max(value, lo); hiSlider.setValue(hi, {silent: true}); render(); }});

      function render() {
        const prefix = P.prefixSums(values);
        const n = values.length;
        const W = 620, H = 250, ml = 46, mr = 18, mt = 20, mb = 38;
        const all = prefix.slice();
        const yMin = Math.min(0, ...all), yMax = Math.max(0, ...all);
        const pad = Math.max(1, (yMax - yMin) * 0.12);
        const sx = function (i) { return ml + (i / n) * (W - ml - mr); };
        const sy = function (v) { return H - mb - ((v - (yMin - pad)) / ((yMax + pad) - (yMin - pad))) * (H - mt - mb); };
        Lab.clear(chart);
        const ticks = Lab.niceTicks(yMin - pad, yMax + pad, 4);
        ticks.forEach(function (tick) {
          chart.append(svg('line', {x1: ml, y1: sy(tick), x2: W - mr, y2: sy(tick), class: 'prefix-fig-gridline'}));
          chart.append(svg('text', {x: ml - 8, y: sy(tick) + 4, 'text-anchor': 'end', class: 'prefix-fig-axis', text: String(tick)}));
        });
        chart.append(svg('line', {x1: ml, y1: sy(0), x2: W - mr, y2: sy(0), class: 'prefix-fig-baseline'}));
        for (let i = 0; i <= n; i += 1) {
          chart.append(svg('text', {x: sx(i), y: H - mb + 18, 'text-anchor': 'middle', class: 'prefix-fig-axis', text: String(i)}));
        }
        // Query band and height difference.
        chart.append(svg('rect', {x: sx(lo), y: mt, width: Math.max(1, sx(hi) - sx(lo)), height: H - mt - mb,
          class: 'prefix-fig-band'}));
        const path = prefix.map(function (v, i) { return (i ? 'L' : 'M') + sx(i) + ' ' + sy(v); }).join(' ');
        chart.append(svg('path', {d: path, class: 'prefix-fig-prefix-line'}));
        prefix.forEach(function (v, i) {
          const onQuery = i === lo || i === hi;
          chart.append(svg('circle', {cx: sx(i), cy: sy(v), r: onQuery ? 5 : 3.2,
            class: 'prefix-fig-prefix-dot role-' + (i === lo ? 'candidate' : i === hi ? 'success' : 'default')}));
          if (onQuery) {
            chart.append(svg('line', {x1: sx(i), y1: sy(0), x2: sx(i), y2: sy(v), class: 'prefix-fig-drop role-' + (i === lo ? 'candidate' : 'success')}));
            chart.append(svg('text', {x: sx(i) + (i === lo ? -8 : 8), y: sy(v) - 9, 'text-anchor': i === lo ? 'end' : 'start',
              class: 'prefix-fig-point-label', text: 'P[' + i + '] = ' + v}));
          }
        });
        const bx = sx(hi) + 18;
        chart.append(svg('line', {x1: bx, y1: sy(prefix[hi]), x2: bx, y2: sy(prefix[lo]), class: 'prefix-fig-diff-line'}));
        chart.append(svg('text', {x: bx + 5, y: (sy(prefix[hi]) + sy(prefix[lo])) / 2 + 4, class: 'prefix-fig-diff-label',
          text: String(prefix[hi] - prefix[lo])}));
        cells.replaceChildren();
        values.forEach(function (value, i) {
          const inRange = i >= lo && i < hi;
          cells.append(el('div', {class: 'dsa-arr-cell role-' + (inRange ? 'active' : 'inactive')},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
        pLo.set(String(prefix[lo]));
        pHi.set(String(prefix[hi]));
        diff.set(String(prefix[hi] - prefix[lo]));
        status.textContent = 'P[' + hi + '] \u2212 P[' + lo + '] = ' + prefix[hi] + ' \u2212 ' + prefix[lo] +
          ' = ' + (prefix[hi] - prefix[lo]) + '; the shaded band is [' + lo + ', ' + hi + ') with ' + (hi - lo) + ' cells.';
      }

      function preset(arr, l, r) {
        values = arr.slice();
        lo = Math.min(l, values.length); hi = Math.min(Math.max(r, lo), values.length);
        loSlider.input.max = String(values.length); hiSlider.input.max = String(values.length);
        loSlider.setValue(lo, {silent: true}); hiSlider.setValue(hi, {silent: true});
        render();
      }

      host.append(
        el('div', {class: 'ui-controls'},
          loSlider.root, hiSlider.root,
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Running-total presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: 'Default, [2, 6)', on: {click: function () { preset([3, 1, 4, 1, 5, 9, 2, 6], 2, 6); }}}),
            el('button', {type: 'button', text: 'Negative dip', on: {click: function () { preset([5, -8, 3, -2, 4], 0, 3); }}}),
            el('button', {type: 'button', text: 'Empty range', on: {click: function () { preset([3, 1, 4, 1, 5, 9, 2, 6], 4, 4); }}})
          )),
        el('div', {class: 'dsa-arr-panel'}, chart, cells),
        el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, pLo.root, pHi.root, diff.root),
        status,
        Lab.legend([
          {role: 'candidate', label: 'P[l], subtracted', glyph: '\u25cf'},
          {role: 'success', label: 'P[r], leading', glyph: '\u25cf'},
          {role: 'active', label: 'array cells inside [l, r)', glyph: '\u25ac'},
          {role: 'inactive', label: 'array cells outside', glyph: '\u2205'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
