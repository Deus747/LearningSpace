/*!
 * LearningSpace DSA two pointers and sliding window — `Lab.dsa.window`.
 *
 * UMD-lite, DOM-free. Traces for pair sum on a sorted array, the longest
 * substring without repeated characters, the minimum window covering a
 * multiset, and a fixed-size window sum. Windows are half-open [l, r).
 *
 *   pairSumSortedTrace(a, target) -> frames
 *   pairSumSorted(a, target) -> [i, j] | null
 *   longestUniqueTrace(s) -> frames
 *   longestUnique(s) -> {length, start, end, text}
 *   minWindowTrace(s, t) -> frames
 *   minWindow(s, t) -> {length, start, end, text} | null
 *   fixedWindowSumTrace(a, k) -> frames
 *   maxFixedWindowSum(a, k) -> {sum, start} | null
 *
 * Frames carry {l, r, best, ...} and a message quoting the values involved.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function pairSumSorted(a, target) {
    let l = 0, r = a.length - 1;
    while (l < r) {
      const sum = a[l] + a[r];
      if (sum === target) return [l, r];
      if (sum < target) l += 1;
      else r -= 1;
    }
    return null;
  }

  function pairSumSortedTrace(a, target) {
    const frames = [];
    let l = 0, r = a.length - 1, comparisons = 0;
    function push(action, message, result, tested) {
      frames.push({
        l: l, r: r, sum: l < r ? a[l] + a[r] : null, tested: tested === undefined ? null : tested,
        comparisons: comparisons,
        result: result === undefined ? null : result, action: action, message: message
      });
    }
    push('start', 'Sorted array ' + JSON.stringify(a) + ', target ' + target + ': start with l = 0 and r = ' + (a.length - 1) + '.');
    while (l < r) {
      const sum = a[l] + a[r];
      comparisons += 1;
      if (sum === target) {
        push('match', 'a[' + l + '] + a[' + r + '] = ' + a[l] + ' + ' + a[r] + ' = ' + target + ': the pair is found.', [l, r], sum);
        return frames;
      }
      if (sum < target) {
        const old = l;
        l += 1;
        push('advance l', 'a[' + old + '] + a[' + r + '] = ' + sum + ' < ' + target + '; every pair using a[' + old + '] is too small, so l moves to ' + l + '.', null, sum);
      } else {
        const old = r;
        r -= 1;
        push('retreat r', 'a[' + l + '] + a[' + old + '] = ' + sum + ' > ' + target + '; every pair using a[' + old + '] is too large, so r moves to ' + r + '.', null, sum);
      }
    }
    push('done', 'l and r met at ' + l + ' with no pair summing to ' + target + '.', null);
    return frames;
  }

  function longestUnique(s) {
    const text = String(s);
    const seen = new Set();
    let l = 0, best = 0, bestStart = 0;
    for (let r = 0; r < text.length; r += 1) {
      while (seen.has(text[r])) {
        seen.delete(text[l]);
        l += 1;
      }
      seen.add(text[r]);
      if (r - l + 1 > best) { best = r - l + 1; bestStart = l; }
    }
    return {length: best, start: bestStart, end: bestStart + best, text: text.slice(bestStart, bestStart + best)};
  }

  function longestUniqueTrace(s) {
    const text = String(s);
    const frames = [];
    const seen = new Set();
    let l = 0, best = 0, bestStart = 0, shrinks = 0;
    function push(r, action, message) {
      frames.push({
        l: l, r: r, best: best, bestStart: bestStart, bestEnd: bestStart + best,
        window: text.slice(l, r), seen: [...seen].sort(), shrinks: shrinks,
        action: action, message: message
      });
    }
    push(0, 'start', 'Longest substring without repeats in "' + text + '": an empty window has no repeat.');
    for (let r = 0; r < text.length; r += 1) {
      let moved = false;
      while (seen.has(text[r])) {
        seen.delete(text[l]);
        l += 1;
        shrinks += 1;
        moved = true;
      }
      seen.add(text[r]);
      if (r - l + 1 > best) { best = r - l + 1; bestStart = l; }
      push(r + 1, moved ? 'shrink' : 'extend',
        (moved ? 'Character "' + text[r] + '" was already in the window, so l advanced to ' + l + '. ' : 'Character "' + text[r] + '" is new. ') +
        'Window "' + text.slice(l, r + 1) + '" has length ' + (r - l + 1) + '; best ' + best + '.');
    }
    push(text.length, 'done', 'Longest window is "' + text.slice(bestStart, bestStart + best) + '" of length ' + best + '.');
    return frames;
  }

  function minWindow(s, t) {
    const text = String(s), needText = String(t);
    if (needText.length === 0) return {length: 0, start: 0, end: 0, text: ''};
    const need = new Map();
    for (const ch of needText) need.set(ch, (need.get(ch) || 0) + 1);
    const have = new Map();
    let missing = needText.length;
    let l = 0, best = Infinity, bestStart = 0;
    for (let r = 0; r < text.length; r += 1) {
      const ch = text[r];
      if (need.has(ch)) {
        const count = (have.get(ch) || 0) + 1;
        have.set(ch, count);
        if (count <= need.get(ch)) missing -= 1;
      }
      while (missing === 0) {
        if (r - l + 1 < best) { best = r - l + 1; bestStart = l; }
        const left = text[l];
        if (need.has(left)) {
          const count = have.get(left) - 1;
          have.set(left, count);
          if (count < need.get(left)) missing += 1;
        }
        l += 1;
      }
    }
    if (!Number.isFinite(best)) return null;
    return {length: best, start: bestStart, end: bestStart + best, text: text.slice(bestStart, bestStart + best)};
  }

  function minWindowTrace(s, t) {
    const text = String(s), needText = String(t);
    const frames = [];
    if (needText.length === 0) {
      return [{l: 0, r: 0, missing: 0, best: 0, bestStart: 0, bestEnd: 0, have: {}, need: {}, action: 'done', message: 'The pattern is empty; the empty window covers it.'}];
    }
    const need = new Map();
    for (const ch of needText) need.set(ch, (need.get(ch) || 0) + 1);
    const have = new Map();
    let missing = needText.length;
    let l = 0, best = Infinity, bestStart = 0;
    function push(r, action, message) {
      frames.push({
        l: l, r: r, missing: missing, best: Number.isFinite(best) ? best : null,
        bestStart: bestStart, bestEnd: bestStart + (Number.isFinite(best) ? best : 0),
        have: Object.fromEntries([...have.entries()].sort()), need: Object.fromEntries([...need.entries()].sort()),
        window: text.slice(l, r), action: action, message: message
      });
    }
    push(0, 'start', 'Need ' + JSON.stringify(Object.fromEntries([...need.entries()].sort())) + ' in "' + text + '".');
    for (let r = 0; r < text.length; r += 1) {
      const ch = text[r];
      if (need.has(ch)) {
        const count = (have.get(ch) || 0) + 1;
        have.set(ch, count);
        if (count <= need.get(ch)) missing -= 1;
      }
      push(r + 1, 'extend', 'Add "' + ch + '" at ' + r + '; ' + missing + ' required character' + (missing === 1 ? '' : 's') + ' still missing.');
      while (missing === 0) {
        if (r - l + 1 < best) { best = r - l + 1; bestStart = l; }
        const left = text[l];
        let removed = false;
        if (need.has(left)) {
          const count = have.get(left) - 1;
          have.set(left, count);
          if (count < need.get(left)) { missing += 1; removed = true; }
        }
        l += 1;
        push(r + 1, removed ? 'shrink-fail' : 'shrink',
          'Drop "' + left + '" at ' + (l - 1) + '; window "' + text.slice(l, r + 1) + '" ' +
          (removed ? 'no longer covers the pattern (' + missing + ' missing).' : 'still covers the pattern; best ' + best + '.'));
      }
    }
    push(text.length, 'done', Number.isFinite(best)
      ? 'Minimum window is "' + text.slice(bestStart, bestStart + best) + '" of length ' + best + '.'
      : 'No window covers the pattern.');
    return frames;
  }

  function maxFixedWindowSum(a, k) {
    const n = a.length;
    const width = Math.floor(Number(k));
    if (!(width > 0) || width > n) return null;
    let sum = 0;
    for (let i = 0; i < width; i += 1) sum += a[i];
    let best = sum, bestStart = 0;
    for (let i = width; i < n; i += 1) {
      sum += a[i] - a[i - width];
      if (sum > best) { best = sum; bestStart = i - width + 1; }
    }
    return {sum: best, start: bestStart};
  }

  function fixedWindowSumTrace(a, k) {
    const n = a.length;
    const width = Math.floor(Number(k));
    if (!(width > 0) || width > n) return [];
    const frames = [];
    let sum = 0;
    for (let i = 0; i < width; i += 1) sum += a[i];
    let best = sum, bestStart = 0;
    frames.push({
      l: 0, r: width, sum: sum, best: best, bestStart: bestStart, action: 'start',
      message: 'Initial window a[0..' + width + ') sums to ' + sum + '.'
    });
    for (let i = width; i < n; i += 1) {
      sum += a[i] - a[i - width];
      if (sum > best) { best = sum; bestStart = i - width + 1; }
      frames.push({
        l: i - width + 1, r: i + 1, sum: sum, best: best, bestStart: bestStart, action: 'slide',
        message: 'Add a[' + i + '] = ' + a[i] + ' and remove a[' + (i - width) + '] = ' + a[i - width] +
          '; window sum ' + sum + ', best ' + best + ' at ' + bestStart + '.'
      });
    }
    frames.push({
      l: bestStart, r: bestStart + width, sum: best, best: best, bestStart: bestStart, action: 'done',
      message: 'Best window starts at ' + bestStart + ' with sum ' + best + '.'
    });
    return frames;
  }

  function pairGridTrace(a, target) {
    const frames = [];
    const rows = new Set(), cols = new Set();
    let l = 0, r = a.length - 1, comparisons = 0;
    function push(action, message, extra) {
      const frame = {
        l: l, r: r, sum: l < r ? a[l] + a[r] : null, comparisons: comparisons,
        rowsEliminated: Array.from(rows).sort(function (x, y) { return x - y; }),
        colsEliminated: Array.from(cols).sort(function (x, y) { return x - y; }),
        action: action, result: null, eliminated: null, message: message
      };
      if (extra) Object.assign(frame, extra);
      frames.push(frame);
    }
    push('start', 'Sorted array ' + JSON.stringify(a) + ', target ' + target + ': the pair grid has one cell for every i < j.');
    while (l < r) {
      const sum = a[l] + a[r];
      comparisons += 1;
      if (sum === target) {
        push('match', 'a[' + l + '] + a[' + r + '] = ' + a[l] + ' + ' + a[r] + ' = ' + target + '; the pair is found after ' + comparisons + ' comparisons.', {result: [l, r]});
        return frames;
      }
      if (sum < target) {
        const index = l, partner = r;
        rows.add(index);
        l += 1;
        push('eliminate row', 'a[' + index + '] + a[' + partner + '] = ' + sum + ' < ' + target +
          ': every j with ' + index + ' < j <= ' + partner + ' gives a[' + index + '] + a[j] <= ' + sum + ', so row ' +
          index + ' is eliminated and l moves to ' + l + '.', {eliminated: {axis: 'row', index: index, partner: partner, sum: sum}});
      } else {
        const index = r, partner = l;
        cols.add(index);
        r -= 1;
        push('eliminate column', 'a[' + partner + '] + a[' + index + '] = ' + sum + ' > ' + target +
          ': every i with ' + partner + ' <= i < ' + index + ' gives a[i] + a[' + index + '] >= ' + sum + ', so column ' +
          index + ' is eliminated and r moves to ' + r + '.', {eliminated: {axis: 'column', index: index, partner: partner, sum: sum}});
      }
    }
    push('done', 'l and r met at ' + l + ' with no pair summing to ' + target + ' after ' + comparisons + ' comparisons.');
    return frames;
  }

  function uniqueStaircase(s) {
    const text = String(s);
    const n = text.length;
    const maxR = [];
    for (let l = 0; l < n; l += 1) {
      const seen = new Set();
      let r = l;
      while (r < n && !seen.has(text[r])) { seen.add(text[r]); r += 1; }
      maxR.push(r);
    }
    let feasible = 0;
    for (let l = 0; l < n; l += 1) feasible += maxR[l] - l;
    const trace = longestUniqueTrace(text);
    const path = trace.map(function (f) { return {l: f.l, r: f.r, best: f.best, action: f.action}; });
    const best = longestUnique(text);
    return {
      text: text, n: n, maxR: maxR, feasible: feasible,
      boundary: maxR.map(function (r, l) { return {l: l, r: r}; }),
      path: path, best: best
    };
  }

  function bruteWindows(a, k) {
    const out = [];
    let best = 0, bestRange = null;
    for (let l = 0; l < a.length; l += 1) {
      let sum = 0;
      for (let r = l; r < a.length; r += 1) {
        sum += a[r];
        const ok = sum <= k;
        out.push({l: l, r: r + 1, sum: sum, ok: ok});
        if (ok && r + 1 - l > best) { best = r + 1 - l; bestRange = [l, r + 1]; }
      }
    }
    return {windows: out, best: best, bestRange: bestRange};
  }

  function negativeWindowTrace(a, k) {
    const frames = [];
    let l = 0, sum = 0, best = 0, bestRange = null;
    function push(r, action, message) {
      frames.push({
        l: l, r: r, sum: sum, best: best,
        bestRange: bestRange ? bestRange.slice() : null,
        action: action, message: message
      });
    }
    push(0, 'start', 'Longest window with sum <= ' + k + ' in ' + JSON.stringify(a) + ': grow r, then shrink while the sum exceeds ' + k + '.');
    for (let r = 0; r < a.length; r += 1) {
      sum += a[r];
      push(r + 1, 'extend', 'Add a[' + r + '] = ' + a[r] + '; window [' + l + ', ' + (r + 1) + ') sums to ' + sum + '.');
      while (l <= r && sum > k) {
        const removed = a[l];
        sum -= removed;
        l += 1;
        push(r + 1, 'shrink', 'Sum ' + (sum + removed) + ' > ' + k + '; remove a[' + (l - 1) + '] = ' + removed +
          ', so the window is [' + l + ', ' + (r + 1) + ') with sum ' + sum + '.');
      }
      if (r + 1 - l > best) {
        best = r + 1 - l;
        bestRange = [l, r + 1];
        push(r + 1, 'record', 'Window [' + l + ', ' + (r + 1) + ') has length ' + best + ' and sum ' + sum + ' <= ' + k + '; new best.');
      }
    }
    const brute = bruteWindows(a, k);
    const greedy = {best: best, bestRange: bestRange ? bestRange.slice() : null};
    push(a.length, 'done', 'Greedy reports length ' + best + ' at ' + (bestRange ? JSON.stringify(bestRange) : 'none') +
      '; brute force finds length ' + brute.best + ' at ' + (brute.bestRange ? JSON.stringify(brute.bestRange) : 'none') + '.');
    return {frames: frames, greedy: greedy, brute: brute};
  }

  function pointerMoves(s) {
    const text = String(s);
    const seen = new Set();
    let l = 0, moves = 0, shrinks = 0;
    for (let r = 0; r < text.length; r += 1) {
      while (seen.has(text[r])) {
        seen.delete(text[l]);
        l += 1;
        shrinks += 1;
        moves += 1;
      }
      seen.add(text[r]);
      moves += 1;
    }
    return {moves: moves, advances: text.length, shrinks: shrinks};
  }

  function bruteUniqueComparisons(s) {
    const text = String(s);
    let count = 0;
    for (let i = 0; i < text.length; i += 1) {
      const seen = new Set();
      for (let j = i; j < text.length; j += 1) {
        count += 1;
        if (seen.has(text[j])) break;
        seen.add(text[j]);
      }
    }
    return count;
  }

  function pointerCostSeries(nMax, options) {
    const opt = options || {};
    const limit = Math.max(1, Math.floor(Number(nMax) || 24));
    const alphabet = String(opt.alphabet || 'abcd');
    let state = (Number(opt.seed) || 5) >>> 0;
    const next = function () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state;
    };
    const moves = [], bound = [], brute = [];
    for (let n = 1; n <= limit; n += 1) {
      let text = '';
      for (let i = 0; i < n; i += 1) text += alphabet[next() % alphabet.length];
      const pm = pointerMoves(text);
      moves.push([n, pm.moves]);
      bound.push([n, 2 * n]);
      brute.push([n, bruteUniqueComparisons(text)]);
    }
    return {moves: moves, bound: bound, brute: brute, nMax: limit};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.window = {
    pairSumSorted, pairSumSortedTrace, longestUnique, longestUniqueTrace,
    minWindow, minWindowTrace, maxFixedWindowSum, fixedWindowSumTrace,
    pairGridTrace, uniqueStaircase, bruteWindows, negativeWindowTrace,
    pointerMoves, bruteUniqueComparisons, pointerCostSeries
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
