const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/ui.js');
const ui = Lab.ui;

test('fmt prints integers plainly, trims to two decimals and hides float noise and -0', () => {
  assert.equal(ui.fmt(3), '3');
  assert.equal(ui.fmt(-0), '0');
  assert.equal(ui.fmt(1e-12), '0');
  assert.equal(ui.fmt(0.1 + 0.2), '0.3');
  assert.equal(ui.fmt(-2.456), '-2.46');
});

test('fixed never prints a negative zero', () => {
  assert.equal(ui.fixed(-0.0004, 2), '0.00');
  assert.equal(ui.fixed(-0.5, 1), '-0.5');
  assert.equal(ui.fixed(2, 3), '2.000');
});

test('tone and intensity classify and normalise a signed value', () => {
  assert.equal(ui.tone(2), 'pos');
  assert.equal(ui.tone(-2), 'neg');
  assert.equal(ui.tone(0), 'zero');
  assert.equal(ui.intensity(-5, 10), 0.5);
  assert.equal(ui.intensity(50, 10), 1);
  assert.equal(ui.intensity(3, 0), 0);
});

test('clone is deep for rows, flat and maxAbs read every cell', () => {
  const m = [[1, -4], [2, 3]];
  const copy = ui.clone(m);
  copy[0][0] = 99;
  assert.equal(m[0][0], 1);
  assert.deepEqual(ui.flat(m), [1, -4, 2, 3]);
  assert.equal(ui.maxAbs([1, -4, 2]), 4);
  assert.equal(ui.maxAbs([0.1, -0.2], 1), 1, 'the floor applies to small ranges');
});
