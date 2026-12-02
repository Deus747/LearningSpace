/*!
 * Lesson logic — DSA 02: arrays and strings.
 *
 * Pure logic (Node-safe, no DOM):
 *   parseValues(text) -> number[]
 *       Comma-separated integers; '' -> []; throws RangeError on a bad token.
 *   normaliseK(k, n) -> number
 *       ((k % n) + n) % n, and 0 when n === 0. Throws on non-integers.
 *   reverseFrames(values) -> Frame[]
 *       In-place two-pointer reverse. Frame 0 is the start, then one frame per
 *       swap, then a final all-success frame. Frame = {values, roles, pointers,
 *       badges, swaps, phase, kind, message}.
 *   rotateFrames(values, k) -> Frame[]
 *       Rotate right by k with the three-reversal method. Frames cover the
 *       start, phase boundaries, every swap, and the final state.
 *   buildFrames(values, operation, k) -> Frame[]
 *       operation is 'reverse' or 'rotate'; rotate defaults k to 0.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #arrays-and-strings-lab once: value field, operation select, k
 *   input, Lab.ArrayView strip, Lab.Stepper, readouts, status and legend.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  function parseValues(text) {
    const raw = String(text === undefined || text === null ? '' : text).trim();
    if (raw === '') return [];
    return raw.split(',').map(function (part) {
      const token = part.trim();
      if (!/^[+-]?\d+$/.test(token)) {
        throw new RangeError('Expected a whole number, got "' + token + '".');
      }
      const value = Number(token);
      if (!Number.isSafeInteger(value)) {
        throw new RangeError('Number out of the safe integer range: "' + token + '".');
      }
      return value;
    });
  }

  function normaliseK(k, n) {
    const size = Number(n);
    if (!Number.isInteger(size) || size < 0) {
      throw new RangeError('n must be a non-negative integer.');
    }
    if (size === 0) return 0;
    const shift = Number(k);
    if (!Number.isInteger(shift)) {
      throw new TypeError('k must be an integer.');
    }
    return ((shift % size) + size) % size;
  }

  function allSuccess(n) {
    const roles = {};
    for (let index = 0; index < n; index += 1) roles[index] = 'success';
    return roles;
  }

  function reverseFrames(input) {
    if (!Array.isArray(input)) throw new TypeError('values must be an array.');
    const values = input.slice();
    const n = values.length;
    if (n <= 1) {
      return [{
        values: values,
        roles: allSuccess(n),
        pointers: [],
        badges: {},
        swaps: 0,
        phase: 'done',
        kind: 'done',
        message: n === 0
          ? 'The array is empty; there is nothing to reverse.'
          : 'A one-cell array is already reversed.'
      }];
    }

    const frames = [];
    let left = 0;
    let right = n - 1;
    let swaps = 0;

    frames.push({
      values: values.slice(),
      roles: {},
      pointers: [
        {index: left, label: 'L', role: 'active', side: 'top'},
        {index: right, label: 'R', role: 'active', side: 'bottom'}
      ],
      badges: {},
      swaps: 0,
      phase: 'start',
      kind: 'start',
      message: 'Start with L = 0 and R = ' + (n - 1) + '. Swap while L < R, then move both pointers inward.'
    });

    while (left < right) {
      const leftValue = values[left];
      const rightValue = values[right];
      values[left] = rightValue;
      values[right] = leftValue;
      swaps += 1;

      const roles = {};
      for (let index = 0; index < n; index += 1) {
        if (index < left || index > right) roles[index] = 'success';
        else if (index === left || index === right) roles[index] = 'active';
      }
      const badges = {};
      badges[left] = '↔';
      badges[right] = '↔';

      frames.push({
        values: values.slice(),
        roles: roles,
        pointers: [
          {index: left, label: 'L', role: 'active', side: 'top'},
          {index: right, label: 'R', role: 'active', side: 'bottom'}
        ],
        badges: badges,
        swaps: swaps,
        phase: 'swap',
        kind: 'swap',
        message: 'Swap ' + swaps + ': indices ' + left + ' and ' + right + ' held ' +
          leftValue + ' and ' + rightValue + '. The array is now [' + values.join(', ') + '].'
      });

      left += 1;
      right -= 1;
    }

    frames.push({
      values: values.slice(),
      roles: allSuccess(n),
      pointers: [],
      badges: {},
      swaps: swaps,
      phase: 'done',
      kind: 'done',
      message: 'Done after ' + swaps + ' swap' + (swaps === 1 ? '' : 's') +
        ': [' + values.join(', ') + ']. Every cell is in its final position.'
    });
    return frames;
  }

  function rotateFrames(input, k) {
    if (!Array.isArray(input)) throw new TypeError('values must be an array.');
    const values = input.slice();
    const n = values.length;
    const rawK = k === undefined || k === null ? 0 : k;
    const shift = normaliseK(rawK, n);

    if (n <= 1 || shift === 0) {
      return [{
        values: values,
        roles: allSuccess(n),
        pointers: [],
        badges: {},
        swaps: 0,
        phase: 'done',
        kind: 'done',
        message: n === 0
          ? 'The array is empty; rotating it is a no-op.'
          : 'k = ' + rawK + ' mod ' + n + ' = 0, so the array is unchanged.'
      }];
    }

    const ranges = [
      {lo: 0, hi: n, phase: 1},
      {lo: 0, hi: shift, phase: 2},
      {lo: shift, hi: n, phase: 3}
    ];
    const frames = [];
    let swaps = 0;

    frames.push({
      values: values.slice(),
      roles: {},
      pointers: [
        {index: 0, label: 'L', role: 'active', side: 'top'},
        {index: n - 1, label: 'R', role: 'active', side: 'bottom'}
      ],
      badges: {},
      swaps: 0,
      phase: 1,
      kind: 'start',
      message: 'k = ' + rawK + ' mod ' + n + ' = ' + shift +
        '. Reverse the whole array, then the first ' + shift +
        ' cell' + (shift === 1 ? '' : 's') + ', then the last ' + (n - shift) +
        ' cell' + (n - shift === 1 ? '' : 's') + '.'
    });

    for (const range of ranges) {
      const length = range.hi - range.lo;
      if (range.phase > 1) {
        const roles = {};
        if (range.phase === 3) {
          for (let index = 0; index < shift; index += 1) roles[index] = 'success';
        }
        frames.push({
          values: values.slice(),
          roles: roles,
          pointers: [],
          badges: {},
          swaps: swaps,
          phase: range.phase,
          kind: 'phase',
          message: 'Phase ' + range.phase + ': reverse indices ' + range.lo + '..' +
            (range.hi - 1) + ' (' + length + ' cell' + (length === 1 ? '' : 's') + ')' +
            (length <= 1 ? '; a single cell is already its own reverse.' : '.') +
            (range.phase === 3 ? ' The first ' + shift + ' cells are final.' : '')
        });
      }

      const visited = new Set();
      let low = range.lo;
      let high = range.hi - 1;
      while (low < high) {
        const lowValue = values[low];
        const highValue = values[high];
        values[low] = highValue;
        values[high] = lowValue;
        swaps += 1;
        visited.add(low);
        visited.add(high);

        const roles = {};
        if (range.phase === 3) {
          for (let index = 0; index < shift; index += 1) roles[index] = 'success';
        }
        visited.forEach(function (index) {
          if (roles[index] !== 'success') roles[index] = 'candidate';
        });
        roles[low] = 'active';
        roles[high] = 'active';

        const badges = {};
        badges[low] = '↔';
        badges[high] = '↔';
        frames.push({
          values: values.slice(),
          roles: roles,
          pointers: [
            {index: low, label: 'i', role: 'active', side: 'top'},
            {index: high, label: 'j', role: 'active', side: 'bottom'}
          ],
          badges: badges,
          swaps: swaps,
          phase: range.phase,
          kind: 'swap',
          message: 'Swap ' + swaps + ' (phase ' + range.phase + '): indices ' + low +
            ' and ' + high + ' held ' + lowValue + ' and ' + highValue +
            '. The array is now [' + values.join(', ') + '].'
        });

        low += 1;
        high -= 1;
      }
    }

    frames.push({
      values: values.slice(),
      roles: allSuccess(n),
      pointers: [],
      badges: {},
      swaps: swaps,
      phase: 'done',
      kind: 'done',
      message: 'Done after ' + swaps + ' swap' + (swaps === 1 ? '' : 's') +
        ': [' + values.join(', ') + '].'
    });
    return frames;
  }

  function buildFrames(values, operation, k) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array.');
    if (operation === 'reverse') return reverseFrames(values);
    if (operation === 'rotate') return rotateFrames(values, k === undefined ? 0 : k);
    throw new RangeError('Unknown operation: ' + operation);
  }

  Lab.lessons.arraysAndStrings = {
    parseValues: parseValues,
    normaliseK: normaliseK,
    reverseFrames: reverseFrames,
    rotateFrames: rotateFrames,
    buildFrames: buildFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountArrays(host) {
    const valuesInput = host.querySelector('#arrays-values');
    const operationSelect = host.querySelector('#arrays-operation');
    const shiftInput = host.querySelector('#arrays-k');
    const resetButton = host.querySelector('#arrays-reset');
    const viewHost = host.querySelector('#arrays-view');
    const stepsHost = host.querySelector('#arrays-steps');
    const readoutHost = host.querySelector('#arrays-readouts');
    const statusEl = host.querySelector('#arrays-status');
    const legendHost = host.querySelector('#arrays-legend');
    if (!valuesInput || !operationSelect || !shiftInput || !viewHost ||
        !stepsHost || !readoutHost || !statusEl || !legendHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true, wrap: true, maxPerRow: 10});
    let frames = [];

    legendHost.append(Lab.legend([
      {role: 'active', label: 'pair being swapped', glyph: '↔'},
      {role: 'candidate', label: 'already swapped in this reversal', glyph: '◐'},
      {role: 'success', label: 'final position', glyph: '✓'},
      {role: 'default', label: 'not yet touched', glyph: '○'}
    ]));

    function paint(frame) {
      if (!frame) {
        view.update({values: [], caption: 'No frames available.'});
        return;
      }
      view.update({
        values: frame.values,
        roles: frame.roles,
        pointers: frame.pointers,
        badges: frame.badges,
        caption: frame.message
      });
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint,
      explain: function (frame) {
        return frame ? frame.message : 'No frames available.';
      },
      autoplayMs: 1100
    });

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function clearReadouts() {
      Lab.clear(readoutHost);
    }

    function fail(message) {
      frames = [];
      stepper.setFrames(frames);
      paint(null);
      clearReadouts();
      statusEl.textContent = message;
    }

    function update() {
      const operation = operationSelect.value;
      shiftInput.disabled = operation !== 'rotate';
      let values;
      try {
        values = parseValues(valuesInput.value);
      } catch (error) {
        fail(error.message);
        return;
      }

      try {
        frames = buildFrames(values, operation, Number(shiftInput.value));
      } catch (error) {
        fail(error.message);
        return;
      }

      stepper.setFrames(frames);
      const last = frames[frames.length - 1];
      const shift = operation === 'rotate' ? normaliseK(Number(shiftInput.value), values.length) : 0;
      clearReadouts();
      addReadout('length n', String(values.length));
      addReadout('swaps', String(last.swaps));
      addReadout(operation === 'rotate' ? 'k mod n' : 'operation', operation === 'rotate' ? String(shift) : 'reverse');
      addReadout('time / extra space', 'O(n) / O(1)', 'success');
      if (values.length > 0) {
        addReadout('result', '[' + last.values.join(', ') + ']', 'success');
      }

      statusEl.textContent = operation === 'rotate'
        ? 'Rotate right by k = ' + shift + ' using three in-place reversals; the trace takes ' +
          last.swaps + ' swaps and no extra array.'
        : 'Reverse in place with two pointers; the trace takes ' + last.swaps +
          ' swap' + (last.swaps === 1 ? '' : 's') + ' and no extra array.';
    }

    operationSelect.addEventListener('change', update);
    valuesInput.addEventListener('input', update);
    shiftInput.addEventListener('input', update);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        valuesInput.value = '1, 2, 3, 4, 5';
        operationSelect.value = 'reverse';
        shiftInput.value = '2';
        update();
      });
    }

    update();
  }

  Lab.mount('arrays-and-strings-lab', mountArrays);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
