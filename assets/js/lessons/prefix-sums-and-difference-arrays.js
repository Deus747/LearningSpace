/*!
 * Lesson logic — DSA 06: prefix sums and difference arrays.
 *
 * Pure logic (Node-safe):
 *   prefixSums(values) -> number[]      length n + 1; prefix[0] = 0.
 *   rangeSum(prefix, left, right) -> number
 *       inclusive sum for 0 <= left <= right < n.
 *   prefixFrames(values) -> frame[]
 *       frame = {index, value, before, after, prefix, prefixUpTo, message}.
 *       The empty array produces one frame with index -1 and prefix [0].
 *   diffArray(n, updates) -> number[]   length n + 1, before prefixing.
 *       updates = [{left, right, delta}], each range inclusive.
 *   applyRangeUpdates(n, updates) -> {values, diff}
 *   buildPrefix2D(matrix) -> number[][] (rows + 1) x (cols + 1).
 *   rectSum(prefix, r1, c1, r2, c2) -> number
 *       inclusive rectangle sum using the 2-D prefix table.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #prefix-sums-and-difference-arrays-lab once: preset select,
 *   l/r inputs, two Lab.ArrayViews (values and prefix), readouts,
 *   Lab.Stepper for the prefix build, live status and legend.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Prefix sums
   * ------------------------------------------------------------------ */

  function numberArray(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    for (const value of values) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError('values must contain finite numbers');
      }
    }
  }

  function prefixSums(values) {
    numberArray(values);
    const prefix = [0];
    let running = 0;
    for (const value of values) {
      running += value;
      prefix.push(running);
    }
    return prefix;
  }

  function rangeSum(prefix, left, right) {
    if (!Array.isArray(prefix) || prefix.length === 0) {
      throw new TypeError('prefix must be a non-empty array');
    }
    if (!Number.isInteger(left) || !Number.isInteger(right)) {
      throw new TypeError('left and right must be integers');
    }
    const n = prefix.length - 1;
    if (left < 0 || right >= n || left > right) {
      throw new RangeError('need 0 <= left <= right < ' + n);
    }
    return prefix[right + 1] - prefix[left];
  }

  function prefixFrames(values) {
    const prefix = prefixSums(values);
    if (values.length === 0) {
      return [{
        index: -1,
        value: null,
        before: 0,
        after: 0,
        prefix: prefix,
        prefixUpTo: 0,
        message: 'The array is empty; the prefix array is [0].'
      }];
    }
    const frames = [];
    for (let i = 0; i < values.length; i += 1) {
      frames.push({
        index: i,
        value: values[i],
        before: prefix[i],
        after: prefix[i + 1],
        prefix: prefix,
        prefixUpTo: i + 1,
        message: 'P[' + (i + 1) + '] = P[' + i + '] + a[' + i + '] = ' +
          prefix[i] + ' + ' + values[i] + ' = ' + prefix[i + 1] + '.'
      });
    }
    return frames;
  }

  /* ------------------------------------------------------------------ *
   * Difference arrays
   * ------------------------------------------------------------------ */

  function diffArray(n, updates) {
    if (!Number.isInteger(n) || n < 0) {
      throw new RangeError('n must be a non-negative integer');
    }
    if (!Array.isArray(updates)) throw new TypeError('updates must be an array');
    const diff = new Array(n + 1).fill(0);
    for (const update of updates) {
      if (!update || typeof update !== 'object') {
        throw new TypeError('each update must be {left, right, delta}');
      }
      const left = update.left;
      const right = update.right;
      const delta = update.delta;
      if (!Number.isInteger(left) || !Number.isInteger(right)) {
        throw new TypeError('update bounds must be integers');
      }
      if (typeof delta !== 'number' || !Number.isFinite(delta)) {
        throw new TypeError('update delta must be a finite number');
      }
      if (left < 0 || right >= n || left > right) {
        throw new RangeError('update range must satisfy 0 <= left <= right < ' + n);
      }
      diff[left] += delta;
      diff[right + 1] -= delta;
    }
    return diff;
  }

  function applyRangeUpdates(n, updates) {
    const diff = diffArray(n, updates);
    const values = new Array(n);
    let running = 0;
    for (let i = 0; i < n; i += 1) {
      running += diff[i];
      values[i] = running;
    }
    return {values: values, diff: diff};
  }

  /* ------------------------------------------------------------------ *
   * 2-D prefix sums
   * ------------------------------------------------------------------ */

  function buildPrefix2D(matrix) {
    if (!Array.isArray(matrix)) throw new TypeError('matrix must be an array of rows');
    const rows = matrix.length;
    const cols = rows === 0 ? 0 : matrix[0].length;
    for (const row of matrix) {
      if (!Array.isArray(row) || row.length !== cols) {
        throw new TypeError('matrix must be rectangular');
      }
      for (const value of row) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          throw new TypeError('matrix must contain finite numbers');
        }
      }
    }
    const prefix = [];
    for (let r = 0; r <= rows; r += 1) prefix.push(new Array(cols + 1).fill(0));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        prefix[r + 1][c + 1] = matrix[r][c] + prefix[r][c + 1] +
          prefix[r + 1][c] - prefix[r][c];
      }
    }
    return prefix;
  }

  function rectSum(prefix, r1, c1, r2, c2) {
    if (!Array.isArray(prefix) || prefix.length === 0 || !Array.isArray(prefix[0])) {
      throw new TypeError('prefix must be a rectangular 2-D array');
    }
    const rows = prefix.length - 1;
    const cols = prefix[0].length - 1;
    for (const row of prefix) {
      if (!Array.isArray(row) || row.length !== cols + 1) {
        throw new TypeError('prefix must be rectangular');
      }
    }
    if (![r1, c1, r2, c2].every(Number.isInteger)) {
      throw new TypeError('rectangle bounds must be integers');
    }
    if (r1 < 0 || c1 < 0 || r2 >= rows || c2 >= cols || r1 > r2 || c1 > c2) {
      throw new RangeError('need 0 <= r1 <= r2 < ' + rows + ' and 0 <= c1 <= c2 < ' + cols);
    }
    return prefix[r2 + 1][c2 + 1] - prefix[r1][c2 + 1] -
      prefix[r2 + 1][c1] + prefix[r1][c1];
  }

  Lab.lessons.prefixSums = {
    prefixSums: prefixSums,
    rangeSum: rangeSum,
    prefixFrames: prefixFrames,
    diffArray: diffArray,
    applyRangeUpdates: applyRangeUpdates,
    buildPrefix2D: buildPrefix2D,
    rectSum: rectSum
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const PRESETS = {
    basic: {values: [3, 1, 4, 1, 5, 9, 2, 6], left: 2, right: 5},
    negative: {values: [-2, 5, -1, 3, 0, 4], left: 1, right: 4},
    single: {values: [7], left: 0, right: 0},
    empty: {values: [], left: 0, right: 0}
  };

  function mountPrefixLab(host) {
    const presetSelect = host.querySelector('#prefix-sums-and-difference-arrays-preset');
    const leftInput = host.querySelector('#prefix-sums-and-difference-arrays-left');
    const rightInput = host.querySelector('#prefix-sums-and-difference-arrays-right');
    const resetButton = host.querySelector('#prefix-sums-and-difference-arrays-reset');
    const valuesHost = host.querySelector('#prefix-sums-and-difference-arrays-values');
    const prefixHost = host.querySelector('#prefix-sums-and-difference-arrays-prefix');
    const readoutHost = host.querySelector('#prefix-sums-and-difference-arrays-readouts');
    const stepsHost = host.querySelector('#prefix-sums-and-difference-arrays-steps');
    const legendHost = host.querySelector('#prefix-sums-and-difference-arrays-legend');
    const statusEl = host.querySelector('#prefix-sums-and-difference-arrays-status');
    if (!presetSelect || !leftInput || !rightInput || !valuesHost || !prefixHost ||
        !readoutHost || !stepsHost) return;

    const valuesView = new Lab.ArrayView(valuesHost, {showIndices: true, wrap: true, maxPerRow: 12});
    const prefixView = new Lab.ArrayView(prefixHost, {showIndices: true, wrap: true, maxPerRow: 14});
    let state = null;
    let currentFrame = null;

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'current build element or P[l]', glyph: '●'},
        {role: 'success', label: 'prefix value already computed', glyph: '✓'},
        {role: 'candidate', label: 'inside the query range or P[r+1]', glyph: '○'},
        {role: 'inactive', label: 'outside the query range', glyph: '–'},
        {role: 'default', label: 'prefix not computed yet', glyph: '·'}
      ]));
    }

    function readout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function queryIsValid() {
      return state && state.values.length > 0 &&
        Number.isInteger(state.left) && Number.isInteger(state.right) &&
        state.left >= 0 && state.right < state.values.length && state.left <= state.right;
    }

    function paint(frame) {
      if (!state) return;
      currentFrame = frame;
      const values = state.values;
      const prefix = state.prefix;
      const n = values.length;
      const valid = queryIsValid();
      const left = valid ? state.left : -1;
      const right = valid ? state.right : -1;
      const roles = {};
      const pointers = [];
      const badges = {};

      for (let i = 0; i < n; i += 1) {
        roles[i] = valid ? (i >= left && i <= right ? 'candidate' : 'inactive') : 'default';
      }
      if (frame && frame.index >= 0 && frame.index < n) {
        roles[frame.index] = 'active';
        badges[frame.index] = 'i';
      }
      if (valid) {
        pointers.push({index: left, label: 'l', role: 'active', side: 'top'});
        pointers.push({index: right, label: 'r', role: 'candidate', side: 'bottom'});
      }
      valuesView.update({
        values: values,
        roles: roles,
        pointers: pointers,
        badges: badges,
        caption: frame
          ? frame.message
          : (n ? 'No build step to show.' : 'The array is empty; nothing to build.')
      });

      const prefixRoles = {};
      for (let i = 0; i <= n; i += 1) {
        prefixRoles[i] = (frame && i <= frame.prefixUpTo) ? 'success' : 'default';
      }
      if (frame && frame.index >= 0 && frame.index + 1 <= n) {
        prefixRoles[frame.index + 1] = 'active';
      }
      const prefixPointers = [];
      if (valid) {
        prefixPointers.push({index: left, label: 'P[l]', role: 'active', side: 'top'});
        prefixPointers.push({index: right + 1, label: 'P[r+1]', role: 'candidate', side: 'bottom'});
      }
      const shownPrefix = prefix.map(function (value, index) {
        return frame && index <= frame.prefixUpTo ? value : null;
      });
      prefixView.update({
        values: shownPrefix,
        roles: prefixRoles,
        pointers: prefixPointers,
        caption: valid
          ? 'The query reads P[' + left + '] and P[' + (right + 1) + ']; every other prefix value cancels.'
          : 'Build P left to right: P[i + 1] = P[i] + a[i].'
      });

      Lab.clear(readoutHost);
      const builtUpTo = frame ? frame.prefixUpTo : 0;
      const leftReady = valid && left <= builtUpTo;
      const rightReady = valid && right + 1 <= builtUpTo;
      const sum = leftReady && rightReady ? prefix[right + 1] - prefix[left] : null;
      readout('P[l]', leftReady ? String(prefix[left]) : 'pending', leftReady ? 'active' : 'inactive');
      readout('P[r+1]', rightReady ? String(prefix[right + 1]) : 'pending', rightReady ? 'candidate' : 'inactive');
      readout('range sum', sum === null ? '—' : String(sum), sum === null ? 'inactive' : 'success');
      readout('range length', valid ? String(right - left + 1) : '—', 'default');

      if (statusEl) {
        if (n === 0) {
          statusEl.textContent = 'The empty array has prefix [0] and no range to query.';
        } else if (!valid) {
          statusEl.textContent = state.left > state.right
            ? 'l = ' + state.left + ' is greater than r = ' + state.right +
              '; the range is empty, so no prefix formula applies.'
            : 'Choose l and r with 0 <= l <= r <= ' + (n - 1) + '.';
        } else if (!rightReady) {
          statusEl.textContent = 'The build has reached P[' + builtUpTo + '], but the query needs P[' +
            (right + 1) + ']. Step forward or press Run to finish the prefix.';
        } else {
          statusEl.textContent = 'sum(a[' + left + '..' + right + ']) = P[' + (right + 1) +
            '] − P[' + left + '] = ' + prefix[right + 1] + ' − ' + prefix[left] +
            ' = ' + sum + '.';
        }
      }
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function clampIndex(value, n, fallback) {
      const number = Number(value);
      if (!Number.isFinite(number) || n === 0) return fallback;
      return Math.min(Math.max(Math.trunc(number), 0), n - 1);
    }

    function applyPreset(key) {
      const preset = PRESETS[key] || PRESETS.basic;
      const values = preset.values.slice();
      const n = values.length;
      state = {
        values: values,
        prefix: prefixSums(values),
        left: n === 0 ? 0 : Math.min(preset.left, n - 1),
        right: n === 0 ? 0 : Math.min(preset.right, n - 1)
      };
      leftInput.min = '0';
      leftInput.max = String(Math.max(0, n - 1));
      rightInput.min = '0';
      rightInput.max = String(Math.max(0, n - 1));
      leftInput.value = String(state.left);
      rightInput.value = String(state.right);
      leftInput.disabled = n === 0;
      rightInput.disabled = n === 0;
      stepper.setFrames(prefixFrames(values));
    }

    function updateQuery() {
      if (!state) return;
      const n = state.values.length;
      state.left = clampIndex(leftInput.value, n, 0);
      state.right = clampIndex(rightInput.value, n, 0);
      leftInput.value = String(state.left);
      rightInput.value = String(state.right);
      paint(currentFrame);
    }

    presetSelect.addEventListener('change', function () {
      applyPreset(presetSelect.value);
    });
    leftInput.addEventListener('input', updateQuery);
    rightInput.addEventListener('input', updateQuery);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        presetSelect.value = 'basic';
        applyPreset('basic');
      });
    }

    applyPreset('basic');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('prefix-sums-and-difference-arrays-lab', mountPrefixLab);
  } else {
    mountPrefixLabWhenReady();
  }

  function mountPrefixLabWhenReady() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        const host = document.getElementById('prefix-sums-and-difference-arrays-lab');
        if (host) mountPrefixLab(host);
      }, {once: true});
    } else {
      const host = document.getElementById('prefix-sums-and-difference-arrays-lab');
      if (host) mountPrefixLab(host);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
