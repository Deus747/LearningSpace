/*!
 * LearningSpace DSA dynamic array trace — `Lab.dsa.arraysPython`.
 *
 * UMD-lite, DOM-free. Simulates the `DynamicArray` of the Python page:
 * capacity starts at 4 and doubles when full; `append`, `pop` and `insert`
 * report every element move caused by growth or shifting. The single write of
 * an appended value is not counted as a move.
 *
 *   dynamicTrace(ops, {startCapacity}) -> frames
 *       op = {type: 'append', value} | {type: 'pop'} | {type: 'insert', index, value}
 *       frame = {values, size, capacity, moves, resizes, op, opIndex, action, message}
 *   seededOps(seed, count, keyRange) -> ops
 *   parseOps(text, {maxOps}) -> {ok, ops?, error?}      "append 3; pop; insert 1 7"
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function dynamicTrace(ops, options) {
    const opt = options || {};
    let capacity = Math.max(1, Math.floor(Number(opt.startCapacity) || 4));
    const values = [];
    let moves = 0, resizes = 0;
    const frames = [];

    function push(opIndex, op, action, message) {
      frames.push({
        values: values.slice(), size: values.length, capacity: capacity,
        moves: moves, resizes: resizes, op: op, opIndex: opIndex,
        action: action, message: message
      });
    }

    push(-1, null, 'start', 'Empty DynamicArray with capacity ' + capacity + '.');
    (ops || []).forEach(function (op, opIndex) {
      if (op.type === 'append') {
        let grew = false;
        if (values.length === capacity) {
          const old = capacity;
          capacity *= 2;
          moves += values.length;
          resizes += 1;
          grew = true;
          push(opIndex, op, 'grow', 'Full at ' + values.length + '/' + old + ': double capacity to ' + capacity + ' and copy ' + values.length + ' elements.');
        }
        values.push(op.value);
        push(opIndex, op, grew ? 'append-after-grow' : 'append',
          'Append ' + op.value + ' at index ' + (values.length - 1) + '; size ' + values.length + '/' + capacity + '.');
      } else if (op.type === 'pop') {
        if (values.length === 0) {
          push(opIndex, op, 'pop-empty', 'Pop on an empty array: raise IndexError; the array is unchanged.');
        } else {
          const value = values.pop();
          push(opIndex, op, 'pop', 'Pop ' + value + ' from the end; size ' + values.length + '/' + capacity + '.');
        }
      } else if (op.type === 'insert') {
        const index = Math.max(0, Math.min(values.length, Math.floor(op.index)));
        let grew = false;
        if (values.length === capacity) {
          const old = capacity;
          capacity *= 2;
          moves += values.length;
          resizes += 1;
          grew = true;
          push(opIndex, op, 'grow', 'Full at ' + values.length + '/' + old + ': double capacity to ' + capacity + ' and copy ' + values.length + ' elements.');
        }
        const shifted = values.length - index;
        for (let i = values.length; i > index; i -= 1) values[i] = values[i - 1];
        values[index] = op.value;
        moves += shifted;
        push(opIndex, op, grew ? 'insert-after-grow' : 'insert',
          'Insert ' + op.value + ' at index ' + index + '; shift ' + shifted + ' element' + (shifted === 1 ? '' : 's') +
          ' right; size ' + values.length + '/' + capacity + '.');
      } else {
        throw new RangeError('unknown operation: ' + op.type);
      }
    });
    return frames;
  }

  function seededOps(seed, count, keyRange) {
    let state = (Number(seed) || 1) >>> 0;
    const next = function () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state;
    };
    const ops = [];
    const range = Math.max(5, Math.floor(Number(keyRange) || 40));
    for (let i = 0; i < count; i += 1) {
      const kind = next() % 100;
      if (kind < 60 || i < 4) ops.push({type: 'append', value: next() % range});
      else if (kind < 78) ops.push({type: 'insert', index: next() % (i + 1), value: next() % range});
      else ops.push({type: 'pop'});
    }
    return ops;
  }

  function parseOps(text, options) {
    const opt = options || {};
    const maxOps = opt.maxOps === undefined ? 24 : opt.maxOps;
    const raw = String(text === undefined || text === null ? '' : text).trim();
    if (raw === '') return {ok: false, error: 'Enter at least one operation, e.g. "append 4; pop".'};
    const parts = raw.split(';').map(function (p) { return p.trim(); }).filter(Boolean);
    if (parts.length > maxOps) return {ok: false, error: 'At most ' + maxOps + ' operations.'};
    const ops = [];
    for (const part of parts) {
      const bits = part.split(/\s+/);
      if (bits[0] === 'append' && bits.length === 2 && /^-?\d+$/.test(bits[1])) {
        ops.push({type: 'append', value: Number(bits[1])});
      } else if (bits[0] === 'pop' && bits.length === 1) {
        ops.push({type: 'pop'});
      } else if (bits[0] === 'insert' && bits.length === 3 && /^\d+$/.test(bits[1]) && /^-?\d+$/.test(bits[2])) {
        ops.push({type: 'insert', index: Number(bits[1]), value: Number(bits[2])});
      } else {
        return {ok: false, error: 'Unrecognised operation "' + part + '". Use append N, pop, or insert I N.'};
      }
    }
    return {ok: true, ops: ops};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.arraysPython = {dynamicTrace, seededOps, parseOps};
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
