const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-arrays-window.js');
const W = Lab.dsa.window;

test('pair sum on a sorted array follows the monotone witness', () => {
  assert.deepEqual(W.pairSumSorted([1, 2, 3, 4, 6], 8), [1, 4]);
  assert.deepEqual(W.pairSumSorted([1, 2, 3], 7), null);
  assert.deepEqual(W.pairSumSorted([-3, -1, 2, 4], 1), [0, 3]);
  assert.deepEqual(W.pairSumSorted([], 0), null);
  const frames = W.pairSumSortedTrace([1, 2, 3, 4, 6], 8);
  assert.deepEqual(frames[frames.length - 1].result, [1, 4]);
  assert.equal(frames[frames.length - 1].action, 'match');
  // Every discarded pair is discarded for a proved reason: check the eliminated region.
  frames.forEach((f) => {
    if (f.action === 'advance l') assert.ok(f.tested < 8);
    if (f.action === 'retreat r') assert.ok(f.tested > 8);
  });
  let state = 3;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 100; trial += 1) {
    const n = next() % 12;
    const a = Array.from({length: n}, () => (next() % 21) - 10).sort((x, y) => x - y);
    const target = (next() % 25) - 12;
    let oracle = null;
    for (let i = 0; i < n && !oracle; i += 1) {
      for (let j = i + 1; j < n; j += 1) if (a[i] + a[j] === target) { oracle = [i, j]; break; }
    }
    const got = W.pairSumSorted(a, target);
    if (oracle) {
      assert.ok(got);
      assert.equal(a[got[0]] + a[got[1]], target);
    } else {
      assert.equal(got, null);
    }
  }
});

test('longest substring without repeats matches a cubic oracle', () => {
  assert.equal(W.longestUnique('abcabcbb').length, 3);
  assert.deepEqual(W.longestUnique('abcabcbb').text, 'abc');
  assert.equal(W.longestUnique('').length, 0);
  assert.equal(W.longestUnique('bbbbb').length, 1);
  assert.equal(W.longestUnique('dvdf').length, 3);
  function brute(s) {
    let best = 0;
    for (let i = 0; i < s.length; i += 1) {
      const seen = new Set();
      for (let j = i; j < s.length; j += 1) {
        if (seen.has(s[j])) break;
        seen.add(s[j]);
        best = Math.max(best, j - i + 1);
      }
    }
    return best;
  }
  let state = 5;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  const alphabet = 'abcd';
  for (let trial = 0; trial < 120; trial += 1) {
    const n = next() % 14;
    let s = '';
    for (let i = 0; i < n; i += 1) s += alphabet[next() % alphabet.length];
    const got = W.longestUnique(s);
    assert.equal(got.length, brute(s), s);
    assert.equal(new Set(got.text).size, got.text.length);
  }
  const frames = W.longestUniqueTrace('abcabcbb');
  assert.equal(frames[frames.length - 1].best, 3);
  assert.equal(frames[frames.length - 1].bestStart, 0);
  let previousBest = 0;
  frames.forEach((f) => {
    assert.ok(f.best >= previousBest);
    previousBest = f.best;
    assert.ok(f.r >= f.l);
    if (f.window) assert.equal(new Set(f.window).size, f.window.length);
  });
});

test('minimum covering window matches a quadratic oracle', () => {
  assert.equal(W.minWindow('ADOBECODEBANC', 'ABC').text, 'BANC');
  assert.equal(W.minWindow('a', 'a').text, 'a');
  assert.equal(W.minWindow('a', 'aa'), null);
  assert.equal(W.minWindow('abc', '').text, '');
  function brute(s, t) {
    if (t === '') return '';
    let best = null;
    for (let i = 0; i < s.length; i += 1) {
      for (let j = i + 1; j <= s.length; j += 1) {
        const w = s.slice(i, j);
        const need = new Map();
        for (const ch of t) need.set(ch, (need.get(ch) || 0) + 1);
        let ok = true;
        for (const [ch, k] of need) {
          let c = 0;
          for (const x of w) if (x === ch) c += 1;
          if (c < k) { ok = false; break; }
        }
        if (ok && (best === null || w.length < best.length)) best = w;
      }
    }
    return best;
  }
  let state = 9;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 80; trial += 1) {
    const n = 1 + (next() % 12);
    let s = '';
    for (let i = 0; i < n; i += 1) s += 'abc'[next() % 3];
    const m = 1 + (next() % 3);
    let t = '';
    for (let i = 0; i < m; i += 1) t += 'ab'[next() % 2];
    const got = W.minWindow(s, t);
    const want = brute(s, t);
    assert.equal(got ? got.length : null, want ? want.length : null, s + ' / ' + t);
    if (got) {
      const need = new Map();
      for (const ch of t) need.set(ch, (need.get(ch) || 0) + 1);
      for (const [ch, k] of need) {
        let c = 0;
        for (const x of got.text) if (x === ch) c += 1;
        assert.ok(c >= k);
      }
    }
  }
  const frames = W.minWindowTrace('ADOBECODEBANC', 'ABC');
  assert.equal(frames[frames.length - 1].best, 4);
  frames.forEach((f) => assert.ok(f.l <= f.r));
});

