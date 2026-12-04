/*!
 * LearningSpace DSA — binary max-heaps, build-heap counters and heapsort traces.
 * `Lab.dsa.heaps` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.heaps.isHeap(values) -> boolean
 *   Lab.dsa.heaps.traceBuild(values) -> Frame[]
 *   Lab.dsa.heaps.traceInsert(values, key) -> Frame[]
 *   Lab.dsa.heaps.traceExtractMax(values) -> Frame[]
 *   Lab.dsa.heaps.traceHeapsort(values) -> Frame[]
 *   Lab.dsa.heaps.buildCounts(values) -> {topDown: {comparisons, swaps}, bottomUp: {comparisons, swaps}}
 *   Lab.dsa.heaps.heapHeight(n) -> floor(log2 n), or -1 for n = 0
 *
 * Frame fields: {array, roles, comparisons, swaps, message, done, phase, result}.
 * `roles` maps heap index to a semantic role. Comparisons count child comparisons
 * and parent/child comparisons; a swap counts as one exchange (two writes).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function isHeap(values) {
    for (let i = 1; i < values.length; i += 1) {
      const parent = (i - 1) >>> 1;
      if (values[parent] < values[i]) return false;
    }
    return true;
  }

  function frame(a, roles, comparisons, swaps, phase, message, done, result) {
    return {
      array: a.slice(), roles: roles || {}, comparisons: comparisons, swaps: swaps,
      phase: phase, message: message, done: !!done, result: result === undefined ? null : result
    };
  }

  function rolesRange(n, end, extra) {
    const roles = {};
    for (let i = 0; i < n; i += 1) roles[i] = i < end ? 'active' : 'success';
    if (extra) {
      for (const key of Object.keys(extra)) roles[key] = extra[key];
    }
    return roles;
  }

  function compareSwap(a, i, j) {
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }

  function siftDown(a, root, end, state, frames, label) {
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
      if (a[large] <= a[i]) {
        frames.push(frame(a, rolesRange(a.length, end, {[i]: 'candidate', [large]: 'candidate'}), state.comparisons, state.swaps,
          'sift', label + ': a[' + i + '] = ' + a[i] + ' is at least its larger child a[' + large + '] = ' + a[large] + '; the subtree is a heap.', false));
        return;
      }
      compareSwap(a, i, large);
      state.swaps += 1;
      frames.push(frame(a, rolesRange(a.length, end, {[i]: 'candidate', [large]: 'candidate'}), state.comparisons, state.swaps,
        'sift', label + ': swap ' + a[large] + ' up to index ' + i + ' and ' + a[i] + ' down to index ' + large + '.', false));
      i = large;
    }
  }

  function traceBuild(input) {
    const a = input.slice();
    const state = {comparisons: 0, swaps: 0};
    const frames = [frame(a, {}, 0, 0, 'build', 'Build a max-heap bottom-up: sift down every internal node from the last one to the root.', false)];
    if (a.length > 1) {
      for (let i = (a.length >>> 1) - 1; i >= 0; i -= 1) {
        frames.push(frame(a, {[i]: 'candidate'}, state.comparisons, state.swaps, 'build', 'Sift down from index ' + i + ' (value ' + a[i] + ').', false));
        siftDown(a, i, a.length, state, frames, 'Build');
      }
    }
    frames.push(frame(a, rolesRange(a.length, a.length), state.comparisons, state.swaps, 'done', 'The max-heap is built: a[0] = ' + (a.length ? a[0] : '—') + ' is the maximum.', true, a.slice()));
    return frames;
  }

  function traceInsert(input, key) {
    const a = input.slice();
    const state = {comparisons: 0, swaps: 0};
    const frames = [frame(a, {}, 0, 0, 'insert', 'Insert ' + key + ' at the end of the array, then sift it up.', false)];
    if (!isHeap(a)) throw new RangeError('insert requires a valid max-heap');
    a.push(key);
    let i = a.length - 1;
    frames.push(frame(a, {[i]: 'candidate'}, 0, 0, 'insert', 'Place ' + key + ' at index ' + i + ' and compare with its parent.', false));
    while (i > 0) {
      const parent = (i - 1) >>> 1;
      state.comparisons += 1;
      if (a[i] <= a[parent]) {
        frames.push(frame(a, rolesRange(a.length, a.length, {[i]: 'candidate', [parent]: 'candidate'}), state.comparisons, state.swaps,
          'insert', 'a[' + i + '] = ' + a[i] + ' is at most its parent a[' + parent + '] = ' + a[parent] + '; the heap property holds.', false));
        break;
      }
      compareSwap(a, i, parent);
      state.swaps += 1;
      frames.push(frame(a, rolesRange(a.length, a.length, {[i]: 'candidate', [parent]: 'candidate'}), state.comparisons, state.swaps,
        'insert', 'a[' + i + '] = ' + a[i] + ' is greater than its parent; swap with index ' + parent + '.', false));
      i = parent;
    }
    frames.push(frame(a, rolesRange(a.length, a.length), state.comparisons, state.swaps, 'done', 'Inserted ' + key + '; the heap property holds.', true, a.slice()));
    return frames;
  }

  function traceExtractMax(input) {
    const a = input.slice();
    if (!isHeap(a)) throw new RangeError('extract requires a valid max-heap');
    const state = {comparisons: 0, swaps: 0};
    const frames = [frame(a, rolesRange(a.length, a.length), 0, 0, 'extract', 'Extract the maximum a[0] = ' + (a.length ? a[0] : '—') + '.', false)];
    if (a.length === 0) {
      frames[0].done = true;
      frames[0].result = null;
      frames[0].message = 'The heap is empty; there is no maximum.';
      return frames;
    }
    const maximum = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      frames.push(frame(a, rolesRange(a.length, a.length, {0: 'candidate'}), state.comparisons, state.swaps, 'extract', 'Move the last value ' + last + ' to the root and sift it down over the shortened heap.', false));
      siftDown(a, 0, a.length, state, frames, 'Extract');
    }
    frames.push(frame(a, rolesRange(a.length, a.length), state.comparisons, state.swaps, 'done', 'Returned ' + maximum + '; the remaining array is a max-heap.', true, maximum));
    return frames;
  }

  function traceHeapsort(input) {
    const a = input.slice();
    const state = {comparisons: 0, swaps: 0};
    const frames = [frame(a, {}, 0, 0, 'build', 'Heapsort: first build a max-heap in the array.', false)];
    for (let i = (a.length >>> 1) - 1; i >= 0; i -= 1) siftDown(a, i, a.length, state, frames, 'Build');
    frames.push(frame(a, rolesRange(a.length, a.length), state.comparisons, state.swaps, 'build-done', 'Max-heap built; the maximum is at index 0.', false));
    for (let end = a.length - 1; end > 0; end -= 1) {
      compareSwap(a, 0, end);
      state.swaps += 1;
      frames.push(frame(a, rolesRange(a.length, end, {[end]: 'success'}), state.comparisons, state.swaps, 'extract', 'Move the maximum ' + a[end] + ' to index ' + end + '; the suffix from ' + end + ' is final.', false));
      siftDown(a, 0, end, state, frames, 'Heapify prefix');
    }
    frames.push(frame(a, rolesRange(a.length, 0), state.comparisons, state.swaps, 'done', 'Sorted: [' + a.join(', ') + '].', true, a.slice()));
    return frames;
  }

  function buildCounts(input) {
    const values = input.slice();
    const bottom = {comparisons: 0, swaps: 0};
    const a = values.slice();
    for (let i = (a.length >>> 1) - 1; i >= 0; i -= 1) siftDown(a, i, a.length, bottom, [], 'count');
    const top = {comparisons: 0, swaps: 0};
    const b = [];
    for (const value of values) {
      b.push(value);
      let i = b.length - 1;
      while (i > 0) {
        const parent = (i - 1) >>> 1;
        top.comparisons += 1;
        if (b[i] <= b[parent]) break;
        compareSwap(b, i, parent);
        top.swaps += 1;
        i = parent;
      }
    }
    return {topDown: top, bottomUp: bottom};
  }

  function heapHeight(n) {
    return n <= 0 ? -1 : Math.floor(Math.log2(n));
  }

  dsa.heaps = {
    isHeap: isHeap,
    traceBuild: traceBuild,
    traceInsert: traceInsert,
    traceExtractMax: traceExtractMax,
    traceHeapsort: traceHeapsort,
    buildCounts: buildCounts,
    heapHeight: heapHeight
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
