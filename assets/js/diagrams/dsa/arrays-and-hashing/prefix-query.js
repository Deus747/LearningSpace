/*!
 * Diagram: dsa/arrays-and-hashing/prefix-query
 * Build P incrementally, then query a half-open range: the highlighted P[r]
 * minus P[l] equals the sum of the highlighted array cells.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/prefix-query', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-prefix'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const P = Lab.dsa.prefix;
      const el = Lab.el;
      let values = [3, 1, 4, 1, 5, 9, 2, 6];
      let lo = 2, hi = 6;
      let frames = P.prefixFrames(values);
      let lastFrame = frames[0];
      const arrayCells = el('div', {class: 'dsa-arr-cells'});
      const prefixCells = el('div', {class: 'dsa-arr-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const answer = Lab.readout({label: 'P[r] - P[l]', value: '', tone: 'success'});
      const brute = Lab.readout({label: 'Direct sum', value: '', tone: 'candidate'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '26',
        'aria-label': 'Array values, at most 12 integers',
        on: {change: function () { rebuildArray(); }}
      });
      const loSlider = Lab.slider({
        label: 'l', min: 0, max: values.length, step: 1, value: lo,
        onInput: function (value) { lo = Math.min(value, hi); loSlider.setValue(lo, {silent: true}); draw(lastFrame); }
      });
      const hiSlider = Lab.slider({
        label: 'r', min: 0, max: values.length, step: 1, value: hi,
        onInput: function (value) { hi = Math.max(value, lo); hiSlider.setValue(hi, {silent: true}); draw(lastFrame); }
      });

      function drawArray() {
        arrayCells.replaceChildren();
        values.forEach(function (value, i) {
          arrayCells.append(el('div', {class: 'dsa-arr-cell'}, el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
      }

      function draw(frame) {
        lastFrame = frame;
        const full = P.prefixSums(values);
        drawArray();
        arrayCells.querySelectorAll('.dsa-arr-cell').forEach(function (node, i) {
          node.className = 'dsa-arr-cell role-' + (i >= lo && i < hi ? 'active' : 'inactive');
          node.setAttribute('aria-label', 'a[' + i + '] = ' + values[i] + (i >= lo && i < hi ? ', inside the query range' : ', outside'));
        });
        prefixCells.replaceChildren();
        for (let i = 0; i <= values.length; i += 1) {
          const built = i < frame.P.length;
          const role = !built ? 'inactive' : i === lo ? 'candidate' : i === hi ? 'success' : 'default';
          prefixCells.append(el('div', {class: 'dsa-arr-cell role-' + role},
            el('b', {text: built ? String(frame.P[i]) : '?'}), el('small', {text: 'P[' + i + ']'})));
        }
        if (full.length === values.length + 1) {
          const sum = full[hi] - full[lo];
          answer.set(String(sum));
          let direct = 0;
          for (let i = lo; i < hi; i += 1) direct += values[i];
          brute.set(String(direct));
          formula.textContent = 'sum a[' + lo + ':' + hi + '] = P[' + hi + '] - P[' + lo + '] = ' + full[hi] + ' - ' + full[lo] + ' = ' + sum;
          status.textContent = 'Range [' + lo + ', ' + hi + ') sums to ' + sum + '; the direct sum is ' + direct + '.';
        }
      }

      function rebuildArray() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 12});
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        values = parsed.values;
        lo = Math.min(lo, values.length);
        hi = Math.min(Math.max(hi, lo), values.length);
        loSlider.input.max = String(values.length);
        hiSlider.input.max = String(values.length);
        loSlider.setValue(lo, {silent: true});
        hiSlider.setValue(hi, {silent: true});
        frames = P.prefixFrames(values);
        stepper.setFrames(frames);
        status.textContent = 'Build the prefix table for ' + JSON.stringify(values) + '; P has ' + (values.length + 1) + ' entries.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Prefix-sum presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Default, [2, 6)', on: {click: function () {
          input.value = '3, 1, 4, 1, 5, 9, 2, 6'; lo = 2; hi = 6; rebuildArray();
        }}}),
        el('button', {type: 'button', text: 'Negatives', on: {click: function () {
          input.value = '5, -2, 3, -4, 1'; lo = 1; hi = 4; rebuildArray();
        }}}),
        el('button', {type: 'button', text: 'Full range', on: {click: function () {
          input.value = '2, 2, 2, 2'; lo = 0; hi = 4; rebuildArray();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'Array ', input), loSlider.root, hiSlider.root, presets),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Array a'}), arrayCells,
            el('h4', {text: 'Prefix sums P'}), prefixCells),
          el('div', {class: 'dsa-arr-panel'}, el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, answer.root, brute.root), formula)),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'inside [l, r)', glyph: '\u25ac'},
          {role: 'candidate', label: 'P[l], the subtracted prefix', glyph: '\u2212'},
          {role: 'success', label: 'P[r], the leading prefix', glyph: '\u2713'},
          {role: 'inactive', label: 'outside or not built yet', glyph: '\u2205'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames,
        autoplayMs: 500,
        labels: {prev: 'Previous prefix', next: 'Next prefix', reset: 'P[0]'},
        render: draw,
        explain: function (frame) { return frame.message; }
      });
      draw(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
