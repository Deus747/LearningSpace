/*!
 * Lesson logic — DSA 15: heaps and priority queues.
 *
 * Pure API (Node-safe, no DOM):
 *   parentIndex(i) | leftIndex(i) | rightIndex(i) -> array index (or -1 for a
 *       parent of the root)
 *   isHeap(values) -> boolean; max-heap order for every parent/child pair
 *   siftUp(values, index) -> {heap, comparisons, swaps}
 *   siftDown(values, index, size?) -> {heap, comparisons, swaps}
 *   heapify(values) -> {heap, comparisons, swaps}   bottom-up, O(n)
 *   push(values, value) -> {heap, comparisons, swaps}
 *   pop(values) -> {heap, removed, comparisons, swaps}
 *   heapSort(values) -> {heap, comparisons, swaps}
 *   topK(values, k) -> {values, comparisons}  k largest, ascending
 *   heapFrames(values, action, arg?) -> frame[]
 *       action: 'build' | 'push' | 'pop' | 'sort'
 *       frame = {action, kind, heap, roles, swapPair, comparisons, swaps,
 *                removed, message}
 *
 * All arrays are max-heaps. Inputs are never mutated: each operation copies
 * the array before changing it. `comparisons` counts value comparisons;
 * `swaps` counts exchanges performed by sifting, and heapSort's extraction
 * exchanges are included. `heapFrames('push', ...)` expects `values` to
 * already satisfy the heap order; the other actions do not.
 *
 * Frame shape is plain data so the lesson can feed the same frame to an
 * ArrayView (array layout) and a TreeView (implicit complete tree). Roles are
 * index -> role and `swapPair` is [i, j] or null.
 *
 * DOM (requires core.js, array-viz.js and tree-viz.js):
 *   Mounts #heaps-and-priority-queues-lab: ArrayView + TreeView, readouts,
 *   legend and a Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  function checkArray(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    return values;
  }

  function parentIndex(index) {
    return index <= 0 ? -1 : Math.floor((index - 1) / 2);
  }

  function leftIndex(index) {
    return 2 * index + 1;
  }

  function rightIndex(index) {
    return 2 * index + 2;
  }

  function swap(a, i, j) {
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }

  function isHeap(values) {
    checkArray(values);
    for (let i = 1; i < values.length; i += 1) {
      const parent = parentIndex(i);
      if (values[parent] < values[i]) return false;
    }
    return true;
  }

  function siftUpRun(heap, index, stats, onEvent) {
    let i = index;
    while (i > 0) {
      const parent = parentIndex(i);
      stats.comparisons += 1;
      if (onEvent) {
        onEvent({
          type: 'compare', node: parent, child: i,
          nodeValue: heap[parent], childValue: heap[i], greater: heap[i] > heap[parent]
        });
      }
      if (heap[i] <= heap[parent]) return;
      const childValue = heap[i];
      const parentValue = heap[parent];
      swap(heap, i, parent);
      stats.swaps += 1;
      if (onEvent) {
        onEvent({type: 'swap', a: parent, b: i, valueA: parentValue, valueB: childValue});
      }
      i = parent;
    }
  }

  function siftDownRun(heap, index, size, stats, onEvent) {
    let i = index;
    while (true) {
      let largest = i;
      const left = leftIndex(i);
      const right = rightIndex(i);
      if (left < size) {
        stats.comparisons += 1;
        if (onEvent) {
          onEvent({
            type: 'compare', node: largest, child: left,
            nodeValue: heap[largest], childValue: heap[left], greater: heap[left] > heap[largest]
          });
        }
        if (heap[left] > heap[largest]) largest = left;
      }
      if (right < size) {
        stats.comparisons += 1;
        if (onEvent) {
          onEvent({
            type: 'compare', node: largest, child: right,
            nodeValue: heap[largest], childValue: heap[right], greater: heap[right] > heap[largest]
          });
        }
        if (heap[right] > heap[largest]) largest = right;
      }
      if (largest === i) return;
      const leftValue = heap[i];
      const rightValue = heap[largest];
      swap(heap, i, largest);
      stats.swaps += 1;
      if (onEvent) {
        onEvent({type: 'swap', a: i, b: largest, valueA: leftValue, valueB: rightValue});
      }
      i = largest;
    }
  }

  function heapifyRun(heap, stats, onEvent) {
    for (let i = Math.floor(heap.length / 2) - 1; i >= 0; i -= 1) {
      siftDownRun(heap, i, heap.length, stats, onEvent);
    }
  }

  function siftUp(values, index) {
    const heap = checkArray(values).slice();
    if (!Number.isInteger(index) || index < 0 || index >= heap.length) {
      throw new RangeError('index must be an integer inside the heap');
    }
    const stats = {comparisons: 0, swaps: 0};
    siftUpRun(heap, index, stats, null);
    return {heap: heap, comparisons: stats.comparisons, swaps: stats.swaps};
  }

  function siftDown(values, index, size) {
    const heap = checkArray(values).slice();
    const limit = size === undefined ? heap.length : size;
    if (!Number.isInteger(index) || index < 0 || index >= limit) {
      throw new RangeError('index must be an integer inside the active heap');
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > heap.length) {
      throw new RangeError('size must be an integer in [1, heap.length]');
    }
    const stats = {comparisons: 0, swaps: 0};
    siftDownRun(heap, index, limit, stats, null);
    return {heap: heap, comparisons: stats.comparisons, swaps: stats.swaps};
  }

  /** Turn an arbitrary array into a max-heap in O(n) comparisons. */
  function heapify(values) {
    const heap = checkArray(values).slice();
    const stats = {comparisons: 0, swaps: 0};
    heapifyRun(heap, stats, null);
    return {heap: heap, comparisons: stats.comparisons, swaps: stats.swaps};
  }

  function push(values, value) {
    const heap = checkArray(values).slice();
    heap.push(value);
    const stats = {comparisons: 0, swaps: 0};
    siftUpRun(heap, heap.length - 1, stats, null);
    return {heap: heap, comparisons: stats.comparisons, swaps: stats.swaps};
  }

  function pop(values) {
    const heap = checkArray(values).slice();
    if (heap.length === 0) {
      return {heap: [], removed: null, comparisons: 0, swaps: 0};
    }
    const removed = heap[0];
    const last = heap.pop();
    const stats = {comparisons: 0, swaps: 0};
    if (heap.length > 0) {
      heap[0] = last;
      siftDownRun(heap, 0, heap.length, stats, null);
    }
    return {heap: heap, removed: removed, comparisons: stats.comparisons, swaps: stats.swaps};
  }

  function heapSort(values) {
    const heap = checkArray(values).slice();
    const stats = {comparisons: 0, swaps: 0};
    heapifyRun(heap, stats, null);
    for (let end = heap.length - 1; end > 0; end -= 1) {
      swap(heap, 0, end);
      stats.swaps += 1;
      siftDownRun(heap, 0, end, stats, null);
    }
    return {heap: heap, comparisons: stats.comparisons, swaps: stats.swaps};
  }

  function siftDownMinRun(heap, index, size, stats) {
    let i = index;
    while (true) {
      let smallest = i;
      const left = leftIndex(i);
      const right = rightIndex(i);
      if (left < size) {
        stats.comparisons += 1;
        if (heap[left] < heap[smallest]) smallest = left;
      }
      if (right < size) {
        stats.comparisons += 1;
        if (heap[right] < heap[smallest]) smallest = right;
      }
      if (smallest === i) return;
      swap(heap, i, smallest);
      stats.swaps += 1;
      i = smallest;
    }
  }

  /** Return the k largest values in ascending order using a size-k min-heap. */
  function topK(values, k) {
    const array = checkArray(values);
    if (!Number.isInteger(k) || k < 0) throw new RangeError('k must be a non-negative integer');
    const stats = {comparisons: 0, swaps: 0};
    if (k === 0) return {values: [], comparisons: 0};
    if (k >= array.length) {
      const sorted = array.slice().sort(function (a, b) { return a - b; });
      return {values: sorted, comparisons: 0};
    }
    const heap = array.slice(0, k);
    for (let i = Math.floor(heap.length / 2) - 1; i >= 0; i -= 1) {
      siftDownMinRun(heap, i, heap.length, stats);
    }
    for (let i = k; i < array.length; i += 1) {
      stats.comparisons += 1;
      if (array[i] > heap[0]) {
        heap[0] = array[i];
        siftDownMinRun(heap, 0, heap.length, stats);
      }
    }
    heap.sort(function (a, b) { return a - b; });
    return {values: heap, comparisons: stats.comparisons};
  }

  const ACTIONS = ['build', 'push', 'pop', 'sort'];

  function frameBase(action, heap, stats, kind, roles, swapPair, message, removed) {
    return {
      action: action,
      kind: kind,
      heap: heap.slice(),
      roles: roles || {},
      swapPair: Array.isArray(swapPair) ? swapPair.slice() : null,
      comparisons: stats.comparisons,
      swaps: stats.swaps,
      removed: removed === undefined ? null : removed,
      message: message
    };
  }

  /**
   * Produce a deterministic frame sequence for the lesson lab.
   * `build` and `sort` start from any array; `push` expects a valid heap.
   */
  function heapFrames(values, action, arg) {
    const input = checkArray(values);
    if (!ACTIONS.includes(action)) throw new TypeError('Unknown heap action: ' + action);
    if (action === 'push' && (typeof arg !== 'number' || !Number.isFinite(arg))) {
      throw new TypeError('push needs a finite numeric value');
    }
    const heap = input.slice();
    const stats = {comparisons: 0, swaps: 0};
    const frames = [];

    frames.push(frameBase(action, heap, stats, 'start', {}, null,
      action === 'build'
        ? 'Start from the array; a complete tree is already implied by the indices.'
        : action === 'push'
          ? 'Start from a valid max-heap; the new value will be appended at the next free slot.'
          : action === 'pop'
            ? 'Start from a valid max-heap; the root is the maximum.'
            : 'Start from a valid max-heap; repeated extraction sorts the array in place.'));

    function record(event) {
      if (event.type === 'compare') {
        const roles = {};
        roles[event.node] = 'candidate';
        roles[event.child] = 'active';
        frames.push(frameBase(action, heap, stats, 'compare', roles, null,
          'Compare ' + event.childValue + ' at index ' + event.child + ' with ' +
          event.nodeValue + ' at index ' + event.node + ': ' +
          (event.greater
            ? event.childValue + ' is larger, so it becomes the candidate.'
            : event.nodeValue + ' is at least as large, so this side stays put.'),
          null));
      } else if (event.type === 'swap') {
        const roles = {};
        roles[event.a] = 'active';
        roles[event.b] = 'candidate';
        frames.push(frameBase(action, heap, stats, 'swap', roles, [event.a, event.b],
          'Swap ' + event.valueA + ' at index ' + event.a + ' with ' +
          event.valueB + ' at index ' + event.b + '.', null));
      } else if (event.type === 'extractSwap') {
        const roles = {};
        roles[event.a] = 'active';
        roles[event.b] = 'success';
        frames.push(frameBase(action, heap, stats, 'swap', roles, [event.a, event.b],
          'Move ' + event.rootValue + ' from the root to index ' + event.b +
          '; ' + event.endValue + ' takes the root slot.', null));
      } else if (event.type === 'append') {
        const roles = {};
        roles[event.index] = 'active';
        frames.push(frameBase(action, heap, stats, 'append', roles, null,
          'Append ' + heap[event.index] + ' at index ' + event.index + ', then sift up.', null));
      } else if (event.type === 'extract') {
        frames.push(frameBase(action, heap, stats, 'extract', {0: 'success'}, null,
          'Remove the maximum ' + event.removed + ' from index 0; the last value moves into the root.',
          event.removed));
      } else if (event.type === 'move') {
        const roles = {};
        roles[0] = 'active';
        frames.push(frameBase(action, heap, stats, 'move', roles, null,
          'Move ' + heap[0] + ' from the last slot to the root, then sift down.', null));
      } else if (event.type === 'locked') {
        const roles = {};
        for (let i = event.index; i < heap.length; i += 1) roles[i] = 'success';
        frames.push(frameBase(action, heap, stats, 'locked', roles, null,
          'Index ' + event.index + ' now holds ' + heap[event.index] +
          ', the next largest value; the green suffix is final.', null));
      }
    }

    if (action === 'build') {
      heapifyRun(heap, stats, record);
    } else if (action === 'push') {
      heap.push(arg);
      record({type: 'append', index: heap.length - 1});
      siftUpRun(heap, heap.length - 1, stats, record);
    } else if (action === 'pop') {
      if (heap.length > 0) {
        const removed = heap[0];
        const last = heap.pop();
        record({type: 'extract', removed: removed});
        if (heap.length > 0) {
          heap[0] = last;
          record({type: 'move'});
          siftDownRun(heap, 0, heap.length, stats, record);
        }
      }
    } else {
      heapifyRun(heap, stats, record);
      for (let end = heap.length - 1; end > 0; end -= 1) {
        const rootValue = heap[0];
        const endValue = heap[end];
        swap(heap, 0, end);
        stats.swaps += 1;
        record({type: 'extractSwap', a: 0, b: end, rootValue: rootValue, endValue: endValue});
        siftDownRun(heap, 0, end, stats, record);
        record({type: 'locked', index: end});
      }
    }

    const finalRoles = {};
    if (action === 'sort') {
      for (let i = 0; i < heap.length; i += 1) finalRoles[i] = 'success';
    } else if (heap.length > 0) {
      finalRoles[0] = 'success';
    }
    frames.push(frameBase(action, heap, stats, 'done', finalRoles, null,
      action === 'build'
        ? 'Max-heap built: every parent is at least as large as its children.'
        : action === 'push'
          ? 'Inserted ' + arg + '; the heap order is restored.'
          : action === 'pop'
            ? (heap.length ? 'Extracted the maximum; the new root is ' + heap[0] + '.' : 'The heap is now empty.')
            : 'Sorted in non-decreasing order with heapsort.',
      null));
    return frames;
  }

  Lab.lessons.heapsAndPriorityQueues = {
    parentIndex: parentIndex,
    leftIndex: leftIndex,
    rightIndex: rightIndex,
    isHeap: isHeap,
    siftUp: siftUp,
    siftDown: siftDown,
    heapify: heapify,
    push: push,
    pop: pop,
    heapSort: heapSort,
    topK: topK,
    heapFrames: heapFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const SCENARIOS = {
    build: {values: [4, 10, 3, 5, 1, 8], action: 'build', arg: undefined},
    push: {values: [10, 5, 8, 4, 1, 3], action: 'push', arg: 11},
    pop: {values: [10, 5, 8, 4, 1, 3], action: 'pop', arg: undefined},
    sort: {values: [10, 5, 8, 4, 1, 3], action: 'sort', arg: undefined}
  };

  function mountHeaps(rootNode) {
    const root = rootNode || document.getElementById('heaps-and-priority-queues-lab');
    if (!root) return;
    const scenario = root.querySelector('#heaps-and-priority-queues-scenario');
    const resetButton = root.querySelector('#heaps-and-priority-queues-reset');
    const treeHost = root.querySelector('#heaps-and-priority-queues-tree');
    const arrayHost = root.querySelector('#heaps-and-priority-queues-array');
    const readoutHost = root.querySelector('#heaps-and-priority-queues-readouts');
    const stepperHost = root.querySelector('#heaps-and-priority-queues-steps');
    const legendHost = root.querySelector('#heaps-and-priority-queues-legend');
    const statusEl = root.querySelector('#heaps-and-priority-queues-status');
    if (!scenario || !treeHost || !arrayHost || !readoutHost || !stepperHost || !legendHost) return;
    if (typeof Lab.TreeView !== 'function' || typeof Lab.ArrayView !== 'function') return;

    const treeView = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 60, minGap: 12});
    const arrayView = new Lab.ArrayView(arrayHost, {showIndices: true, wrap: true, maxPerRow: 8});
    const sizeReadout = Lab.readout({label: 'size', value: '0'});
    const rootReadout = Lab.readout({label: 'heap[0]', value: '–'});
    const comparisons = Lab.readout({label: 'comparisons', value: '0'});
    const swaps = Lab.readout({label: 'swaps', value: '0'});
    readoutHost.append(sizeReadout.root, rootReadout.root, comparisons.root, swaps.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'value being compared or moved', glyph: '●'},
      {role: 'candidate', label: 'other side of a comparison / swap partner', glyph: '◐'},
      {role: 'success', label: 'final position', glyph: '✓'},
      {role: 'default', label: 'not involved in this step', glyph: '○'}
    ]));

    function paint(frame) {
      if (!frame) return;
      arrayView.update({
        values: frame.heap,
        roles: frame.roles,
        caption: 'Array layout, size ' + frame.heap.length + '. Index i has children 2i+1 and 2i+2.'
      });
      treeView.update({
        heap: frame.heap,
        roles: frame.roles,
        swapPair: frame.swapPair,
        caption: frame.message
      });
      sizeReadout.set(String(frame.heap.length));
      rootReadout.set(frame.heap.length ? String(frame.heap[0]) : '–');
      comparisons.set(String(frame.comparisons));
      swaps.set(String(frame.swaps));
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function (frame) { return frame.message; }
    });

    function rebuild() {
      const data = SCENARIOS[scenario.value];
      if (!data) return;
      try {
        stepper.setFrames(heapFrames(data.values, data.action, data.arg));
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
      }
    }

    scenario.addEventListener('change', rebuild);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        scenario.value = 'build';
        rebuild();
      });
    }
    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('heaps-and-priority-queues-lab', mountHeaps);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountHeaps(); });
  } else {
    mountHeaps();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
