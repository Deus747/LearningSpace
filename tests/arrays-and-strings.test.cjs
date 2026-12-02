const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/arrays-and-strings.js');
const {
  parseValues,
  normaliseK,
  reverseFrames,
  rotateFrames,
  buildFrames
} = Lab.lessons.arraysAndStrings;

function valuesOf(frames) {
  return frames.map(frame => frame.values);
}

test('values are parsed as exact integers and blanks are allowed', () => {
  assert.deepEqual(parseValues('1, 2, 3'), [1, 2, 3]);
  assert.deepEqual(parseValues('-4,0,+7'), [-4, 0, 7]);
  assert.deepEqual(parseValues('  '), []);
  assert.throws(() => parseValues('1, x'), RangeError);
  assert.throws(() => parseValues('1.5'), RangeError);
  assert.throws(() => parseValues('1,,2'), RangeError);
});

test('k normalises into [0, n) for positive, zero and negative shifts', () => {
  assert.equal(normaliseK(2, 5), 2);
  assert.equal(normaliseK(7, 5), 2);
  assert.equal(normaliseK(0, 5), 0);
  assert.equal(normaliseK(-1, 5), 4);
  assert.equal(normaliseK(-7, 5), 3);
  assert.equal(normaliseK(9, 0), 0);
  assert.throws(() => normaliseK(1.5, 5), TypeError);
  assert.throws(() => normaliseK(1, -1), RangeError);
});

test('reverse frames swap inward and record the exact arrays', () => {
  const frames = reverseFrames([1, 2, 3, 4, 5]);
  assert.equal(frames.length, 4);
  assert.deepEqual(valuesOf(frames), [
    [1, 2, 3, 4, 5],
    [5, 2, 3, 4, 1],
    [5, 4, 3, 2, 1],
    [5, 4, 3, 2, 1]
  ]);
  assert.equal(frames[0].swaps, 0);
  assert.equal(frames[1].swaps, 1);
  assert.equal(frames[2].swaps, 2);
  assert.equal(frames[3].swaps, 2);
  assert.deepEqual(frames[1].roles, {0: 'active', 4: 'active'});
  assert.deepEqual(frames[2].roles, {0: 'success', 1: 'active', 3: 'active', 4: 'success'});
  assert.deepEqual(frames[3].roles, {0: 'success', 1: 'success', 2: 'success', 3: 'success', 4: 'success'});
  assert.deepEqual(frames[1].pointers.map(p => p.index), [0, 4]);
  assert.deepEqual(frames[2].pointers.map(p => p.index), [1, 3]);
  assert.match(frames[1].message, /indices 0 and 4 held 1 and 5/);
});

test('reverse handles odd, even, one-cell and empty arrays', () => {
  assert.deepEqual(reverseFrames([1, 2, 3, 4])[2].values, [4, 3, 2, 1]);
  assert.equal(reverseFrames([1, 2, 3, 4]).length, 4);
  assert.deepEqual(reverseFrames([7]).map(frame => frame.values), [[7]]);
  assert.deepEqual(reverseFrames([7])[0].roles, {0: 'success'});
  assert.deepEqual(reverseFrames([]).map(frame => frame.values), [[]]);
  assert.match(reverseFrames([])[0].message, /empty/);
  assert.throws(() => reverseFrames('123'), TypeError);
});

test('three reversals rotate right by two with the exact trace', () => {
  const frames = rotateFrames([1, 2, 3, 4, 5], 2);
  assert.equal(frames[0].phase, 1);
  assert.equal(frames[frames.length - 1].kind, 'done');
  assert.deepEqual(frames[frames.length - 1].values, [4, 5, 1, 2, 3]);
  assert.equal(frames[frames.length - 1].swaps, 4);
  assert.deepEqual(valuesOf(frames), [
    [1, 2, 3, 4, 5],
    [5, 2, 3, 4, 1],
    [5, 4, 3, 2, 1],
    [5, 4, 3, 2, 1],
    [4, 5, 3, 2, 1],
    [4, 5, 3, 2, 1],
    [4, 5, 1, 2, 3],
    [4, 5, 1, 2, 3]
  ]);
  assert.deepEqual(frames.map(frame => frame.kind), [
    'start', 'swap', 'swap', 'phase', 'swap', 'phase', 'swap', 'done'
  ]);
  assert.deepEqual(frames.map(frame => frame.phase), [1, 1, 1, 2, 2, 3, 3, 'done']);
  assert.deepEqual(frames[5].roles, {0: 'success', 1: 'success'});
  assert.deepEqual(frames[6].roles, {0: 'success', 1: 'success', 2: 'active', 4: 'active'});
});

test('rotation normalises large and negative shifts', () => {
  assert.deepEqual(rotateFrames([1, 2, 3, 4, 5], 7).slice(-1)[0].values, [4, 5, 1, 2, 3]);
  assert.deepEqual(rotateFrames([1, 2, 3, 4, 5], -1).slice(-1)[0].values, [2, 3, 4, 5, 1]);
  assert.deepEqual(rotateFrames([1, 2, 3, 4, 5], 0).slice(-1)[0].values, [1, 2, 3, 4, 5]);
  assert.equal(rotateFrames([1, 2, 3, 4, 5], 0).length, 1);
  assert.deepEqual(rotateFrames([], 3).map(frame => frame.values), [[]]);
  assert.deepEqual(rotateFrames([9], 4).map(frame => frame.values), [[9]]);
});

test('rotation by one leaves the first phase with no final cells', () => {
  const frames = rotateFrames([1, 2, 3, 4, 5], 1);
  assert.deepEqual(frames[frames.length - 1].values, [5, 1, 2, 3, 4]);
  const phaseTwo = frames.find(frame => frame.kind === 'phase' && frame.phase === 2);
  assert.ok(phaseTwo);
  assert.match(phaseTwo.message, /single cell/);
  assert.deepEqual(phaseTwo.roles, {});
});

test('the frame builder dispatches and rejects unknown operations', () => {
  assert.deepEqual(buildFrames([1, 2], 'reverse', 0).slice(-1)[0].values, [2, 1]);
  assert.deepEqual(buildFrames([1, 2, 3], 'rotate', 1).slice(-1)[0].values, [3, 1, 2]);
  assert.deepEqual(buildFrames([1, 2, 3], 'rotate').slice(-1)[0].values, [1, 2, 3]);
  assert.throws(() => buildFrames([1], 'shuffle', 1), RangeError);
  assert.throws(() => buildFrames([1], 'rotate', 1.5), TypeError);
  assert.throws(() => buildFrames('abc', 'reverse', 0), TypeError);
});

test('frames never mutate the caller\'s array', () => {
  const input = [3, 1, 4, 1, 5];
  const copy = input.slice();
  reverseFrames(input);
  rotateFrames(input, 2);
  assert.deepEqual(input, copy);
});
