/*!
 * LearningSpace — L02 Binary Heaps and Priority Queues.
 *
 * Pure logic is exported on `Lab.lessons.binaryHeaps` so it can be unit
 * tested in Node without a DOM. Every interactive operation is expanded into
 * an immutable frame sequence first; `Lab.Stepper` then animates those frames,
 * which keeps Previous / Next / Reset consistent.
 *
 *   Lab.lessons.binaryHeaps = {
 *     parentIndex(i), leftChildIndex(i), rightChildIndex(i),
 *     isValidHeap(heap, kind), kindOrder(a, b, kind),
 *     heapInsertFrames(heap, value, kind?),
 *     heapExtractFrames(heap, kind?),
 *     heapDeleteFrames(heap, index, kind?),
 *     heapDecreaseKeyFrames(heap, index, newValue, kind?),
 *     heapifyFrames(heap, kind?),
 *     heapifyCost(array, kind?), repeatedInsertCost(array, kind?),
 *     runningMedianFrames(stream), samplePermutation(n, seed)
 *   }
 *
 * `kind` is `'min'` (default) or `'max'`. A frame is
 *   {heap, roles, swapPair, compared, message, op, kind, counters, phase}
 * where counters snapshot the comparisons and swaps performed so far.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const MIN = 'min';
  const MAX = 'max';

  function normalizeKind(kind) {
    return kind === MAX ? MAX : MIN;
  }

  function kindWord(kind) {
    return kind === MAX ? 'max' : 'min';
  }

  /** Parent index of i in the implicit complete tree; the root maps to 0. */
  function parentIndex(i) {
    const index = Math.trunc(Number(i));
    if (!Number.isFinite(index) || index <= 0) return 0;
    return Math.floor((index - 1) / 2);
  }

  function leftChildIndex(i) {
    return 2 * Math.trunc(Number(i)) + 1;
  }

  function rightChildIndex(i) {
    return 2 * Math.trunc(Number(i)) + 2;
  }

  /** True when `parent` may sit above `child` in a heap of the given kind. */
  function kindOrder(parent, child, kind) {
    return normalizeKind(kind) === MAX ? parent >= child : parent <= child;
  }

  /** True when a < b for a min-heap, or a > b for a max-heap. */
  function outranks(a, b, kind) {
    return normalizeKind(kind) === MAX ? a > b : a < b;
  }

  function isValidHeap(heap, kind) {
    if (!Array.isArray(heap)) return false;
    const k = normalizeKind(kind);
    for (let i = 1; i < heap.length; i += 1) {
      if (!kindOrder(heap[parentIndex(i)], heap[i], k)) return false;
    }
    return true;
  }

  function swapAt(work, i, j) {
    const temporary = work[i];
    work[i] = work[j];
    work[j] = temporary;
  }

  function formatHeap(heap) {
    return '[' + (Array.isArray(heap) ? heap.join(', ') : '') + ']';
  }

  function formatMedian(value) {
    if (!Number.isFinite(value)) return '–';
    const text = Number(value).toFixed(1);
    return text.endsWith('.0') ? text.slice(0, -2) : text;
  }

  /* ------------------------------------------------------------------ *
   * Frame recorder
   * ------------------------------------------------------------------ */

  function createLog(heap, op, kind) {
    const work = Array.isArray(heap) ? heap.slice() : [];
    const frames = [];
    const counters = {comparisons: 0, swaps: 0};

    function push(roles, message, extra) {
      const cleanRoles = {};
      if (roles && typeof roles === 'object') {
        for (const key of Object.keys(roles)) {
          const index = Number(key);
          if (Number.isInteger(index) && index >= 0) cleanRoles[String(index)] = roles[key];
        }
      }
      const details = extra || {};
      frames.push({
        heap: work.slice(),
        roles: cleanRoles,
        swapPair: Array.isArray(details.swapPair) ? details.swapPair.slice() : null,
        compared: Array.isArray(details.compared) ? details.compared.slice() : null,
        message: String(message),
        op: op,
        kind: kind,
        counters: {comparisons: counters.comparisons, swaps: counters.swaps},
        phase: details.phase || 'step'
      });
    }

    return {work: work, frames: frames, counters: counters, push: push, op: op, kind: kind};
  }

  /* ------------------------------------------------------------------ *
   * Sift primitives (shared by frames and cost measurements)
   * ------------------------------------------------------------------ */

  function siftUp(work, start, kind, counters, onEvent) {
    let i = start;
    while (i > 0) {
      const p = parentIndex(i);
      counters.comparisons += 1;
      const ok = kindOrder(work[p], work[i], kind);
      if (onEvent) onEvent({type: 'decide', i: i, p: p, ok: ok});
      if (ok) break;
      swapAt(work, p, i);
      counters.swaps += 1;
      if (onEvent) onEvent({type: 'swapped', from: i, to: p});
      i = p;
    }
    return i;
  }

  function siftDown(work, start, kind, counters, onEvent) {
    let i = start;
    const n = work.length;
    while (true) {
      const left = leftChildIndex(i);
      if (left >= n) break;
      const right = rightChildIndex(i);
      let child = left;
      if (right < n) {
        counters.comparisons += 1;
        if (outranks(work[right], work[left], kind)) child = right;
        if (onEvent) onEvent({type: 'children', i: i, left: left, right: right, child: child});
      }
      counters.comparisons += 1;
      const ok = kindOrder(work[i], work[child], kind);
      if (onEvent) onEvent({type: 'decide', i: i, child: child, ok: ok});
      if (ok) break;
      swapAt(work, i, child);
      counters.swaps += 1;
      if (onEvent) onEvent({type: 'swapped', from: i, to: child});
      i = child;
    }
    return i;
  }

  function heapPush(work, value, kind, counters) {
    work.push(value);
    siftUp(work, work.length - 1, kind, counters, null);
  }

  function heapPop(work, kind, counters) {
    const top = work[0];
    const last = work.pop();
    if (work.length > 0) {
      work[0] = last;
      siftDown(work, 0, kind, counters, null);
    }
    return top;
  }

  function heapifyInPlace(work, kind, counters) {
    for (let i = Math.floor(work.length / 2) - 1; i >= 0; i -= 1) {
      siftDown(work, i, kind, counters, null);
    }
    return work;
  }

  /* ------------------------------------------------------------------ *
   * Frame loggers for sift events
   * ------------------------------------------------------------------ */

  function comparisonSymbol(kind, ok) {
    if (kind === MAX) return ok ? '≥' : '<';
    return ok ? '≤' : '>';
  }

  function upEventLogger(log) {
    const kind = log.kind;
    return function (event) {
      const work = log.work;
      if (event.type === 'decide') {
        const symbol = comparisonSymbol(kind, event.ok);
        log.push(
          {[event.i]: 'active', [event.p]: 'candidate'},
          'Compare parent ' + work[event.p] + ' (index ' + event.p + ') with child ' +
            work[event.i] + ' (index ' + event.i + '): ' + work[event.p] + ' ' + symbol + ' ' +
            work[event.i] + ' → ' + (event.ok ? 'heap order holds, stop.' : 'swap.'),
          {compared: [event.p, event.i], phase: 'compare'}
        );
      } else if (event.type === 'swapped') {
        log.push(
          {[event.from]: 'candidate', [event.to]: 'candidate'},
          'Swap: ' + work[event.to] + ' moves up to index ' + event.to + '; ' +
            work[event.from] + ' moves down to index ' + event.from + '.',
          {swapPair: [event.from, event.to], phase: 'swap'}
        );
      }
    };
  }

  function downEventLogger(log) {
    const kind = log.kind;
    return function (event) {
      const work = log.work;
      if (event.type === 'children') {
        const pick = kind === MAX ? 'larger' : 'smaller';
        log.push(
          {[event.i]: 'active', [event.left]: 'candidate', [event.right]: 'candidate'},
          'Children of index ' + event.i + ': left ' + work[event.left] + ' (index ' +
            event.left + ') and right ' + work[event.right] + ' (index ' + event.right +
            '). Choose the ' + pick + ' child ' + work[event.child] + ' (index ' +
            event.child + ').',
          {compared: [event.left, event.right], phase: 'choose'}
        );
      } else if (event.type === 'decide') {
        const symbol = comparisonSymbol(kind, event.ok);
        log.push(
          {[event.i]: 'active', [event.child]: 'candidate'},
          'Compare parent ' + work[event.i] + ' (index ' + event.i + ') with child ' +
            work[event.child] + ' (index ' + event.child + '): ' + work[event.i] + ' ' +
            symbol + ' ' + work[event.child] + ' → ' +
            (event.ok ? 'heap order holds, stop.' : 'swap.'),
          {compared: [event.i, event.child], phase: 'compare'}
        );
      } else if (event.type === 'swapped') {
        log.push(
          {[event.from]: 'candidate', [event.to]: 'candidate'},
          'Swap: ' + work[event.to] + ' moves up to index ' + event.to + '; ' +
            work[event.from] + ' moves down to index ' + event.from + '.',
          {swapPair: [event.from, event.to], phase: 'swap'}
        );
      }
    };
  }

  /* ------------------------------------------------------------------ *
   * Public frame generators
   * ------------------------------------------------------------------ */

  function heapInsertFrames(heap, value, kindArg) {
    const kind = normalizeKind(kindArg);
    const log = createLog(heap, 'insert', kind);
    const x = Number(value);
    if (!Number.isFinite(x)) {
      log.push({}, 'Insert failed: the value must be a finite number.', {phase: 'error'});
      return log.frames;
    }
    const index = log.work.length;
    log.work.push(x);
    log.push(
      {[index]: 'active'},
      'Insert ' + x + ' at index ' + index + ', the next free slot; the tree stays complete.',
      {phase: 'insert'}
    );
    const finalIndex = siftUp(log.work, index, kind, log.counters, upEventLogger(log));
    log.push(
      {[finalIndex]: 'success'},
      'Insert complete: ' + x + ' sits at index ' + finalIndex + '. Heap: ' +
        formatHeap(log.work) + '.',
      {phase: 'done'}
    );
    return log.frames;
  }

  function heapExtractFrames(heap, kindArg) {
    const kind = normalizeKind(kindArg);
    const name = kind === MAX ? 'maximum' : 'minimum';
    const log = createLog(heap, 'extract', kind);
    const n = log.work.length;
    if (n === 0) {
      log.push({}, 'Extract failed: the heap is empty.', {phase: 'error'});
      return log.frames;
    }
    const root = log.work[0];
    log.push(
      {0: 'active'},
      'Extract the ' + name + ' ' + root + ' at the root.',
      {phase: 'remove'}
    );
    if (n === 1) {
      log.work.pop();
      log.push({}, 'Extract complete: the heap is now empty.', {phase: 'done'});
      return log.frames;
    }
    const lastIndex = n - 1;
    const last = log.work[lastIndex];
    log.work.pop();
    log.work[0] = last;
    log.push(
      {0: 'active'},
      'Move the last element ' + last + ' (index ' + lastIndex +
        ') to the root; the tree stays complete but the root may violate heap order.',
      {phase: 'move'}
    );
    siftDown(log.work, 0, kind, log.counters, downEventLogger(log));
    log.push(
      {0: 'success'},
      'Extract complete: removed ' + root + '; the new root is ' + log.work[0] +
        '. Heap: ' + formatHeap(log.work) + '.',
      {phase: 'done'}
    );
    return log.frames;
  }

  function heapDeleteFrames(heap, index, kindArg) {
    const kind = normalizeKind(kindArg);
    const log = createLog(heap, 'delete', kind);
    const n = log.work.length;
    const i = Number(index);
    if (n === 0) {
      log.push({}, 'Delete failed: the heap is empty.', {phase: 'error'});
      return log.frames;
    }
    if (!Number.isInteger(i) || i < 0 || i >= n) {
      log.push({}, 'Delete failed: index ' + index + ' is outside 0…' + (n - 1) + '.', {phase: 'error'});
      return log.frames;
    }
    const removed = log.work[i];
    log.push(
      {[i]: 'active'},
      'Delete ' + removed + ' at index ' + i + '.',
      {phase: 'delete'}
    );
    if (n === 1) {
      log.work.pop();
      log.push({}, 'Delete complete: the heap is now empty.', {phase: 'done'});
      return log.frames;
    }
    const lastIndex = n - 1;
    const last = log.work[lastIndex];
    log.work.pop();
    if (i === log.work.length) {
      log.push(
        {},
        'The deleted element was the last slot, so no replacement or sift is needed. Heap: ' +
          formatHeap(log.work) + '.',
        {phase: 'done'}
      );
      return log.frames;
    }
    log.work[i] = last;
    log.push(
      {[i]: 'active'},
      'Replace index ' + i + ' with the last element ' + last +
        '. Compare with the parent to decide whether to sift up or down.',
      {phase: 'replace'}
    );
    let siftUpNeeded = false;
    if (i > 0) {
      const p = parentIndex(i);
      log.counters.comparisons += 1;
      const ok = kindOrder(log.work[p], last, kind);
      const symbol = comparisonSymbol(kind, ok);
      log.push(
        {[i]: 'active', [p]: 'candidate'},
        'Compare parent ' + log.work[p] + ' (index ' + p + ') with the replacement ' +
          last + ' (index ' + i + '): ' + log.work[p] + ' ' + symbol + ' ' + last +
          ' → ' + (ok ? 'parent order holds, so sift down.' : 'the replacement outranks its parent, so sift up.'),
        {compared: [p, i], phase: 'direction'}
      );
      siftUpNeeded = !ok;
    } else {
      log.push(
        {[i]: 'active'},
        'The replacement is at the root, so only sifting down is possible.',
        {phase: 'direction'}
      );
    }
    let finalIndex = i;
    if (siftUpNeeded && i > 0) {
      finalIndex = siftUp(log.work, i, kind, log.counters, upEventLogger(log));
    } else {
      finalIndex = siftDown(log.work, i, kind, log.counters, downEventLogger(log));
    }
    log.push(
      finalIndex >= 0 ? {[finalIndex]: 'success'} : {},
      'Delete complete: removed ' + removed + '. Heap: ' + formatHeap(log.work) + '.',
      {phase: 'done'}
    );
    return log.frames;
  }

  function heapDecreaseKeyFrames(heap, index, newValue, kindArg) {
    const kind = normalizeKind(kindArg);
    const log = createLog(heap, 'decrease', kind);
    const n = log.work.length;
    const i = Number(index);
    const value = Number(newValue);
    if (n === 0) {
      log.push({}, 'Priority update failed: the heap is empty.', {phase: 'error'});
      return log.frames;
    }
    if (!Number.isInteger(i) || i < 0 || i >= n) {
      log.push({}, 'Priority update failed: index ' + index + ' is outside 0…' + (n - 1) + '.', {phase: 'error'});
      return log.frames;
    }
    if (!Number.isFinite(value)) {
      log.push({}, 'Priority update failed: the new value must be a finite number.', {phase: 'error'});
      return log.frames;
    }
    const old = log.work[i];
    const improves = kind === MAX ? value >= old : value <= old;
    if (!improves) {
      log.push(
        {},
        'Priority update failed: in a ' + kindWord(kind) + '-heap an improvement ' +
          (kind === MAX ? 'increases' : 'decreases') + ' the value. ' + old + ' → ' + value +
          ' would move the key the other way, which needs sift down.',
        {phase: 'error'}
      );
      return log.frames;
    }
    log.work[i] = value;
    log.push(
      {[i]: 'active'},
      'Priority update at index ' + i + ': ' + old + ' → ' + value +
        '. An improved key can only violate the parent edge, so sift up.',
      {phase: 'update'}
    );
    const finalIndex = siftUp(log.work, i, kind, log.counters, upEventLogger(log));
    log.push(
      {[finalIndex]: 'success'},
      'Priority update complete: ' + value + ' sits at index ' + finalIndex +
        '. Heap: ' + formatHeap(log.work) + '.',
      {phase: 'done'}
    );
    return log.frames;
  }

  function heapifyFrames(heap, kindArg) {
    const kind = normalizeKind(kindArg);
    const log = createLog(heap, 'heapify', kind);
    const n = log.work.length;
    if (n === 0) {
      log.push({}, 'Heapify on an empty array: nothing to do.', {phase: 'done'});
      return log.frames;
    }
    if (n === 1) {
      log.push({0: 'success'}, 'A single element is already a valid heap.', {phase: 'done'});
      return log.frames;
    }
    const lastParent = Math.floor(n / 2) - 1;
    log.push(
      {},
      'Bottom-up heapify of ' + formatHeap(log.work) + ': start at the last parent, index ' +
        lastParent + ', and work back to the root.',
      {phase: 'start'}
    );
    if (lastParent < 0) {
      log.push({0: 'success'}, 'A single element is already a valid heap.', {phase: 'done'});
      return log.frames;
    }
    for (let i = lastParent; i >= 0; i -= 1) {
      log.push(
        {[i]: 'active'},
        'Sift down index ' + i + ' (value ' + log.work[i] +
          '); both child subtrees are already valid heaps.',
        {phase: 'node'}
      );
      siftDown(log.work, i, kind, log.counters, downEventLogger(log));
      log.push(
        {[i]: 'success'},
        'The subtree rooted at index ' + i + ' is now a valid ' + kindWord(kind) + '-heap.',
        {phase: 'node-done'}
      );
    }
    log.push(
      {0: 'success'},
      'Heapify complete: ' + formatHeap(log.work) + '. Every parent satisfies heap order.',
      {phase: 'done'}
    );
    return log.frames;
  }

  /* ------------------------------------------------------------------ *
   * Cost measurements
   * ------------------------------------------------------------------ */

  function costInput(array, name) {
    const work = Array.isArray(array) ? array.slice() : [];
    for (const value of work) {
      if (!Number.isFinite(value)) {
        throw new TypeError(name + ' requires finite numeric values');
      }
    }
    return work;
  }

  function heapifyCost(array, kindArg) {
    const kind = normalizeKind(kindArg);
    const work = costInput(array, 'heapifyCost');
    const counters = {comparisons: 0, swaps: 0};
    heapifyInPlace(work, kind, counters);
    return {
      n: work.length,
      comparisons: counters.comparisons,
      swaps: counters.swaps,
      heap: work
    };
  }

  function repeatedInsertCost(array, kindArg) {
    const kind = normalizeKind(kindArg);
    const values = costInput(array, 'repeatedInsertCost');
    const work = [];
    const counters = {comparisons: 0, swaps: 0};
    for (const value of values) heapPush(work, value, kind, counters);
    return {
      n: work.length,
      comparisons: counters.comparisons,
      swaps: counters.swaps,
      heap: work
    };
  }

  /* ------------------------------------------------------------------ *
   * Running median with two heaps
   * ------------------------------------------------------------------ */

  function runningMedianFrames(stream) {
    const values = Array.isArray(stream) ? stream.slice() : [];
    const lower = [];
    const upper = [];
    const counters = {comparisons: 0, swaps: 0};
    const frames = [];

    for (let index = 0; index < values.length; index += 1) {
      const x = Number(values[index]);
      if (!Number.isFinite(x)) throw new TypeError('runningMedianFrames requires finite numbers');
      const moves = [];
      if (lower.length === 0 || x <= lower[0]) {
        heapPush(lower, x, MAX, counters);
        moves.push('insert ' + x + ' into the lower max-heap');
      } else {
        heapPush(upper, x, MIN, counters);
        moves.push('insert ' + x + ' into the upper min-heap');
      }
      if (lower.length > upper.length + 1) {
        const moved = heapPop(lower, MAX, counters);
        heapPush(upper, moved, MIN, counters);
        moves.push('move ' + moved + ' from lower to upper');
      } else if (upper.length > lower.length) {
        const moved = heapPop(upper, MIN, counters);
        heapPush(lower, moved, MAX, counters);
        moves.push('move ' + moved + ' from upper to lower');
      }
      const median = lower.length > upper.length
        ? lower[0]
        : (lower[0] + upper[0]) / 2;
      const lowerTop = lower.length ? lower[0] : '–';
      const upperTop = upper.length ? upper[0] : '–';
      frames.push({
        lower: lower.slice(),
        upper: upper.slice(),
        rolesLower: lower.length ? {0: 'active'} : {},
        rolesUpper: upper.length ? {0: 'active'} : {},
        median: median,
        inserted: x,
        index: index,
        message: 'Insert ' + x + ': ' + moves.join('; ') +
          '. Lower ' + formatHeap(lower) + ' (top ' + lowerTop + '); upper ' +
          formatHeap(upper) + ' (top ' + upperTop + '); median = ' +
          formatMedian(median) + '.',
        op: 'median',
        kind: 'two-heaps',
        counters: {comparisons: counters.comparisons, swaps: counters.swaps},
        phase: 'step'
      });
    }
    return frames;
  }

  /* ------------------------------------------------------------------ *
   * Deterministic permutations for the heapify experiment
   * ------------------------------------------------------------------ */

  function samplePermutation(n, seed) {
    const count = Math.max(0, Math.floor(Number(n)));
    const values = [];
    for (let i = 1; i <= count; i += 1) values.push(i);
    if (typeof Lab.rng !== 'function') {
      throw new Error('samplePermutation requires Lab.rng (load rng.js first)');
    }
    return Lab.rng(seed).shuffle(values);
  }

  const api = {
    parentIndex: parentIndex,
    leftChildIndex: leftChildIndex,
    rightChildIndex: rightChildIndex,
    kindOrder: kindOrder,
    isValidHeap: isValidHeap,
    heapInsertFrames: heapInsertFrames,
    heapExtractFrames: heapExtractFrames,
    heapDeleteFrames: heapDeleteFrames,
    heapDecreaseKeyFrames: heapDecreaseKeyFrames,
    heapifyFrames: heapifyFrames,
    heapifyCost: heapifyCost,
    repeatedInsertCost: repeatedInsertCost,
    runningMedianFrames: runningMedianFrames,
    samplePermutation: samplePermutation
  };

  lessons.binaryHeaps = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;

  if (typeof document === 'undefined') return;

  /* ================================================================== *
   * DOM wiring
   * ================================================================== */

  const DEFAULT_HEAP = [1, 3, 2, 7, 4, 5, 6];
  const MAX_DISPLAY = 15;
  const DEFAULT_STREAM = [5, 15, 1, 3, 8, 7, 9, 10, 20, 2];
  const HEAPIFY_EXAMPLE = [9, 4, 7, 1, 8, 2, 6, 3, 5, 0, 11, 10, 13, 12, 14];

  function parseIntegerList(text, maxCount, allowEmpty) {
    const trimmed = String(text === undefined || text === null ? '' : text).trim();
    if (trimmed === '') {
      if (allowEmpty) return {values: []};
      return {error: 'Enter at least one integer.'};
    }
    const parts = trimmed.split(/[\s,]+/).filter(function (part) { return part !== ''; });
    if (parts.length > maxCount) {
      return {error: 'At most ' + maxCount + ' values are supported here.'};
    }
    const values = [];
    for (const part of parts) {
      if (!/^-?\d+$/.test(part)) {
        return {error: '“' + part + '” is not an integer. Use commas or spaces between whole numbers.'};
      }
      const value = Number(part);
      if (!Number.isSafeInteger(value)) return {error: '“' + part + '” is outside the safe integer range.'};
      values.push(value);
    }
    return {values: values};
  }

  function parseIntegerInput(input) {
    const raw = String(input.value === undefined ? '' : input.value).trim();
    if (!/^-?\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  }

  function operationLabel(op, kind) {
    switch (op) {
      case 'insert': return 'Insert';
      case 'extract': return kind === MAX ? 'Extract max' : 'Extract min';
      case 'delete': return 'Delete';
      case 'decrease': return 'Priority update';
      case 'heapify': return 'Build heap from list';
      case 'idle': return 'Ready';
      default: return String(op);
    }
  }

  function idleFrames(heap, kind) {
    return [{
      heap: heap.slice(),
      roles: heap.length ? {0: 'active'} : {},
      swapPair: null,
      compared: null,
      message: 'Ready: ' + kindWord(kind) + '-heap ' + formatHeap(heap) +
        '. Choose an operation below.',
      op: 'idle',
      kind: kind,
      counters: {comparisons: 0, swaps: 0},
      phase: 'idle'
    }];
  }

  function focusIndex(frame) {
    if (!frame || !frame.roles) return null;
    const order = ['active', 'candidate', 'success'];
    for (const role of order) {
      for (const key of Object.keys(frame.roles)) {
        if (frame.roles[key] === role) return Number(key);
      }
    }
    return null;
  }

  function framePointers(frame) {
    const index = focusIndex(frame);
    if (index === null || !Number.isInteger(index) || index < 0 || index >= frame.heap.length) return [];
    const pointers = [{index: index, label: 'i', role: 'active', side: 'top'}];
    if (index > 0) pointers.push({index: parentIndex(index), label: 'p', role: 'extra', side: 'top'});
    const left = leftChildIndex(index);
    const right = rightChildIndex(index);
    if (left < frame.heap.length) pointers.push({index: left, label: 'l', role: 'extra', side: 'top'});
    if (right < frame.heap.length) pointers.push({index: right, label: 'r', role: 'extra', side: 'top'});
    return pointers;
  }

  Lab.mount('#heap-lab', function (rootEl) {
    const $ = function (id) { return rootEl.querySelector('#' + id); };
    const treeHost = $('heap-lab-tree');
    const arrayHost = $('heap-lab-array');
    const legendHost = $('heap-lab-legend');
    const stepperHost = $('heap-lab-stepper');
    const formStatus = $('heap-lab-form-status');
    const logList = $('heap-lab-log');
    if (!treeHost || !arrayHost || !stepperHost) return;

    const treeView = new Lab.TreeView(treeHost, {
      nodeRadius: 16,
      levelHeight: 58,
      minGap: 8,
      highlightRoot: false
    });
    const arrayView = new Lab.ArrayView(arrayHost, {
      showIndices: true,
      wrap: true,
      maxPerRow: 8,
      cell: 42,
      gap: 6
    });
    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'current element / index i', glyph: '●'},
        {role: 'candidate', label: 'compared pair', glyph: '◐'},
        {role: 'success', label: 'operation complete', glyph: '✓'},
        {role: 'extra', label: 'parent or child of i', glyph: '◆'},
        {role: 'inactive', label: 'not involved', glyph: '–'}
      ]));
    }

    const readoutComparisons = Lab.readout({label: 'Comparisons this operation', value: '0', tone: 'candidate'});
    const readoutSwaps = Lab.readout({label: 'Swaps this operation', value: '0', tone: 'active'});
    const readoutSize = Lab.readout({label: 'Heap size', value: String(DEFAULT_HEAP.length), tone: 'default'});
    const readoutHost = $('heap-lab-readouts');
    if (readoutHost) readoutHost.append(readoutComparisons.root, readoutSwaps.root, readoutSize.root);

    const kindSelect = $('heap-lab-kind');
    const insertValue = $('heap-lab-insert-value');
    const insertButton = $('heap-lab-insert');
    const extractButton = $('heap-lab-extract');
    const deleteIndex = $('heap-lab-delete-index');
    const deleteButton = $('heap-lab-delete');
    const keyIndex = $('heap-lab-key-index');
    const keyValue = $('heap-lab-key-value');
    const keyButton = $('heap-lab-decrease');
    const keyLabel = $('heap-lab-key-label');
    const buildInput = $('heap-lab-build-input');
    const buildButton = $('heap-lab-build');
    const randomButton = $('heap-lab-random');
    const resetButton = $('heap-lab-reset');

    if (!kindSelect || !insertValue || !insertButton || !extractButton || !deleteIndex ||
        !deleteButton || !keyIndex || !keyValue || !keyButton || !buildInput ||
        !buildButton || !randomButton || !resetButton) return;

    let kind = MIN;
    let baseHeap = DEFAULT_HEAP.slice();
    let currentFrames = [];
    let commitPending = false;
    let stepper = null;
    let opCount = 0;
    let randomSeed = 2024;
    let logEntries = [];

    function setFormStatus(text) {
      if (formStatus) formStatus.textContent = text || '';
    }

    function renderLog() {
      if (!logList) return;
      Lab.clear(logList);
      if (logEntries.length === 0) {
        logList.append(Lab.el('li', {text: 'No completed operations yet.'}));
        return;
      }
      for (const entry of logEntries) logList.append(Lab.el('li', {text: entry}));
    }

    function appendLog(frame) {
      opCount += 1;
      const label = operationLabel(frame.op, frame.kind);
      const entry = '#' + opCount + ' ' + label + ' — ' +
        frame.counters.comparisons + ' comparisons, ' + frame.counters.swaps +
        ' swaps — heap ' + formatHeap(frame.heap);
      logEntries.push(entry);
      if (logEntries.length > 10) logEntries.shift();
      renderLog();
    }

    function commitFrame(frame) {
      baseHeap = frame.heap.slice();
      appendLog(frame);
      commitPending = false;
    }

    function busy() {
      return Boolean(stepper && commitPending && stepper.total > 0 && stepper.index < stepper.total - 1);
    }

    function syncControls() {
      const locked = busy();
      for (const control of [kindSelect, insertValue, insertButton, deleteIndex, deleteButton,
        keyIndex, keyValue, keyButton, buildInput, buildButton, randomButton]) {
        if (control) control.disabled = locked;
      }
      if (extractButton) extractButton.disabled = locked || baseHeap.length === 0;
      if (insertButton) insertButton.disabled = locked || baseHeap.length >= MAX_DISPLAY;
      if (deleteButton) deleteButton.disabled = locked || baseHeap.length === 0;
      if (keyButton) keyButton.disabled = locked || baseHeap.length === 0;
    }

    function updateKeyLabel() {
      if (keyLabel) {
        keyLabel.textContent = kind === MAX
          ? 'New priority (increase for a max-heap)'
          : 'New priority (decrease for a min-heap)';
      }
      if (extractButton) extractButton.textContent = kind === MAX ? 'Extract max' : 'Extract min';
    }

    function renderFrame(frame) {
      const focus = focusIndex(frame);
      const caption = kindWord(frame.kind) +
        '-heap · ' + frame.heap.length + ' element' + (frame.heap.length === 1 ? '' : 's') +
        ' · root ' + (frame.heap.length ? frame.heap[0] : '–');
      treeView.update({
        heap: frame.heap,
        roles: frame.roles,
        swapPair: frame.swapPair,
        pointers: focus !== null && focus < frame.heap.length
          ? [{id: focus, label: 'i', role: 'active'}]
          : [],
        caption: caption
      });
      arrayView.update({
        values: frame.heap,
        roles: frame.roles,
        pointers: framePointers(frame),
        caption: 'Array storage; parent(i) = ⌊(i − 1) / 2⌋, children 2i + 1 and 2i + 2.'
      });
      readoutComparisons.set(String(frame.counters.comparisons));
      readoutSwaps.set(String(frame.counters.swaps));
      readoutSize.set(String(frame.heap.length));
      if (frame.phase === 'done' && commitPending) commitFrame(frame);
      syncControls();
    }

    function runFrames(frames, message) {
      if (!Array.isArray(frames) || frames.length === 0) return;
      currentFrames = frames;
      commitPending = frames[frames.length - 1].phase === 'done';
      setFormStatus(message || '');
      stepper.setFrames(currentFrames);
      syncControls();
    }

    stepper = Lab.Stepper(stepperHost, {
      frames: function () { return currentFrames; },
      render: function (frame) { renderFrame(frame); },
      explain: function (frame) { return frame.message; },
      autoplayMs: 900
    });

    currentFrames = idleFrames(baseHeap, kind);
    stepper.setFrames(currentFrames);
    renderLog();
    updateKeyLabel();
    syncControls();

    insertButton.addEventListener('click', function () {
      if (baseHeap.length >= MAX_DISPLAY) {
        setFormStatus('The display holds at most ' + MAX_DISPLAY + ' elements. Extract something first or reset.');
        return;
      }
      const value = parseIntegerInput(insertValue);
      if (value === null) {
        setFormStatus('Enter a whole number to insert.');
        return;
      }
      runFrames(heapInsertFrames(baseHeap, value, kind), 'Inserting ' + value + '.');
    });

    extractButton.addEventListener('click', function () {
      if (baseHeap.length === 0) {
        setFormStatus('The heap is empty, so there is nothing to extract.');
        return;
      }
      runFrames(heapExtractFrames(baseHeap, kind));
    });

    deleteButton.addEventListener('click', function () {
      const index = parseIntegerInput(deleteIndex);
      if (index === null) {
        setFormStatus('Enter a whole-number index to delete.');
        return;
      }
      runFrames(heapDeleteFrames(baseHeap, index, kind), 'Deleting index ' + index + '.');
    });

    keyButton.addEventListener('click', function () {
      const index = parseIntegerInput(keyIndex);
      const value = parseIntegerInput(keyValue);
      if (index === null || value === null) {
        setFormStatus('Enter a whole-number index and a whole-number new priority.');
        return;
      }
      runFrames(heapDecreaseKeyFrames(baseHeap, index, value, kind),
        'Updating the priority at index ' + index + ' to ' + value + '.');
    });

    buildButton.addEventListener('click', function () {
      const parsed = parseIntegerList(buildInput.value, MAX_DISPLAY, true);
      if (parsed.error) {
        setFormStatus(parsed.error);
        return;
      }
      runFrames(heapifyFrames(parsed.values, kind),
        'Building a ' + kindWord(kind) + '-heap from ' + parsed.values.length + ' values with bottom-up heapify.');
    });

    randomButton.addEventListener('click', function () {
      const size = 6 + (randomSeed % 5);
      const usedSeed = randomSeed;
      const values = samplePermutation(size, usedSeed).map(function (value) { return value - 1; });
      randomSeed = (Math.imul(randomSeed, 1664525) + 1013904223) >>> 0;
      runFrames(heapifyFrames(values, kind),
        'Random fill with seed ' + usedSeed + ': bottom-up heapify of ' + size + ' values.');
    });

    resetButton.addEventListener('click', function () {
      kind = MIN;
      kindSelect.value = MIN;
      baseHeap = DEFAULT_HEAP.slice();
      currentFrames = idleFrames(baseHeap, kind);
      commitPending = false;
      opCount = 0;
      randomSeed = 2024;
      logEntries = [];
      stepper.setFrames(currentFrames);
      renderLog();
      updateKeyLabel();
      setFormStatus('');
      syncControls();
    });

    kindSelect.addEventListener('change', function () {
      if (busy()) return;
      kind = normalizeKind(kindSelect.value);
      const converted = heapifyCost(baseHeap, kind);
      baseHeap = converted.heap.slice();
      currentFrames = idleFrames(baseHeap, kind);
      commitPending = false;
      opCount += 1;
      const label = kind === MAX ? 'max' : 'min';
      logEntries.push('#' + opCount + ' Convert to ' + label + '-heap — ' +
        converted.comparisons + ' comparisons, ' + converted.swaps + ' swaps — heap ' +
        formatHeap(baseHeap));
      if (logEntries.length > 10) logEntries.shift();
      stepper.setFrames(currentFrames);
      renderLog();
      updateKeyLabel();
      setFormStatus('Rebuilt the same multiset as a ' + label + '-heap with bottom-up heapify.');
      syncControls();
    });
  });

  Lab.mount('#heapify-lab', function (rootEl) {
    const $ = function (id) { return rootEl.querySelector('#' + id); };
    const arrayHost = $('heapify-lab-array');
    const readoutHost = $('heapify-lab-readouts');
    const chartHost = $('heapify-lab-chart');
    const seedInput = $('heapify-lab-seed');
    const applyButton = $('heapify-lab-apply');
    const resetButton = $('heapify-lab-reset');
    const status = $('heapify-lab-status');
    if (!arrayHost || !readoutHost || !chartHost || !seedInput || !applyButton || !resetButton) return;

    const arrayView = new Lab.ArrayView(arrayHost, {
      showIndices: true,
      wrap: true,
      maxPerRow: 8,
      cell: 40,
      gap: 6
    });
    const heapifyComparisons = Lab.readout({label: 'Heapify comparisons', value: '0', tone: 'candidate'});
    const heapifySwaps = Lab.readout({label: 'Heapify swaps', value: '0', tone: 'candidate'});
    const insertComparisons = Lab.readout({label: 'Repeated-insert comparisons', value: '0', tone: 'active'});
    const insertSwaps = Lab.readout({label: 'Repeated-insert swaps', value: '0', tone: 'active'});
    readoutHost.append(heapifyComparisons.root, heapifySwaps.root,
      insertComparisons.root, insertSwaps.root);

    const chart = new Lab.BarChart(chartHost, {width: 700, height: 360});

    function updateChart(seed) {
      const sizes = [7, 15, 31, 63];
      const categories = [];
      const values = [];
      const tones = [];
      for (const n of sizes) {
        const permutation = samplePermutation(n, seed + n);
        const bottomUp = heapifyCost(permutation, MIN);
        const inserts = repeatedInsertCost(permutation, MIN);
        categories.push('n=' + n + ' heapify', 'n=' + n + ' inserts');
        values.push(bottomUp.swaps, inserts.swaps);
        tones.push('candidate', 'active');
      }
      chart.update({
        categories: categories,
        values: values,
        tones: tones,
        valueDigits: 0,
        yMin: 0,
        yTicks: 5,
        legend: [
          {role: 'candidate', label: 'bottom-up heapify swaps', glyph: '◐'},
          {role: 'active', label: 'n repeated-insert swaps', glyph: '●'}
        ],
        caption: 'Swaps on deterministic permutations of 1…n (seed + n). Heapify grows roughly linearly; repeated insertion grows like n log n.'
      });
    }

    function updateValues(values, note) {
      const bottomUp = heapifyCost(values, MIN);
      const inserts = repeatedInsertCost(values, MIN);
      arrayView.update({
        values: values,
        caption: 'Input order shown left to right; heapify rearranges these same values in place.'
      });
      heapifyComparisons.set(String(bottomUp.comparisons));
      heapifySwaps.set(String(bottomUp.swaps));
      insertComparisons.set(String(inserts.comparisons));
      insertSwaps.set(String(inserts.swaps));
      if (status) {
        status.textContent = note + ' Bottom-up heapify used ' + bottomUp.comparisons +
          ' comparisons and ' + bottomUp.swaps + ' swaps; ' + values.length +
          ' successive inserts used ' + inserts.comparisons + ' comparisons and ' +
          inserts.swaps + ' swaps.';
      }
    }

    updateValues(HEAPIFY_EXAMPLE.slice(), 'Default 15-value example (0…14).');
    updateChart(7);

    applyButton.addEventListener('click', function () {
      const seed = parseIntegerInput(seedInput);
      if (seed === null) {
        if (status) status.textContent = 'Enter a whole-number seed.';
        return;
      }
      const values = samplePermutation(15, seed);
      updateValues(values, 'Permutation of 1…15 from seed ' + seed + '.');
      updateChart(seed);
    });

    resetButton.addEventListener('click', function () {
      seedInput.value = '7';
      updateValues(HEAPIFY_EXAMPLE.slice(), 'Default 15-value example (0…14).');
      updateChart(7);
    });
  });

  Lab.mount('#median-lab', function (rootEl) {
    const $ = function (id) { return rootEl.querySelector('#' + id); };
    const lowerHost = $('median-lab-lower');
    const upperHost = $('median-lab-upper');
    const legendHost = $('median-lab-legend');
    const readoutHost = $('median-lab-readout');
    const stepperHost = $('median-lab-stepper');
    const streamInput = $('median-lab-stream');
    const applyButton = $('median-lab-apply');
    const resetButton = $('median-lab-reset');
    const status = $('median-lab-status');
    if (!lowerHost || !upperHost || !stepperHost || !streamInput || !applyButton || !resetButton) return;

    const lowerView = new Lab.TreeView(lowerHost, {nodeRadius: 15, levelHeight: 52, minGap: 7});
    const upperView = new Lab.TreeView(upperHost, {nodeRadius: 15, levelHeight: 52, minGap: 7});
    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'heap top used for the median', glyph: '●'},
        {role: 'success', label: 'median of the prefix', glyph: '✓'}
      ]));
    }
    const medianReadout = Lab.readout({label: 'Median of the prefix', value: '–', tone: 'success'});
    if (readoutHost) readoutHost.append(medianReadout.root);

    let frames = runningMedianFrames(DEFAULT_STREAM);
    let stepper = null;

    function renderFrame(frame) {
      lowerView.update({
        heap: frame.lower,
        roles: frame.rolesLower,
        caption: 'Lower half · max-heap · ' + frame.lower.length + ' element' +
          (frame.lower.length === 1 ? '' : 's') + ' · top ' + (frame.lower.length ? frame.lower[0] : '–')
      });
      upperView.update({
        heap: frame.upper,
        roles: frame.rolesUpper,
        caption: 'Upper half · min-heap · ' + frame.upper.length + ' element' +
          (frame.upper.length === 1 ? '' : 's') + ' · top ' + (frame.upper.length ? frame.upper[0] : '–')
      });
      medianReadout.set(formatMedian(frame.median), 'success');
    }

    stepper = Lab.Stepper(stepperHost, {
      frames: function () { return frames; },
      render: function (frame) { renderFrame(frame); },
      explain: function (frame) { return frame.message; },
      autoplayMs: 900
    });

    function loadFrames(stream, note) {
      frames = runningMedianFrames(stream);
      stepper.setFrames(frames);
      if (status) status.textContent = note;
    }

    applyButton.addEventListener('click', function () {
      const parsed = parseIntegerList(streamInput.value, 12, false);
      if (parsed.error) {
        if (status) status.textContent = parsed.error;
        return;
      }
      loadFrames(parsed.values, 'Loaded ' + parsed.values.length +
        ' values. Step through the prefixes and check the median against a sorted copy.');
    });

    resetButton.addEventListener('click', function () {
      streamInput.value = DEFAULT_STREAM.join(', ');
      loadFrames(DEFAULT_STREAM.slice(), 'Restored the default stream. The stepper starts at the first prefix.');
    });

    if (status) {
      status.textContent = 'Default stream with ' + DEFAULT_STREAM.length +
        ' values. Each frame shows the two heaps after one more value.';
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
