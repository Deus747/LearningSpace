const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/strings.js');
const {
  characters,
  normalizeSlice,
  sliceIndices,
  sliceString,
  joinStrings,
  concatTrace
} = Lab.lessons.strings;

test('characters counts Unicode code points, not UTF-16 units', () => {
  assert.deepEqual(characters('PYTHON'), ['P', 'Y', 'T', 'H', 'O', 'N']);
  assert.equal(characters('a👍b').length, 3);
  assert.equal('a👍b'.length, 4);
});

test('slice defaults use the whole string', () => {
  assert.deepEqual(normalizeSlice(6, {}), {start: 0, stop: 6, step: 1});
  assert.deepEqual(sliceIndices(6, {}), [0, 1, 2, 3, 4, 5]);
  assert.equal(sliceString('PYTHON', {}), 'PYTHON');
});

test('positive slices clamp out-of-range bounds and never raise', () => {
  assert.deepEqual(normalizeSlice(6, {start: -3}), {start: 3, stop: 6, step: 1});
  assert.deepEqual(normalizeSlice(6, {start: -100, stop: 100}), {start: 0, stop: 6, step: 1});
  assert.deepEqual(normalizeSlice(6, {start: 10, stop: 20}), {start: 6, stop: 6, step: 1});
  assert.equal(sliceString('PYTHON', {start: 10, stop: 20}), '');
  assert.equal(sliceString('PYTHON', {start: -100, stop: 100}), 'PYTHON');
});

test('the worked trace slices from PYTHON', () => {
  assert.equal(sliceString('PYTHON', {start: 1, stop: 4}), 'YTH');
  assert.equal(sliceString('PYTHON', {start: -3}), 'HON');
  assert.equal(sliceString('PYTHON', {step: 2}), 'PTO');
  assert.equal(sliceString('PYTHON', {step: -1}), 'NOHTYP');
  assert.equal(sliceString('PYTHON', {start: 4, stop: 0, step: -2}), 'OT');
  assert.equal(sliceString('PYTHON', {start: -1, stop: -6, step: -2}), 'NHY');
});

test('a negative step starts at the end and stops before index zero', () => {
  assert.deepEqual(normalizeSlice(6, {step: -1}), {start: 5, stop: -1, step: -1});
  assert.deepEqual(sliceIndices(6, {step: -1}), [5, 4, 3, 2, 1, 0]);
  assert.deepEqual(sliceIndices(6, {start: 5, stop: 0, step: -1}), [5, 4, 3, 2, 1]);
  assert.deepEqual(sliceIndices(6, {start: 100, step: -1}), [5, 4, 3, 2, 1, 0]);
  assert.deepEqual(sliceIndices(6, {start: -100, step: -1}), []);
});

test('empty sequences and zero steps are handled explicitly', () => {
  assert.deepEqual(normalizeSlice(0, {step: -1}), {start: -1, stop: -1, step: -1});
  assert.deepEqual(sliceIndices(0, {step: -1}), []);
  assert.equal(sliceString('', {step: -1}), '');
  assert.throws(() => normalizeSlice(6, {step: 0}), RangeError);
  assert.throws(() => sliceIndices(6, {start: 1.5}), TypeError);
});

test('sliceString indexes by code point so emoji survive', () => {
  assert.equal(sliceString('a👍b', {start: 1, stop: 2}), '👍');
  assert.equal(sliceString('a👍b', {step: -1}), 'b👍a');
});

test('joinStrings matches separator.join and rejects non-strings', () => {
  assert.equal(joinStrings(['a', 'b', 'c'], '-'), 'a-b-c');
  assert.equal(joinStrings([], ','), '');
  assert.equal(joinStrings(['', ''], ','), ',');
  assert.equal(joinStrings(['alpha', 'beta']), 'alphabeta');
  assert.throws(() => joinStrings(['a', 1], ','), TypeError);
  assert.throws(() => joinStrings(['a'], 1), TypeError);
});

test('concatTrace counts the characters rewritten by repeated +=', () => {
  const trace = concatTrace(['alpha', 'beta', 'gamma']);
  assert.equal(trace.joined, 'alphabetagamma');
  assert.deepEqual(trace.steps.map(step => step.after), ['alpha', 'alphabeta', 'alphabetagamma']);
  assert.deepEqual(trace.steps.map(step => step.length), [5, 9, 14]);
  assert.deepEqual(trace.steps.map(step => step.copied), [5, 9, 14]);
  assert.equal(trace.copiedChars, 28);
  assert.equal(trace.joinedChars, 14);
});

test('concatTrace is empty for no parts and linear for one part', () => {
  assert.deepEqual(concatTrace([]), {joined: '', steps: [], copiedChars: 0, joinedChars: 0});
  const single = concatTrace(['python']);
  assert.equal(single.joined, 'python');
  assert.equal(single.copiedChars, 6);
  assert.equal(single.joinedChars, 6);
});
