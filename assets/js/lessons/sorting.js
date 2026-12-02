/*!
 * Lesson logic — DSA 08: sorting algorithms.
 *
 * Pure API (Node-safe, no DOM):
 *   ALGORITHMS -> {insertion, merge, quick, heap}
 *       each {label, stable, inPlace, best, average, worst, space}
 *   isSorted(values) -> boolean (non-decreasing adjacent pairs)
 *   insertionSort(values) | mergeSort(values) | quickSort(values) | heapSort(values)
 *       -> {values, comparisons}; the input array is never mutated.
 *   sortWith(values, algorithm) -> {values, comparisons}
 *   sortFrames(values, algorithm) -> frame[]
 *       frame = {values, roles, pointers, comparisons, phase, message}
 *       phase: 'start' | 'insert' | 'merge' | 'partition' | 'heap' | 'done'
 *       Roles are index -> role name; values in a frame are independent copies.
 *
 * Comparison counts follow these exact implementations: insertion scans from
 * the right of the sorted prefix; merge takes the left run on ties (stable);
 * quicksort is Lomuto with the last element as pivot; heapsort is a binary
 * max-heap with sift-down. Counts differ from other textbook variants.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #sorting-lab: ArrayView, readouts, legend and a Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const ALGORITHMS = {
    insertion: {
      label: 'Insertion sort', stable: true, inPlace: true,
      best: 'O(n)', average: 'O(n^2)', worst: 'O(n^2)', space: 'O(1)'
    },
    merge: {
      label: 'Merge sort', stable: true, inPlace: false,
      best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)'
    },
    quick: {
      label: 'Quicksort (Lomuto, last pivot)', stable: false, inPlace: true,
      best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n^2)', space: 'O(log n) avg'
    },
    heap: {
      label: 'Heapsort', stable: false, inPlace: true,
      best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)'
    }
  };

  const ORDER = ['insertion', 'merge', 'quick', 'heap'];

  function copy(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    return values.slice();
  }

  function isSorted(values) {
    for (let i = 1; i < values.length; i += 1) {
      if (values[i - 1] > values[i]) return false;
    }
    return true;
  }

  function swap(a, i, j) {
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }

  function insertionSortRun(input, onPass) {
    const a = copy(input);
    let comparisons = 0;
    for (let i = 1; i < a.length; i += 1) {
      const key = a[i];
      const before = comparisons;
      let j = i - 1;
      while (j >= 0) {
        comparisons += 1;
        if (a[j] <= key) break;
        a[j + 1] = a[j];
        j -= 1;
      }
      a[j + 1] = key;
      if (onPass) {
        onPass({
          values: a, i: i, key: key, comparisons: comparisons,
          passComparisons: comparisons - before
        });
      }
    }
    return {values: a, comparisons: comparisons};
  }

  function mergeSortRun(input, onWrite) {
    const a = copy(input);
    const aux = new Array(a.length);
    let comparisons = 0;

    function merge(lo, mid, hi) {
      for (let t = lo; t < hi; t += 1) aux[t] = a[t];
      let i = lo;
      let j = mid;
      for (let k = lo; k < hi; k += 1) {
        let value;
        let source;
        if (i >= mid) {
          value = aux[j];
          j += 1;
          source = 'right';
        } else if (j >= hi) {
          value = aux[i];
          i += 1;
          source = 'left';
        } else {
          comparisons += 1;
          if (aux[j] < aux[i]) {
            value = aux[j];
            j += 1;
            source = 'right';
          } else {
            value = aux[i];
            i += 1;
            source = 'left';
          }
        }
        a[k] = value;
        if (onWrite) {
          onWrite({
            values: a, lo: lo, mid: mid, hi: hi, k: k,
            value: value, source: source, comparisons: comparisons
          });
        }
      }
    }

    function sort(lo, hi) {
      if (hi - lo <= 1) return;
      const mid = lo + Math.floor((hi - lo) / 2);
      sort(lo, mid);
      sort(mid, hi);
      merge(lo, mid, hi);
    }

    sort(0, a.length);
    return {values: a, comparisons: comparisons};
  }

  function quickSortRun(input, onPartition) {
    const a = copy(input);
    let comparisons = 0;

    function sort(lo, hi) {
      if (lo >= hi) return;
      const pivot = a[hi];
      const before = comparisons;
      let i = lo;
      for (let j = lo; j < hi; j += 1) {
        comparisons += 1;
        if (a[j] < pivot) {
          swap(a, i, j);
          i += 1;
        }
      }
      swap(a, i, hi);
      if (onPartition) {
        onPartition({
          values: a, lo: lo, hi: hi, pivot: pivot, pivotIndex: i,
          comparisons: comparisons, passComparisons: comparisons - before
        });
      }
      sort(lo, i - 1);
      sort(i + 1, hi);
    }

    sort(0, a.length - 1);
    return {values: a, comparisons: comparisons};
  }

  function heapSortRun(input, onEvent) {
    const a = copy(input);
    let comparisons = 0;

    function siftDown(root, size) {
      while (true) {
        let largest = root;
        const left = 2 * root + 1;
        const right = left + 1;
        if (left < size) {
          comparisons += 1;
          if (a[left] > a[largest]) largest = left;
        }
        if (right < size) {
          comparisons += 1;
          if (a[right] > a[largest]) largest = right;
        }
        if (largest === root) return;
        swap(a, root, largest);
        root = largest;
      }
    }

    if (a.length > 1) {
      for (let i = Math.floor(a.length / 2) - 1; i >= 0; i -= 1) siftDown(i, a.length);
      if (onEvent) onEvent({values: a, type: 'build', comparisons: comparisons});
      for (let end = a.length - 1; end > 0; end -= 1) {
        swap(a, 0, end);
        siftDown(0, end);
        if (onEvent) onEvent({values: a, type: 'extract', end: end, comparisons: comparisons});
      }
    }
    return {values: a, comparisons: comparisons};
  }

  function insertionSort(values) {
    return insertionSortRun(values, null);
  }

  function mergeSort(values) {
    return mergeSortRun(values, null);
  }

  function quickSort(values) {
    return quickSortRun(values, null);
  }

  function heapSort(values) {
    return heapSortRun(values, null);
  }

  function sortWith(values, algorithm) {
    if (!Object.prototype.hasOwnProperty.call(ALGORITHMS, algorithm)) {
      throw new TypeError('Unknown sorting algorithm: ' + algorithm);
    }
    switch (algorithm) {
      case 'insertion': return insertionSort(values);
      case 'merge': return mergeSort(values);
      case 'quick': return quickSort(values);
      case 'heap': return heapSort(values);
      default: throw new TypeError('Unknown sorting algorithm: ' + algorithm);
    }
  }

  function allRoles(n, role) {
    const roles = {};
    for (let i = 0; i < n; i += 1) roles[i] = role;
    return roles;
  }

  function startFrame(values) {
    return {
      values: values.slice(),
      roles: allRoles(values.length, 'default'),
      pointers: [],
      comparisons: 0,
      phase: 'start',
      message: 'Start: ' + values.join(', ') + '.'
    };
  }

  function doneFrame(result, label) {
    return {
      values: result.values.slice(),
      roles: allRoles(result.values.length, 'success'),
      pointers: [],
      comparisons: result.comparisons,
      phase: 'done',
      message: label + ': sorted ' + result.values.join(', ') + ' using ' +
        result.comparisons + ' comparison' + (result.comparisons === 1 ? '' : 's') + '.'
    };
  }

  function sortFrames(input, algorithm) {
    const values = copy(input);
    if (!Object.prototype.hasOwnProperty.call(ALGORITHMS, algorithm)) {
      throw new TypeError('Unknown sorting algorithm: ' + algorithm);
    }
    const meta = ALGORITHMS[algorithm];
    const frames = [startFrame(values)];
    let result;

    if (algorithm === 'insertion') {
      result = insertionSortRun(values, function (state) {
        const roles = {};
        for (let k = 0; k < state.values.length; k += 1) {
          roles[k] = k < state.i ? 'success' : (k === state.i ? 'active' : 'default');
        }
        frames.push({
          values: state.values.slice(),
          roles: roles,
          pointers: [{index: state.i, label: 'placed', role: 'active', side: 'top'}],
          comparisons: state.comparisons,
          phase: 'insert',
          message: 'Inserted ' + state.key + ' at index ' + state.i + ' after ' +
            state.passComparisons + ' comparison' + (state.passComparisons === 1 ? '' : 's') +
            ' this pass; ' + state.comparisons + ' so far.'
        });
      });
    } else if (algorithm === 'merge') {
      result = mergeSortRun(values, function (state) {
        const roles = {};
        for (let k = 0; k < state.values.length; k += 1) roles[k] = 'default';
        for (let k = state.lo; k < state.k; k += 1) roles[k] = 'success';
        for (let k = state.k + 1; k < state.hi; k += 1) roles[k] = 'candidate';
        roles[state.k] = 'active';
        frames.push({
          values: state.values.slice(),
          roles: roles,
          pointers: [{index: state.k, label: 'write', role: 'active', side: 'top'}],
          comparisons: state.comparisons,
          phase: 'merge',
          message: 'Merge [' + state.lo + ', ' + state.mid + ') with [' + state.mid + ', ' +
            state.hi + '): wrote ' + state.value + ' from the ' + state.source +
            ' run at index ' + state.k + '.'
        });
      });
    } else if (algorithm === 'quick') {
      result = quickSortRun(values, function (state) {
        const roles = {};
        for (let k = 0; k < state.values.length; k += 1) roles[k] = 'default';
        for (let k = state.lo; k <= state.hi; k += 1) roles[k] = 'candidate';
        roles[state.pivotIndex] = 'success';
        frames.push({
          values: state.values.slice(),
          roles: roles,
          pointers: [{index: state.pivotIndex, label: 'pivot', role: 'success', side: 'top'}],
          comparisons: state.comparisons,
          phase: 'partition',
          message: 'Partition [' + state.lo + ', ' + state.hi + '] around pivot ' + state.pivot +
            ': pivot lands at index ' + state.pivotIndex + ' after ' + state.passComparisons +
            ' comparison' + (state.passComparisons === 1 ? '' : 's') + '.'
        });
      });
    } else {
      result = heapSortRun(values, function (state) {
        const roles = {};
        if (state.type === 'build') {
          for (let k = 0; k < state.values.length; k += 1) roles[k] = 'candidate';
          roles[0] = 'active';
          frames.push({
            values: state.values.slice(),
            roles: roles,
            pointers: [{index: 0, label: 'max', role: 'active', side: 'top'}],
            comparisons: state.comparisons,
            phase: 'heap',
            message: 'Max-heap built in ' + state.comparisons + ' comparisons; the root holds the maximum.'
          });
        } else {
          for (let k = 0; k < state.values.length; k += 1) {
            roles[k] = k > state.end ? 'success' : (k === 0 ? 'active' : 'candidate');
          }
          frames.push({
            values: state.values.slice(),
            roles: roles,
            pointers: [{index: 0, label: 'root', role: 'active', side: 'top'}],
            comparisons: state.comparisons,
            phase: 'heap',
            message: 'Moved the maximum to index ' + state.end +
              ' and restored the heap over the first ' + state.end + ' slots.'
          });
        }
      });
    }

    frames.push(doneFrame(result, meta.label));
    return frames;
  }

  Lab.lessons.sorting = {
    ALGORITHMS: ALGORITHMS,
    ORDER: ORDER,
    isSorted: isSorted,
    insertionSort: insertionSort,
    mergeSort: mergeSort,
    quickSort: quickSort,
    heapSort: heapSort,
    sortWith: sortWith,
    sortFrames: sortFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountSorting() {
    const root = document.getElementById('sorting-lab');
    if (!root) return;
    const algorithmSelect = root.querySelector('#sorting-algorithm');
    const inputSelect = root.querySelector('#sorting-input');
    const resetButton = root.querySelector('#sorting-reset');
    const viewHost = root.querySelector('#sorting-view');
    const readoutHost = root.querySelector('#sorting-readouts');
    const stepperHost = root.querySelector('#sorting-steps');
    const legendHost = root.querySelector('#sorting-legend');
    const statusEl = root.querySelector('#sorting-status');
    if (!algorithmSelect || !inputSelect || !viewHost || !readoutHost || !stepperHost || !legendHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true, wrap: true, maxPerRow: 8});
    const comparisons = Lab.readout({label: 'comparisons', value: '0'});
    const stability = Lab.readout({label: 'stable?', value: '–'});
    const space = Lab.readout({label: 'extra space', value: '–'});
    readoutHost.append(comparisons.root, stability.root, space.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'just moved / pivot / heap root', glyph: '◐'},
      {role: 'success', label: 'final position or sorted prefix', glyph: '✓'},
      {role: 'candidate', label: 'active subrange', glyph: '·'},
      {role: 'default', label: 'untouched outside the active range', glyph: '○'}
    ]));

    function paint(frame) {
      if (!frame) return;
      view.update({
        values: frame.values,
        roles: frame.roles,
        pointers: frame.pointers,
        caption: frame.message
      });
      comparisons.set(String(frame.comparisons));
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function () { return ''; }
    });

    function currentValues() {
      return inputSelect.value.split(',').map(Number);
    }

    function rebuild() {
      const algorithm = algorithmSelect.value;
      const meta = ALGORITHMS[algorithm];
      stability.set(meta.stable ? 'yes' : 'no', meta.stable ? 'success' : 'candidate');
      space.set(meta.space);
      try {
        stepper.setFrames(sortFrames(currentValues(), algorithm));
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
      }
    }

    algorithmSelect.addEventListener('change', rebuild);
    inputSelect.addEventListener('change', rebuild);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        algorithmSelect.value = 'insertion';
        inputSelect.selectedIndex = 0;
        rebuild();
      });
    }

    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('sorting-lab', mountSorting);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountSorting);
  } else {
    mountSorting();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
