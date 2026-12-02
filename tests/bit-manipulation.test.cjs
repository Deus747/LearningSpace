'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/bit-manipulation.js');
const {
  toUnsigned,
  toSigned,
  bitString,
  bitArray,
  getBit,
  setBit,
  clearBit,
  toggleBit,
  applyBitOp,
  lowbit,
  clearLowest,
  popcount,
  parity,
  isPowerOfTwo,
  enumerateSubmasks,
  singleNumber,
  popcountFrames
} = Lab.lessons.bitManipulation;

test('two\'s-complement conversion keeps a stated width', () => {
  assert.equal(toUnsigned(-5, 8), 251);
  assert.equal(toUnsigned(180, 8), 180);
  assert.equal(toUnsigned(256, 8), 0);
  assert.equal(toSigned(251, 8), -5);
  assert.equal(toSigned(127, 8), 127);
  assert.equal(toSigned(128, 8), -128);
  assert.equal(toSigned(75, 8), 75);
  assert.equal(bitString(-5, 8), '11111011');
  assert.equal(bitString(180, 8), '10110100');
  assert.equal(bitString(0, 4), '0000');
  assert.equal(bitString(255, 8), '11111111');
});

test('bitArray lists bit 0 first so the index is the bit position', () => {
  assert.deepEqual(bitArray(180, 8), [0, 0, 1, 0, 1, 1, 0, 1]);
  assert.deepEqual(bitArray(1, 4), [1, 0, 0, 0]);
  assert.deepEqual(bitArray(0, 4), [0, 0, 0, 0]);
});

test('single-bit accessors use arithmetic shifts of the bit index', () => {
  assert.equal(getBit(180, 2), 1);
  assert.equal(getBit(180, 3), 0);
  assert.equal(getBit(180, 7), 1);
  assert.equal(setBit(180, 0), 181);
  assert.equal(clearBit(180, 2), 176);
  assert.equal(toggleBit(180, 3), 188);
  assert.equal(toggleBit(180, 2), 176);
  assert.equal(clearBit(180, 3), 180);
});

test('bitwise operations match the 8-bit worked example', () => {
  assert.equal(applyBitOp(180, 76, 'and'), 4);
  assert.equal(applyBitOp(180, 76, 'or'), 252);
  assert.equal(applyBitOp(180, 76, 'xor'), 248);
  assert.equal(applyBitOp(0, 255, 'xor'), 255);
  assert.equal(applyBitOp(0, 0, 'or'), 0);
  assert.throws(() => applyBitOp(1, 2, 'nand'), /op/);
});

test('lowbit isolates the lowest set bit and clearLowest removes it', () => {
  assert.equal(lowbit(180), 4);
  assert.equal(lowbit(176), 16);
  assert.equal(lowbit(160), 32);
  assert.equal(lowbit(128), 128);
  assert.equal(lowbit(0), 0);
  assert.equal(clearLowest(180), 176);
  assert.equal(clearLowest(176), 160);
  assert.equal(clearLowest(160), 128);
  assert.equal(clearLowest(128), 0);
});

test('popcount, parity and the power-of-two test agree on exact values', () => {
  assert.equal(popcount(180), 4);
  assert.equal(popcount(0), 0);
  assert.equal(popcount(255), 8);
  assert.equal(popcount(2 ** 20), 1);
  assert.equal(parity(180), 0);
  assert.equal(parity(7), 1);
  assert.equal(parity(8), 1);
  assert.equal(parity(0), 0);
  assert.equal(isPowerOfTwo(1), true);
  assert.equal(isPowerOfTwo(64), true);
  assert.equal(isPowerOfTwo(0), false);
  assert.equal(isPowerOfTwo(12), false);
  assert.throws(() => popcount(-1), /non-negative/);
  assert.throws(() => parity(-2), /non-negative/);
});

test('submask enumeration is strictly descending and ends at zero', () => {
  assert.deepEqual(enumerateSubmasks(0b1010), [10, 8, 2, 0]);
  assert.deepEqual(enumerateSubmasks(0), [0]);
  assert.deepEqual(enumerateSubmasks(0b111), [7, 6, 5, 4, 3, 2, 1, 0]);
  assert.equal(enumerateSubmasks((1 << 5) - 1).length, 32);
  for (let mask = 0; mask < 32; mask += 1) {
    const subs = enumerateSubmasks(mask);
    assert.equal(subs[subs.length - 1], 0);
    for (let i = 1; i < subs.length; i += 1) {
      assert.ok(subs[i - 1] > subs[i]);
      assert.equal(subs[i] & ~mask, 0);
    }
  }
});

test('XOR cancellation returns the unpaired value', () => {
  assert.equal(singleNumber([5, 3, 5]), 3);
  assert.equal(singleNumber([1, 2, 3, 2, 1]), 3);
  assert.equal(singleNumber([]), 0);
  assert.equal(singleNumber([7]), 7);
  assert.equal(singleNumber([4, 4, 9, 2, 2]), 9);
});

test('Kernighan frames record each cleared bit and the running count', () => {
  const frames = popcountFrames(180, 8);
  assert.deepEqual(frames.map(frame => frame.value), [180, 176, 160, 128, 0]);
  assert.deepEqual(frames.map(frame => frame.count), [0, 1, 2, 3, 4]);
  assert.deepEqual(frames.map(frame => frame.cleared), [null, 4, 16, 32, 128]);
  assert.deepEqual(frames.map(frame => frame.lowbit), [4, 16, 32, 128, 0]);
  assert.deepEqual(frames[0].bits, [0, 0, 1, 0, 1, 1, 0, 1]);
  assert.deepEqual(frames[4].bits, [0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(frames[4].done, true);
  assert.match(frames[1].message, /Clear the lowest set bit 4/);
  assert.match(frames[4].message, /Count = 4/);
});

test('the zero value produces one starting frame', () => {
  const frames = popcountFrames(0, 8);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].done, true);
  assert.equal(frames[0].count, 0);
  assert.deepEqual(frames[0].bits, [0, 0, 0, 0, 0, 0, 0, 0]);
});
