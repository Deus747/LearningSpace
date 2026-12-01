const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/binary-search.js');
const {searchFrames, nextMid, worstCaseComparisons} = Lab.lessons.binarySearch;

const RUNNING = [2, 5, 8, 11, 16, 23, 38, 56];

function last(frames) {
  return frames[frames.length - 1];
}

function comparisonFrames(frames) {
  return frames.filter(frame => frame.mid !== null);
}

function lowerLinear(a, x) {
  let i = 0;
  while (i < a.length && a[i] < x) i += 1;
  return i;
}

function upperLinear(a, x) {
  let i = 0;
  while (i < a.length && a[i] <= x) i += 1;
  return i;
}

function sortedMultisets(length, maxValue) {
  const out = [];
  const prefix = [];
  function rec(start) {
    if (prefix.length === length) {
      out.push(prefix.slice());
      return;
    }
    for (let value = start; value <= maxValue; value += 1) {
      prefix.push(value);
      rec(value);
      prefix.pop();
    }
  }
  rec(0);
  return out;
}

/**
 * Checks the internal consistency of a frame sequence and returns the final
 * frame. Every frame with a non-null mid is one comparison; its mid must lie
 * in the previous frame's candidate interval; eliminated cells must too.
 */
function assertFramesConsistent(frames, a, mode) {
  assert.ok(frames.length >= 1, 'at least one frame');
  let comparisons = 0;
  frames.forEach((frame, index) => {
    assert.equal(frame.step, index);
    assert.equal(frame.mode, mode);
    assert.equal(frame.n, a.length);
    if (frame.mid !== null) {
      comparisons += 1;
      assert.equal(frame.value, a[frame.mid]);
      const prev = frames[index - 1];
      assert.ok(prev && prev.candidate, 'comparison frame follows a nonempty candidate');
      assert.ok(frame.mid >= prev.candidate.lo && frame.mid <= prev.candidate.hi,
        'mid lies in the previous candidate interval');
      if (frame.eliminated) {
        assert.ok(frame.eliminated.lo >= prev.candidate.lo);
        assert.ok(frame.eliminated.hi <= prev.candidate.hi);
        assert.ok(frame.mid >= frame.eliminated.lo && frame.mid <= frame.eliminated.hi,
          'the compared cell is part of the discarded region');
      }
    } else {
      assert.ok(index === 0 || frame.done, 'a mid-free frame is the start or the result');
    }
    assert.equal(frame.comparisons, comparisons, 'comparison counter matches frames so far');
  });
  const final = last(frames);
  assert.equal(final.done, true);
  assert.equal(final.comparisons, comparisonFrames(frames).length);
  return final;
}

test('exact search: running example takes two comparisons and returns index 5', () => {
  const frames = searchFrames(RUNNING, 23, 'exact');
  assert.deepEqual([frames[0].lo, frames[0].hi], [0, 7]);
  assert.equal(frames[0].mid, null);
  assert.equal(frames[0].comparisons, 0);
  assert.equal(frames[0].done, false);
  assert.equal(frames.length, 3);

  const first = frames[1];
  assert.deepEqual([first.lo, first.hi], [4, 7]);
  assert.equal(first.mid, 3);
  assert.equal(first.value, 11);
  assert.deepEqual(first.eliminated, {lo: 0, hi: 3});
  assert.equal(first.comparisons, 1);
  assert.equal(first.done, false);

  const final = assertFramesConsistent(frames, RUNNING, 'exact');
  assert.equal(final.found, true);
  assert.equal(final.result, 5);
  assert.equal(final.comparisons, 2);
  assert.equal(final.mid, 5);
});

