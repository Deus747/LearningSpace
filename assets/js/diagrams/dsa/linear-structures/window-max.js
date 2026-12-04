/*!
 * Diagram: dsa/linear-structures/window-max
 * Sliding-window maximum with a monotonic deque: expire indices from the
 * front, pop smaller values from the back, and read the maximum at the front.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/window-max', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-linear-monotonic'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const M = Lab.dsa.monotonic;
      const el = Lab.el;
      let values = [1, 3, -1, -3, 5, 3, 6, 7];
      let k = 3;
      let frames = M.windowMaxTrace(values, k);
      const cells = el('div', {class: 'dsa-lin-row'});
      const dequeRow = el('div', {class: 'dsa-lin-row'});
      const results = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const maxOut = Lab.readout({label: 'Window max', value: '\u2013', tone: 'success'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '24',
        'aria-label': 'Array values, at most 12 integers', on: {change: function () { rebuild(); }}
      });
      const kInput = el('input', {
        type: 'number', min: '1', max: '12', step: '1', value: String(k),
        'aria-label': 'Window width k', on: {input: function () { rebuild(); }}
      });

      function rebuild() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 12});
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        const width = Number(kInput.value);
        if (!Number.isInteger(width) || width < 1 || width > parsed.values.length) {
          status.textContent = 'k must be an integer in [1, ' + parsed.values.length + '].';
          return;
        }
        values = parsed.values;
        k = width;
        frames = M.windowMaxTrace(values, k);
        stepper.setFrames(frames);
        status.textContent = 'Window maxima for k = ' + k + ': ' + JSON.stringify(M.windowMax(values, k)) + '.';
      }

      function render(frame) {
        cells.replaceChildren();
        values.forEach(function (value, i) {
          let role = 'default';
          if (i >= frame.window[0] && i < frame.window[1]) role = 'active';
          if (i < frame.window[0]) role = 'inactive';
          if (i > frame.i) role = 'inactive';
          if (frame.deque.length && i === frame.deque[0]) role = 'success';
          cells.append(el('div', {class: 'dsa-lin-node role-' + role},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
        dequeRow.replaceChildren();
        if (!frame.deque.length) dequeRow.append(el('span', {class: 'dsa-lin-note', text: 'deque empty'}));
        frame.deque.forEach(function (index) {
          dequeRow.append(el('div', {class: 'dsa-lin-item role-extra'}, '#' + index + ' (' + values[index] + ')'));
        });
        results.replaceChildren();
        frame.result.forEach(function (value) {
          results.append(el('div', {class: 'dsa-lin-slot role-success'}, String(value)));
        });
        maxOut.set(frame.deque.length ? String(values[frame.deque[0]]) : '\u2013');
        formula.textContent = 'Window [' + frame.window[0] + ', ' + frame.window[1] + '); deque indices ' +
          JSON.stringify(frame.deque) + ' with decreasing values.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Window presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'k = 3', on: {click: function () { input.value = '1, 3, -1, -3, 5, 3, 6, 7'; kInput.value = '3'; rebuild(); }}}),
        el('button', {type: 'button', text: 'k = 2', on: {click: function () { input.value = '4, 2, 12, 3, 8'; kInput.value = '2'; rebuild(); }}}),
        el('button', {type: 'button', text: 'k = 1', on: {click: function () { input.value = '3, 1, 4, 1, 5'; kInput.value = '1'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Array ', input),
          el('label', {class: 'ui-check'}, 'k ', kInput), presets),
        el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Array and window'}), cells,
          el('h4', {text: 'Deque (indices)'}), dequeRow,
          el('h4', {text: 'Maxima emitted'}), results,
          el('div', {class: 'dsa-lin-row'}, maxOut.root), formula),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'inside the window', glyph: '\u25ac'},
          {role: 'success', label: 'deque front = window maximum', glyph: '\u2605'},
          {role: 'extra', label: 'deque entry', glyph: '\u25a0'},
          {role: 'inactive', label: 'expired or unscanned', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 650,
        labels: {prev: 'Previous index', next: 'Next index', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
