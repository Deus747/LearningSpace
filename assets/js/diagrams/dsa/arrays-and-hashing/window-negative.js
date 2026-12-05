/*!
 * Diagram: dsa/arrays-and-hashing/window-negative
 * A sum window with a negative value: the greedy shrink rule stops being safe.
 * The current window, its sum, the greedy answer and the brute-force answer
 * are shown together, with every window enumerated below.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/window-negative', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-window'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/window-figures'],
    mount: function (host) {
      const W = Lab.dsa.window;
      const el = Lab.el;
      let values = [2, -3, 2], k = 1;
      let run = W.negativeWindowTrace(values, k);
      let frames = run.frames;
      const cells = el('div', {class: 'dsa-arr-cells'});
      const windowsHost = el('div', {class: 'window-fig-windows'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const sumOut = Lab.readout({label: 'Window sum', value: '', tone: 'active'});
      const greedyOut = Lab.readout({label: 'Greedy length', value: '', tone: 'candidate'});
      const bruteOut = Lab.readout({label: 'Brute-force length', value: '', tone: 'success'});
      let stepper = null;

      const kInput = el('input', {type: 'number', value: String(k), min: '-9', max: '9', step: 1,
        'aria-label': 'Window sum bound k', on: {input: function () { rebuild(); }}});

      function inRange(i, range) { return range && i >= range[0] && i < range[1]; }

      function render(frame) {
        cells.replaceChildren();
        values.forEach(function (value, i) {
          const current = inRange(i, [frame.l, frame.r]);
          const best = inRange(i, run.brute.bestRange);
          const greedy = inRange(i, frame.bestRange);
          let cls = 'dsa-arr-cell role-' + (current ? 'active' : 'default');
          if (best) cls += ' window-fig-best';
          if (greedy) cls += ' window-fig-greedy';
          cells.append(el('div', {class: cls},
            el('b', {text: String(value)}),
            el('small', {text: current ? 'in window' : String(i)})));
        });
        sumOut.set(String(frame.sum));
        greedyOut.set(String(frame.best));
        bruteOut.set(String(run.brute.best));
        formula.textContent = 'window [' + frame.l + ', ' + frame.r + ') sums to ' + frame.sum +
          ' (bound ' + k + '); greedy best ' + run.greedy.best + ', brute-force best ' + run.brute.best;
        windowsHost.replaceChildren();
        run.brute.windows.forEach(function (w) {
          const isBest = run.brute.bestRange && w.l === run.brute.bestRange[0] && w.r === run.brute.bestRange[1];
          windowsHost.append(el('span', {class: 'window-fig-window role-' + (isBest ? 'success' : w.ok ? 'active' : 'inactive')},
            el('b', {text: '[' + w.l + ', ' + w.r + ')'}), el('small', {text: 'sum ' + w.sum + (isBest ? ' \u2713' : '')})));
        });
      }

      function rebuild() {
        const bound = Number(kInput.value);
        if (!Number.isInteger(bound) || Math.abs(bound) > 9) { status.textContent = 'k must be an integer in [-9, 9].'; return; }
        k = bound;
        run = W.negativeWindowTrace(values, k);
        frames = run.frames;
        stepper.setFrames(frames);
        status.textContent = 'k = ' + k + ': greedy reports ' + run.greedy.best + ', brute force reports ' + run.brute.best +
          (run.greedy.best === run.brute.best ? '.' : '; the negative entry breaks the shrink rule.');
        render(frames[0]);
      }

      function preset(arr, bound) {
        values = arr.slice(); k = bound; kInput.value = String(bound);
        run = W.negativeWindowTrace(values, k); frames = run.frames;
        stepper.setFrames(frames);
        render(frames[0]);
        status.textContent = 'Preset ' + JSON.stringify(values) + ' with k = ' + k + '.';
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls window-fig-controls'},
          el('label', {class: 'ui-check'}, 'k ', kInput),
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Negative-window presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: 'Negative (fails)', on: {click: function () { preset([2, -3, 2], 1); }}}),
            el('button', {type: 'button', text: 'All positive', on: {click: function () { preset([2, 1, 1], 4); }}}),
            el('button', {type: 'button', text: 'Two negatives', on: {click: function () { preset([4, -5, 3, -1], 2); }}})
          )),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Array and current window'}), cells,
            el('p', {class: 'dsa-arr-legend-note', text: 'Solid blue: current window. Green outline: brute-force best. Dashed amber: greedy best.'})),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Answers'}), formula,
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, sumOut.root, greedyOut.root, bruteOut.root),
            stepHost)),
        el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Every window and its sum'}), windowsHost),
        status,
        Lab.legend([
          {role: 'active', label: 'current window / valid window', glyph: '\u25ac'},
          {role: 'candidate', label: 'greedy best', glyph: '\u2508'},
          {role: 'success', label: 'brute-force best', glyph: '\u2713'},
          {role: 'inactive', label: 'sum above k', glyph: '\u2205'}
        ])
      );
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 650,
        labels: {prev: 'Previous window step', next: 'Next window step', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
