const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations-testing.js');
const T = Lab.dsa.testing;

test('edge grid covers empty, singleton, duplicates and extremes with a visible failure', () => {
  const grid = T.edgeGrid();
  assert.equal(grid.rows.length, 4);
  assert.equal(grid.columns.length, 4);
  const empty = grid.rows.find((row) => row.id === 'empty');
  assert.deepEqual(empty.values, []);
  assert.equal(empty.cells.find((cell) => cell.column === 'naive').value, 'ValueError');
  assert.equal(empty.cells.find((cell) => cell.column === 'safe').value, 'None');
  assert.equal(empty.cells.find((cell) => cell.column === 'unique').value, '[]');
  const duplicates = grid.rows.find((row) => row.id === 'duplicates');
  assert.equal(duplicates.cells.find((cell) => cell.column === 'unique').value, '[1, 2]');
});

test('shrink preserves the failure and reaches a one-minimal input', () => {
  const trace = T.shrinkTrace();
  assert.equal(trace.original.length, 6);
  assert.deepEqual(trace.minimal, [7, 3, 9, 5]);
  assert.equal(trace.frames[trace.frames.length - 1].values.join(','), '7,3,9,5');
  assert.equal(trace.frames.length, 3);
});

test('invariant checker catches the first inversion in the broken insert', () => {
  const good = T.invariantFrames(false);
  assert.equal(good.finalHolds, true);
  assert.equal(good.frames.every((frame) => frame.holds), true);
  assert.deepEqual(good.frames[4].values, [1, 2, 3, 5]);
  const bad = T.invariantFrames(true);
  assert.equal(bad.finalHolds, false);
  assert.deepEqual(bad.frames[2].values, [3, 1]);
  assert.equal(bad.frames[2].holds, false);
});

test('a lower-order term biases a narrow-range log-log slope away from the exponent', () => {
  const model = T.biasModel();
  assert.equal(model.trueExponent, 1.5);
  assert.ok(model.slope < 1.1 && model.slope > 0.9, String(model.slope));
  assert.equal(model.points.length, 7);
  assert.equal(model.points[0].n, 10);
});
