/*!
 * LearningSpace DSA linear structures in Python — `Lab.dsa.linearPython`.
 *
 * UMD-lite, DOM-free. Counts the element moves performed by a FIFO queue
 * workload under three implementations: a Python list with pop(0), a
 * collections.deque (a block-based ring buffer), and a singly linked list with
 * head and tail pointers. Counts are simulated; no timings are involved.
 *
 *   queueWorkload(n, impl) -> {moves, ops, allocations, label}
 *       impl: 'list' | 'deque' | 'linked'
 *   scalingFrames(maxN) -> frames [{n, list, deque, linked}]
 *   listInsertMoves(n, index) -> n - index
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function queueWorkload(n, impl) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    if (impl === 'list') {
      return {moves: size < 2 ? 0 : size * (size - 1) / 2, ops: 2 * size, allocations: 0, label: 'list + pop(0)'};
    }
    if (impl === 'deque') {
      return {moves: 0, ops: 2 * size, allocations: 0, label: 'collections.deque'};
    }
    if (impl === 'linked') {
      return {moves: 0, ops: 2 * size, allocations: size, label: 'singly linked list'};
    }
    throw new RangeError('unknown implementation: ' + impl);
  }

  function scalingFrames(maxN) {
    const top = Math.max(8, Math.floor(Number(maxN) || 64));
    const frames = [];
    for (let n = 4; n <= top; n *= 2) {
      frames.push({
        n: n,
        list: queueWorkload(n, 'list').moves,
        deque: queueWorkload(n, 'deque').moves,
        linked: queueWorkload(n, 'linked').moves
      });
    }
    return frames;
  }

  function listInsertMoves(n, index) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    const at = Math.max(0, Math.min(size, Math.floor(Number(index) || 0)));
    return size - at;
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.linearPython = {queueWorkload, scalingFrames, listInsertMoves};
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
