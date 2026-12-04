/*!
 * Diagram: dsa/arrays-and-hashing/rotate-reversal
 * Rotate an array right by k by reversing all, the first k and the last n-k
 * positions; step through every swap with the block and the two pointers.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/rotate-reversal', {
    requires: ['core', 'ui', 'dsa-arrays'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const el = Lab.el;
      let values = [1, 2, 3, 4, 5, 6, 7];
      let k = 3;
      let frames = A.rotateReversalTrace(values, k);
      const stage = el('div', {class: 'dsa-arr-panel'});
      const cells = el('div', {class: 'dsa-arr-cells'});
      const readout = el('div', {class: 'dsa-arr-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const swaps = Lab.readout({label: 'Swaps', value: '0', tone: 'candidate'});
      const moves = Lab.readout({label: 'Moves', value: '0', tone: 'active'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '24',
        'aria-label': 'Comma-separated integers, at most 12',
        on: {change: function () { applyInput(); }}
      });
      const kInput = el('input', {
        type: 'number', min: '0', max: '12', step: '1', value: String(k),
        'aria-label': 'Rotation amount k',
        on: {input: function () { applyInput(); }}
      });

      function applyInput() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 12});
        const kk = Number(kInput.value);
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        if (!Number.isInteger(kk) || kk < 0 || kk > 12) {
          status.textContent = 'k must be an integer between 0 and 12.';
          return;
        }
        values = parsed.values; k = kk;
        frames = A.rotateReversalTrace(values, k);
        drawCells();
        stepper.setFrames(frames);
        status.textContent = 'Rotate ' + JSON.stringify(values) + ' right by ' + (values.length ? k % values.length : 0) +
          '; ' + frames[frames.length - 1].swaps + ' swaps.';
      }

      function drawCells() {
        cells.replaceChildren();
        values.forEach(function (value, i) {
          cells.append(el('div', {class: 'dsa-arr-cell', dataset: {i: String(i)}},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
      }

      function render(frame) {
        const nodes = cells.querySelectorAll('.dsa-arr-cell');
        nodes.forEach(function (node, i) {
          let role = 'inactive';
          if (frame.phase === 'done') role = 'success';
          else if (frame.action === 'swap' && (i === frame.i || i === frame.j)) role = 'candidate';
          else if (i >= frame.lo && i < frame.hi) role = 'active';
          node.className = 'dsa-arr-cell role-' + role;
          node.setAttribute('aria-label', 'Index ' + i + ', value ' + frame.values[i] + ', ' + role);
        });
        swaps.set(String(frame.swaps));
        moves.set(String(frame.moves));
        formula.textContent = frame.action === 'swap'
          ? 'swap a[' + frame.i + '] and a[' + frame.j + ']'
          : 'reverse [' + frame.lo + ', ' + frame.hi + ')';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Rotation presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '7 values, k = 3', on: {click: function () {
          input.value = '1, 2, 3, 4, 5, 6, 7'; kInput.value = '3'; applyInput();
        }}}),
        el('button', {type: 'button', text: '5 values, k = 2', on: {click: function () {
          input.value = '9, 8, 7, 6, 5'; kInput.value = '2'; applyInput();
        }}}),
        el('button', {type: 'button', text: 'k = 0', on: {click: function () {
          input.value = '4, 1, 3, 2'; kInput.value = '0'; applyInput();
        }}})
      );

      const stepHost = el('div');
      stage.append(el('h4', {text: 'Array'}), cells, readout);
      readout.append(swaps.root, moves.root);
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'Array ', input),
          el('label', {class: 'ui-check'}, 'k ', kInput), presets),
        stage, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'inside the block being reversed', glyph: '\u2194'},
          {role: 'candidate', label: 'the pair swapped on this step', glyph: '\u21c4'},
          {role: 'inactive', label: 'outside the block', glyph: '\u00b7'},
          {role: 'success', label: 'final rotation', glyph: '\u2713'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames,
        autoplayMs: 550,
        labels: {prev: 'Previous swap', next: 'Next swap', reset: 'Start'},
        render: render,
        explain: function (frame) { return frame.message; }
      });
      drawCells();
      stepper.goTo(0);
      status.textContent = 'Rotate ' + JSON.stringify(values) + ' right by ' + (values.length ? k % values.length : 0) + '.';
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
