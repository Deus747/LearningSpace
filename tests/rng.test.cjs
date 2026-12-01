'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');

function draw(generator, count) {
  const values = [];
  for (let i = 0; i < count; i += 1) values.push(generator.next());
  return values;
}

test('rng: deterministic streams for numeric and string seeds', () => {
  const first = draw(Lab.rng(42), 32);
  const second = draw(Lab.rng(42), 32);
  assert.deepEqual(first, second, 'same seed gives the same stream');
  assert.notDeepEqual(first, draw(Lab.rng(43), 32), 'different seeds differ');
  assert.deepEqual(draw(Lab.rng('abc'), 8), draw(Lab.rng('abc'), 8), 'string seeds are deterministic');
  assert.deepEqual(draw(Lab.rng(), 8), draw(Lab.rng(), 8), 'the default seed is reproducible');
});

test('rng: next() lies in [0, 1) and varies', () => {
  const values = draw(Lab.rng(7), 2000);
  for (const value of values) assert.ok(value >= 0 && value < 1, 'next() in range: ' + value);
  assert.ok(new Set(values).size > 1);
});

test('rng: int() is inclusive/exclusive with integer bounds', () => {
  const generator = Lab.rng(7);
  const seen = new Set();
  for (let i = 0; i < 2000; i += 1) {
    const value = generator.int(2, 7);
    assert.ok(Number.isInteger(value));
    assert.ok(value >= 2 && value < 7, 'int(2, 7) must be 2..6, got ' + value);
    seen.add(value);
  }
  assert.deepEqual(Array.from(seen).sort((a, b) => a - b), [2, 3, 4, 5, 6]);

  const narrow = Lab.rng(9);
  for (let i = 0; i < 20; i += 1) assert.equal(narrow.int(0, 1), 0);
  for (let i = 0; i < 20; i += 1) assert.equal(narrow.int(5, 6), 5);
});

test('rng: choice() returns members and handles empty arrays', () => {
  const generator = Lab.rng(11);
  const values = ['a', 'b', 'c'];
  for (let i = 0; i < 200; i += 1) assert.ok(values.includes(generator.choice(values)));
  assert.equal(generator.choice([]), undefined);
  assert.equal(generator.choice(null), undefined);
});

test('rng: shuffle() is a deterministic, non-mutating permutation', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const snapshot = input.slice();
  const generator = Lab.rng(123);
  const output = generator.shuffle(input);

  assert.notEqual(output, input);
  assert.deepEqual(input, snapshot, 'the input array is untouched');
  assert.deepEqual(output.slice().sort((a, b) => a - b), snapshot, 'shuffle is a permutation');
  assert.deepEqual(Lab.rng(123).shuffle(input), output, 'same seed, same permutation');
  assert.deepEqual(Lab.rng(123).shuffle([]), []);
});

test('rng: normal() has roughly the requested mean and standard deviation', () => {
  const generator = Lab.rng(2024);
  const count = 20000;
  let sum = 0;
  let squares = 0;
  for (let i = 0; i < count; i += 1) {
    const value = generator.normal();
    assert.ok(Number.isFinite(value));
    sum += value;
    squares += value * value;
  }
  const mean = sum / count;
  const sd = Math.sqrt(squares / count - mean * mean);
  assert.ok(Math.abs(mean) < 0.1, 'mean ' + mean + ' should be near 0');
  assert.ok(Math.abs(sd - 1) < 0.1, 'sd ' + sd + ' should be near 1');

  const shifted = Lab.rng(99);
  let shiftedSum = 0;
  let shiftedSquares = 0;
  for (let i = 0; i < count; i += 1) {
    const value = shifted.normal(10, 2);
    shiftedSum += value;
    shiftedSquares += value * value;
  }
  const shiftedMean = shiftedSum / count;
  const shiftedSd = Math.sqrt(shiftedSquares / count - shiftedMean * shiftedMean);
  assert.ok(Math.abs(shiftedMean - 10) < 0.2, 'mean ' + shiftedMean + ' should be near 10');
  assert.ok(Math.abs(shiftedSd - 2) < 0.2, 'sd ' + shiftedSd + ' should be near 2');
});

test('hashSeed: stable FNV-1a uint32', () => {
  assert.equal(Lab.hashSeed(''), 0x811c9dc5);
  assert.equal(Lab.hashSeed('abc'), Lab.hashSeed('abc'));
  assert.notEqual(Lab.hashSeed('abc'), Lab.hashSeed('abd'));
  assert.equal(Lab.hashSeed(42), Lab.hashSeed('42'));
  const hash = Lab.hashSeed('LearningSpace');
  assert.ok(Number.isInteger(hash));
  assert.ok(hash >= 0 && hash <= 0xffffffff);
});
