/*!
 * LearningSpace DSA — counting sort and LSD radix sort traces.
 * `Lab.dsa.noncomparison` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.noncomparison.traceCounting(values, k) -> Frame[]
 *       Values must be integers in [0, k]. Frames cover the count, prefix-sum and
 *       stable placement phases.
 *   Lab.dsa.noncomparison.traceRadix(values, base) -> Frame[]
 *       Non-negative integers; base in [2, 100]. Each pass is a stable counting sort
 *       on one digit, least significant first.
 *   Lab.dsa.noncomparison.countingSort(values, k) -> array
 *   Lab.dsa.noncomparison.radixSort(values, base) -> array
 *
 * Frame fields:
 *   {phase, source, array, output, counts, index, key, pass, digits, done, result, message}
 * `array` is the state being drawn, `output` is the stable placement buffer (null before
 * placement), `counts` is the bucket array after the step, and `result` is set on the
 * final frame.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function clone(a) {
    return Array.isArray(a) ? a.slice() : null;
  }

  function checkCounting(values, k) {
    if (!Number.isInteger(k) || k < 0 || k > 999) throw new RangeError('k must be an integer in [0, 999]');
    for (const value of values) {
      if (!Number.isInteger(value) || value < 0 || value > k) throw new RangeError('counting sort needs integers in [0, k]');
    }
  }

  function traceCounting(input, k) {
    const values = input.slice();
    checkCounting(values, k);
    const n = values.length;
    const counts = new Array(k + 1).fill(0);
    const frames = [];
    frames.push({
      phase: 'start', source: values.slice(), array: values.slice(), output: null,
      counts: counts.slice(), index: null, key: null, pass: null, digits: null, done: false, result: null,
      message: 'Counting sort of ' + n + ' values with key range 0…' + k + ': first count occurrences, then turn the counts into prefix sums.'
    });
    for (let i = 0; i < n; i += 1) {
      const key = values[i];
      counts[key] += 1;
      frames.push({
        phase: 'count', source: values.slice(), array: values.slice(), output: null,
        counts: counts.slice(), index: i, key: key, pass: null, digits: null, done: false, result: null,
        message: 'Read a[' + i + '] = ' + key + '; count[' + key + '] becomes ' + counts[key] + '.'
      });
    }
    for (let key = 1; key <= k; key += 1) {
      counts[key] += counts[key - 1];
      frames.push({
        phase: 'prefix', source: values.slice(), array: values.slice(), output: null,
        counts: counts.slice(), index: null, key: key, pass: null, digits: null, done: false, result: null,
        message: 'Prefix sum: count[' + key + '] = ' + counts[key] + ' is the number of values ≤ ' + key + '.'
      });
    }
    const output = new Array(n).fill(null);
    frames.push({
      phase: 'place', source: values.slice(), array: values.slice(), output: output.slice(),
      counts: counts.slice(), index: null, key: null, pass: null, digits: null, done: false, result: null,
      message: 'Place values from right to left. The remaining count of each key is the next free slot, which preserves the input order of equal keys.'
    });
    for (let i = n - 1; i >= 0; i -= 1) {
      const key = values[i];
      counts[key] -= 1;
      const position = counts[key];
      output[position] = values[i];
      frames.push({
        phase: 'place', source: values.slice(), array: values.slice(), output: output.slice(),
        counts: counts.slice(), index: i, key: key, pass: null, digits: null, done: false, result: null,
        message: 'Take a[' + i + '] = ' + key + ' from the right; count[' + key + '] becomes ' + position + ', so write ' + key + ' at output[' + position + '].'
      });
    }
    frames.push({
      phase: 'done', source: values.slice(), array: output.slice(), output: output.slice(),
      counts: counts.slice(), index: null, key: null, pass: null, digits: null, done: true, result: output.slice(),
      message: 'Output = [' + output.join(', ') + '], sorted after ' + n + ' reads and ' + n + ' writes plus the ' + k + ' prefix steps.'
    });
    return frames;
  }

  function countingSort(input, k) {
    const frames = traceCounting(input, k);
    return frames[frames.length - 1].result;
  }

  function digitAt(value, place, base) {
    return Math.floor(value / place) % base;
  }

  function numberOfDigits(maxValue, base) {
    if (maxValue <= 0) return 1;
    return Math.floor(Math.log(maxValue) / Math.log(base)) + 1;
  }

  function checkRadix(values, base) {
    if (!Number.isInteger(base) || base < 2 || base > 100) throw new RangeError('base must be an integer in [2, 100]');
    for (const value of values) {
      if (!Number.isInteger(value) || value < 0) throw new RangeError('radix sort needs non-negative integers');
    }
  }

  function traceRadix(input, base) {
    const values = input.slice();
    checkRadix(values, base);
    const digits = numberOfDigits(Math.max.apply(null, values.concat([0])), base);
    let a = values.slice();
    const frames = [];
    frames.push({
      phase: 'start', source: values.slice(), array: a.slice(), output: null,
      counts: new Array(base).fill(0), index: null, key: null, pass: 0, digits: digits, done: false, result: null,
      message: 'LSD radix sort in base ' + base + ': ' + digits + ' stable counting passes, from the least significant digit to the most significant.'
    });
    for (let pass = 0; pass < digits; pass += 1) {
      const place = Math.pow(base, pass);
      const counts = new Array(base).fill(0);
      frames.push({
        phase: 'pass-start', source: a.slice(), array: a.slice(), output: null,
        counts: counts.slice(), index: null, key: null, pass: pass + 1, digits: digits, done: false, result: null,
        message: 'Pass ' + (pass + 1) + ' of ' + digits + ': sort by the digit at place ' + place + ' (base ' + base + '). The order from the previous pass is the input order.'
      });
      for (let i = 0; i < a.length; i += 1) {
        const digit = digitAt(a[i], place, base);
        counts[digit] += 1;
        frames.push({
          phase: 'count', source: a.slice(), array: a.slice(), output: null,
          counts: counts.slice(), index: i, key: digit, pass: pass + 1, digits: digits, done: false, result: null,
          message: 'a[' + i + '] = ' + a[i] + ' has digit ' + digit + ' at place ' + place + '; count[' + digit + '] becomes ' + counts[digit] + '.'
        });
      }
      for (let d = 1; d < base; d += 1) counts[d] += counts[d - 1];
      frames.push({
        phase: 'prefix', source: a.slice(), array: a.slice(), output: null,
        counts: counts.slice(), index: null, key: null, pass: pass + 1, digits: digits, done: false, result: null,
        message: 'Prefix sums of the digit counts: count[' + (base - 1) + '] = ' + counts[base - 1] + ' equals the number of elements.'
      });
      const output = new Array(a.length).fill(null);
      for (let i = a.length - 1; i >= 0; i -= 1) {
        const digit = digitAt(a[i], place, base);
        counts[digit] -= 1;
        const position = counts[digit];
        output[position] = a[i];
        frames.push({
          phase: 'place', source: a.slice(), array: a.slice(), output: output.slice(),
          counts: counts.slice(), index: i, key: digit, pass: pass + 1, digits: digits, done: false, result: null,
          message: 'Place a[' + i + '] = ' + a[i] + ' (digit ' + digit + ') at output[' + position + ']; right-to-left placement keeps equal digits in their previous order.'
        });
      }
      a = output;
      frames.push({
        phase: 'pass-done', source: values.slice(), array: a.slice(), output: a.slice(),
        counts: counts.slice(), index: null, key: null, pass: pass + 1, digits: digits, done: false, result: null,
        message: 'After pass ' + (pass + 1) + ': [' + a.join(', ') + ']. The array is sorted by its low ' + (pass + 1) + ' digit' + (pass === 0 ? '' : 's') + '.'
      });
    }
    frames.push({
      phase: 'done', source: values.slice(), array: a.slice(), output: a.slice(),
      counts: new Array(base).fill(0), index: null, key: null, pass: digits, digits: digits, done: true, result: a.slice(),
      message: 'Sorted: [' + a.join(', ') + '] after ' + digits + ' stable passes.'
    });
    return frames;
  }

  function radixSort(input, base) {
    const frames = traceRadix(input, base);
    return frames[frames.length - 1].result;
  }

  dsa.noncomparison = {
    traceCounting: traceCounting,
    countingSort: countingSort,
    traceRadix: traceRadix,
    radixSort: radixSort,
    digitAt: digitAt,
    numberOfDigits: numberOfDigits
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
