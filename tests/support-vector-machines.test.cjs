'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/support-vector-machines.js');
const {
  POINTS, C_VALUES, DEFAULT_C_INDEX, signedMargin, hingeLoss, objective,
  marginWidth, predict, supportVectors, fitSoftMargin, pointRows
} = Lab.lessons.svm;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

const atOne = {b: 1, h: 1};

test('the four points project to the documented scores', () => {
  assert.deepEqual(POINTS.map(point => point.x), [2, 1.2, 0, 0.8]);
  assert.deepEqual(POINTS.map(point => point.y), [1, 1, -1, -1]);
  assert.equal(DEFAULT_C_INDEX, 1);
  assert.deepEqual(C_VALUES, [0.5, 1, 2, 5, 10, 20, 50, 100]);
});

test('signed margin follows y(x - b)/h and the hinge is max(0, 1 - margin)', () => {
  close(signedMargin(POINTS[0], atOne), 1);
  close(signedMargin(POINTS[1], atOne), 0.2);
  close(signedMargin(POINTS[2], atOne), 1);
  close(signedMargin(POINTS[3], atOne), 0.2);
  close(hingeLoss(POINTS, atOne), 1.6);
  close(objective(POINTS, atOne, 1), 2.1);
  close(marginWidth(atOne), 2);
  assert.equal(predict(atOne, 1.5), 1);
  assert.equal(predict(atOne, 0.5), -1);
});

test('support vectors are the points with signed margin at most one', () => {
  assert.deepEqual(supportVectors(POINTS, atOne).map(point => point.id),
    ['P1', 'P2', 'N1', 'N2']);
  const narrow = {b: 1, h: 0.2};
  assert.deepEqual(supportVectors(POINTS, narrow).map(point => point.id), ['P2', 'N2']);
  close(hingeLoss(POINTS, narrow), 0);
  close(objective(POINTS, narrow, 100), 12.5);
});

test('the grid search fits a wide band at C = 1', () => {
  const fit = fitSoftMargin(POINTS, 1);
  close(fit.b, 1);
  close(fit.h, 1);
  close(fit.hinge, 1.6);
  close(fit.objective, 2.1);
  assert.equal(fit.support.length, 4);
});

test('large C shrinks the band until the interior points sit on the margin', () => {
  const fit = fitSoftMargin(POINTS, 100);
  close(fit.b, 1);
  close(fit.h, 0.2);
  close(fit.hinge, 0);
  close(fit.objective, 12.5);
  assert.deepEqual(fit.support.map(point => point.id), ['P2', 'N2']);
});

test('intermediate C values select the documented grid candidates', () => {
  const five = fitSoftMargin(POINTS, 5);
  close(five.h, 0.5);
  close(five.b, 0.7);
  close(five.hinge, 1.2);
  close(five.objective, 8);

  const ten = fitSoftMargin(POINTS, 10);
  close(ten.h, 0.25);
  close(ten.b, 0.95);
  close(ten.hinge, 0.4);
  close(ten.objective, 12);
  assert.throws(() => fitSoftMargin(POINTS, 0), RangeError);
});

test('per-point rows carry the margin, hinge and support flag', () => {
  const rows = pointRows(POINTS, atOne);
  assert.deepEqual(rows.map(row => row.id), ['P1', 'P2', 'N1', 'N2']);
  rows.forEach((row, index) => {
    const expectedHinge = [0, 0.8, 0, 0.8][index];
    const expectedMargin = [1, 0.2, 1, 0.2][index];
    close(row.hinge, expectedHinge);
    close(row.margin, expectedMargin);
    assert.equal(row.support, true);
  });
});
