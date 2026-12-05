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
 *   Lab.dsa.heaps.indexInfo(values, i, convention) -> parent/children and checks
 *   Lab.dsa.heaps.buildWork(n) -> per-height node counts, work and 2n bound
 *   Lab.dsa.heaps.traceDecreaseKey(values, i, value) -> Frame[]
 *   Lab.dsa.heaps.topK(values, k) -> {result, comparisons, swaps}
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


  /* ------------------------------------------------------------------ *
   * Teaching additions: index arithmetic in both conventions, the
   * per-height build-heap work, decrease-key traces and top-k counts.
   * ------------------------------------------------------------------ */

  function indexInfo(values, index, convention) {
    const n = values.length;
    const one = convention === 'one';
    const parent = one ? Math.floor(index / 2) : Math.floor((index - 1) / 2);
    const left = one ? 2 * index : 2 * index + 1;
    const right = one ? 2 * index + 1 : 2 * index + 2;
    function at(j) { return j >= 0 && j < n ? values[j] : null; }
    const parentValue = index > 0 ? at(parent) : null;
    const parentOk = index === 0 || (parentValue !== null && parentValue >= values[index]);
    return {
      index: index, convention: one ? 'one' : 'zero', n: n,
      parent: parent, left: left, right: right,
      parentValue: parentValue, leftValue: at(left), rightValue: at(right),
      parentOk: parentOk,
      leftExists: left < n, rightExists: right < n
    };
  }

  function completeHeights(n) {
    const heights = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i -= 1) {
      const left = 2 * i + 1;
      const right = left + 1;
      if (left < n) {
        heights[i] = 1 + Math.max(heights[left], right < n ? heights[right] : -1);
      }
    }
    return heights;
  }

  function buildWork(n) {
    const heights = completeHeights(n);
    const counts = new Map();
    for (const h of heights) counts.set(h, (counts.get(h) || 0) + 1);
    const rows = [];
    let total = 0;
    for (let h = 0; h <= heapHeight(n); h += 1) {
      const count = counts.get(h) || 0;
      rows.push({height: h, count: count, work: count * h});
      total += count * h;
    }
    return {n: n, rows: rows, totalWork: total, comparisons: 2 * total, bound: 2 * n, height: heapHeight(n)};
  }

  function traceDecreaseKey(input, index, newValue) {
    if (!isHeap(input)) throw new RangeError('decrease-key requires a valid max-heap');
    if (!(index >= 0 && index < input.length)) throw new RangeError('index out of range');
    if (!(newValue < input[index])) throw new RangeError('decrease-key needs a smaller value');
    const a = input.slice();
    const state = {comparisons: 0, swaps: 0};
    const frames = [frame(a, {}, 0, 0, 'decrease', 'Decrease the key at index ' + index + ' from ' + a[index] + ' to ' + newValue + ' through the index map.', false)];
    a[index] = newValue;
    frames.push(frame(a, {[index]: 'candidate'}, 0, 0, 'decrease', 'The entry is now ' + newValue + '; in a max-heap a smaller key can only violate the property with its children, so sift down.', false));
    let i = index;
    for (;;) {
      const left = 2 * i + 1;
      if (left >= a.length) break;
      let large = left;
      if (left + 1 < a.length) {
        state.comparisons += 1;
        if (a[left + 1] > a[left]) large = left + 1;
      }
      state.comparisons += 1;
      if (a[large] <= a[i]) {
        frames.push(frame(a, {[i]: 'candidate', [large]: 'candidate'}, state.comparisons, state.swaps,
          'decrease', 'a[' + i + '] = ' + a[i] + ' is at least its larger child ' + a[large] + '; the heap property is restored.', false));
        break;
      }
      compareSwap(a, i, large);
      state.swaps += 1;
      frames.push(frame(a, {[i]: 'candidate', [large]: 'candidate'}, state.comparisons, state.swaps,
        'decrease', 'Swap ' + a[i] + ' up to index ' + i + ' and the decreased key down to index ' + large + '.', false));
      i = large;
    }
    frames.push(frame(a, {}, state.comparisons, state.swaps, 'done', 'Decreased key; the array is a max-heap again.', true, a.slice()));
    if (frames.length === 2) {
      frames[frames.length - 1] = frame(a, {}, state.comparisons, state.swaps, 'done',
        'The decreased key has no larger child; the heap property already holds.', true, a.slice());
    }
    return frames;
  }

  function siftDownMin(a, root, end, state) {
    let i = root;
    for (;;) {
      const left = 2 * i + 1;
      if (left >= end) return;
      let small = left;
      if (left + 1 < end) {
        state.comparisons += 1;
        if (a[left + 1] < a[left]) small = left + 1;
      }
      state.comparisons += 1;
      if (a[small] >= a[i]) return;
      compareSwap(a, i, small);
      state.swaps += 1;
      i = small;
    }
  }

  function topK(values, k) {
    if (!(k >= 0 && k <= values.length)) throw new RangeError('k out of range');
    const state = {comparisons: 0, swaps: 0};
    const heap = [];
    for (const value of values) {
      if (heap.length < k) {
        heap.push(value);
        let i = heap.length - 1;
        while (i > 0) {
          const parent = (i - 1) >>> 1;
          state.comparisons += 1;
          if (heap[parent] <= heap[i]) break;
          compareSwap(heap, i, parent);
          state.swaps += 1;
          i = parent;
        }
      } else if (k > 0) {
        state.comparisons += 1;
        if (value > heap[0]) {
          heap[0] = value;
          siftDownMin(heap, 0, heap.length, state);
        }
      }
    }
    return {result: heap.slice().sort(function (a, b) { return b - a; }), comparisons: state.comparisons, swaps: state.swaps};
  }

  dsa.heaps = {
    indexInfo: indexInfo,
    buildWork: buildWork,
    traceDecreaseKey: traceDecreaseKey,
    topK: topK,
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
