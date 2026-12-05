/*!
 * LearningSpace DSA — binary search, bounds and monotone-predicate search.
 * `Lab.dsa.search` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.search.checkSorted(a) -> boolean                  nondecreasing order
 *   Lab.dsa.search.lowerBound(a, x) -> {index, comparisons}    first i with a[i] >= x
 *   Lab.dsa.search.upperBound(a, x) -> {index, comparisons}    first i with a[i] > x
 *   Lab.dsa.search.membership(a, x) -> {index, found, comparisons}
 *   Lab.dsa.search.traceLowerBound(a, x) -> Frame[]
 *   Lab.dsa.search.traceUpperBound(a, x) -> Frame[]
 *   Lab.dsa.search.traceMembership(a, x) -> Frame[]
 *   Lab.dsa.search.firstTrue(lo, hi, pred) -> {index, evaluations}
 *       Requires pred(hi) === true and pred monotone on [lo, hi]; returns the first
 *       integer i in [lo, hi] with pred(i) true.
 *   Lab.dsa.search.traceFirstTrue(lo, hi, pred, opts) -> Frame[]
 *       opts = {label, format}; format(value) -> string used in frame messages.
 *   Lab.dsa.search.bisectionSteps(lo, hi, eps) -> integer
 *       ceil(log2((hi - lo) / eps)); number of halvings that shrink the interval to <= eps.
 *   Lab.dsa.search.parseIntegers(text, opts) -> {values, error}
 *       opts = {maxLength = 16, min = -99, max = 999}; comma or space separated.
 *
 * Frame fields: {array, lo, hi, mid, value, comparisons, done, result, message}.
 * Every frame is plain JSON data; the last frame carries the answer in `result`.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function checkSorted(a) {
    for (let i = 1; i < a.length; i += 1) if (a[i - 1] > a[i]) return false;
    return true;
  }

  function lowerBound(a, x) {
    let lo = 0;
    let hi = a.length;
    let comparisons = 0;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      comparisons += 1;
      if (a[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    return {index: lo, comparisons: comparisons};
  }

  function upperBound(a, x) {
    let lo = 0;
    let hi = a.length;
    let comparisons = 0;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      comparisons += 1;
      if (a[mid] <= x) lo = mid + 1;
      else hi = mid;
    }
    return {index: lo, comparisons: comparisons};
  }

  function membership(a, x) {
    const r = lowerBound(a, x);
    return {index: r.index, found: r.index < a.length && a[r.index] === x, comparisons: r.comparisons};
  }

  function snapshot(a, lo, hi, mid, value, comparisons, done, result, message) {
    return {
      array: a.slice(), lo: lo, hi: hi, mid: mid, value: value,
      comparisons: comparisons, done: !!done,
      result: result === undefined ? null : result,
      message: message
    };
  }

  function relation(value, x, mode) {
    if (mode === 'upper') return value <= x ? '≤' : '>';
    if (mode === 'membership') return value === x ? '=' : (value < x ? '<' : '>');
    return value < x ? '<' : '≥';
  }

  function traceBound(a, x, mode) {
    const frames = [];
    const name = mode === 'upper' ? 'upper bound (first index with a[i] > x)' : 'lower bound (first index with a[i] ≥ x)';
    let lo = 0;
    let hi = a.length;
    let comparisons = 0;
    frames.push(snapshot(a, lo, hi, null, null, 0, false, null,
      'Start: the answer for the ' + name + ' lies in [' + lo + ', ' + hi + '). Every index below lo is too small; every index at or above hi is not earlier than the answer.'));
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const value = a[mid];
      comparisons += 1;
      let nextLo = lo;
      let nextHi = hi;
      let move;
      if (mode === 'upper' ? value <= x : value < x) {
        nextLo = mid + 1;
        move = 'moves right of ' + mid;
      } else {
        nextHi = mid;
        move = 'keeps ' + mid + ' as a candidate';
      }
      frames.push(snapshot(a, lo, hi, mid, value, comparisons, false, null,
        'mid = ' + mid + ', a[' + mid + '] = ' + value + ' ' + relation(value, x, mode) + ' ' + x + ', so the range ' + move + ': [' + nextLo + ', ' + nextHi + ').'));
      lo = nextLo;
      hi = nextHi;
    }
    frames.push(snapshot(a, lo, hi, null, null, comparisons, true, lo,
      'lo = hi = ' + lo + ': the ' + (mode === 'upper' ? 'upper' : 'lower') + ' bound is ' + lo + ' after ' + comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'));
    return frames;
  }

  function traceLowerBound(a, x) { return traceBound(a, x, 'lower'); }
  function traceUpperBound(a, x) { return traceBound(a, x, 'upper'); }

  function traceMembership(a, x) {
    const frames = [];
    let lo = 0;
    let hi = a.length;
    let comparisons = 0;
    frames.push(snapshot(a, lo, hi, null, null, 0, false, null,
      'Search for ' + x + ' in [' + lo + ', ' + hi + '). If present, its first occurrence is in this range.'));
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const value = a[mid];
      comparisons += 1;
      if (value === x) {
        frames.push(snapshot(a, lo, hi, mid, value, comparisons, true, mid,
          'mid = ' + mid + ' and a[' + mid + '] = ' + x + ': found at index ' + mid + ' after ' + comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'));
        return frames;
      }
      const nextLo = value < x ? mid + 1 : lo;
      const nextHi = value < x ? hi : mid;
      frames.push(snapshot(a, lo, hi, mid, value, comparisons, false, null,
        'mid = ' + mid + ', a[' + mid + '] = ' + value + ' ' + (value < x ? '<' : '>') + ' ' + x + ', so ' + x + ' can only lie in [' + nextLo + ', ' + nextHi + ').'));
      lo = nextLo;
      hi = nextHi;
    }
    frames.push(snapshot(a, lo, hi, null, null, comparisons, true, -1,
      'lo = hi = ' + lo + ': ' + x + ' is absent after ' + comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'));
    return frames;
  }

  function firstTrue(lo, hi, pred) {
    if (!pred(hi)) throw new RangeError('firstTrue: pred(hi) must be true for the sentinel');
    let evaluations = 0;
    let low = lo;
    let high = hi;
    while (low < high) {
      const mid = (low + high) >>> 1;
      evaluations += 1;
      if (pred(mid)) high = mid;
      else low = mid + 1;
    }
    return {index: low, evaluations: evaluations};
  }

  function traceFirstTrue(lo, hi, pred, opts) {
    const options = opts || {};
    const label = options.label === undefined ? 'P' : String(options.label);
    const format = typeof options.format === 'function' ? options.format : function (v) { return String(v); };
    if (!pred(hi)) throw new RangeError('traceFirstTrue: pred(hi) must be true');
    const frames = [];
    let low = lo;
    let high = hi;
    let evaluations = 0;
    frames.push({
      lo: low, hi: high, mid: null, value: null, evaluations: 0, done: false, result: null,
      message: 'Start: P(lo) is false and P(hi) is true; the first true value lies in [' + low + ', ' + high + '].'
    });
    while (low < high) {
      const mid = (low + high) >>> 1;
      const value = !!pred(mid);
      evaluations += 1;
      const nextLow = value ? low : mid + 1;
      const nextHigh = value ? mid : high;
      frames.push({
        lo: low, hi: high, mid: mid, value: value, evaluations: evaluations, done: false, result: null,
        message: 'mid = ' + mid + ', ' + label + '(' + format(mid) + ') = ' + (value ? 'true' : 'false') + ', so the first true value lies in [' + nextLow + ', ' + nextHigh + '].'
      });
      low = nextLow;
      high = nextHigh;
    }
    frames.push({
      lo: low, hi: high, mid: null, value: null, evaluations: evaluations, done: true, result: low,
      message: 'lo = hi = ' + low + ': the first true value is ' + format(low) + ' after ' + evaluations + ' predicate evaluation' + (evaluations === 1 ? '' : 's') + '.'
    });
    return frames;
  }

  function bisectionSteps(lo, hi, eps) {
    if (!(hi > lo) || !(eps > 0)) return 0;
    return Math.ceil(Math.log2((hi - lo) / eps));
  }

  function parseIntegers(text, opts) {
    const options = opts || {};
    const maxLength = options.maxLength === undefined ? 16 : options.maxLength;
    const min = options.min === undefined ? -99 : options.min;
    const max = options.max === undefined ? 999 : options.max;
    const raw = String(text === undefined || text === null ? '' : text).trim();
    if (raw === '') return {values: null, error: 'Enter at least one integer.'};
    const parts = raw.split(/[\s,]+/).filter(function (part) { return part.length > 0; });
    if (parts.length > maxLength) return {values: null, error: 'At most ' + maxLength + ' values; this input has ' + parts.length + '.'};
    const values = [];
    for (let i = 0; i < parts.length; i += 1) {
      if (!/^-?\d+$/.test(parts[i])) return {values: null, error: '“' + parts[i] + '” is not an integer.'};
      const value = Number(parts[i]);
      if (value < min || value > max) return {values: null, error: 'Values must lie in [' + min + ', ' + max + ']; got ' + value + '.'};
      values.push(value);
    }
    return {values: values, error: ''};
  }

  /**
   * Replay one update convention on a sorted array, with a step cap so that a
   * non-progressing convention terminates. `variant` is 'correct' | 'discard-mid'
   * | 'stall'; the result is compared with the lower-bound oracle.
   */
  function runVariant(a, x, variant, maxSteps) {
    const cap = Number.isInteger(maxSteps) && maxSteps > 0 ? maxSteps : 32;
    let lo = 0;
    let hi = a.length;
    const trace = [];
    let steps = 0;
    const target = lowerBound(a, x).index;
    while (lo < hi && steps < cap) {
      const mid = (lo + hi) >>> 1;
      steps += 1;
      const value = a[mid];
      const before = [lo, hi];
      if (value < x) {
        lo = mid + 1;
      } else if (variant === 'discard-mid') {
        hi = mid - 1;
      } else if (variant === 'stall') {
        lo = mid;
      } else {
        hi = mid;
      }
      trace.push({lo: before[0], hi: before[1], mid: mid, value: value, afterLo: lo, afterHi: hi, step: steps});
      if (variant === 'stall' && lo === before[0] && hi === before[1]) {
        return {index: null, steps: steps, target: target, status: 'no-progress', trace: trace};
      }
    }
    if (variant === 'stall' && lo < hi) {
      return {index: null, steps: cap, target: target, status: 'no-progress', trace: trace};
    }
    const status = lo === target ? 'ok' : 'wrong';
    return {index: lo, steps: steps, target: target, status: status, trace: trace};
  }

  /**
   * Worst-case lower-bound comparisons for n = 1..maxN on the all-equal array
   * queried with a value below every element. Each entry:
   * {n, comparisons, bound: floor(log2 n) + 1}.
   */
  function worstCaseSeries(maxN) {
    const requested = Number(maxN);
    const base = maxN === undefined || !Number.isFinite(requested) ? 64 : Math.max(1, requested);
    const limit = Math.min(4096, Math.floor(base));
    const out = [];
    for (let n = 1; n <= limit; n += 1) {
      const comparisons = lowerBound(new Array(n).fill(0), -1).comparisons;
      out.push({n: n, comparisons: comparisons, bound: Math.floor(Math.log2(n)) + 1});
    }
    return out;
  }

  /**
   * Exact average and worst lower-bound comparisons for n distinct keys, averaging
   * over the n + 1 insertion positions x = -1..n-1 of the array [0..n-1].
   * Entry: {n, average, worst, bound}.
   */
  function averageCaseSeries(maxN) {
    const requested = Number(maxN);
    const base = maxN === undefined || !Number.isFinite(requested) ? 64 : Math.max(1, requested);
    const limit = Math.min(4096, Math.floor(base));
    const out = [];
    for (let n = 1; n <= limit; n += 1) {
      const a = Array.from({length: n}, function (_, i) { return i; });
      let sum = 0;
      for (let x = -1; x <= n - 1; x += 1) sum += lowerBound(a, x).comparisons;
      out.push({n: n, average: sum / (n + 1), worst: Math.floor(Math.log2(n)) + 1, bound: Math.floor(Math.log2(n)) + 1});
    }
    return out;
  }

  dsa.search = {
    checkSorted: checkSorted,
    lowerBound: lowerBound,
    upperBound: upperBound,
    membership: membership,
    runVariant: runVariant,
    worstCaseSeries: worstCaseSeries,
    averageCaseSeries: averageCaseSeries,
    traceLowerBound: traceLowerBound,
    traceUpperBound: traceUpperBound,
    traceMembership: traceMembership,
    firstTrue: firstTrue,
    traceFirstTrue: traceFirstTrue,
    bisectionSteps: bisectionSteps,
    parseIntegers: parseIntegers
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