test('exact search: endpoints and absent targets', () => {
  let final = assertFramesConsistent(searchFrames(RUNNING, 2, 'exact'), RUNNING, 'exact');
  assert.deepEqual([final.found, final.result, final.comparisons], [true, 0, 3]);

  final = assertFramesConsistent(searchFrames(RUNNING, 56, 'exact'), RUNNING, 'exact');
  assert.deepEqual([final.found, final.result, final.comparisons], [true, 7, 4]);

  final = assertFramesConsistent(searchFrames(RUNNING, 20, 'exact'), RUNNING, 'exact');
  assert.deepEqual([final.found, final.result, final.comparisons], [false, null, 3]);
  assert.equal(final.mid, null);
  assert.equal(final.lo, final.hi + 1, 'the interval is empty when the target is absent');
  assert.equal(searchFrames(RUNNING, 20, 'exact').length, 5, 'start + 3 comparisons + result');

  final = assertFramesConsistent(searchFrames(RUNNING, 3, 'exact'), RUNNING, 'exact');
  assert.equal(final.found, false);
  assert.equal(final.comparisons, 3);

  final = assertFramesConsistent(searchFrames(RUNNING, 38, 'exact'), RUNNING, 'exact');
  assert.deepEqual([final.found, final.result, final.comparisons], [true, 6, 3]);
});

test('exact search: empty and single-element arrays', () => {
  let frames = searchFrames([], 7, 'exact');
  assert.equal(frames.length, 1);
  let final = assertFramesConsistent(frames, [], 'exact');
  assert.deepEqual([final.done, final.found, final.result, final.comparisons], [true, false, null, 0]);
  assert.deepEqual([final.lo, final.hi], [0, -1]);

  final = assertFramesConsistent(searchFrames([42], 42, 'exact'), [42], 'exact');
  assert.deepEqual([final.found, final.result, final.comparisons, final.mid], [true, 0, 1, 0]);

  final = assertFramesConsistent(searchFrames([42], 41, 'exact'), [42], 'exact');
  assert.deepEqual([final.found, final.result, final.comparisons], [false, null, 1]);
  assert.equal(final.lo, 0);
  assert.equal(final.hi, -1);
});

test('exact search: duplicates are legal and any matching index is returned', () => {
  const a = [1, 2, 2, 2, 3, 5];
  const final = assertFramesConsistent(searchFrames(a, 2, 'exact'), a, 'exact');
  assert.equal(final.found, true);
  assert.equal(a[final.result], 2);
  assert.ok(final.result >= 0 && final.result < a.length);
});

test('lower_bound: first occurrence, missing targets, empty and endpoints', () => {
  const a = [1, 3, 3, 3, 5, 8, 8, 13];

  let final = assertFramesConsistent(searchFrames(a, 3, 'lower'), a, 'lower');
  assert.deepEqual([final.result, final.found, final.comparisons], [1, true, 4]);
  assert.deepEqual([final.lo, final.hi], [1, 1]);

  final = assertFramesConsistent(searchFrames(a, 4, 'lower'), a, 'lower');
  assert.deepEqual([final.result, final.found], [4, true], 'first value >= 4 is a[4] = 5');

  final = assertFramesConsistent(searchFrames(a, 0, 'lower'), a, 'lower');
  assert.deepEqual([final.result, final.found], [0, true]);

  final = assertFramesConsistent(searchFrames(a, 13, 'lower'), a, 'lower');
  assert.deepEqual([final.result, final.found], [7, true]);

  final = assertFramesConsistent(searchFrames(a, 14, 'lower'), a, 'lower');
  assert.deepEqual([final.result, final.found], [8, false]);
  assert.equal(final.result, a.length);

  final = assertFramesConsistent(searchFrames([], 7, 'lower'), [], 'lower');
  assert.deepEqual([final.result, final.found, final.comparisons, final.lo, final.hi], [0, false, 0, 0, 0]);

  final = assertFramesConsistent(searchFrames([2], 2, 'lower'), [2], 'lower');
  assert.deepEqual([final.result, final.comparisons], [0, 1]);
});

test('upper_bound: one past the last occurrence and past the end', () => {
  const a = [1, 3, 3, 3, 5, 8, 8, 13];

  let final = assertFramesConsistent(searchFrames(a, 3, 'upper'), a, 'upper');
  assert.deepEqual([final.result, final.found, final.comparisons], [4, true, 3]);
  assert.deepEqual([final.lo, final.hi], [4, 4]);

  final = assertFramesConsistent(searchFrames(a, 8, 'upper'), a, 'upper');
  assert.deepEqual([final.result, final.found], [7, true], 'a[7] = 13 > 8');

  final = assertFramesConsistent(searchFrames(a, 13, 'upper'), a, 'upper');
  assert.deepEqual([final.result, final.found], [8, false], 'no value is greater than the maximum');

  final = assertFramesConsistent(searchFrames(a, 0, 'upper'), a, 'upper');
  assert.deepEqual([final.result, final.found], [0, true]);

  final = assertFramesConsistent(searchFrames([], 0, 'upper'), [], 'upper');
  assert.deepEqual([final.result, final.comparisons], [0, 0]);
});

