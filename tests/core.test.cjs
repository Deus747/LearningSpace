'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/core.js');

test('core exports the documented API', () => {
  for (const name of ['el', 'svg', 'clear', 'ready', 'mount', 'legend', 'fmt', 'clamp', 'range',
    'deepClone', 'makeStepperModel', 'Stepper', 'card', 'readout', 'slider']) {
    assert.equal(typeof Lab[name], 'function', name + ' should be exported');
  }
});

test('makeStepperModel: bounds, goTo clamping, reset and endpoints', () => {
  const frames = [{id: 'a'}, {id: 'b'}, {id: 'c'}];
  const snapshot = JSON.stringify(frames);
  const model = Lab.makeStepperModel(frames);

  assert.equal(model.index, 0);
  assert.equal(model.total, 3);
  assert.equal(model.frame.id, 'a');
  assert.equal(model.atStart, true);
  assert.equal(model.atEnd, false);

  assert.equal(model.next().id, 'b');
  assert.equal(model.index, 1);
  assert.equal(model.next().id, 'c');
  assert.equal(model.atEnd, true);
  assert.equal(model.next().id, 'c', 'next at the end stays put');
  assert.equal(model.prev().id, 'b');

  assert.equal(model.goTo(99).id, 'c', 'goTo clamps above the end');
  assert.equal(model.index, 2);
  assert.equal(model.goTo(-5).id, 'a', 'goTo clamps below zero');
  assert.equal(model.index, 0);
  assert.equal(model.goTo('2').id, 'c');
  assert.equal(model.goTo(1.9).id, 'b', 'fractional indices truncate');
  assert.equal(model.goTo(NaN).id, 'b', 'non-finite index is ignored');
  assert.equal(model.index, 1);

  assert.equal(model.reset().id, 'a');
  assert.equal(model.index, 0);
  assert.equal(model.atStart, true);
  assert.equal(JSON.stringify(frames), snapshot, 'frames are never mutated');
});

test('makeStepperModel: prev at zero, single frame and empty input', () => {
  const model = Lab.makeStepperModel(['x', 'y']);
  assert.equal(model.prev(), 'x');
  assert.equal(model.index, 0);

  const single = Lab.makeStepperModel(['only']);
  assert.equal(single.total, 1);
  assert.equal(single.atStart, true);
  assert.equal(single.atEnd, true);
  assert.equal(single.next(), 'only');
  assert.equal(single.prev(), 'only');

  for (const empty of [Lab.makeStepperModel([]), Lab.makeStepperModel(null)]) {
    assert.equal(empty.total, 0);
    assert.equal(empty.index, 0);
    assert.equal(empty.frame, undefined);
    assert.equal(empty.atStart, true);
    assert.equal(empty.atEnd, true);
    assert.equal(empty.next(), undefined);
    assert.equal(empty.prev(), undefined);
    assert.equal(empty.goTo(4), undefined);
    assert.equal(empty.reset(), undefined);
    assert.equal(empty.index, 0);
  }
});

test('makeStepperModel copies the frames array', () => {
  const source = [1, 2];
  const model = Lab.makeStepperModel(source);
  source.push(3);
  assert.equal(model.total, 2);
});

test('fmt: fixed digits, negative zero and non-finite values', () => {
  assert.equal(Lab.fmt(3.14159), '3.14');
  assert.equal(Lab.fmt(3.14159, 3), '3.142');
  assert.equal(Lab.fmt(7, 0), '7');
  assert.equal(Lab.fmt(-0), '0.00');
  assert.equal(Lab.fmt(-0.0001), '0.00');
  assert.equal(Lab.fmt(NaN), '–');
  assert.equal(Lab.fmt(Infinity), '–');
  assert.equal(Lab.fmt(-Infinity), '–');
  assert.equal(Lab.fmt(undefined), '–');
  assert.equal(Lab.fmt(null), '–');
});

test('clamp: inside, below and above the interval', () => {
  assert.equal(Lab.clamp(5, 0, 10), 5);
  assert.equal(Lab.clamp(-3, 0, 10), 0);
  assert.equal(Lab.clamp(42, 0, 10), 10);
  assert.equal(Lab.clamp(0.5, 0, 1), 0.5);
});

test('range: all call forms and invalid steps', () => {
  assert.deepEqual(Lab.range(4), [0, 1, 2, 3]);
  assert.deepEqual(Lab.range(0), []);
  assert.deepEqual(Lab.range(2, 6), [2, 3, 4, 5]);
  assert.deepEqual(Lab.range(0, 10, 3), [0, 3, 6, 9]);
  assert.deepEqual(Lab.range(5, 0, -1), [5, 4, 3, 2, 1]);
  assert.deepEqual(Lab.range(0, 1, 0.25), [0, 0.25, 0.5, 0.75]);
  assert.deepEqual(Lab.range(3, 3), []);
  assert.deepEqual(Lab.range(0, 5, 0), []);
  assert.deepEqual(Lab.range(0, 5, -1), []);
  assert.deepEqual(Lab.range(NaN, 5), []);
});

test('deepClone: nested data copied without shared references', () => {
  const source = {a: 1, b: [{c: 2}], d: {e: [3, 4]}};
  const copy = Lab.deepClone(source);
  assert.deepEqual(copy, source);
  assert.notEqual(copy, source);
  assert.notEqual(copy.b, source.b);
  assert.notEqual(copy.b[0], source.b[0]);
  copy.b[0].c = 99;
  copy.d.e.push(5);
  assert.equal(source.b[0].c, 2);
  assert.deepEqual(source.d.e, [3, 4]);
  assert.equal(Lab.deepClone(5), 5);
  assert.equal(Lab.deepClone('text'), 'text');
  assert.equal(Lab.deepClone(null), null);
  assert.equal(Lab.deepClone(undefined), undefined);
});
