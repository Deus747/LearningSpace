/*!
 * Lesson logic — DSA 05: sliding window.
 *
 * Pure logic (Node-safe):
 *   maxWindowSum(values, k)
 *       -> {best, bestStart, bestEnd, windows}
 *       windows[i] = {start, end, sum}; k must be an integer in [1, n].
 *   longestUnique(text)
 *       -> {best, start, end, bestText, steps}
 *       Indices count Unicode code points (Array.from), not UTF-16 units.
 *       steps[i] = {right, left, length, best, duplicateAt, window,
 *                   bestStart, bestEnd, message}; duplicateAt is null when
 *                   the previous occurrence lies left of the window.
 *   minWindow(s, t) -> shortest substring of s containing every character of
 *       t with multiplicity, or null. An empty t returns ''.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #sliding-window-lab once: text input, preset select, ArrayView,
 *   readouts, Lab.Stepper, live status and legend.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Validation
   * ------------------------------------------------------------------ */

  function numberArray(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    for (const value of values) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError('values must contain finite numbers');
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Fixed-size window
   * ------------------------------------------------------------------ */

  function maxWindowSum(values, k) {
    numberArray(values);
    if (!Number.isInteger(k) || k < 1) {
      throw new RangeError('k must be a positive integer');
    }
    if (k > values.length) {
      throw new RangeError('k must not exceed the array length');
    }

    let sum = 0;
    for (let i = 0; i < k; i += 1) sum += values[i];
    const windows = [{start: 0, end: k - 1, sum: sum}];
    let best = sum;
    let bestStart = 0;

    for (let right = k; right < values.length; right += 1) {
      sum += values[right] - values[right - k];
      const start = right - k + 1;
      windows.push({start: start, end: right, sum: sum});
      if (sum > best) {
        best = sum;
        bestStart = start;
      }
    }
    return {best: best, bestStart: bestStart, bestEnd: bestStart + k - 1, windows: windows};
  }

  /* ------------------------------------------------------------------ *
   * Longest substring without repeating characters
   * ------------------------------------------------------------------ */

  function longestUnique(text) {
    if (typeof text !== 'string') throw new TypeError('text must be a string');
    const chars = Array.from(text);
    const last = new Map();
    const steps = [];
    let left = 0;
    let best = 0;
    let bestStart = 0;
    let bestEnd = -1;

    for (let right = 0; right < chars.length; right += 1) {
      const ch = chars[right];
      const previous = last.has(ch) ? last.get(ch) : null;
      const duplicateAt = previous !== null && previous >= left ? previous : null;
      if (duplicateAt !== null) left = duplicateAt + 1;
      last.set(ch, right);

      const length = right - left + 1;
      const window = chars.slice(left, right + 1).join('');
      if (length > best) {
        best = length;
        bestStart = left;
        bestEnd = right;
      }
      steps.push({
        right: right,
        left: left,
        length: length,
        best: best,
        duplicateAt: duplicateAt,
        window: window,
        bestStart: bestStart,
        bestEnd: bestEnd,
        message: duplicateAt !== null
          ? 'Duplicate "' + ch + '" at index ' + duplicateAt +
            '; left jumps to ' + left + '. Window "' + window + '" has length ' + length + '.'
          : 'Add "' + ch + '" at index ' + right + '; window "' + window +
            '" has length ' + length + '.'
      });
    }
    return {
      best: best,
      start: bestStart,
      end: bestEnd,
      bestText: chars.slice(bestStart, bestEnd + 1).join(''),
      steps: steps
    };
  }

  /* ------------------------------------------------------------------ *
   * Minimum window substring
   * ------------------------------------------------------------------ */

  function minWindow(s, t) {
    if (typeof s !== 'string' || typeof t !== 'string') {
      throw new TypeError('s and t must be strings');
    }
    if (t.length === 0) return '';
    if (t.length > s.length) return null;

    const need = new Map();
    for (const ch of t) need.set(ch, (need.get(ch) || 0) + 1);

    let missing = t.length;
    let left = 0;
    let bestStart = 0;
    let bestLength = Infinity;

    for (let right = 0; right < s.length; right += 1) {
      const ch = s[right];
      if (need.has(ch)) {
        const count = need.get(ch) - 1;
        need.set(ch, count);
        if (count >= 0) missing -= 1;
      }

      while (missing === 0) {
        const length = right - left + 1;
        if (length < bestLength) {
          bestLength = length;
          bestStart = left;
        }
        const leftChar = s[left];
        if (need.has(leftChar)) {
          const count = need.get(leftChar) + 1;
          need.set(leftChar, count);
          if (count > 0) missing += 1;
        }
        left += 1;
      }
    }

    return bestLength === Infinity ? null : s.slice(bestStart, bestStart + bestLength);
  }

  Lab.lessons.slidingWindow = {
    maxWindowSum: maxWindowSum,
    longestUnique: longestUnique,
    minWindow: minWindow
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const PRESETS = {
    abcabcbb: 'abcabcbb',
    pwwkew: 'pwwkew',
    bbbbb: 'bbbbb',
    abba: 'abba',
    empty: ''
  };

  function mountSlidingWindow(host) {
    const textInput = host.querySelector('#sliding-window-text');
    const presetSelect = host.querySelector('#sliding-window-preset');
    const resetButton = host.querySelector('#sliding-window-reset');
    const viewHost = host.querySelector('#sliding-window-view');
    const readoutHost = host.querySelector('#sliding-window-readouts');
    const stepsHost = host.querySelector('#sliding-window-steps');
    const legendHost = host.querySelector('#sliding-window-legend');
    const statusEl = host.querySelector('#sliding-window-status');
    if (!textInput || !viewHost || !readoutHost || !stepsHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true, wrap: true, maxPerRow: 14});
    let state = null;

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'right end just added', glyph: '●'},
        {role: 'candidate', label: 'inside the current valid window', glyph: '○'},
        {role: 'error', label: 'duplicate that forced the left jump', glyph: '✗'},
        {role: 'inactive', label: 'discarded: left of L', glyph: '–'},
        {role: 'default', label: 'not reached yet', glyph: '·'}
      ]));
    }

    function readout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function displayChar(char) {
      return char === ' ' ? '␠' : char;
    }

    function paint(frame) {
      if (!state) return;
      const chars = Array.from(state.text);
      const values = chars.map(displayChar);
      const n = values.length;
      const left = frame ? frame.left : 0;
      const right = frame ? frame.right : -1;
      const roles = {};
      const pointers = [];
      const badges = {};

      for (let i = 0; i < n; i += 1) {
        if (i < left) roles[i] = 'inactive';
        else if (i <= right) roles[i] = 'candidate';
        else roles[i] = 'default';
      }
      if (right >= 0 && right < n) roles[right] = 'active';
      if (frame && frame.duplicateAt !== null) {
        roles[frame.duplicateAt] = 'error';
        badges[frame.duplicateAt] = 'dup';
      }
      if (right >= 0 && right < n) {
        pointers.push({index: left, label: 'L', role: 'active', side: 'top'});
        pointers.push({index: right, label: 'R', role: 'active', side: 'bottom'});
      }

      view.update({
        values: values,
        roles: roles,
        pointers: pointers,
        badges: badges,
        caption: frame
          ? 'Window "' + frame.window + '": indices ' + frame.left + '–' + frame.right +
            ', length ' + frame.length + '. Best so far: ' + frame.best + '.'
          : (n ? 'No frame to show.' : 'Type a string to trace the window.')
      });

      Lab.clear(readoutHost);
      const best = frame ? frame.best : 0;
      const bestStart = frame ? frame.bestStart : 0;
      const bestEnd = frame ? frame.bestEnd : -1;
      readout('current window', frame ? JSON.stringify(frame.window) : '—', 'candidate');
      readout('current length', frame ? String(frame.length) : '—', 'default');
      readout('best so far', String(best), best ? 'success' : 'inactive');
      readout('best substring so far', best
        ? JSON.stringify(Array.from(state.text).slice(bestStart, bestEnd + 1).join(''))
        : '—', best ? 'success' : 'inactive');
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function refresh() {
      const text = textInput.value;
      const result = longestUnique(text);
      state = {text: text};
      stepper.setFrames(result.steps);
      if (result.steps.length === 0) paint(null);
      if (statusEl) {
        statusEl.textContent = text.length === 0
          ? 'The empty string has no characters, so the longest unique substring has length 0.'
          : 'Text ' + JSON.stringify(text) + ': ' + result.steps.length +
            ' characters to add; step through and watch the left edge jump only when a duplicate is inside the window.';
      }
    }

    if (presetSelect) {
      presetSelect.addEventListener('change', function () {
        const preset = PRESETS[presetSelect.value];
        textInput.value = preset === undefined ? PRESETS.abcabcbb : preset;
        refresh();
      });
    }
    textInput.addEventListener('input', function () {
      if (presetSelect) presetSelect.value = '';
      refresh();
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        textInput.value = PRESETS.abcabcbb;
        if (presetSelect) presetSelect.value = 'abcabcbb';
        refresh();
      });
    }

    refresh();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('sliding-window-lab', mountSlidingWindow);
  } else {
    mountSlidingWindowWhenReady();
  }

  function mountSlidingWindowWhenReady() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        const host = document.getElementById('sliding-window-lab');
        if (host) mountSlidingWindow(host);
      }, {once: true});
    } else {
      const host = document.getElementById('sliding-window-lab');
      if (host) mountSlidingWindow(host);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
