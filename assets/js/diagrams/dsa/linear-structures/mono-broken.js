/*!
 * Diagram: dsa/linear-structures/mono-broken
 * Failure demonstration: `<=` in the next-greater pop condition answers
 * greater-or-equal, not strictly greater; the two answer rows diverge.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/mono-broken', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-linear-monotonic'],
    styles: ['dsa/linear-structures/linear', 'dsa/linear-structures/mono'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const M = Lab.dsa.monotonic;
      const el = Lab.el;
      let values = [2, 2, 3];
      let frames = M.nextGreaterVariantTrace(values, false);
      const cells = el('div', {class: 'dsa-lin-row'});
      const stackRow = el('div', {class: 'dsa-lin-row'});
      const goodRow = el('div', {class: 'dsa-lin-row'});
      const badRow = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const iOut = Lab.readout({label: 'Index i', value: '0', tone: 'active'});
      const popOut = Lab.readout({label: 'Pops', value: '0', tone: 'candidate'});
      const diffOut = Lab.readout({label: 'Divergent answers', value: '0', tone: 'error'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '20',
        'aria-label': 'Array values, at most 10 integers', on: {change: function () { rebuild(); }}
      });

      function render(frame) {
        const correct = M.nextGreater(values);
        cells.replaceChildren();
        values.forEach(function (value, i) {
          let role = 'default';
          if (i === frame.i) role = 'active';
          else if (frame.action === 'pop' && i === frame.poppedAt) role = 'error';
          else if (i > frame.i) role = 'inactive';
          cells.append(el('div', {class: 'dsa-lin-node role-' + role},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
        stackRow.replaceChildren();
        if (!frame.stack.length) stackRow.append(el('span', {class: 'dsa-lin-note', text: 'stack empty'}));
        frame.stack.forEach(function (index) {
          stackRow.append(el('div', {class: 'dsa-lin-item role-extra'}, '#' + index + ' (' + values[index] + ')'));
        });
        let diverged = 0;
        goodRow.replaceChildren();
        badRow.replaceChildren();
        correct.forEach(function (answer, i) {
          goodRow.append(el('div', {class: 'dsa-lin-slot role-' + (answer === -1 ? 'inactive' : 'success')},
            el('small', {text: 'a[' + i + ']'}), answer === -1 ? '\u2013' : String(answer)));
          const wrong = frame.answers[i] !== -1 && frame.answers[i] !== answer;
          if (wrong) diverged += 1;
          badRow.append(el('div', {class: 'dsa-lin-slot role-' + (wrong ? 'error' : frame.answers[i] === -1 ? 'inactive' : 'success')},
            el('small', {text: 'a[' + i + ']'}), frame.answers[i] === -1 ? '\u2013' : String(frame.answers[i])));
        });
        iOut.set(String(Math.min(frame.i, values.length - 1)));
        popOut.set(String(frame.pops));
        diffOut.set(String(diverged));
        formula.textContent = frame.action === 'pop' && frame.poppedAt === 0 && values[0] === values[1]
          ? 'a[1] = ' + values[1] + ' equal to a[0] = ' + values[0] + ' pops index 0 under <=, but equality is not "greater"; the strict comparison leaves it on the stack.'
          : 'Under <=, an equal value resolves its predecessor with the same value; under <, equals stay unresolved.';
      }

      function rebuild() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 10});
        if (!parsed.ok) { formula.textContent = parsed.error; return; }
        values = parsed.values;
        frames = M.nextGreaterVariantTrace(values, false);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Comparison presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '2,2,3', on: {click: function () { input.value = '2, 2, 3'; rebuild(); }}}),
        el('button', {type: 'button', text: '1,1', on: {click: function () { input.value = '1, 1'; rebuild(); }}}),
        el('button', {type: 'button', text: 'distinct', on: {click: function () { input.value = '2, 1, 5, 3'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Array ', input), presets),
        el('div', {class: 'mono-panel'},
          el('h4', {text: 'Array and stack under the broken <= rule'}), cells,
          el('h4', {text: 'Stack'}), stackRow,
          el('h4', {text: 'Correct (strict <) answers'}), goodRow,
          el('h4', {text: 'Broken (<=) answers, divergent cells in red'}), badRow,
          el('div', {class: 'mono-readouts'}, iOut.root, popOut.root, diffOut.root), formula),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'current index i', glyph: '\u25cf'},
          {role: 'error', label: 'popped by an equal value / wrong answer', glyph: '\u2717'},
          {role: 'extra', label: 'stack entry', glyph: '\u25a0'},
          {role: 'success', label: 'correct answer', glyph: '\u2713'},
          {role: 'inactive', label: 'no greater value', glyph: '\u2013'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 700,
        labels: {prev: 'Previous step', next: 'Next step', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
