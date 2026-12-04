const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-linear-monotonic.js');
const M = Lab.dsa.monotonic;

function bruteNext(a) {
  return a.map((v, i) => {
    for (let j = i + 1; j < a.length; j += 1) if (a[j] > v) return a[j];
    return -1;
  });
}

function bruteRect(h) {
  let best = 0;
  for (let i = 0; i < h.length; i += 1) {
    let low = h[i];
    for (let j = i; j < h.length; j += 1) {
      low = Math.min(low, h[j]);
      best = Math.max(best, low * (j - i + 1));
    }
  }
  return best;
}

function bruteWindow(a, k) {
  const out = [];
  for (let i = 0; i + k <= a.length; i += 1) out.push(Math.max(...a.slice(i, i + k)));
  return out;
}

test('next greater element follows the decreasing stack', () => {
  assert.deepEqual(M.nextGreater([2, 1, 5, 6, 2, 3]), [5, 5, 6, -1, 3, -1]);
  assert.deepEqual(M.nextGreater([1, 2, 3]), [2, 3, -1]);
  assert.deepEqual(M.nextGreater([3, 2, 1]), [-1, -1, -1]);
  assert.deepEqual(M.nextGreater([2, 2, 3]), [3, 3, -1]);
  assert.deepEqual(M.nextGreater([]), []);
  const frames = M.nextGreaterTrace([2, 1, 5, 6, 2, 3]);
  assert.deepEqual(frames[frames.length - 1].answers, [5, 5, 6, -1, 3, -1]);
  frames.forEach((f) => {
    for (let k = 1; k < f.stack.length; k += 1) {
      assert.ok(f.stack[k - 1] < f.stack[k]);
    }
  });
  let state = 17;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 120; trial += 1) {
    const n = next() % 12;
    const a = Array.from({length: n}, () => (next() % 13) - 6);
    assert.deepEqual(M.nextGreater(a), bruteNext(a), JSON.stringify(a));
  }
});

test('largest rectangle matches the quadratic oracle', () => {
  assert.equal(M.largestRectangle([2, 1, 5, 6, 2, 3]).area, 10);
  assert.equal(M.largestRectangle([]).area, 0);
  assert.equal(M.largestRectangle([5]).area, 5);
  assert.equal(M.largestRectangle([2, 4]).area, 4);
  assert.equal(M.largestRectangle([4, 2, 0, 3, 2, 5]).area, 6);
  const frames = M.histogramTrace([2, 1, 5, 6, 2, 3]);
  const last = frames[frames.length - 1];
  assert.equal(last.best, 10);
  assert.equal(last.bestHeight, 5);
  assert.equal(last.action, 'done');
  let state = 19;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 100; trial += 1) {
    const n = next() % 10;
    const h = Array.from({length: n}, () => next() % 9);
    assert.equal(M.largestRectangle(h).area, bruteRect(h), JSON.stringify(h));
  }
});

test('window maximum keeps indices ordered and values decreasing', () => {
  assert.deepEqual(M.windowMax([1, 3, -1, -3, 5, 3, 6, 7], 3), [3, 3, 5, 5, 6, 7]);
  assert.deepEqual(M.windowMax([1], 1), [1]);
  assert.deepEqual(M.windowMax([1, 2], 3), []);
  const frames = M.windowMaxTrace([1, 3, -1, -3, 5, 3, 6, 7], 3);
  assert.deepEqual(frames[frames.length - 1].result, [3, 3, 5, 5, 6, 7]);
  frames.forEach((f) => {
    for (let k = 0; k < f.deque.length; k += 1) {
      assert.ok(f.deque[k] >= f.window[0] && f.deque[k] < f.window[1]);
      if (k) {
        assert.ok(f.deque[k - 1] < f.deque[k]);
      }
    }
  });
  let state = 23;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 120; trial += 1) {
    const n = 1 + (next() % 10);
    const k = 1 + (next() % n);
    const a = Array.from({length: n}, () => (next() % 15) - 7);
    assert.deepEqual(M.windowMax(a, k), bruteWindow(a, k), JSON.stringify(a) + ' k=' + k);
  }
});
