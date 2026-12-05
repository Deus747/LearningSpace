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
 *   LAYOUT -> model word counts
 *   layoutModel({fields, slots}) -> {words, header, slotsWords, dictWords, hasDict}
 *   iteratorFrames(values) -> frames {step, cursor, yielded, value, done, action, message}
 *   ringTrace(capacity, ops) -> frames {step, op, value, buffer, head, size, action, message}
 *   fallbackSteps(n) -> {n, iterator, indexed, ratio}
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

  // Pointer-word model, not a byte measurement. Header = two words (reference
  // count and type pointer); a dict object has a fixed part plus one key/value
  // entry (two words) per attribute it stores.
  const LAYOUT = {header: 2, slot: 1, dictPointer: 1, dictFixed: 4, dictEntry: 2};

  function layoutModel(options) {
    const opt = options || {};
    const fields = Math.max(1, Math.min(6, Math.floor(Number(opt.fields) || 2)));
    const slots = opt.slots !== false;
    const slotsWords = slots ? fields * LAYOUT.slot : 0;
    const dictWords = slots ? 0 : LAYOUT.dictPointer + LAYOUT.dictFixed + fields * LAYOUT.dictEntry;
    return {
      fields: fields, slots: slots, hasDict: !slots,
      header: LAYOUT.header, slotsWords: slotsWords, dictWords: dictWords,
      words: LAYOUT.header + slotsWords + dictWords,
      entryWords: slots ? LAYOUT.slot : LAYOUT.dictEntry
    };
  }

  function iteratorFrames(values) {
    const frames = [];
    frames.push({
      step: 0, cursor: 0, yielded: [], value: null, done: false, action: 'iter',
      message: 'iter(obj) returns an iterator whose cursor is the head node; no value has been produced.'
    });
    values.forEach(function (value, i) {
      frames.push({
        step: i + 1, cursor: i + 1, yielded: values.slice(0, i + 1), value: value, done: false, action: 'next',
        message: 'next() returns ' + value + ' from node ' + i + '; the iterator advances its cursor to ' +
          (i + 1 < values.length ? 'node ' + (i + 1) : 'None') + '.'
      });
    });
    frames.push({
      step: values.length + 1, cursor: values.length, yielded: values.slice(), value: null, done: true, action: 'stop',
      message: 'next() finds no node at the cursor and raises StopIteration; a for loop ends normally.'
    });
    return frames;
  }

  function ringTrace(capacity, ops) {
    const cap = Math.floor(Number(capacity) || 0);
    if (!(cap > 0)) throw new RangeError('capacity must be positive');
    const buffer = new Array(cap).fill(null);
    let head = 0, size = 0;
    const frames = [];
    frames.push({
      step: 0, op: 'start', value: null, buffer: buffer.slice(), head: head, size: size, action: 'start',
      message: 'Capacity ' + cap + '; head 0 and size 0, so the queue is empty and every cell is None.'
    });
    (ops || []).forEach(function (item, step) {
      const op = item && item.op;
      if (op === 'enqueue') {
        if (size === cap) {
          frames.push({
            step: step + 1, op: op, value: item.value, buffer: buffer.slice(), head: head, size: size,
            action: 'overflow',
            message: 'Enqueue ' + item.value + ' with size = capacity = ' + cap + ': Python raises OverflowError; the buffer is unchanged.'
          });
          return;
        }
        const at = (head + size) % cap;
        buffer[at] = item.value;
        size += 1;
        frames.push({
          step: step + 1, op: op, value: item.value, buffer: buffer.slice(), head: head, size: size,
          action: 'enqueue',
          message: 'Write ' + item.value + ' at (' + head + ' + ' + (size - 1) + ') mod ' + cap + ' = ' + at + '; size becomes ' + size + '.'
        });
      } else if (op === 'dequeue') {
        if (size === 0) {
          frames.push({
            step: step + 1, op: op, value: null, buffer: buffer.slice(), head: head, size: size,
            action: 'underflow',
            message: 'Dequeue with size 0: Python raises IndexError; the buffer is unchanged.'
          });
          return;
        }
        const value = buffer[head];
        buffer[head] = null;
        head = (head + 1) % cap;
        size -= 1;
        frames.push({
          step: step + 1, op: op, value: value, buffer: buffer.slice(), head: head, size: size,
          action: 'dequeue',
          message: 'Read ' + value + ' at the old head, clear that cell, and advance head to ' + head + '; size becomes ' + size + '.'
        });
      } else {
        throw new RangeError('unknown operation: ' + String(op));
      }
    });
    return frames;
  }

  function fallbackSteps(n) {
    const size = Math.max(0, Math.floor(Number(n) || 0));
    return {
      n: size,
      iterator: size,
      indexed: size * (size + 1) / 2,
      ratio: size > 0 ? (size + 1) / 2 : 0
    };
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.linearPython = {
    queueWorkload, scalingFrames, listInsertMoves,
    LAYOUT, layoutModel, iteratorFrames, ringTrace, fallbackSteps
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
