'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/clustering.js');
const {
  POINTS, INITS, assign, updateCentroids, inertia, kmeansFrames,
  convergedKmeans, rowsFor
} = Lab.lessons.clustering;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

function initById(id) {
  return INITS.find(item => item.id === id);
}

test('the lab has nine grid points and four documented starts', () => {
  assert.equal(POINTS.length, 9);
  assert.deepEqual(POINTS.map(point => point.id), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
  assert.deepEqual(INITS.map(item => item.id), ['far2', 'left2', 'one3', 'left3']);
  assert.deepEqual(INITS.map(item => item.centroids.length), [2, 2, 3, 3]);
});

test('assignment sends a tie to the lower centroid index', () => {
  const labels = assign(POINTS, [[1, 1], [7, 7]]);
  assert.deepEqual(labels, [0, 0, 0, 0, 1, 1, 1, 1, 1]);
  assert.equal(assign([{id: 'mid', x: 4, y: 4}], [[1, 1], [7, 7]])[0], 0);
});

test('the update step computes means and keeps a previous empty centroid', () => {
  const centroids = updateCentroids(POINTS, [0, 0, 0, 0, 1, 1, 1, 1, 1], 2, [[1, 1], [7, 7]]);
  assert.deepEqual(centroids, [[2, 2], [6.2, 6.2]]);
  close(inertia(POINTS, centroids, [0, 0, 0, 0, 1, 1, 1, 1, 1]), 33.6);

  const empty = updateCentroids(POINTS, [0, 0, 0, 0, 0, 0, 0, 0, 0], 2, [[1, 1], [2, 2]]);
  close(empty[0][0], 13 / 3);
  close(empty[0][1], 13 / 3);
  assert.deepEqual(empty[1], [2, 2]);
});

test('the far-apart start converges to the 33.6 local optimum', () => {
  const result = convergedKmeans(POINTS, initById('far2').centroids);
  close(result.inertia, 33.6);
  assert.deepEqual(result.labels, [0, 0, 0, 0, 1, 1, 1, 1, 1]);
  assert.deepEqual(result.centroids, [[2, 2], [6.2, 6.2]]);
  assert.equal(result.iterations, 1);
});

test('the left start reaches the global two-cluster inertia of 31', () => {
  const result = convergedKmeans(POINTS, initById('left2').centroids);
  close(result.inertia, 31);
  assert.deepEqual(result.labels, [0, 0, 0, 1, 1, 1, 1, 1, 1]);
  close(result.centroids[0][0], 4 / 3);
  close(result.centroids[0][1], 4 / 3);
  close(result.centroids[1][0], 35 / 6);
  close(result.centroids[1][1], 35 / 6);
});

test('both three-cluster starts reach inertia 4', () => {
  for (const id of ['one3', 'left3']) {
    const result = convergedKmeans(POINTS, initById(id).centroids);
    close(result.inertia, 4);
    assert.deepEqual(result.labels, [0, 0, 0, 1, 1, 1, 2, 2, 2]);
    close(result.centroids[0][0], 4 / 3);
    close(result.centroids[1][0], 13 / 3);
    close(result.centroids[2][0], 22 / 3);
  }
});

test('frames alternate update and assign, never raise inertia, and end converged', () => {
  const frames = kmeansFrames(POINTS, initById('left2').centroids);
  assert.equal(frames[0].phase, 'initialise');
  close(frames[0].inertia, 259);
  for (let i = 1; i < frames.length; i += 1) {
    assert.ok(frames[i].inertia <= frames[i - 1].inertia + 1e-9,
      'inertia rose at frame ' + i);
  }
  const phases = frames.slice(1).map(frame => frame.phase);
  assert.deepEqual(phases, ['update', 'assign', 'update', 'assign']);
  const last = frames[frames.length - 1];
  assert.equal(last.phase, 'assign');
  assert.equal(last.changed, false);
  close(last.inertia, 31);
});

test('rows report each point distance to its current centroid', () => {
  const rows = rowsFor(POINTS, [[2, 2], [6.2, 6.2]], [0, 0, 0, 0, 1, 1, 1, 1, 1]);
  assert.equal(rows[0].id, 'A');
  assert.equal(rows[0].cluster, 0);
  close(rows[0].distance, Math.sqrt(2));
  close(rows[3].distance, Math.sqrt(8));
  close(rows[8].distance, Math.sqrt((8 - 6.2) ** 2 + (7 - 6.2) ** 2));
});
