/*!
 * Diagram: dsa/arrays-and-hashing/difference-update
 * Range updates on a difference array: change two entries, then recover the
 * whole array by a running sum. Shows the update range and both changed cells.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/difference-update', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-prefix'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const P = Lab.dsa.prefix;
      const el = Lab.el;
      let values = [4, 0, 2, 7, 1];
      let updates = [{lo: 1, hi: 4, delta: 3}, {lo: 0, hi: 2, delta: -2}];
      let frames = P.differenceFrames(values, updates);
      const dCells = el('div', {class: 'dsa-arr-cells'});
      const vCells = el('div', {class: 'dsa-arr-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      let stepper = null;

      const arrayInput = el('input', {
        type: 'text', value: values.join(', '), size: '24',
        'aria-label': 'Array values, at most 12 integers',
        on: {change: function () { rebuild(); }}
      });
      const updateInput = el('input', {
        type: 'text', value: updates.map((u) => u.lo + ' ' + u.hi + ' ' + u.delta).join('; '), size: '20',
        'aria-label': 'Range updates as lo hi delta separated by semicolons',
        on: {change: function () { rebuild(); }}
      });

      function parseUpdates(text, n) {
        const raw = String(text).trim();
        if (raw === '') return {ok: true, updates: []};
        const parts = raw.split(';').map((p) => p.trim()).filter(Boolean);
        if (parts.length > 6) return {ok: false, error: 'At most 6 range updates.'};
        const out = [];
        for (const part of parts) {
          const bits = part.split(/\s+/);
          if (bits.length !== 3 || !bits.every((b) => /^-?\d+$/.test(b))) {
            return {ok: false, error: 'Each update is "lo hi delta" with integers.'};
          }
          const lo = Number(bits[0]), hi = Number(bits[1]), delta = Number(bits[2]);
          if (lo < 0 || hi > n || lo > hi) return {ok: false, error: 'Require 0 <= lo <= hi <= ' + n + '.'};
          if (Math.abs(delta) > 99) return {ok: false, error: 'delta must lie in [-99, 99].'};
          out.push({lo: lo, hi: hi, delta: delta});
        }
        return {ok: true, updates: out};
      }

      function drawCells(container, arr, prefix, roles) {
        container.replaceChildren();
        arr.forEach(function (value, i) {
          const role = roles(i);
          container.append(el('div', {class: 'dsa-arr-cell role-' + role},
            el('b', {text: String(value)}), el('small', {text: prefix + i})));
        });
      }

      function render(frame) {
        drawCells(dCells, frame.d, 'd[', function (i) {
          if (frame.lo !== null && i === frame.lo) return 'candidate';
          if (frame.hi !== null && i === frame.hi) return 'success';
          if (frame.lo !== null && i >= frame.lo && i < frame.hi) return 'active';
          return 'default';
        });
        drawCells(vCells, frame.values, 'a[', function (i) {
          if (frame.lo !== null && i >= frame.lo && i < frame.hi) return 'active';
          return 'default';
        });
        formula.textContent = frame.lo === null
          ? 'd[0] = a[0], d[i] = a[i] - a[i-1], d[n] = -a[n-1]'
          : 'add ' + frame.delta + ' on [' + frame.lo + ', ' + frame.hi + '): d[' + frame.lo + '] += ' + frame.delta +
            ', d[' + frame.hi + '] -= ' + frame.delta;
        status.textContent = 'D = [' + frame.d.join(', ') + ']; values = [' + frame.values.join(', ') + '].';
      }

      function rebuild() {
        const parsedArray = A.parseIntList(arrayInput.value, {min: -99, max: 99, maxLen: 12});
        if (!parsedArray.ok) { status.textContent = parsedArray.error; return; }
        const parsedUpdates = parseUpdates(updateInput.value, parsedArray.values.length);
        if (!parsedUpdates.ok) { status.textContent = parsedUpdates.error; return; }
        values = parsedArray.values;
        updates = parsedUpdates.updates;
        frames = P.differenceFrames(values, updates);
        stepper.setFrames(frames);
        status.textContent = 'Difference array ' + JSON.stringify(P.difference(values)) + ' with ' + updates.length + ' range update' + (updates.length === 1 ? '' : 's') + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Difference-array presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'One update', on: {click: function () {
          arrayInput.value = '4, 0, 2, 7, 1'; updateInput.value = '1 4 3; 0 2 -2'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Two updates', on: {click: function () {
          arrayInput.value = '1, 2, 3, 4, 5'; updateInput.value = '0 3 10; 2 5 -4'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'No updates', on: {click: function () {
          arrayInput.value = '9, 8, 7'; updateInput.value = ''; rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'Array ', arrayInput),
          el('label', {class: 'ui-check'}, 'Updates ', updateInput), presets),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Difference array'}), dCells, formula),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Reconstructed array'}), vCells,
            el('p', {class: 'dsa-arr-legend-note', text: 'a[i] is the running sum d[0] + ... + d[i].'}))),
        stepHost, status,
        Lab.legend([
          {role: 'candidate', label: 'd[lo] increased by delta', glyph: '+'},
          {role: 'success', label: 'd[hi] decreased by delta', glyph: '\u2212'},
          {role: 'active', label: 'updated range', glyph: '\u25ac'},
          {role: 'default', label: 'unchanged', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames,
        autoplayMs: 900,
        labels: {prev: 'Previous update', next: 'Next update', reset: 'Original array'},
        render: render,
        explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
