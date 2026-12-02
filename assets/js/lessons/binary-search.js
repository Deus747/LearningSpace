/*!
 * Lesson logic — DSA 07: searching and binary search.
 *
 * Pure API (Node-safe, no DOM):
 *   MODES = {find, lower, upper} -> {label, convention}
 *   midpoint(lo, hi) -> lo + floor((hi - lo) / 2)   (overflow-safe form)
 *   binarySearch(values, target) -> index of one occurrence, or -1
 *       Inclusive bounds [lo, hi] with hi = values.length - 1.
 *   lowerBound(values, target) -> first i with values[i] >= target, or values.length
 *   upperBound(values, target) -> first i with values[i] >  target, or values.length
 *       Both use half-open bounds [lo, hi) with hi = values.length.
 *   firstTrue(hiExclusive, predicate) -> first i in [0, hiExclusive) with
 *       predicate(i) true, or hiExclusive when none is true. The predicate
 *       must be monotone: false ... false true ... true.
 *   searchFrames(values, target, mode = 'find') -> frame[]
 *       frame = {mode, step, lo, hi, mid, value, outcome, found, comparisons, message}
 *       find: outcomes 'less' | 'greater' | 'equal' | 'absent'
 *       lower/upper: outcomes 'true' | 'false' | 'result'
 *       `lo`/`hi` are the bounds before the comparison; `found` is an index,
 *       -1 for a failed find, or an insertion point in [0, n] for a bound.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #binary-search-lab: ArrayView, four readouts, legend and a Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const MODES = {
    find: {label: 'Find any occurrence', convention: 'inclusive [lo, hi]'},
    lower: {label: 'Lower bound (first ≥ target)', convention: 'half-open [lo, hi)'},
    upper: {label: 'Upper bound (first > target)', convention: 'half-open [lo, hi)'}
  };

  function assertValues(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
  }

  function assertTarget(target) {
    if (!Number.isFinite(target)) throw new TypeError('target must be a finite number');
  }

  function assertMode(mode) {
    if (!Object.prototype.hasOwnProperty.call(MODES, mode)) {
      throw new TypeError('Unknown search mode: ' + mode);
    }
  }

  function midpoint(lo, hi) {
    return lo + Math.floor((hi - lo) / 2);
  }

  function binarySearch(values, target) {
    assertValues(values);
    assertTarget(target);
    let lo = 0;
    let hi = values.length - 1;
    while (lo <= hi) {
      const mid = midpoint(lo, hi);
      if (values[mid] === target) return mid;
      if (values[mid] < target) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  }

  function lowerBound(values, target) {
    assertValues(values);
    assertTarget(target);
    let lo = 0;
    let hi = values.length;
    while (lo < hi) {
      const mid = midpoint(lo, hi);
      if (values[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function upperBound(values, target) {
    assertValues(values);
    assertTarget(target);
    let lo = 0;
    let hi = values.length;
    while (lo < hi) {
      const mid = midpoint(lo, hi);
      if (values[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function firstTrue(hiExclusive, predicate) {
    if (!Number.isInteger(hiExclusive) || hiExclusive < 0) {
      throw new RangeError('hiExclusive must be a non-negative integer');
    }
    if (typeof predicate !== 'function') throw new TypeError('predicate must be a function');
    let lo = 0;
    let hi = hiExclusive;
    while (lo < hi) {
      const mid = midpoint(lo, hi);
      if (predicate(mid)) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  function searchFrames(values, target, mode) {
    assertValues(values);
    assertTarget(target);
    const chosen = mode === undefined ? 'find' : mode;
    assertMode(chosen);
    const frames = [];
    let comparisons = 0;

    if (chosen === 'find') {
      let lo = 0;
      let hi = values.length - 1;
      while (lo <= hi) {
        const mid = midpoint(lo, hi);
        const value = values[mid];
        comparisons += 1;
        const step = frames.length + 1;
        if (value === target) {
          frames.push({
            mode: chosen, step, lo, hi, mid, value, outcome: 'equal',
            found: mid, comparisons,
            message: 'mid = ' + mid + ' holds ' + value + ', which equals the target. Found at index ' + mid +
              ' after ' + comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
          });
          return frames;
        }
        if (value < target) {
          frames.push({
            mode: chosen, step, lo, hi, mid, value, outcome: 'less',
            found: -1, comparisons,
            message: 'mid = ' + mid + ' holds ' + value + ' < ' + target +
              ': every index 0 through ' + mid + ' is too small. Set lo = ' + (mid + 1) + '.'
          });
          lo = mid + 1;
        } else {
          frames.push({
            mode: chosen, step, lo, hi, mid, value, outcome: 'greater',
            found: -1, comparisons,
            message: 'mid = ' + mid + ' holds ' + value + ' > ' + target +
              ': every index ' + mid + ' through ' + hi + ' is too large. Set hi = ' + (mid - 1) + '.'
          });
          hi = mid - 1;
        }
      }
      frames.push({
        mode: chosen, step: frames.length + 1, lo, hi, mid: null, value: null,
        outcome: 'absent', found: -1, comparisons,
        message: 'lo = ' + lo + ' and hi = ' + hi + ', so lo > hi: the interval is empty. The target is absent after ' +
          comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
      });
      return frames;
    }

    let lo = 0;
    let hi = values.length;
    while (lo < hi) {
      const mid = midpoint(lo, hi);
      const value = values[mid];
      comparisons += 1;
      const holds = chosen === 'lower' ? value >= target : value > target;
      const step = frames.length + 1;
      if (holds) {
        frames.push({
          mode: chosen, step, lo, hi, mid, value, outcome: 'true',
          found: null, comparisons,
          message: 'mid = ' + mid + ' holds ' + value + ', so the predicate ' +
            (chosen === 'lower' ? value + ' ≥ ' + target : value + ' > ' + target) +
            ' is true. The answer is at most ' + mid + '; set hi = ' + mid + '.'
        });
        hi = mid;
      } else {
        frames.push({
          mode: chosen, step, lo, hi, mid, value, outcome: 'false',
          found: null, comparisons,
          message: 'mid = ' + mid + ' holds ' + value + ', so the predicate ' +
            (chosen === 'lower' ? value + ' ≥ ' + target : value + ' > ' + target) +
            ' is false. Every index up to ' + mid + ' fails; set lo = ' + (mid + 1) + '.'
        });
        lo = mid + 1;
      }
    }

    const name = chosen === 'lower' ? 'Lower bound' : 'Upper bound';
    const edge = chosen === 'lower'
      ? (lo === values.length ? ' No value is ≥ the target.' : ' values[' + lo + '] is the first value ≥ the target.')
      : (lo === values.length ? ' No value is > the target.' : ' values[' + lo + '] is the first value > the target.');
    frames.push({
      mode: chosen, step: frames.length + 1, lo, hi, mid: null, value: null,
      outcome: 'result', found: lo, comparisons,
      message: name + ' = ' + lo + ' because lo = hi.' + edge +
        ' Used ' + comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
    });
    return frames;
  }

  Lab.lessons.binarySearch = {
    MODES: MODES,
    midpoint: midpoint,
    binarySearch: binarySearch,
    lowerBound: lowerBound,
    upperBound: upperBound,
    firstTrue: firstTrue,
    searchFrames: searchFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountBinarySearch() {
    const root = document.getElementById('binary-search-lab');
    if (!root) return;
    const arraySelect = root.querySelector('#binary-search-array');
    const modeSelect = root.querySelector('#binary-search-mode');
    const targetInput = root.querySelector('#binary-search-target');
    const applyButton = root.querySelector('#binary-search-apply');
    const resetButton = root.querySelector('#binary-search-reset');
    const viewHost = root.querySelector('#binary-search-view');
    const readoutHost = root.querySelector('#binary-search-readouts');
    const stepperHost = root.querySelector('#binary-search-steps');
    const legendHost = root.querySelector('#binary-search-legend');
    const statusEl = root.querySelector('#binary-search-status');
    if (!arraySelect || !modeSelect || !targetInput || !viewHost || !readoutHost || !stepperHost || !legendHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true});
    const readouts = {};
    [['lo', 'lo'], ['hi', 'hi bound'], ['mid', 'mid'], ['comparisons', 'comparisons']].forEach(function (pair) {
      const readout = Lab.readout({label: pair[1], value: '–'});
      readoutHost.append(readout.root);
      readouts[pair[0]] = readout;
    });

    legendHost.append(Lab.legend([
      {role: 'active', label: 'mid / current probe', glyph: '◐'},
      {role: 'candidate', label: 'still possible', glyph: '·'},
      {role: 'inactive', label: 'discarded by an earlier comparison', glyph: '–'},
      {role: 'success', label: 'found / insertion point', glyph: '✓'}
    ]));

    let current = null;

    function readSetup() {
      const values = arraySelect.value.split(',').map(Number);
      return {
        values: values,
        mode: modeSelect.value,
        target: Number(targetInput.value)
      };
    }

    function candidateRange(frame, n) {
      if (frame.mode === 'find') {
        return frame.lo <= frame.hi && frame.outcome !== 'absent' ? [frame.lo, frame.hi] : null;
      }
      return frame.lo < frame.hi ? [frame.lo, frame.hi - 1] : null;
    }

    function paint(frame) {
      if (!frame || !current) return;
      const n = current.values.length;
      const roles = {};
      for (let i = 0; i < n; i += 1) roles[i] = 'inactive';
      const range = candidateRange(frame, n);
      if (range) {
        for (let i = range[0]; i <= range[1]; i += 1) roles[i] = 'candidate';
      }
      if (frame.mid !== null && frame.mid !== undefined) roles[frame.mid] = 'active';
      const foundIndex = frame.found;
      if (foundIndex !== null && foundIndex !== undefined && foundIndex >= 0 && foundIndex < n) {
        roles[foundIndex] = 'success';
      }

      const pointers = [];
      if (frame.lo >= 0 && frame.lo < n) {
        pointers.push({index: frame.lo, label: 'lo', role: 'active', side: 'bottom'});
      }
      if (frame.hi >= 0 && frame.hi < n) {
        pointers.push({
          index: frame.hi,
          label: frame.mode === 'find' ? 'hi' : 'hi excl.',
          role: 'inactive',
          side: 'bottom'
        });
      }
      if (frame.mid !== null && frame.mid !== undefined) {
        pointers.push({index: frame.mid, label: 'mid', role: 'candidate', side: 'top'});
      }
      if (frame.outcome === 'result' && foundIndex >= 0 && foundIndex < n) {
        pointers.push({index: foundIndex, label: 'pos', role: 'success', side: 'top'});
      }

      const badges = {};
      if (frame.outcome === 'equal') badges[frame.mid] = '✓';

      view.update({
        values: current.values,
        roles: roles,
        pointers: pointers,
        badges: badges,
        caption: MODES[frame.mode].convention + ' · ' + frame.message
      });

      readouts.lo.set(String(frame.lo));
      readouts.hi.set(String(frame.hi));
      readouts.mid.set(frame.mid === null || frame.mid === undefined ? '–' : String(frame.mid));
      readouts.comparisons.set(String(frame.comparisons));
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function () { return ''; }
    });

    function rebuild() {
      current = readSetup();
      let frames;
      try {
        frames = searchFrames(current.values, current.target, current.mode);
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
        return;
      }
      stepper.setFrames(frames);
    }

    arraySelect.addEventListener('change', rebuild);
    modeSelect.addEventListener('change', rebuild);
    targetInput.addEventListener('input', rebuild);
    if (applyButton) applyButton.addEventListener('click', rebuild);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        arraySelect.selectedIndex = 0;
        modeSelect.value = 'find';
        targetInput.value = '12';
        rebuild();
      });
    }

    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('binary-search-lab', mountBinarySearch);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBinarySearch);
  } else {
    mountBinarySearch();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
