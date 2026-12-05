/*!
 * LearningSpace DSA — instrumented comparison sorts and the n = 3 decision tree.
 * `Lab.dsa.sorts` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.sorts.KINDS -> [{id, label}]
 *       insertion | selection | merge | quick-lomuto | quick-hoare | heap
 *   Lab.dsa.sorts.trace(kind, values) -> Frame[]
 *   Lab.dsa.sorts.traceInsertion(values), traceSelection(values), traceMerge(values),
 *   traceQuickLomuto(values), traceQuickHoare(values), traceHeap(values)
 *   Lab.dsa.sorts.sort(kind, values) -> sorted array (convenience, no frames)
 *   Lab.dsa.sorts.decisionTree3() -> tree
 *       Compare node: {kind:'compare', pair:[i,j], yes, no, depth}
 *       Leaf node:    {kind:'leaf', perm:'abc', depth}
 *       "yes" means values[pair[0]] < values[pair[1]].
 *   Lab.dsa.sorts.decisionPath(tree, order) -> {leaf, comparisons, path}
 *       order is a permutation such as 'cab'; path is ['yes','no',...].
 *
 * Frame fields: {array, comparisons, moves, roles, message, done}.
 * `roles` is a plain object index -> semantic role; `moves` counts element writes
 * (a swap is two writes, a shift is one).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};
  const KINDS = [
    {id: 'insertion', label: 'Insertion sort'},
    {id: 'selection', label: 'Selection sort'},
    {id: 'merge', label: 'Merge sort (bottom-up)'},
    {id: 'quick-lomuto', label: 'Quicksort (Lomuto)'},
    {id: 'quick-hoare', label: 'Quicksort (Hoare)'},
    {id: 'heap', label: 'Heapsort'}
  ];

  function frame(a, comparisons, moves, roles, message, done) {
    return {
      array: a.slice(), comparisons: comparisons, moves: moves,
      roles: roles || {}, message: message, done: !!done
    };
  }

  function finish(a, comparisons, moves) {
    const roles = {};
    for (let i = 0; i < a.length; i += 1) roles[i] = 'success';
    return frame(a, comparisons, moves, roles, 'Finished: ' + a.length + ' elements sorted after ' + comparisons + ' comparisons and ' + moves + ' writes.', true);
  }

  function start(a, label) {
    return frame(a, 0, 0, {}, label + ': ' + a.length + ' elements, initially ' + (a.length === 0 ? 'empty' : a.join(', ')) + '.');
  }

  function traceInsertion(input) {
    const a = input.slice();
    const frames = [start(a, 'Insertion sort')];
    let comparisons = 0;
    let moves = 0;
    for (let i = 1; i < a.length; i += 1) {
      const key = a[i];
      const roles = {};
      for (let k = 0; k < i; k += 1) roles[k] = 'success';
      roles[i] = 'active';
      frames.push(frame(a, comparisons, moves, roles, 'Take key a[' + i + '] = ' + key + '; the prefix 0…' + (i - 1) + ' is already sorted.'));
      let j = i - 1;
      while (j >= 0) {
        comparisons += 1;
        if (a[j] > key) {
          a[j + 1] = a[j];
          moves += 1;
          const shiftRoles = {};
          for (let k = 0; k < i; k += 1) shiftRoles[k] = 'success';
          shiftRoles[j] = 'candidate';
          shiftRoles[j + 1] = 'active';
          frames.push(frame(a, comparisons, moves, shiftRoles, 'a[' + j + '] = ' + a[j + 1] + ' > key ' + key + ', so shift it right to index ' + (j + 1) + '.'));
          j -= 1;
        } else {
          const stopRoles = {};
          for (let k = 0; k < i; k += 1) stopRoles[k] = 'success';
          stopRoles[j] = 'candidate';
          stopRoles[i] = 'active';
          frames.push(frame(a, comparisons, moves, stopRoles, 'a[' + j + '] = ' + a[j] + ' ≤ key ' + key + ', so the key belongs at index ' + (j + 1) + '.'));
          break;
        }
      }
      a[j + 1] = key;
      moves += 1;
      const placedRoles = {};
      for (let k = 0; k <= i; k += 1) placedRoles[k] = 'success';
      placedRoles[j + 1] = 'active';
      frames.push(frame(a, comparisons, moves, placedRoles, 'Place key ' + key + ' at index ' + (j + 1) + '; the sorted prefix now has length ' + (i + 1) + '.'));
    }
    frames.push(finish(a, comparisons, moves));
    return frames;
  }

  function traceSelection(input) {
    const a = input.slice();
    const frames = [start(a, 'Selection sort')];
    let comparisons = 0;
    let moves = 0;
    for (let i = 0; i < a.length; i += 1) {
      let min = i;
      for (let j = i + 1; j < a.length; j += 1) {
        comparisons += 1;
        if (a[j] < a[min]) min = j;
        const roles = {};
        for (let k = 0; k < i; k += 1) roles[k] = 'success';
        roles[j] = 'candidate';
        roles[min] = 'active';
        frames.push(frame(a, comparisons, moves, roles, 'Compare a[' + j + '] = ' + a[j] + ' with the current minimum a[' + min + '] = ' + a[min] + '; the minimum of the suffix is at index ' + min + '.'));
      }
      const roles = {};
      for (let k = 0; k < i; k += 1) roles[k] = 'success';
      if (min !== i) {
        const tmp = a[i];
        a[i] = a[min];
        a[min] = tmp;
        moves += 2;
        roles[i] = 'active';
        roles[min] = 'candidate';
        frames.push(frame(a, comparisons, moves, roles, 'Swap the suffix minimum ' + a[i] + ' into index ' + i + '; positions 0…' + i + ' are final.'));
      } else {
        roles[i] = 'success';
        frames.push(frame(a, comparisons, moves, roles, 'The minimum is already at index ' + i + '; no swap.'));
      }
    }
    frames.push(finish(a, comparisons, moves));
    return frames;
  }

  function traceMerge(input) {
    const a = input.slice();
    const frames = [start(a, 'Bottom-up merge sort')];
    let comparisons = 0;
    let moves = 0;
    const n = a.length;
    for (let width = 1; width < n; width *= 2) {
      for (let lo = 0; lo < n; lo += 2 * width) {
        const mid = Math.min(lo + width, n);
        const hi = Math.min(lo + 2 * width, n);
        if (mid >= hi) continue;
        const left = a.slice(lo, mid);
        const right = a.slice(mid, hi);
        let i = 0;
        let j = 0;
        let k = lo;
        const rangeRoles = function (activeIndex) {
          const roles = {};
          for (let p = 0; p < n; p += 1) roles[p] = (p >= lo && p < hi) ? 'active' : 'success';
          if (activeIndex !== null) roles[activeIndex] = 'candidate';
          return roles;
        };
        frames.push(frame(a, comparisons, moves, rangeRoles(null), 'Merge [' + lo + ', ' + mid + ') with [' + mid + ', ' + hi + ') at width ' + width + '.'));
        while (i < left.length && j < right.length) {
          comparisons += 1;
          const leftValue = left[i];
          const rightValue = right[j];
          let take;
          if (leftValue <= rightValue) { take = leftValue; i += 1; }
          else { take = rightValue; j += 1; }
          a[k] = take;
          moves += 1;
          frames.push(frame(a, comparisons, moves, rangeRoles(k), 'Compare ' + leftValue + ' with ' + rightValue + '; the smaller front ' + take + ' is written to index ' + k + ', preserving ties from the left run.'));
          k += 1;
        }
        while (i < left.length) {
          a[k] = left[i]; i += 1; moves += 1;
          frames.push(frame(a, comparisons, moves, rangeRoles(k), 'Left run remains: copy ' + a[k] + ' to index ' + k + '.'));
          k += 1;
        }
        while (j < right.length) {
          a[k] = right[j]; j += 1; moves += 1;
          frames.push(frame(a, comparisons, moves, rangeRoles(k), 'Right run remains: copy ' + a[k] + ' to index ' + k + '.'));
          k += 1;
        }
      }
    }
    frames.push(finish(a, comparisons, moves));
    return frames;
  }

  function traceQuickLomuto(input) {
    const a = input.slice();
    const frames = [start(a, 'Quicksort with Lomuto partition')];
    const state = {comparisons: 0, moves: 0};

    function rolesFor(lo, hi, i, j, pivotIndex) {
      const roles = {};
      for (let p = 0; p < a.length; p += 1) roles[p] = (p >= lo && p <= hi) ? 'active' : 'success';
      if (pivotIndex !== null && pivotIndex >= lo) roles[pivotIndex] = 'extra';
      if (i !== null) roles[i] = 'active';
      if (j !== null) roles[j] = 'candidate';
      return roles;
    }

    function sort(lo, hi) {
      if (lo >= hi) return;
      const pivot = a[hi];
      let i = lo;
      frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, i, null, hi), 'Partition [' + lo + ', ' + hi + '] with pivot a[' + hi + '] = ' + pivot + '.'));
      for (let j = lo; j < hi; j += 1) {
        state.comparisons += 1;
        if (a[j] <= pivot) {
          if (i !== j) {
            const tmp = a[i]; a[i] = a[j]; a[j] = tmp; state.moves += 2;
          }
          frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, i, j, hi), 'a[' + j + '] = ' + a[j] + ' ≤ pivot ' + pivot + ': swap it into the ≤ region at index ' + i + '.'));
          i += 1;
        } else {
          frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, i, j, hi), 'a[' + j + '] = ' + a[j] + ' > pivot ' + pivot + ': leave it in the > region.'));
        }
      }
      if (i !== hi) {
        const tmp = a[i]; a[i] = a[hi]; a[hi] = tmp; state.moves += 2;
      }
      frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, i, null, i), 'Place the pivot at index ' + i + '; recurse on [' + lo + ', ' + (i - 1) + '] and [' + (i + 1) + ', ' + hi + '].'));
      sort(lo, i - 1);
      sort(i + 1, hi);
    }

    sort(0, a.length - 1);
    frames.push(finish(a, state.comparisons, state.moves));
    return frames;
  }

  function traceQuickHoare(input) {
    const a = input.slice();
    const frames = [start(a, 'Quicksort with Hoare partition')];
    const state = {comparisons: 0, moves: 0};

    function rolesFor(lo, hi, i, j, p) {
      const roles = {};
      for (let p2 = 0; p2 < a.length; p2 += 1) roles[p2] = (p2 >= lo && p2 <= hi) ? 'active' : 'success';
      if (p >= lo) roles[p] = 'extra';
      if (i >= lo && i <= hi) roles[i] = 'candidate';
      if (j >= lo && j <= hi) roles[j] = 'candidate';
      return roles;
    }

    function sort(lo, hi) {
      if (lo >= hi) return;
      const p = a[lo];
      let i = lo - 1;
      let j = hi + 1;
      frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, lo, lo, lo), 'Partition [' + lo + ', ' + hi + '] around pivot a[' + lo + '] = ' + p + ' with two pointers.'));
      for (;;) {
        do { i += 1; state.comparisons += 1; } while (a[i] < p);
        do { j -= 1; state.comparisons += 1; } while (a[j] > p);
        if (i >= j) {
          frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, i, j, lo), 'Pointers cross at i = ' + i + ', j = ' + j + '; the left part ends at ' + j + '.'));
          sort(lo, j);
          sort(j + 1, hi);
          return;
        }
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp; state.moves += 2;
        frames.push(frame(a, state.comparisons, state.moves, rolesFor(lo, hi, i, j, lo), 'a[' + i + '] = ' + a[i] + ' and a[' + j + '] = ' + a[j] + ' are on the wrong sides; swap them.'));
      }
    }

    sort(0, a.length - 1);
    frames.push(finish(a, state.comparisons, state.moves));
    return frames;
  }

  function traceHeap(input) {
    const a = input.slice();
    const frames = [start(a, 'Heapsort')];
    const state = {comparisons: 0, moves: 0};
    const n = a.length;

    function siftDown(root, end) {
      let i = root;
      for (;;) {
        const left = 2 * i + 1;
        if (left >= end) return;
        let large = left;
        if (left + 1 < end) {
          state.comparisons += 1;
          if (a[left + 1] > a[left]) large = left + 1;
        }
        state.comparisons += 1;
        if (a[large] <= a[i]) return;
        const tmp = a[i]; a[i] = a[large]; a[large] = tmp; state.moves += 2;
        frames.push(frame(a, state.comparisons, state.moves, rolesHeap(i, large, end), 'Sift: swap ' + a[large] + ' up to index ' + i + ' and ' + a[i] + ' down to ' + large + '.'));
        i = large;
      }
    }

    function rolesHeap(i, large, end) {
      const roles = {};
      for (let p = 0; p < n; p += 1) roles[p] = p < end ? 'active' : 'success';
      roles[i] = 'candidate';
      roles[large] = 'candidate';
      return roles;
    }

    for (let i = Math.floor(n / 2) - 1; i >= 0; i -= 1) {
      frames.push(frame(a, state.comparisons, state.moves, rolesHeap(i, i, n), 'Build max-heap: sift down from index ' + i + '.'));
      siftDown(i, n);
    }
    frames.push(frame(a, state.comparisons, state.moves, rolesHeap(0, 0, n), 'Max-heap built: the largest element is at index 0.'));
    for (let end = n - 1; end > 0; end -= 1) {
      const tmp = a[0]; a[0] = a[end]; a[end] = tmp; state.moves += 2;
      frames.push(frame(a, state.comparisons, state.moves, (function () {
        const roles = {};
        for (let p = 0; p < n; p += 1) roles[p] = p > end ? 'success' : 'active';
        roles[end] = 'success';
        return roles;
      })(), 'Move the maximum ' + a[end] + ' to index ' + end + '; the suffix from ' + end + ' is sorted.'));
      siftDown(0, end);
    }
    frames.push(finish(a, state.comparisons, state.moves));
    return frames;
  }

  /**
   * Sort labelled records by key with insertion sort and with selection sort,
   * for the stability comparison. Returns the two output orders and whether each
   * preserves the input order of equal keys.
   */
  function stabilityDemo(records) {
    const input = records.map(function (r) { return {key: r.key, payload: r.payload}; });
    const insertion = input.slice();
    for (let i = 1; i < insertion.length; i += 1) {
      const key = insertion[i];
      let j = i - 1;
      while (j >= 0 && insertion[j].key > key.key) { insertion[j + 1] = insertion[j]; j -= 1; }
      insertion[j + 1] = key;
    }
    const selection = input.slice();
    for (let i = 0; i < selection.length; i += 1) {
      let min = i;
      for (let j = i + 1; j < selection.length; j += 1) if (selection[j].key < selection[min].key) min = j;
      if (min !== i) { const tmp = selection[i]; selection[i] = selection[min]; selection[min] = tmp; }
    }
    function stable(out) {
      const keys = input.map(function (r) { return String(r.key); }).filter(function (key, index, all) { return all.indexOf(key) === index; });
      for (const key of keys) {
        const inputOrder = input.filter(function (r) { return String(r.key) === key; }).map(function (r) { return r.payload; });
        const outputOrder = out.filter(function (r) { return String(r.key) === key; }).map(function (r) { return r.payload; });
        if (inputOrder.join('') !== outputOrder.join('')) return false;
      }
      return true;
    }
    return {input: input, insertion: insertion, selection: selection, insertionStable: stable(insertion), selectionStable: stable(selection)};
  }

  /** Final comparison and write counts of one trace, without retaining the frames. */
  function counts(kind, values) {
    const frames = trace(kind, values);
    const last = frames[frames.length - 1];
    return {comparisons: last.comparisons, moves: last.moves};
  }

  function sort(kind, values) {
    const frames = trace(kind, values);
    return frames[frames.length - 1].array;
  }

  function trace(kind, values) {
    const input = Array.isArray(values) ? values.slice() : [];
    if (kind === 'insertion') return traceInsertion(input);
    if (kind === 'selection') return traceSelection(input);
    if (kind === 'merge') return traceMerge(input);
    if (kind === 'quick-lomuto') return traceQuickLomuto(input);
    if (kind === 'quick-hoare') return traceQuickHoare(input);
    if (kind === 'heap') return traceHeap(input);
    throw new RangeError('unknown sort kind: ' + kind);
  }

  function leaf(perm, depth) {
    return {kind: 'leaf', perm: perm, depth: depth};
  }

  function decisionTree3() {
    return {
      kind: 'compare', pair: [0, 1], depth: 0,
      yes: {
        kind: 'compare', pair: [1, 2], depth: 1,
        yes: leaf('abc', 2),
        no: {
          kind: 'compare', pair: [0, 2], depth: 2,
          yes: leaf('acb', 3),
          no: leaf('cab', 3)
        }
      },
      no: {
        kind: 'compare', pair: [0, 2], depth: 1,
        yes: leaf('bac', 2),
        no: {
          kind: 'compare', pair: [1, 2], depth: 2,
          yes: leaf('bca', 3),
          no: leaf('cba', 3)
        }
      }
    };
  }

  function decisionPath(tree, order) {
    const values = {};
    for (let i = 0; i < order.length; i += 1) {
      values[i] = order.indexOf(String.fromCharCode(97 + i));
    }
    let node = tree;
    const path = [];
    while (node.kind === 'compare') {
      const goYes = values[node.pair[0]] < values[node.pair[1]];
      path.push({depth: node.depth, pair: node.pair, yes: goYes, label: 'a[' + node.pair[0] + '] ' + (goYes ? '<' : '≥') + ' a[' + node.pair[1] + ']'});
      node = goYes ? node.yes : node.no;
    }
    return {leaf: node.perm, comparisons: path.length, path: path};
  }

  function parseValues(text, opts) {
    const options = opts || {};
    const maxLength = options.maxLength === undefined ? 12 : options.maxLength;
    const min = options.min === undefined ? -99 : options.min;
    const max = options.max === undefined ? 999 : options.max;
    const raw = String(text === undefined || text === null ? '' : text).trim();
    if (raw === '') return {values: null, error: 'Enter at least one integer.'};
    const parts = raw.split(/[\s,]+/).filter(function (part) { return part.length > 0; });
    if (parts.length > maxLength) return {values: null, error: 'At most ' + maxLength + ' values; this input has ' + parts.length + '.'};
    const values = [];
    for (let i = 0; i < parts.length; i += 1) {
      if (!/^-?\d+$/.test(parts[i])) return {values: null, error: '“' + parts[i] + '” is not an integer.'};
      const value = Number(parts[i]);
      if (value < min || value > max) return {values: null, error: 'Values must lie in [' + min + ', ' + max + ']; got ' + value + '.'};
      values.push(value);
    }
    return {values: values, error: ''};
  }

  dsa.sorts = {
    KINDS: KINDS,
    trace: trace,
    counts: counts,
    stabilityDemo: stabilityDemo,
    sort: sort,
    parseValues: parseValues,
    traceInsertion: traceInsertion,
    traceSelection: traceSelection,
    traceMerge: traceMerge,
    traceQuickLomuto: traceQuickLomuto,
    traceQuickHoare: traceQuickHoare,
    traceHeap: traceHeap,
    decisionTree3: decisionTree3,
    decisionPath: decisionPath
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
