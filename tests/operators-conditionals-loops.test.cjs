const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/operators-conditionals-loops.js');
const {
  PROGRAMS,
  traceProgram,
  finalEnv,
  checkPrediction,
  rangeValues,
  floorDiv,
  pythonMod,
  formatValue
} = Lab.lessons.operatorsConditionalsLoops;

function kinds(frames, kind) {
  return frames.filter(frame => frame.kind === kind);
}

test('the trace starts unbound and ends with the walkthrough state', () => {
  const frames = traceProgram('sum_range');
  assert.deepEqual(frames[0].env, {});
  assert.equal(frames[0].kind, 'start');
  assert.deepEqual(frames[frames.length - 1].env, {i: 5, total: 15});
  assert.equal(frames[frames.length - 1].kind, 'end');
});

test('sum_range visits 1 through 5 and accumulates exactly 15', () => {
  const frames = traceProgram('sum_range');
  const iterations = kinds(frames, 'iterate');
  assert.deepEqual(iterations.map(frame => frame.env.i), [1, 2, 3, 4, 5]);

  const totals = kinds(frames, 'statement')
    .filter(frame => frame.line === 2)
    .map(frame => frame.env.total);
  assert.deepEqual(totals, [1, 3, 6, 10, 15]);
});

test('skip_odds continues on every even i and ends at 9', () => {
  const frames = traceProgram('skip_odds');
  assert.deepEqual(finalEnv('skip_odds'), {i: 6, total: 9});
  assert.equal(kinds(frames, 'continue').length, 4);

  const totals = kinds(frames, 'statement')
    .filter(frame => frame.line === 4)
    .map(frame => frame.env.total);
  assert.deepEqual(totals, [1, 4, 9]);
});

test('break in a for-else skips the else block', () => {
  const frames = traceProgram('break_else');
  assert.deepEqual(finalEnv('break_else'), {i: 7, total: 7});
  assert.equal(kinds(frames, 'break').length, 1);
  assert.equal(kinds(frames, 'else').length, 0);
});

test('a for-else runs the else block when no break happens', () => {
  const frames = traceProgram('no_break_else');
  assert.deepEqual(finalEnv('no_break_else'), {i: 6, total: -1});
  assert.equal(kinds(frames, 'break').length, 0);
  assert.equal(kinds(frames, 'else').length, 1);
  assert.equal(kinds(frames, 'else')[0].line, 5);
});

test('the while loop divides by ten until n reaches zero', () => {
  const frames = traceProgram('while_digits');
  assert.deepEqual(finalEnv('while_digits'), {n: 0, digits: 4});
  const tests = kinds(frames, 'test');
  assert.equal(tests.length, 5);
  assert.deepEqual(tests.map(frame => frame.env.n), [1729, 172, 17, 1, 0]);
});

test('a negative step visits 5, 3 and 1', () => {
  const frames = traceProgram('countdown');
  assert.deepEqual(kinds(frames, 'iterate').map(frame => frame.env.i), [5, 3, 1]);
  assert.deepEqual(finalEnv('countdown'), {i: 1, total: 9});
});

test('range values follow Python start, stop and step rules', () => {
  assert.deepEqual(rangeValues([1, 6, 1]), [1, 2, 3, 4, 5]);
  assert.deepEqual(rangeValues([5, 0, -2]), [5, 3, 1]);
  assert.deepEqual(rangeValues([0, 0, 1]), []);
  assert.deepEqual(rangeValues([2, 6, 2]), [2, 4]);
  assert.deepEqual(rangeValues([5, 5, -1]), []);
  assert.throws(() => rangeValues([0, 5, 0]), RangeError);
});

test('floor division and modulo round toward minus infinity', () => {
  assert.equal(floorDiv(7, 2), 3);
  assert.equal(floorDiv(-7, 2), -4);
  assert.equal(floorDiv(7, -2), -4);
  assert.equal(floorDiv(-7, -2), 3);

  assert.equal(pythonMod(7, 2), 1);
  assert.equal(pythonMod(-7, 2), 1);
  assert.equal(pythonMod(7, -2), -1);
  assert.equal(pythonMod(-7, -2), -1);

  assert.equal(floorDiv(-7, 2) * 2 + pythonMod(-7, 2), -7);
  assert.throws(() => floorDiv(1, 0), RangeError);
  assert.throws(() => pythonMod(1, 0), RangeError);
});

test('every program exposes a prediction target and a matching answer', () => {
  for (const key of Object.keys(PROGRAMS)) {
    const program = PROGRAMS[key];
    const expected = finalEnv(key)[program.target];
    const result = checkPrediction(key, expected);
    assert.equal(result.matches, true, key);
    assert.equal(result.expected, expected, key);
    assert.equal(result.target, program.target, key);
  }
  assert.equal(checkPrediction('sum_range', 15).matches, true);
  assert.equal(checkPrediction('sum_range', 14).matches, false);
  assert.equal(checkPrediction('skip_odds', 9).matches, true);
  assert.equal(checkPrediction('no_break_else', -1).matches, true);
});

test('formatValue prints Python literals for the values used in the lab', () => {
  assert.equal(formatValue(0), '0');
  assert.equal(formatValue(-1), '-1');
  assert.equal(formatValue(undefined), '—');
  assert.equal(formatValue(null), 'None');
});
