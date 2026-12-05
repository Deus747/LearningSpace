/*!
 * LearningSpace DSA foundations — iterator figures (`Lab.dsa.iterators`).
 *
 * UMD-lite and DOM-free:
 *   pipelineFrames()      pull-based map/filter/take: work per next
 *   exhaustFrames()       one iterator, two consumers
 *   delegationFrames()    yield from an inner generator, then a tail value
 *   lazySeries(nMax)      live items for lazy versus materialised pipelines
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  /**
   * Squares 1..6, keeps values > 10, takes 2. Each frame records the source
   * value, the square, whether the filter passed it, and the output so far.
   */
  function pipelineFrames() {
    const frames = [];
    let output = [];
    for (let value = 1; value <= 6 && output.length < 2; value += 1) {
      const square = value * value;
      const passed = square > 10;
      if (passed) output = output.concat([square]);
      frames.push({
        step: value,
        source: value,
        square: square,
        passed: passed,
        output: output.slice(),
        live: 1,
        text: 'Pull ' + value + ': the source yields ' + value + ', map squares it to ' + square +
          (passed ? ', the filter passes it and take emits it' : ', the filter rejects it') + '.'
      });
    }
    return {
      frames: frames,
      output: output,
      squares: frames.length,
      filterChecks: frames.length,
      materialisedSquares: 6
    };
  }

  function exhaustFrames() {
    return [
      {step: 0, label: 'it = iter([1, 2, 3])', consumer: 'none', result: '—', remaining: 3, note: 'A fresh iterator over three values.'},
      {step: 1, label: 'sum(it)', consumer: 'first consumer', result: '6', remaining: 0, note: 'The first consumer calls next until StopIteration; the iterator is now exhausted.'},
      {step: 2, label: 'list(it)', consumer: 'second consumer', result: '[]', remaining: 0, note: 'The exhausted state is absorbing: the second consumer receives no values.'},
      {step: 3, label: 'iter([1, 2, 3]) again', consumer: 'fresh iterator', result: '[1, 2, 3]', remaining: 3, note: 'A new call to iter creates a new iterator; the old one is still exhausted.'}
    ];
  }

  function delegationFrames() {
    return [
      {step: 0, label: 'next(outer)', stack: ['outer'], yielded: '—', note: 'outer() starts and reaches `yield from inner()`.'},
      {step: 1, label: 'next(outer)', stack: ['outer', 'inner'], yielded: '1', note: 'The delegated generator inner() yields its first value; outer forwards it.'},
      {step: 2, label: 'next(outer)', stack: ['outer', 'inner'], yielded: '2', note: 'inner() yields its second value through the same delegation.'},
      {step: 3, label: 'next(outer)', stack: ['outer'], yielded: '3', note: 'inner() is exhausted, delegation ends, and outer continues with its own `yield 3`.'},
      {step: 4, label: 'next(outer)', stack: [], yielded: 'StopIteration', note: 'outer() returns; the top-level generator is exhausted.'}
    ];
  }

  function lazySeries(nMax) {
    const points = [];
    for (let n = 1; n <= nMax; n += 1) {
      points.push({n: n, lazy: 1, eager: n});
    }
    return {points: points, lazyPeak: 1, eagerPeak: nMax};
  }

  Lab.dsa.iterators = {
    pipelineFrames: pipelineFrames,
    exhaustFrames: exhaustFrames,
    delegationFrames: delegationFrames,
    lazySeries: lazySeries
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
