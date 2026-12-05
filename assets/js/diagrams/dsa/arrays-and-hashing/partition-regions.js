/*!
 * Diagram: dsa/arrays-and-hashing/partition-regions
 * Lomuto partition on a chosen array and pivot: the three regions
 * a[lo:i] < p, a[i:j] >= p and the unread suffix, with the pivot at the end.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/partition-regions', {
    requires: ['core', 'ui', 'dsa-arrays'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const el = Lab.el;
      let values = [3, 1, 4, 1, 5, 9, 2, 6];
      let pivotIndex = values.length - 1;
      let frames = A.partitionTrace(values, pivotIndex);
      const stage = el('div', {class: 'dsa-arr-stage'});
      const main = el('div', {class: 'dsa-arr-panel'});
      const cells = el('div', {class: 'dsa-arr-cells'});
      const side = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row'});
      const legendHost = el('div');
      const formula = el('p', {class: 'dsa-arr-formula'});
      const iOut = Lab.readout({label: 'i, small end', value: '0', tone: 'success'});
      const jOut = Lab.readout({label: 'j, scan', value: '0', tone: 'candidate'});
      const pivotOut = Lab.readout({label: 'Pivot p', value: '6', tone: 'extra'});
      const swapsOut = Lab.readout({label: 'Swaps', value: '0', tone: 'active'});
      const stepHost = el('div');
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '34', class: 'dsa-arr-wide-input',
        'aria-label': 'Comma-separated integers, at most 12',
        on: {change: function () { rebuild(); }}
      });
      const pivotInput = el('input', {
        type: 'number', min: '0', max: String(values.length - 1), step: '1', value: String(pivotIndex),
        'aria-label': 'Index of the pivot value',
        on: {input: function () { rebuild(); }}
      });

      function drawCells() {
        cells.replaceChildren();
        values.forEach(function (value, i) {
          cells.append(el('div', {class: 'dsa-arr-cell', dataset: {i: String(i)}},
            el('b', {text: String(value)}), el('small', {text: String(i)})));
        });
      }

      function render(frame) {
        const nodes = cells.querySelectorAll('.dsa-arr-cell');
        const n = frame.values.length;
        const scanning = frame.phase !== 'done';
        nodes.forEach(function (node, index) {
          let role = 'inactive';
          let tag = 'unread';
          if (scanning) {
            if (index < frame.i) { role = 'success'; tag = '< p'; }
            else if (frame.action !== 'start' && index >= frame.i && index <= frame.j && frame.j < n - 1) { role = 'candidate'; tag = '>= p'; }
            else if (index === n - 1) { role = 'extra'; tag = 'pivot'; }
          } else {
            if (index < frame.pivot) { role = 'success'; tag = '< p'; }
            else if (index === frame.pivot) { role = 'extra'; tag = 'pivot'; }
            else { role = 'candidate'; tag = '>= p'; }
          }
          node.className = 'dsa-arr-cell role-' + role;
          node.setAttribute('aria-label', 'Index ' + index + ', value ' + frame.values[index] + ', ' + tag);
          const valueEl = node.querySelector('b');
          if (valueEl) valueEl.textContent = String(frame.values[index]);
          const small = node.querySelector('small');
          if (small) {
            const glyph = role === 'success' ? '\u2039' : role === 'candidate' ? '\u2265' : role === 'extra' ? '\u25c6' : '\u00b7';
            small.textContent = index + ' ' + glyph;
          }
        });
        iOut.set(String(frame.i));
        jOut.set(String(frame.j));
        pivotOut.set(String(frame.pivotValue));
        swapsOut.set(String(frame.swaps));
        formula.textContent = frame.phase === 'done'
          ? 'pivot ' + frame.pivotValue + ' rests at index ' + frame.pivot + ' after ' + frame.swaps + ' swaps'
          : 'i = ' + frame.i + ', j = ' + frame.j + ', pivot ' + frame.pivotValue + ' held at index ' + (n - 1);
      }

      function rebuild() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 12});
        if (!parsed.ok) { errorLine.textContent = parsed.error; return; }
        values = parsed.values;
        const k = Number(pivotInput.value);
        if (values.length === 0) { errorLine.textContent = 'Enter at least one value.'; return; }
        if (!Number.isInteger(k) || k < 0 || k >= values.length) {
          errorLine.textContent = 'The pivot index must lie in [0, ' + (values.length - 1) + '].';
          return;
        }
        pivotIndex = k;
        pivotInput.max = String(values.length - 1);
        frames = A.partitionTrace(values, pivotIndex);
        drawCells();
        stepper.setFrames(frames);
        errorLine.textContent = '';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Partition presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Mixed, pivot last', on: {click: function () {
          input.value = '3, 1, 4, 1, 5, 9, 2, 6'; pivotInput.value = '7'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'All equal', on: {click: function () {
          input.value = '3, 3, 3, 3, 3'; pivotInput.value = '4'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Already split', on: {click: function () {
          input.value = '1, 2, 3, 9, 8, 7'; pivotInput.value = '2'; rebuild();
        }}})
      );

      const errorLine = el('p', {class: 'dsa-arr-formula'});
      side.append(el('h4', {text: 'Invariant'}), formula, readouts);
      readouts.className = 'dsa-arr-row dsa-arr-readouts';
      readouts.append(iOut.root, jOut.root, pivotOut.root, swapsOut.root);
      stage.append(main, side);
      main.append(el('h4', {text: 'Array and regions'}), cells);
      legendHost.append(Lab.legend([
        {role: 'success', label: 'known < p', glyph: '\u2039'},
        {role: 'candidate', label: 'known >= p', glyph: '\u2265'},
        {role: 'inactive', label: 'unread', glyph: '\u00b7'},
        {role: 'extra', label: 'pivot', glyph: '\u25c6'}
      ]));
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'Array ', input),
          el('label', {class: 'ui-check'}, 'Pivot index ', pivotInput), presets),
        legendHost, stage, errorLine, stepHost
      );
      stepper = Lab.Stepper(stepHost, {
        frames: frames,
        render: render,
        explain: function (frame) { return frame.message; }
      });
      drawCells();
      stepper.goTo(0);
      errorLine.textContent = '';
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