test('the fixed window sum slides without recomputing the window', () => {
  assert.deepEqual(W.maxFixedWindowSum([2, 1, 5, 1, 3, 2], 3), {sum: 9, start: 2});
  assert.equal(W.maxFixedWindowSum([1, 2], 3), null);
  assert.equal(W.maxFixedWindowSum([], 1), null);
  const frames = W.fixedWindowSumTrace([2, 1, 5, 1, 3, 2], 3);
  assert.deepEqual(frames[frames.length - 1].sum, 9);
  frames.forEach((f) => {
    assert.equal(f.r - f.l, 3);
    assert.ok(f.sum <= f.best);
  });
});

test('the pair grid eliminates rows and columns with a justified comparison', () => {
  const a = [1, 3, 4, 6, 8, 10];
  const frames = W.pairGridTrace(a, 10);
  assert.deepEqual(frames[frames.length - 1].result, [2, 3]);
  assert.equal(frames[frames.length - 1].comparisons, 5);
  const rowSet = new Set(), colSet = new Set();
  for (const frame of frames) {
    if (!frame.eliminated) continue;
    const {axis, index, partner, sum} = frame.eliminated;
    if (axis === 'row') {
      assert.ok(sum < 10);
      assert.equal(a[index] + a[partner], sum);
      rowSet.add(index);
      for (let j = index + 1; j <= partner; j += 1) assert.ok(a[index] + a[j] <= sum);
    } else {
      assert.ok(sum > 10);
      assert.equal(a[partner] + a[index], sum);
      colSet.add(index);
      for (let i = partner; i < index; i += 1) assert.ok(a[i] + a[index] >= sum);
    }
  }
  assert.deepEqual([...rowSet].sort((x, y) => x - y), [0, 1]);
  assert.deepEqual([...colSet].sort((x, y) => x - y), [4, 5]);
  assert.equal(W.pairSumSorted(a, 10)[0], 2);
  assert.equal(W.pairSumSorted(a, 10)[1], 3);
  const none = W.pairGridTrace([1, 2, 3], 99);
  assert.equal(none[none.length - 1].result, null);
});

test('the distinct-window staircase is exact and the pointer path stays inside it', () => {
  const s = 'abcabcbb';
  const data = W.uniqueStaircase(s);
  assert.deepEqual(data.maxR, [3, 4, 5, 6, 6, 7, 7, 8]);
  assert.equal(data.feasible, 18);
  for (let l = 0; l < s.length; l += 1) {
    for (let r = l; r <= s.length; r += 1) {
      const chars = s.slice(l, r);
      const distinct = new Set(chars).size === chars.length;
      assert.equal(distinct, r <= data.maxR[l]);
    }
  }
  for (const point of data.path) {
    const chars = s.slice(point.l, point.r);
    assert.equal(new Set(chars).size, chars.length);
  }
  assert.equal(data.best.length, W.longestUnique(s).length);
  assert.equal(data.path[data.path.length - 1].best, 3);
});

test('the negative-window greedy fails on (2, -3, 2) but matches brute force without negatives', () => {
  const bad = W.negativeWindowTrace([2, -3, 2], 1);
  assert.deepEqual(bad.greedy, {best: 2, bestRange: [1, 3]});
  assert.deepEqual(bad.brute.bestRange, [0, 3]);
  assert.equal(bad.brute.best, 3);
  for (const frame of bad.frames) {
    const sum = frame.r > frame.l ? [2, -3, 2].slice(frame.l, frame.r).reduce((x, y) => x + y, 0) : 0;
    assert.equal(frame.sum, sum);
  }
  let state = 17;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 60; trial += 1) {
    const n = 1 + (next() % 10);
    const a = Array.from({length: n}, () => next() % 8);
    const k = next() % 12;
    const run = W.negativeWindowTrace(a, k);
    assert.equal(run.greedy.best, run.brute.best);
  }
  const empty = W.negativeWindowTrace([], 3);
  assert.equal(empty.greedy.best, 0);
  assert.equal(empty.brute.best, 0);
});

test('pointer-move counts satisfy the 2n bound and the brute-force series grows faster', () => {
  assert.deepEqual(W.pointerMoves('abcabcbb'), {moves: 15, advances: 8, shrinks: 7});
  assert.equal(W.pointerMoves('aaaa').moves, 7);
  assert.equal(W.bruteUniqueComparisons('abcabcbb'), 25);
  const data = W.pointerCostSeries(16, {seed: 5, alphabet: 'abcd'});
  assert.equal(data.moves.length, 16);
  data.moves.forEach(([n, moves], i) => {
    assert.ok(moves <= 2 * n);
    assert.ok(data.bound[i][1] === 2 * n);
    assert.ok(data.brute[i][1] >= moves);
  });
});
