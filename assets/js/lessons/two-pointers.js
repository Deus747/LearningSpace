/*!
 * Lesson logic — DSA 04: two pointers.
 *
 * Pure logic (Node-safe):
 *   pairSumSteps(values, target)
 *       -> {found, pair: [lo, hi] | null, steps}
 *       `values` must hold finite numbers sorted non-decreasingly. Each step is
 *       {lo, hi, sum, action, message}; action is 'move-left' | 'move-right' |
 *       'found' | 'none'. The terminal step of a failed search has sum null.
 *   twoSumSorted(values, target) -> [lo, hi] | null
 *   reverseSwaps(values) -> {result, swaps: [{i, j, left, right}]}
 *   isPalindrome(text) -> boolean       exact characters, case-sensitive.
 *   dedupeSorted(values) -> {result, removed, steps}
 *       steps are {read, write, action: 'keep'|'skip', value, message}.
 *   floydSteps(next) -> {cycle, meeting, steps}
 *       next[i] is the outgoing edge of node i; -1 terminates.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #two-pointers-lab once: preset select, target input, Lab.ArrayView,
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

  function sortedArray(values) {
    numberArray(values);
    for (let i = 1; i < values.length; i += 1) {
      if (values[i] < values[i - 1]) {
        throw new RangeError('values must be sorted in non-decreasing order');
      }
    }
  }

  function finiteTarget(target) {
    if (typeof target !== 'number' || !Number.isFinite(target)) {
      throw new TypeError('target must be a finite number');
    }
    return target;
  }

  /* ------------------------------------------------------------------ *
   * Sorted pair sum
   * ------------------------------------------------------------------ */

  function pairSumSteps(values, target) {
    sortedArray(values);
    const t = finiteTarget(target);
    const n = values.length;
    const steps = [];

    if (n < 2) {
      steps.push({
        lo: 0,
        hi: n - 1,
        sum: null,
        action: 'none',
        message: n === 0
          ? 'The array is empty, so no pair exists.'
          : 'A pair needs two distinct indices; this array has only one element.'
      });
      return {found: false, pair: null, steps: steps};
    }

    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const sum = values[lo] + values[hi];
      if (sum === t) {
        steps.push({
          lo: lo,
          hi: hi,
          sum: sum,
          action: 'found',
          message: values[lo] + ' + ' + values[hi] + ' = ' + sum +
            ' = target. Return (' + lo + ', ' + hi + ').'
        });
        return {found: true, pair: [lo, hi], steps: steps};
      }
      if (sum < t) {
        steps.push({
          lo: lo,
          hi: hi,
          sum: sum,
          action: 'move-left',
          message: values[lo] + ' + ' + values[hi] + ' = ' + sum + ' < ' + t +
            '. Every pair starting at index ' + lo + ' is too small, so L moves right.'
        });
        lo += 1;
      } else {
        steps.push({
          lo: lo,
          hi: hi,
          sum: sum,
          action: 'move-right',
          message: values[lo] + ' + ' + values[hi] + ' = ' + sum + ' > ' + t +
            '. Every pair ending at index ' + hi + ' is too large, so R moves left.'
        });
        hi -= 1;
      }
    }

    steps.push({
      lo: lo,
      hi: hi,
      sum: null,
      action: 'none',
      message: 'The pointers meet at index ' + lo + '; no pair remains, so return None.'
    });
    return {found: false, pair: null, steps: steps};
  }

  function twoSumSorted(values, target) {
    return pairSumSteps(values, target).pair;
  }

  /* ------------------------------------------------------------------ *
   * Reverse, palindrome and dedupe
   * ------------------------------------------------------------------ */

  function reverseSwaps(values) {
    numberArray(values);
    const result = values.slice();
    const swaps = [];
    let i = 0;
    let j = result.length - 1;
    while (i < j) {
      const left = result[i];
      const right = result[j];
      result[i] = right;
      result[j] = left;
      swaps.push({i: i, j: j, left: left, right: right});
      i += 1;
      j -= 1;
    }
    return {result: result, swaps: swaps};
  }

  function isPalindrome(text) {
    if (typeof text !== 'string') throw new TypeError('text must be a string');
    let i = 0;
    let j = text.length - 1;
    while (i < j) {
      if (text[i] !== text[j]) return false;
      i += 1;
      j -= 1;
    }
    return true;
  }

  function dedupeSorted(values) {
    sortedArray(values);
    const a = values.slice();
    const steps = [];
    if (a.length === 0) return {result: [], removed: 0, steps: steps};

    let write = 1;
    steps.push({
      read: 0,
      write: 0,
      action: 'keep',
      value: a[0],
      message: 'Index 0 is always kept; the write pointer starts at index 1.'
    });
    for (let read = 1; read < a.length; read += 1) {
      if (a[read] !== a[write - 1]) {
        const value = a[read];
        a[write] = value;
        steps.push({
          read: read,
          write: write,
          action: 'keep',
          value: value,
          message: 'a[' + read + '] = ' + value + ' differs from the last kept value ' +
            a[write - 1] + '; write it at index ' + write + '.'
        });
        write += 1;
      } else {
        steps.push({
          read: read,
          write: write,
          action: 'skip',
          value: a[read],
          message: 'a[' + read + '] = ' + a[read] + ' repeats the last kept value; skip it.'
        });
      }
    }
    return {result: a.slice(0, write), removed: a.length - write, steps: steps};
  }

  /* ------------------------------------------------------------------ *
   * Floyd fast/slow pointers
   * ------------------------------------------------------------------ */

  function floydSteps(next) {
    if (!Array.isArray(next)) throw new TypeError('next must be an array');
    const n = next.length;
    for (const edge of next) {
      if (!Number.isInteger(edge) || (edge !== -1 && (edge < 0 || edge >= n))) {
        throw new RangeError('every edge must be -1 or an index in [0, ' + n + ')');
      }
    }
    if (n === 0) {
      return {
        cycle: false,
        meeting: null,
        steps: [{slow: null, fast: null, message: 'The list is empty; there is no cycle.'}]
      };
    }

    let slow = 0;
    let fast = 0;
    const steps = [{slow: 0, fast: 0, message: 'Both pointers start at index 0.'}];
    let guard = 0;

    while (fast !== -1) {
      const first = next[fast];
      if (first === -1) {
        steps.push({slow: slow, fast: -1, message: 'The fast pointer reached the end; there is no cycle.'});
        return {cycle: false, meeting: null, steps: steps};
      }
      slow = next[slow];
      fast = next[first];
      guard += 1;
      if (fast !== -1 && slow === fast) {
        steps.push({
          slow: slow,
          fast: fast,
          message: 'Slow and fast meet at index ' + slow + '; the list contains a cycle.'
        });
        return {cycle: true, meeting: slow, steps: steps};
      }
      steps.push({
        slow: slow,
        fast: fast,
        message: fast === -1
          ? 'The fast pointer reached the end; there is no cycle.'
          : 'Slow is at index ' + slow + ', fast is at index ' + fast + '; they differ.'
      });
      if (guard > n + 1) throw new Error('Floyd traversal exceeded its safe step bound');
    }
    return {cycle: false, meeting: null, steps: steps};
  }

  Lab.lessons.twoPointers = {
    pairSumSteps: pairSumSteps,
    twoSumSorted: twoSumSorted,
    reverseSwaps: reverseSwaps,
    isPalindrome: isPalindrome,
    dedupeSorted: dedupeSorted,
    floydSteps: floydSteps
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const PRESETS = {
    basic: {values: [-3, -1, 2, 4, 5, 8], target: 6},
    none: {values: [1, 2, 3, 9], target: 8},
    duplicates: {values: [2, 2, 3, 4], target: 5},
    negative: {values: [-4, -1, 3, 7, 11], target: 6}
  };

  function pairCount(lo, hi) {
    const size = hi - lo + 1;
    return size < 2 ? 0 : (size * (size - 1)) / 2;
  }

  function mountTwoPointers(host) {
    const presetSelect = host.querySelector('#two-pointers-preset');
    const targetInput = host.querySelector('#two-pointers-target');
    const resetButton = host.querySelector('#two-pointers-reset');
    const viewHost = host.querySelector('#two-pointers-view');
    const readoutHost = host.querySelector('#two-pointers-readouts');
    const stepsHost = host.querySelector('#two-pointers-steps');
    const legendHost = host.querySelector('#two-pointers-legend');
    const statusEl = host.querySelector('#two-pointers-status');
    if (!presetSelect || !targetInput || !viewHost || !readoutHost || !stepsHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true, wrap: true, maxPerRow: 12});
    let state = null;

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'L or R: pointer being compared', glyph: '●'},
        {role: 'candidate', label: 'still possible: inside [L, R]', glyph: '○'},
        {role: 'inactive', label: 'ruled out: outside [L, R]', glyph: '–'},
        {role: 'success', label: 'found pair', glyph: '✓'}
      ]));
    }

    function readout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function paint(frame) {
      if (!state) return;
      const values = state.values;
      const n = values.length;
      const lo = frame ? frame.lo : -1;
      const hi = frame ? frame.hi : -1;
      const roles = {};
      const pointers = [];
      const badges = {};

      for (let i = 0; i < n; i += 1) {
        roles[i] = (i >= lo && i <= hi) ? 'candidate' : 'inactive';
      }
      if (frame && frame.action === 'found' && frame.pair) {
        roles[frame.pair[0]] = 'success';
        roles[frame.pair[1]] = 'success';
        badges[frame.pair[0]] = '✓';
        badges[frame.pair[1]] = '✓';
      } else if (lo >= 0 && lo < n) {
        roles[lo] = 'active';
      }
      if (!(frame && frame.action === 'found') && hi >= 0 && hi < n && hi !== lo) {
        roles[hi] = 'active';
      }
      if (lo >= 0 && lo < n && hi >= 0 && hi < n && lo <= hi) {
        pointers.push({index: lo, label: 'L', role: 'active', side: 'top'});
        pointers.push({index: hi, label: 'R', role: 'active', side: 'bottom'});
      }

      view.update({
        values: values,
        roles: roles,
        pointers: pointers,
        badges: badges,
        caption: frame ? frame.message : 'No comparison to show.'
      });

      Lab.clear(readoutHost);
      readout('a[L] + a[R]', frame && frame.sum !== null ? String(frame.sum) : '—',
        frame && frame.action === 'found' ? 'success' : 'default');
      readout('target', String(state.target), 'candidate');
      readout('pairs still possible', String(pairCount(lo, hi)), 'default');
      let resultText = 'searching…';
      let resultTone = 'candidate';
      if (frame && frame.action === 'found') {
        resultText = '(' + frame.pair[0] + ', ' + frame.pair[1] + ')';
        resultTone = 'success';
      } else if (frame && frame.action === 'none') {
        resultText = 'no pair';
        resultTone = 'inactive';
      }
      readout('result', resultText, resultTone);
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function refresh() {
      const preset = PRESETS[presetSelect.value] || PRESETS.basic;
      const target = Number(targetInput.value);
      if (!Number.isFinite(target)) {
        if (statusEl) statusEl.textContent = 'Enter a numeric target to trace the search.';
        return;
      }
      const result = pairSumSteps(preset.values, target);
      state = {values: preset.values, target: target};
      stepper.setFrames(result.steps);
      if (statusEl) {
        statusEl.textContent = 'Array [' + preset.values.join(', ') + '], target ' + target +
          ': step through the comparisons; each frame moves one pointer or reports the result.';
      }
    }

    presetSelect.addEventListener('change', function () {
      const preset = PRESETS[presetSelect.value] || PRESETS.basic;
      targetInput.value = String(preset.target);
      refresh();
    });
    targetInput.addEventListener('input', refresh);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        presetSelect.value = 'basic';
        targetInput.value = String(PRESETS.basic.target);
        refresh();
      });
    }

    refresh();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('two-pointers-lab', mountTwoPointers);
  } else {
    mountTwoPointersWhenReady();
  }

  function mountTwoPointersWhenReady() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        const host = document.getElementById('two-pointers-lab');
        if (host) mountTwoPointers(host);
      }, {once: true});
    } else {
      const host = document.getElementById('two-pointers-lab');
      if (host) mountTwoPointers(host);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
