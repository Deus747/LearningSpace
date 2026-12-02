'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/pca.js');
const {
  POINTS, DEFAULT_ANGLE, mean, covariance, directionFromAngle, varianceAlong,
  eigen2, principalAxes, projectPoints
} = Lab.lessons.pca;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('the three points are centred at the origin with the documented covariance', () => {
  assert.deepEqual(mean(POINTS), {x: 0, y: 0});
  const c = covariance(POINTS);
  assert.deepEqual(c, [[3, 1.5], [1.5, 7]]);
  assert.equal(DEFAULT_ANGLE, 0);
  assert.throws(() => covariance([{id: 'one', x: 0, y: 0}]), RangeError);
});

test('variance along the axes and the diagonal matches vᵀΣv', () => {
  close(varianceAlong(POINTS, {x: 1, y: 0}), 3);
  close(varianceAlong(POINTS, {x: 0, y: 1}), 7);
  close(varianceAlong(POINTS, {x: Math.SQRT1_2, y: Math.SQRT1_2}), 6.5);
  close(varianceAlong(POINTS, {x: 2, y: 0}), 3);
  assert.throws(() => varianceAlong(POINTS, {x: 0, y: 0}), RangeError);
});

test('the 2x2 eigen-solver returns 7.5 and 2.5 with unit orthogonal vectors', () => {
  const eig = eigen2([[3, 1.5], [1.5, 7]]);
  assert.deepEqual(eig.values, [7.5, 2.5]);
  const root10 = Math.sqrt(10);
  close(eig.vectors[0][0], 1 / root10);
  close(eig.vectors[0][1], 3 / root10);
  close(eig.vectors[1][0], 3 / root10);
  close(eig.vectors[1][1], -1 / root10);
  close(eig.vectors[0][0] * eig.vectors[1][0] + eig.vectors[0][1] * eig.vectors[1][1], 0);
  close(eig.vectors[0][0] ** 2 + eig.vectors[0][1] ** 2, 1);
});

test('eigen2 handles diagonal and isotropic matrices deterministically', () => {
  const diagonal = eigen2([[3, 0], [0, 7]]);
  assert.deepEqual(diagonal.values, [7, 3]);
  assert.deepEqual(diagonal.vectors, [[0, 1], [1, 0]]);
  const isotropic = eigen2([[2, 0], [0, 2]]);
  assert.deepEqual(isotropic.values, [2, 2]);
  assert.deepEqual(isotropic.vectors, [[1, 0], [0, 1]]);
});

test('principal axes explain 75 and 25 percent of the total variance', () => {
  const axes = principalAxes(POINTS);
  assert.deepEqual(axes.values, [7.5, 2.5]);
  close(axes.totalVariance, 10);
  close(axes.ratios[0], 0.75);
  close(axes.ratios[1], 0.25);
  close(axes.vectors[0][0], 1 / Math.sqrt(10));
  close(axes.vectors[0][1], 3 / Math.sqrt(10));
});

test('projecting on the x-axis gives variance 3 and reconstruction error 14', () => {
  const result = projectPoints(POINTS, 0);
  assert.deepEqual(result.projections.map(item => item.id), ['P1', 'P2', 'P3']);
  result.projections.forEach((projection, index) => {
    close(projection.z, [2, -1, -1][index]);
    close(projection.py, 0);
  });
  close(result.variance, 3);
  close(result.explained, 0.3);
  close(result.reconstructionError, 14);
});

test('projecting on the y-axis gives variance 7 and error 6', () => {
  const result = projectPoints(POINTS, 90);
  close(result.variance, 7);
  close(result.explained, 0.7);
  close(result.reconstructionError, 6);
  result.projections.forEach((projection, index) => {
    close(projection.z, [1, 2, -3][index]);
  });
});

test('the diagonal direction captures 6.5 of the variance', () => {
  const result = projectPoints(POINTS, 45);
  close(result.variance, 6.5);
  close(result.explained, 0.65);
  close(result.reconstructionError, 7);
});

test('the first principal axis reaches the maximum variance and minimum error', () => {
  const axes = principalAxes(POINTS);
  const angle = Math.atan2(axes.vectors[0][1], axes.vectors[0][0]) * 180 / Math.PI;
  close(angle, 71.56505117707799, 1e-12);
  const result = projectPoints(POINTS, angle);
  close(result.variance, 7.5);
  close(result.explained, 0.75);
  close(result.reconstructionError, 5);
  close(result.projections[0].z, 5 / Math.sqrt(10));
  close(result.projections[0].px, 0.5);
  close(result.projections[0].py, 1.5);
  close(result.projections[0].residualX, 1.5);
  close(result.projections[0].residualY, -0.5);
  close(result.projections[0].residualSquared, 2.5);
  close(result.projections[2].residualSquared, 0);
});

test('reversing the direction negates z but keeps the variance', () => {
  const forward = projectPoints(POINTS, 0);
  const backward = projectPoints(POINTS, 180);
  close(backward.variance, forward.variance);
  close(backward.explained, forward.explained);
  forward.projections.forEach((projection, index) => {
    close(backward.projections[index].z, -projection.z);
  });
  close(directionFromAngle(180).x, -1);
});