test('lower_bound / upper_bound agree with a linear scan on every sorted multiset of length 0..6', () => {
  let cases = 0;
  for (let length = 0; length <= 6; length += 1) {
    const arrays = sortedMultisets(length, 3);
    for (const a of arrays) {
      for (let x = -1; x <= 4; x += 1) {
        for (const mode of ['lower', 'upper']) {
          const frames = searchFrames(a, x, mode);
          const final = assertFramesConsistent(frames, a, mode);
          const expected = mode === 'lower' ? lowerLinear(a, x) : upperLinear(a, x);
          assert.equal(final.result, expected, mode + ' on [' + a.join(',') + '] for ' + x);
          assert.equal(final.lo, expected);
          assert.equal(final.hi, expected);
          assert.equal(final.found, expected < a.length);
          assert.ok(final.comparisons <= worstCaseComparisons(a.length));
          cases += 1;
        }
      }
    }
  }
  assert.ok(cases > 2000, 'the exhaustive loop ran');
});

test('exact search matches a linear membership scan and the comparison bound', () => {
  let cases = 0;
  for (let length = 0; length <= 6; length += 1) {
    for (const a of sortedMultisets(length, 3)) {
      for (let x = -1; x <= 4; x += 1) {
        const frames = searchFrames(a, x, 'exact');
        const final = assertFramesConsistent(frames, a, 'exact');
        if (a.includes(x)) {
          assert.notEqual(final.result, null);
          assert.equal(a[final.result], x);
          assert.equal(final.found, true);
        } else {
          assert.equal(final.result, null);
          assert.equal(final.found, false);
          assert.equal(final.lo, final.hi + 1);
        }
        assert.ok(final.comparisons <= worstCaseComparisons(a.length));
        cases += 1;
      }
    }
  }
  assert.ok(cases > 1000, 'the exhaustive loop ran');
});

test('worstCaseComparisons matches floor(log2 n) + 1', () => {
  const expected = new Map([
    [0, 0], [1, 1], [2, 2], [3, 2], [4, 3], [5, 3], [6, 3], [7, 3], [8, 4],
    [9, 4], [15, 4], [16, 5], [17, 5], [1024, 11], [1000000, 20]
  ]);
  for (const [n, value] of expected) {
    assert.equal(worstCaseComparisons(n), value, 'n = ' + n);
  }
  assert.equal(worstCaseComparisons(-5), 0);
  assert.equal(worstCaseComparisons(2 ** 20), 21);
  assert.equal(worstCaseComparisons(2 ** 20 - 1), 20);
});

test('nextMid uses the overflow-safe difference form', () => {
  assert.equal(nextMid(0, 7), 3);
  assert.equal(nextMid(0, 1), 0);
  assert.equal(nextMid(0, 0), 0);
  assert.equal(nextMid(1, 2), 1);
  assert.equal(nextMid(4, 7), 5);
  assert.equal(nextMid(2 ** 31 - 1, 2 ** 31), 2 ** 31 - 1);
  assert.equal(nextMid(2 ** 31 - 1, 2 ** 31 + 1), 2 ** 31);
  assert.equal(nextMid(2 ** 32, 2 ** 32 + 2), 2 ** 32 + 1);
  assert.equal(nextMid(4e9, 4e9 + 1), 4e9);
  assert.equal(nextMid(7, 3), 7, 'an inverted interval collapses at lo');
});

test('search does not mutate its input and unknown modes fall back to exact', () => {
  const a = [2, 5, 8, 11, 16, 23, 38, 56];
  const copy = a.slice();
  const frames = searchFrames(a, 23, 'not-a-mode');
  assert.deepEqual(a, copy);
  const final = assertFramesConsistent(frames, a, 'exact');
  assert.deepEqual([final.found, final.result], [true, 5]);
});
