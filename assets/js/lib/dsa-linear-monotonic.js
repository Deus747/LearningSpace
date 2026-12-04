/*!
 * LearningSpace DSA monotonic structures — `Lab.dsa.monotonic`.
 *
 * UMD-lite, DOM-free. The next-greater-element stack, the largest rectangle
 * in a histogram, and the sliding-window maximum deque. Each trace exposes the
 * structure's invariant in the frame and ends at the computed answers.
 *
 *   nextGreater(a) -> answers (-1 when absent)
 *   nextGreaterTrace(a) -> frames
 *       {i, stack (indices), answers, pops, action, message}
 *   largestRectangle(heights) -> {area, lo, hi, height}
 *   histogramTrace(heights) -> frames
 *       {i, stack, area, best, bestLo, bestHi, popped, action, message}
 *   windowMax(a, k) -> array
 *   windowMaxTrace(a, k) -> frames
 *       {i, deque, window: [lo, hi), result, action, message}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function nextGreater(a) {
    const ans = new Array(a.length).fill(-1);
    const stack = [];
    for (let i = 0; i < a.length; i += 1) {
      while (stack.length && a[stack[stack.length - 1]] < a[i]) {
        ans[stack.pop()] = a[i];
      }
      stack.push(i);
    }
    return ans;
  }

  function nextGreaterTrace(a) {
    const frames = [];
    const stack = [];
    const answers = new Array(a.length).fill(-1);
    let pops = 0;
    function push(i, action, message, poppedAt) {
      frames.push({
        i: i, stack: stack.slice(), answers: answers.slice(), pops: pops,
        action: action, poppedAt: poppedAt === undefined ? null : poppedAt, message: message
      });
    }
    push(0, 'start', 'Scan left to right with a stack of indices whose next greater element is still unknown.');
    for (let i = 0; i < a.length; i += 1) {
      while (stack.length && a[stack[stack.length - 1]] < a[i]) {
        const at = stack.pop();
        answers[at] = a[i];
        pops += 1;
        push(i, 'pop', 'a[' + i + '] = ' + a[i] + ' is the first value greater than a[' + at + '] = ' + a[at] +
          ': answer[' + at + '] = ' + a[i] + '.', at);
      }
      if (stack.length && a[stack[stack.length - 1]] === a[i]) {
        push(i, 'equal', 'a[' + i + '] = ' + a[i] + ' equals the stack top; it is not strictly greater, so the top stays.');
      }
      stack.push(i);
      push(i, 'push', 'Push index ' + i + ' (value ' + a[i] + '); stack values are non-increasing from bottom to top.');
    }
    push(a.length, 'done', 'Unresolved indices have answer -1: ' + JSON.stringify(answers) + '.');
    return frames;
  }

  function largestRectangle(heights) {
    const h = heights.slice();
    const stack = [];
    let best = 0, bestLo = 0, bestHi = 0, bestHeight = 0;
    for (let i = 0; i <= h.length; i += 1) {
      const cur = i < h.length ? h[i] : 0;
      while (stack.length && h[stack[stack.length - 1]] >= cur) {
        const at = stack.pop();
        const height = h[at];
        const lo = stack.length ? stack[stack.length - 1] + 1 : 0;
        const width = i - lo;
        const area = height * width;
        if (area > best) { best = area; bestLo = lo; bestHi = i; bestHeight = height; }
      }
      if (i < h.length) stack.push(i);
    }
    return {area: best, lo: bestLo, hi: bestHi, height: bestHeight};
  }

  function histogramTrace(heights) {
    const h = heights.slice();
    const stack = [];
    const frames = [];
    let best = 0, bestLo = 0, bestHi = 0, bestHeight = 0;
    function push(i, action, popped, area, lo, hi, message) {
      frames.push({
        i: i, stack: stack.slice(), area: area === undefined ? null : area,
        best: best, bestLo: bestLo, bestHi: bestHi, bestHeight: bestHeight,
        popped: popped === undefined ? null : popped, window: lo === undefined ? null : [lo, hi],
        action: action, message: message
      });
    }
    push(0, 'start', null, null, null, null, 'Heights ' + JSON.stringify(h) + '; the stack holds indices with non-decreasing heights.');
    for (let i = 0; i <= h.length; i += 1) {
      const cur = i < h.length ? h[i] : 0;
      while (stack.length && h[stack[stack.length - 1]] >= cur) {
        const at = stack.pop();
        const height = h[at];
        const lo = stack.length ? stack[stack.length - 1] + 1 : 0;
        const width = i - lo;
        const area = height * width;
        if (area > best) { best = area; bestLo = lo; bestHi = i; bestHeight = height; }
        push(i, 'pop', at, area, lo, i,
          'Bar ' + at + ' (height ' + height + ') is bounded on the right by index ' + i +
          ' (height ' + cur + ') and on the left by ' + (stack.length ? String(stack[stack.length - 1]) : 'the start') +
          ': width ' + width + ', area ' + area + ', best ' + best + '.');
      }
      if (i < h.length) {
        stack.push(i);
        push(i, 'push', null, null, null, null, 'Push bar ' + i + ' (height ' + h[i] + ').');
      }
    }
    push(h.length, 'done', null, best, bestLo, bestHi,
      'Largest rectangle: height ' + bestHeight + ' over [' + bestLo + ', ' + bestHi + '), area ' + best + '.');
    return frames;
  }

  function windowMax(a, k) {
    const w = Math.floor(Number(k));
    if (!(w > 0) || w > a.length) return [];
    const out = [];
    const deque = [];
    for (let i = 0; i < a.length; i += 1) {
      while (deque.length && deque[0] < i - w + 1) deque.shift();
      while (deque.length && a[deque[deque.length - 1]] <= a[i]) deque.pop();
      deque.push(i);
      if (i >= w - 1) out.push(a[deque[0]]);
    }
    return out;
  }

  function windowMaxTrace(a, k) {
    const w = Math.floor(Number(k));
    if (!(w > 0) || w > a.length) return [];
    const frames = [];
    const deque = [];
    const out = [];
    function push(i, action, message) {
      frames.push({
        i: i, deque: deque.slice(), window: [Math.max(0, i - w + 1), i + 1],
        result: out.slice(), action: action, message: message
      });
    }
    push(0, 'start', 'Window width ' + w + '; the deque holds indices with decreasing values and increasing positions.');
    for (let i = 0; i < a.length; i += 1) {
      while (deque.length && deque[0] < i - w + 1) {
        const gone = deque.shift();
        push(i, 'expire', 'Index ' + gone + ' leaves the window [' + (i - w + 1) + ', ' + (i + 1) + ').');
      }
      while (deque.length && a[deque[deque.length - 1]] <= a[i]) {
        const gone = deque.pop();
        push(i, 'pop', 'a[' + i + '] = ' + a[i] + ' >= a[' + gone + '] = ' + a[gone] + ': index ' + gone + ' can never be a maximum while ' + i + ' is in the window.');
      }
      deque.push(i);
      if (i >= w - 1) out.push(a[deque[0]]);
      push(i, 'push', 'Push ' + i + '; deque indices ' + JSON.stringify(deque) + ', values ' +
        JSON.stringify(deque.map((j) => a[j])) + '.' + (i >= w - 1 ? ' Window maximum ' + a[deque[0]] + '.' : ''));
    }
    push(a.length, 'done', 'Window maxima ' + JSON.stringify(out) + '.');
    return frames;
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.monotonic = {nextGreater, nextGreaterTrace, largestRectangle, histogramTrace, windowMax, windowMaxTrace};
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
