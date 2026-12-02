'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/knn-naive-bayes.js');
const {
  GRID, DEFAULT_PROBE, TRAIN, cellToFeature, euclidean, knnVote, classifyGrid
} = Lab.lessons.knnNaiveBayes;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('grid corners map to the feature square', () => {
  assert.deepEqual(cellToFeature(0, 0), {x: -1, y: 1});
  assert.deepEqual(cellToFeature(0, 8), {x: 1, y: 1});
  assert.deepEqual(cellToFeature(8, 0), {x: -1, y: -1});
  assert.deepEqual(cellToFeature(8, 8), {x: 1, y: -1});
  assert.deepEqual(cellToFeature(4, 4), {x: 0, y: 0});
  assert.throws(() => cellToFeature(0, 0, 1, 9), RangeError);
});

test('training points sit at the documented grid coordinates', () => {
  assert.equal(TRAIN.length, 9);
  const a1 = TRAIN.find(point => point.id === 'A1');
  assert.deepEqual({x: a1.x, y: a1.y}, {x: -0.75, y: 0.75});
  const b5 = TRAIN.find(point => point.id === 'B5');
  assert.deepEqual({x: b5.x, y: b5.y}, {x: -0.25, y: 0.25});
  close(euclidean({x: 0, y: 0}, {x: 3, y: 4}), 5);
});

test('k = 1 at the default probe follows the noisy B point', () => {
  const probe = cellToFeature(DEFAULT_PROBE[0], DEFAULT_PROBE[1]);
  const vote = knnVote(TRAIN, probe, 1);
  assert.equal(vote.label, 'B');
  assert.deepEqual(vote.votes, {B: 1});
  assert.equal(vote.tie, false);
  assert.equal(vote.nearest.id, 'B5');
  close(vote.nearest.distance, 0.25);
});

test('k = 3 changes the prediction to A with exact vote counts', () => {
  const probe = cellToFeature(DEFAULT_PROBE[0], DEFAULT_PROBE[1]);
  const vote = knnVote(TRAIN, probe, 3);
  assert.equal(vote.label, 'A');
  assert.deepEqual(vote.votes, {A: 2, B: 1});
  assert.deepEqual(vote.neighbours.map(point => point.id), ['B5', 'A4', 'A3']);
  close(vote.neighbours[1].distance, 0.5);
  close(vote.neighbours[2].distance, 0.5590169943749475);
});

test('k = 5 keeps A and reports every selected neighbour', () => {
  const probe = cellToFeature(DEFAULT_PROBE[0], DEFAULT_PROBE[1]);
  const vote = knnVote(TRAIN, probe, 5);
  assert.equal(vote.label, 'A');
  assert.deepEqual(vote.votes, {A: 4, B: 1});
  assert.deepEqual(vote.neighbours.map(point => point.id), ['B5', 'A4', 'A3', 'A2', 'A1']);
});

test('tied votes resolve by nearer neighbour, then label order', () => {
  const points = [
    {id: 'A1', label: 'A', x: 0, y: 0},
    {id: 'B1', label: 'B', x: 1, y: 0}
  ];
  const equidistant = knnVote(points, {x: 0.5, y: 0}, 2);
  assert.deepEqual(equidistant.votes, {A: 1, B: 1});
  assert.equal(equidistant.tie, true);
  assert.equal(equidistant.label, 'A');

  const nearer = knnVote(points, {x: 0.1, y: 0}, 2);
  assert.equal(nearer.tie, true);
  assert.equal(nearer.label, 'A');

  const bNearer = knnVote(points, {x: 0.9, y: 0}, 2);
  assert.equal(bNearer.tie, true);
  assert.equal(bNearer.label, 'B');
});

test('k must be a valid integer and the grid must be non-empty', () => {
  const probe = {x: 0, y: 0};
  assert.throws(() => knnVote(TRAIN, probe, 0), RangeError);
  assert.throws(() => knnVote(TRAIN, probe, 10), RangeError);
  assert.throws(() => knnVote([], probe, 1), RangeError);
  assert.throws(() => classifyGrid(TRAIN, 0, 9, 1), RangeError);
});

test('classifyGrid labels every cell and switches the probe region with k', () => {
  const one = classifyGrid(TRAIN, GRID.rows, GRID.cols, 1);
  const three = classifyGrid(TRAIN, GRID.rows, GRID.cols, 3);
  assert.equal(Object.keys(one.classes).length, 81);
  assert.equal(one.classes['3,4'], 'B');
  assert.equal(three.classes['3,4'], 'A');
  assert.equal(one.roles['3,4'], 'extra');
  assert.equal(three.roles['3,4'], 'active');
  assert.ok(Object.values(one.roles).every(role => role === 'active' || role === 'extra'));
});
