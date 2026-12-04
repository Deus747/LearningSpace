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
