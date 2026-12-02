const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/two-pointers.js');
const {
  pairSumSteps,
  twoSumSorted,
  reverseSwaps,
  isPalindrome,
  dedupeSorted,
  floydSteps
} = Lab.lessons.twoPointers;

test('sorted pair sum follows the exact discard trace', () => {
  const result = pairSumSteps([-3, -1, 2, 4, 5, 8], 6);
  assert.equal(result.found, true);
  assert.deepEqual(result.pair, [2, 3]);
  assert.deepEqual(
    result.steps.map(step => [step.lo, step.hi, step.sum, step.action]),
    [
      [0, 5, 5, 'move-left'],
      [1, 5, 7, 'move-right'],
      [1, 4, 4, 'move-left'],
      [2, 4, 7, 'move-right'],
      [2, 3, 6, 'found']
    ]
  );
  assert.match(result.steps[0].message, /every pair starting at index 0/i);
});

test('a failed search ends with the pointers met', () => {
  const result = pairSumSteps([1, 2, 3, 9], 8);
  assert.equal(result.found, false);
  assert.equal(result.pair, null);
  assert.deepEqual(
    result.steps.map(step => [step.lo, step.hi, step.sum, step.action]),
    [
      [0, 3, 10, 'move-right'],
      [0, 2, 4, 'move-left'],
      [1, 2, 5, 'move-left'],
      [2, 2, null, 'none']
    ]
  );
});

test('empty and single-element arrays have no pair', () => {
  const empty = pairSumSteps([], 0);
  assert.equal(empty.found, false);
  assert.equal(empty.steps.length, 1);
  assert.equal(empty.steps[0].action, 'none');

  const single = pairSumSteps([5], 5);
  assert.equal(single.found, false);
  assert.equal(single.steps.length, 1);
});

test('pair sum rejects unsorted input and non-numeric targets', () => {
  assert.throws(() => pairSumSteps([3, 2, 4], 6), /sorted/);
  assert.throws(() => pairSumSteps([1, 2, 3], '3'), /target/);
  assert.throws(() => pairSumSteps([1, NaN, 3], 3), /finite numbers/);
});

test('duplicate values are handled by index, not by distinct value', () => {
  assert.deepEqual(twoSumSorted([2, 2, 3, 4], 5), [0, 2]);
  assert.deepEqual(twoSumSorted([-4, -1, 3, 7, 11], 6), [1, 3]);
  assert.equal(twoSumSorted([1, 2, 3], 6), null);
  assert.equal(twoSumSorted([1, 2], 4), null);
});

test('reverse reports the exact swaps and leaves its input untouched', () => {
  const input = [1, 2, 3, 4, 5];
  const result = reverseSwaps(input);
  assert.deepEqual(result.result, [5, 4, 3, 2, 1]);
  assert.deepEqual(result.swaps, [
    {i: 0, j: 4, left: 1, right: 5},
    {i: 1, j: 3, left: 2, right: 4}
  ]);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);

  assert.deepEqual(reverseSwaps([1, 2]).swaps, [{i: 0, j: 1, left: 1, right: 2}]);
  assert.deepEqual(reverseSwaps([]).swaps, []);
  assert.deepEqual(reverseSwaps([7]).result, [7]);
});

test('palindrome comparison is exact and case-sensitive', () => {
  assert.equal(isPalindrome('racecar'), true);
  assert.equal(isPalindrome('abca'), false);
  assert.equal(isPalindrome(''), true);
  assert.equal(isPalindrome('a'), true);
  assert.equal(isPalindrome('ab'), false);
  assert.equal(isPalindrome('Aba'), false);
  assert.throws(() => isPalindrome(12), /string/);
});

test('sorted dedupe keeps the first occurrence and counts removals', () => {
  const input = [1, 1, 2, 2, 3];
  const result = dedupeSorted(input);
  assert.deepEqual(result.result, [1, 2, 3]);
  assert.equal(result.removed, 2);
  assert.deepEqual(result.steps.map(step => step.action), ['keep', 'skip', 'keep', 'skip', 'keep']);
  assert.deepEqual(input, [1, 1, 2, 2, 3]);
  assert.deepEqual(dedupeSorted([]).result, []);
  assert.equal(dedupeSorted([4, 4, 4]).removed, 2);
  assert.throws(() => dedupeSorted([1, 2, 1]), /sorted/);
});

test('Floyd detects cycles and terminates without one', () => {
  const cycle = floydSteps([1, 2, 3, 1]);
  assert.equal(cycle.cycle, true);
  assert.equal(cycle.meeting, 3);
  assert.ok(cycle.steps.length > 1);

  const acyclic = floydSteps([1, 2, 3, -1]);
  assert.equal(acyclic.cycle, false);
  assert.equal(acyclic.meeting, null);

  assert.equal(floydSteps([0]).cycle, true);
  assert.equal(floydSteps([]).cycle, false);
  assert.throws(() => floydSteps([1, 9]), /edge/);
});
