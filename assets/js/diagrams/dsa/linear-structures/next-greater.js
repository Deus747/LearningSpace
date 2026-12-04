/*!
 * Diagram: dsa/linear-structures/next-greater
 * Next greater element with a decreasing stack: each new value pops every
 * smaller top and writes its answer, so each index enters and leaves once.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/next-greater', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-linear-monotonic'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const M = Lab.dsa.monotonic;
      const el = Lab.el;
      let values = [2, 1, 5, 6, 2, 3];
      let frames = M.nextGreaterTrace(values);
      const cells = el('div', {class: 'dsa-lin-row'});
      const stackRow = el('div', {class: 'dsa-lin-row'});
      const answersRow = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const popsOut = Lab.readout({label: 'Pops', value: '0', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '26',
        'aria-label': 'Array values, at most 12 integers', on: {change: function () { rebuild(); }}
      });

      function rebuild() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 12});
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        values = parsed.values;
        frames = M.nextGreaterTrace(values);
        stepper.setFrames(frames);
        status.textContent = 'Next strictly greater element for ' + JSON.stringify(values) + ': ' + JSON.stringify(M.nextGreater(values)) + '.';
      }

      function render(frame) {
        cells.replaceChildren();
        values.forEach(function (value, i) {
          let role = 'default';
          if (i === frame.i) role = 'active';
          else if (frame.action === 'pop' && i === frame.poppedAt) role = 'candidate';
          else if (i > frame.i) role = 'inactive';
          cells.append(el('div', {class: 'dsa-lin-node role-' + role},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
        stackRow.replaceChildren();
        if (frame.stack.length === 0) stackRow.append(el('span', {class: 'dsa-lin-note', text: 'stack empty'}));
        frame.stack.forEach(function (index) {
          stackRow.append(el('div', {class: 'dsa-lin-item role-extra'}, '#' + index + ' (' + values[index] + ')'));
        });
        answersRow.replaceChildren();
        frame.answers.forEach(function (answer, i) {
          answersRow.append(el('div', {class: 'dsa-lin-slot role-' + (answer === -1 ? 'inactive' : 'success')},
            el('small', {text: 'a[' + i + ']'}), answer === -1 ? '\u2013' : String(answer)));
        });
        popsOut.set(String(frame.pops));
        formula.textContent = 'Stack values (bottom to top): ' + frame.stack.map((i) => values[i]).join(', ') +
          '; non-increasing, so a value larger than the top resolves that index.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Next-greater presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Mixed', on: {click: function () { input.value = '2, 1, 5, 6, 2, 3'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Increasing', on: {click: function () { input.value = '1, 2, 3, 4, 5'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Decreasing', on: {click: function () { input.value = '5, 4, 3, 2, 1'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Array ', input), presets),
        el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Array'}), cells,
          el('h4', {text: 'Monotonic stack (indices)'}), stackRow,
          el('h4', {text: 'Answers'}), answersRow,
          el('div', {class: 'dsa-lin-row'}, popsOut.root), formula),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current index i', glyph: '\u25cf'},
          {role: 'candidate', label: 'index popped by a[i]', glyph: '\u2191'},
          {role: 'extra', label: 'stack entry', glyph: '\u25a0'},
          {role: 'success', label: 'answer assigned', glyph: '\u2713'},
          {role: 'inactive', label: 'unresolved or not scanned', glyph: '\u2013'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 650,
        labels: {prev: 'Previous element', next: 'Next element', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
