/*!
 * Lesson logic — DSA 24: bit manipulation.
 *
 * Pure API (Node-safe; integer inputs are non-negative and below 2^31):
 *   toUnsigned(value, width) -> number
 *       Low `width` bits of value, 1 <= width <= 30.
 *   toSigned(pattern, width) -> number
 *       Two's-complement interpretation of an unsigned pattern.
 *   bitString(value, width) -> string   most significant bit first.
 *   bitArray(value, width) -> number[]  least significant bit first:
 *       index i is bit i (weight 2^i), which is the order the lab draws.
 *   getBit(value, index) -> 0 | 1
 *   setBit(value, index) | clearBit(value, index) | toggleBit(value, index)
 *   applyBitOp(a, b, op) -> number; op is 'and' | 'or' | 'xor'.
 *   lowbit(value) -> number      x & -x; 0 for 0.
 *   clearLowest(value) -> number x & (x - 1).
 *   popcount(value) -> number    Kernighan, one iteration per set bit.
 *   parity(value) -> 0 | 1
 *   isPowerOfTwo(value) -> boolean
 *   enumerateSubmasks(mask) -> number[]  descending, includes 0.
 *   singleNumber(values) -> number       every other value appears twice.
 *   popcountFrames(value, width = 8) -> frame[]
 *       frame = {value, bits, count, lowbit, cleared, done, message}
 *       One starting frame, then one frame per cleared set bit.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #bit-manipulation-lab once: two sliders, an operation select,
 *   ArrayViews for a, b and the result, readouts, a Kernighan popcount
 *   Stepper, a visible legend and a live status line.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const OPS = ['and', 'or', 'xor'];
  const SYMBOLS = {and: '&', or: '|', xor: '^'};

  function checkInt(value, name) {
    if (!Number.isInteger(value)) throw new TypeError(name + ' must be an integer');
    if (value < 0) throw new RangeError(name + ' must be non-negative');
    if (value > Number.MAX_SAFE_INTEGER) throw new RangeError(name + ' is too large');
    return value;
  }

  function checkWidth(width) {
    if (!Number.isInteger(width) || width < 1 || width > 30) {
      throw new RangeError('width must be an integer from 1 to 30');
    }
    return width;
  }

  function toUnsigned(value, width) {
    if (!Number.isInteger(value)) throw new TypeError('value must be an integer');
    checkWidth(width);
    const modulus = 2 ** width;
    return ((value % modulus) + modulus) % modulus;
  }

  function toSigned(pattern, width) {
    checkWidth(width);
    const unsigned = toUnsigned(pattern, width);
    const limit = 2 ** (width - 1);
    return unsigned >= limit ? unsigned - 2 ** width : unsigned;
  }

  function bitString(value, width) {
    return toUnsigned(value, width).toString(2).padStart(width, '0');
  }

  function getBit(value, index) {
    checkInt(value, 'value');
    if (!Number.isInteger(index) || index < 0) throw new RangeError('index must be a non-negative integer');
    return Math.floor(value / 2 ** index) % 2;
  }

  function bitArray(value, width) {
    checkInt(value, 'value');
    checkWidth(width);
    const pattern = toUnsigned(value, width);
    const bits = [];
    for (let i = 0; i < width; i += 1) bits.push(getBit(pattern, i));
    return bits;
  }

  function setBit(value, index) {
    return getBit(value, index) ? value : value + 2 ** index;
  }

  function clearBit(value, index) {
    return getBit(value, index) ? value - 2 ** index : value;
  }

  function toggleBit(value, index) {
    return getBit(value, index) ? value - 2 ** index : value + 2 ** index;
  }

  function applyBitOp(a, b, op) {
    checkInt(a, 'a');
    checkInt(b, 'b');
    if (OPS.indexOf(op) === -1) throw new RangeError("op must be 'and', 'or' or 'xor'");
    if (a > 0x7fffffff || b > 0x7fffffff) throw new RangeError('operands must fit 31 bits');
    if (op === 'and') return a & b;
    if (op === 'or') return a | b;
    return a ^ b;
  }

  function lowbit(value) {
    checkInt(value, 'value');
    if (value > 0x7fffffff) throw new RangeError('value must fit 31 bits');
    return value & -value;
  }

  function clearLowest(value) {
    checkInt(value, 'value');
    if (value > 0x7fffffff) throw new RangeError('value must fit 31 bits');
    return value & (value - 1);
  }

  function popcount(value) {
    checkInt(value, 'value');
    if (value > 0x7fffffff) throw new RangeError('value must fit 31 bits');
    let x = value;
    let count = 0;
    while (x !== 0) {
      x &= x - 1;
      count += 1;
    }
    return count;
  }

  function parity(value) {
    return popcount(value) % 2;
  }

  function isPowerOfTwo(value) {
    checkInt(value, 'value');
    if (value > 0x7fffffff) throw new RangeError('value must fit 31 bits');
    return value > 0 && (value & (value - 1)) === 0;
  }

  function enumerateSubmasks(mask) {
    checkInt(mask, 'mask');
    if (mask > 0x7fffffff) throw new RangeError('mask must fit 31 bits');
    const result = [];
    let sub = mask;
    for (;;) {
      result.push(sub);
      if (sub === 0) return result;
      sub = (sub - 1) & mask;
    }
  }

  function singleNumber(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    let result = 0;
    for (const value of values) {
      checkInt(value, 'value');
      if (value > 0x7fffffff) throw new RangeError('values must fit 31 bits');
      result ^= value;
    }
    return result;
  }

  function popcountFrames(value, width) {
    checkInt(value, 'value');
    if (value > 0x7fffffff) throw new RangeError('value must fit 31 bits');
    const w = width === undefined ? 8 : checkWidth(width);
    const frames = [];
    let current = value;
    let count = 0;

    frames.push({
      value: current,
      bits: bitArray(current, w),
      count: 0,
      lowbit: lowbit(current),
      cleared: null,
      done: current === 0,
      message: 'Start at ' + current + ' = ' + bitString(current, w) +
        '; popcount so far = 0.'
    });

    while (current !== 0) {
      const cleared = lowbit(current);
      const before = current;
      current = clearLowest(current);
      count += 1;
      frames.push({
        value: current,
        bits: bitArray(current, w),
        count: count,
        lowbit: lowbit(current),
        cleared: cleared,
        done: current === 0,
        message: 'Clear the lowest set bit ' + cleared + ': ' + before + ' (' +
          bitString(before, w) + ') → ' + current + ' (' + bitString(current, w) +
          '). Count = ' + count + '.'
      });
    }
    return frames;
  }

  Lab.lessons.bitManipulation = {
    toUnsigned: toUnsigned,
    toSigned: toSigned,
    bitString: bitString,
    bitArray: bitArray,
    getBit: getBit,
    setBit: setBit,
    clearBit: clearBit,
    toggleBit: toggleBit,
    applyBitOp: applyBitOp,
    lowbit: lowbit,
    clearLowest: clearLowest,
    popcount: popcount,
    parity: parity,
    isPowerOfTwo: isPowerOfTwo,
    enumerateSubmasks: enumerateSubmasks,
    singleNumber: singleNumber,
    popcountFrames: popcountFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const DEFAULT_A = 180;
  const DEFAULT_B = 76;
  const WIDTH = 8;

  function mountLab(rootNode) {
    const root = rootNode || document.getElementById('bit-manipulation-lab');
    if (!root) return;
    const aInput = root.querySelector('#bit-manipulation-a');
    const bInput = root.querySelector('#bit-manipulation-b');
    const aOutput = root.querySelector('#bit-manipulation-a-value');
    const bOutput = root.querySelector('#bit-manipulation-b-value');
    const opSelect = root.querySelector('#bit-manipulation-op');
    const resetButton = root.querySelector('#bit-manipulation-reset');
    const aHost = root.querySelector('#bit-manipulation-view-a');
    const bHost = root.querySelector('#bit-manipulation-view-b');
    const rHost = root.querySelector('#bit-manipulation-view-r');
    const popHost = root.querySelector('#bit-manipulation-pop');
    const readoutHost = root.querySelector('#bit-manipulation-readouts');
    const stepperHost = root.querySelector('#bit-manipulation-steps');
    const legendHost = root.querySelector('#bit-manipulation-legend');
    const statusEl = root.querySelector('#bit-manipulation-status');
    if (!aInput || !bInput || !opSelect || !aHost || !bHost || !rHost || !popHost ||
        !readoutHost || !stepperHost || !legendHost) {
      return;
    }
    if (typeof Lab.ArrayView !== 'function' || typeof Lab.readout !== 'function' ||
        typeof Lab.Stepper !== 'function' || typeof Lab.legend !== 'function') {
      return;
    }

    const aView = new Lab.ArrayView(aHost, {showIndices: true, cell: 42, gap: 6});
    const bView = new Lab.ArrayView(bHost, {showIndices: true, cell: 42, gap: 6});
    const rView = new Lab.ArrayView(rHost, {showIndices: true, cell: 42, gap: 6});
    const popView = new Lab.ArrayView(popHost, {showIndices: true, cell: 42, gap: 6});

    const aReadout = Lab.readout({label: 'a', value: String(DEFAULT_A)});
    const bReadout = Lab.readout({label: 'b', value: String(DEFAULT_B)});
    const resultReadout = Lab.readout({label: 'result', value: '–'});
    const lowbitReadout = Lab.readout({label: 'lowbit(a)', value: '–'});
    const popcountReadout = Lab.readout({label: 'popcount(a)', value: '–'});
    const parityReadout = Lab.readout({label: 'parity(a)', value: '–'});
    readoutHost.append(
      aReadout.root, bReadout.root, resultReadout.root,
      lowbitReadout.root, popcountReadout.root, parityReadout.root
    );

    legendHost.append(Lab.legend([
      {role: 'active', label: 'lowest set bit of the current popcount value', glyph: '●'},
      {role: 'success', label: 'bit set in the result (1)', glyph: '1'},
      {role: 'default', label: 'bit clear or not involved (0)', glyph: '0'}
    ]));

    function paintPop(frame) {
      if (!frame) return;
      const roles = {};
      if (!frame.done && frame.lowbit > 0) {
        roles[Math.log2(frame.lowbit)] = 'active';
      }
      popView.update({
        values: frame.bits,
        roles: roles,
        caption: frame.value + ' = ' + bitString(frame.value, WIDTH) +
          ', popcount so far = ' + frame.count + '. Index i is bit i (weight 2^i).'
      });
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paintPop,
      explain: function (frame) { return frame.message; }
    });

    function render() {
      const a = Number(aInput.value);
      const b = Number(bInput.value);
      const op = opSelect.value;
      let result;
      try {
        result = applyBitOp(a, b, op);
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
        return;
      }

      if (aOutput) aOutput.textContent = String(a);
      if (bOutput) bOutput.textContent = String(b);

      aView.update({
        values: bitArray(a, WIDTH),
        caption: 'a = ' + a + ' = ' + bitString(a, WIDTH) +
          '. Cells run bit 0 (left) to bit 7 (right).'
      });
      bView.update({
        values: bitArray(b, WIDTH),
        caption: 'b = ' + b + ' = ' + bitString(b, WIDTH) +
          '. Cells run bit 0 (left) to bit 7 (right).'
      });

      const resultRoles = {};
      bitArray(result, WIDTH).forEach(function (bit, index) {
        if (bit === 1) resultRoles[index] = 'success';
      });
      rView.update({
        values: bitArray(result, WIDTH),
        roles: resultRoles,
        caption: 'a ' + SYMBOLS[op] + ' b = ' + result + ' = ' +
          bitString(result, WIDTH) + '. Cells run bit 0 (left) to bit 7 (right).'
      });

      aReadout.set(String(a));
      bReadout.set(String(b));
      resultReadout.set(String(result));
      lowbitReadout.set(String(lowbit(a)));
      popcountReadout.set(String(popcount(a)));
      parityReadout.set(String(parity(a)));

      if (statusEl) {
        statusEl.textContent = a + ' ' + SYMBOLS[op] + ' ' + b + ' = ' + result +
          '. lowbit(' + a + ') = ' + lowbit(a) + '; popcount(' + a + ') = ' +
          popcount(a) + '; parity(' + a + ') = ' + parity(a) + '.';
      }

      stepper.setFrames(popcountFrames(a, WIDTH));
    }

    aInput.addEventListener('input', render);
    bInput.addEventListener('input', render);
    opSelect.addEventListener('change', render);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        aInput.value = String(DEFAULT_A);
        bInput.value = String(DEFAULT_B);
        opSelect.value = 'and';
        render();
      });
    }
    render();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('bit-manipulation-lab', mountLab);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountLab(); });
  } else {
    mountLab();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
