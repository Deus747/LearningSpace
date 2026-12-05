/*!
 * LearningSpace DSA arrays — `Lab.dsa.arrays`.
 *
 * UMD-lite and DOM-free: address arithmetic, row-major indexing, in-place
 * rotation by three reversals, Lomuto partitioning, sorted deduplication and
 * string copy-cost accounting. Every trace returns plain-data frames; the last
 * frame is the algorithm's result.
 *
 * Cost model: word-RAM, one array element occupies `stride` addressable units.
 * Indices are 0-based and ranges half-open [lo, hi) unless a frame says otherwise.
 *
 *   address1D(base, index, stride) -> number
 *   address2D(base, row, col, rows, cols, stride) -> number      (row-major)
 *   indexGrid(rows, cols) -> number[][]                          row-major indices
 *   reverseRange(values, lo, hi) -> new array
 *   rotateRight(values, k) -> new array
 *   rotateReversalTrace(values, k) -> frames
 *       frame = {values, phase, lo, hi, i, j, swaps, moves, action, message}
 *   partitionTrace(values, pivotIndex?) -> frames                 Lomuto, pivot at hi-1
 *   partition(values, pivotIndex?) -> {values, pivot, less}
 *   removeDuplicatesSorted(values) -> {length, values}
 *   concatCost(parts) -> number        characters copied by s = s + part repeatedly
 *   joinCost(parts) -> number          characters copied by ''.join(parts)
 *   parseIntList(text, {min, max, maxLen}) -> {ok, values?, error?}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function address1D(base, index, stride) {
    return Number(base) + Number(index) * Number(stride);
  }

  function address2D(base, row, col, rows, cols, stride) {
    if (!(row >= 0 && row < rows && col >= 0 && col < cols)) return NaN;
    return Number(base) + (Number(row) * Number(cols) + Number(col)) * Number(stride);
  }

  function indexGrid(rows, cols) {
    const grid = [];
    for (let r = 0; r < rows; r += 1) {
      const line = [];
      for (let c = 0; c < cols; c += 1) line.push(r * cols + c);
      grid.push(line);
    }
    return grid;
  }

  function reverseRange(values, lo, hi) {
    const out = values.slice();
    for (let i = lo, j = hi - 1; i < j; i += 1, j -= 1) {
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  function rotateRight(values, k) {
    const n = values.length;
    if (n === 0) return [];
    const shift = ((Number(k) % n) + n) % n;
    return values.slice(n - shift).concat(values.slice(0, n - shift));
  }

  function rotateReversalTrace(values, k) {
    const source = values.slice();
    const n = source.length;
    const shift = n === 0 ? 0 : ((Number(k) % n) + n) % n;
    const state = source.slice();
    const frames = [];
    let swaps = 0;

    function push(phase, lo, hi, i, j, action) {
      let message;
      if (action === 'start') {
        message = 'Rotate ' + JSON.stringify(source) + ' right by ' + shift +
          ' = reverse all ' + n + ' positions, then the first ' + shift + ' and the last ' + (n - shift) + '.';
      } else if (action === 'swap') {
        message = 'Swap a[' + i + '] and a[' + j + '] to exchange ' + state[j] + ' and ' + state[i] +
          '; the reversed block is a[' + lo + '..' + hi + ').';
      } else if (action === 'block') {
        message = 'Reverse a[' + lo + '..' + hi + '): ' + JSON.stringify(state.slice(lo, hi)) + '.';
      } else if (action === 'done') {
        message = 'Rotation complete: ' + JSON.stringify(state) + '; every element kept and order is the original right-rotated by ' + shift + '.';
      } else {
        message = 'Position ' + i + ' meets ' + j + '; this block needs no further swap.';
      }
      frames.push({
        values: state.slice(), phase: phase, lo: lo, hi: hi, i: i, j: j,
        swaps: swaps, moves: 2 * swaps, action: action, message: message
      });
    }

    function reverseBlock(lo, hi, label) {
      push('reverse ' + label, lo, hi, lo, hi - 1, 'block');
      let i = lo, j = hi - 1;
      while (i < j) {
        const a = state[i], b = state[j];
        state[i] = b; state[j] = a;
        swaps += 1;
        push('reverse ' + label, lo, hi, i, j, 'swap');
        i += 1; j -= 1;
      }
      if (i >= j) push('reverse ' + label, lo, hi, i, j, 'stop');
    }

    push('start', 0, n, null, null, 'start');
    if (n > 0) {
      reverseBlock(0, n, 'all');
      reverseBlock(0, shift, 'first k');
      reverseBlock(shift, n, 'last n-k');
    }
    push('done', 0, n, null, null, 'done');
    return frames;
  }

  function partition(values, pivotIndex) {
    const a = values.slice();
    const n = a.length;
    if (n === 0) return {values: a, pivot: -1, less: 0};
    const p = pivotIndex === undefined ? n - 1 : pivotIndex;
    const pivot = a[p];
    a[p] = a[n - 1]; a[n - 1] = pivot;
    let i = 0;
    for (let j = 0; j < n - 1; j += 1) {
      if (a[j] < pivot) {
        const t = a[i]; a[i] = a[j]; a[j] = t;
        i += 1;
      }
    }
    const t = a[i]; a[i] = a[n - 1]; a[n - 1] = t;
    return {values: a, pivot: i, less: i};
  }

  function partitionTrace(values, pivotIndex) {
    const a = values.slice();
    const n = a.length;
    const frames = [];
    if (n === 0) {
      return [{values: [], phase: 'done', i: 0, j: 0, swaps: 0, pivot: -1, message: 'Empty array: nothing to partition.'}];
    }
    const p = pivotIndex === undefined ? n - 1 : pivotIndex;
    const pivot = a[p];
    a[p] = a[n - 1]; a[n - 1] = pivot;
    let i = 0, swaps = 0;
    function snap(phase, j, action, moved) {
      frames.push({
        values: a.slice(), phase: phase, i: i, j: j, pivotValue: pivot, swaps: swaps,
        action: action,
        message: action === 'start'
          ? 'Pivot ' + pivot + ' moved to the end; i = 0 marks the end of the values known to be < ' + pivot + '.'
          : action === 'swap'
            ? 'a[' + j + '] = ' + moved + ' < ' + pivot + ': swap it to i = ' + i + ' and advance i to ' + (i + 1) + '.'
            : action === 'skip'
              ? 'a[' + j + '] = ' + moved + ' is not < ' + pivot + '; leave it and advance j.'
              : 'Place the pivot at i = ' + i + ': ' + JSON.stringify(a) + '.'
      });
    }
    snap('scan', 0, 'start', a[0]);
    for (let j = 0; j < n - 1; j += 1) {
      const value = a[j];
      if (value < pivot) {
        const t = a[i]; a[i] = a[j]; a[j] = t;
        swaps += 1;
        snap('scan', j, 'swap', value);
        i += 1;
      } else {
        snap('scan', j, 'skip', value);
      }
    }
    const t = a[i]; a[i] = a[n - 1]; a[n - 1] = t;
    frames.push({
      values: a.slice(), phase: 'done', i: i, j: n - 1, pivotValue: pivot, pivot: i, swaps: swaps,
      action: 'place',
      message: 'Pivot ' + pivot + ' placed at index ' + i + '; ' + i + ' values are smaller.'
    });
    return frames;
  }

  function removeDuplicatesSorted(values) {
    const a = values.slice();
    if (a.length === 0) return {length: 0, values: a};
    let write = 1;
    for (let read = 1; read < a.length; read += 1) {
      if (a[read] !== a[write - 1]) {
        a[write] = a[read];
        write += 1;
      }
    }
    return {length: write, values: a.slice(0, write)};
  }

  function concatCost(parts) {
    let length = 0, copied = 0;
    for (const part of parts) {
      copied += length + part.length;
      length += part.length;
    }
    return copied;
  }

  function joinCost(parts) {
    let total = 0;
    for (const part of parts) total += part.length;
    return total;
  }

  /**
   * Model of `[[v] * cols] * rows` (shared) against `[[v] * cols for _ in rows]`
   * (independent): returns the final rows, the identity of each row, and the
   * mutations applied in order. `rowIds` equal across rows means one object.
   */
  function aliasRows(options) {
    const opt = options || {};
    const rows = opt.rows === undefined ? 3 : Number(opt.rows);
    const cols = opt.cols === undefined ? 3 : Number(opt.cols);
    const mode = opt.mode === 'independent' ? 'independent' : 'shared';
    const value = opt.value === undefined ? 0 : opt.value;
    const rowIds = [];
    const grid = [];
    for (let r = 0; r < rows; r += 1) {
      rowIds.push(mode === 'shared' ? 0 : r);
      grid.push(new Array(cols).fill(value));
    }
    const sharedRow = mode === 'shared' ? grid[0] : null;
    const mutations = Array.isArray(opt.mutations) ? opt.mutations : [];
    for (const m of mutations) {
      const rr = Number(m.r), cc = Number(m.c);
      if (!(rr >= 0 && rr < rows && cc >= 0 && cc < cols)) continue;
      if (mode === 'shared') sharedRow[cc] = m.value;
      else grid[rr][cc] = m.value;
    }
    if (mode === 'shared') for (let r = 0; r < rows; r += 1) grid[r] = sharedRow;
    return {mode: mode, rows: grid, rowIds: rowIds, shared: mode === 'shared'};
  }

  /** UTF-8 encoding of one code point, as byte values. */
  function utf8BytesOf(codePoint) {
    if (codePoint < 0x80) return [codePoint];
    if (codePoint < 0x800) return [0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f)];
    if (codePoint < 0x10000) {
      return [0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f)];
    }
    return [0xf0 | (codePoint >> 18), 0x80 | ((codePoint >> 12) & 0x3f),
      0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f)];
  }

  /**
   * Split a string into code points with their UTF-8 bytes: each unit is
   * {index, ch, cp, bytes, byteStart, byteEnd}. `boundaries` lists the byte
   * offsets at which a slice does not split a code point.
   */
  function utf8Units(text) {
    const units = [];
    const boundaries = [0];
    let byte = 0;
    let index = 0;
    for (const ch of String(text)) {
      const cp = ch.codePointAt(0);
      const bytes = utf8BytesOf(cp);
      units.push({index: index, ch: ch, cp: cp, bytes: bytes, byteStart: byte, byteEnd: byte + bytes.length});
      byte += bytes.length;
      boundaries.push(byte);
      index += 1;
    }
    const codePoints = units.length;
    return {units: units, boundaries: boundaries, codePoints: codePoints, bytes: byte, text: String(text)};
  }

  function parseIntList(text, options) {
    const opt = options || {};
    const min = opt.min === undefined ? -99 : opt.min;
    const max = opt.max === undefined ? 99 : opt.max;
    const maxLen = opt.maxLen === undefined ? 16 : opt.maxLen;
    const raw = String(text === undefined || text === null ? '' : text).trim();
    if (raw === '') return {ok: false, error: 'Enter at least one integer.'};
    const parts = raw.split(/[,\s]+/).filter(Boolean);
    if (parts.length > maxLen) {
      return {ok: false, error: 'At most ' + maxLen + ' integers; this input has ' + parts.length + '.'};
    }
    const values = [];
    for (const token of parts) {
      if (!/^-?\d+$/.test(token)) {
        return {ok: false, error: '"' + token + '" is not an integer.'};
      }
      const value = Number(token);
      if (value < min || value > max) {
        return {ok: false, error: 'Values must lie between ' + min + ' and ' + max + '.'};
      }
      values.push(value);
    }
    return {ok: true, values: values};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.arrays = {
    address1D, address2D, indexGrid, reverseRange, rotateRight, rotateReversalTrace,
    partition, partitionTrace, removeDuplicatesSorted, concatCost, joinCost, parseIntList,
    aliasRows, utf8Units, utf8BytesOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
