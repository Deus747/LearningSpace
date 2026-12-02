'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/mathematical-algorithms.js');
const {
  gcd,
  lcm,
  extendedGcd,
  modInverse,
  powMod,
  isPrime,
  sievePrimes,
  primeFactors,
  divisors,
  totient,
  nCk,
  catalan,
  sieveFrames
} = Lab.lessons.mathematicalAlgorithms;

test('gcd handles the Euclidean example, zero and negative inputs', () => {
  assert.equal(gcd(1071, 462), 21);
  assert.equal(gcd(462, 1071), 21);
  assert.equal(gcd(0, 0), 0);
  assert.equal(gcd(0, 7), 7);
  assert.equal(gcd(-12, 18), 6);
  assert.equal(gcd(17, 0), 17);
  assert.equal(gcd(1, 1), 1);
});

test('lcm avoids the a*b overflow path and reports zero', () => {
  assert.equal(lcm(4, 6), 12);
  assert.equal(lcm(21, 6), 42);
  assert.equal(lcm(-4, 6), 12);
  assert.equal(lcm(0, 5), 0);
  assert.equal(lcm(5, 0), 0);
  assert.equal(lcm(0, 0), 0);
  assert.equal(lcm(7, 11), 77);
});

test('extended gcd returns Bezout coefficients for 1071 and 462', () => {
  const result = extendedGcd(1071, 462);
  assert.equal(result.g, 21);
  assert.equal(result.x, -3);
  assert.equal(result.y, 7);
  assert.equal(1071 * result.x + 462 * result.y, 21);

  const second = extendedGcd(240, 46);
  assert.deepEqual(second, {g: 2, x: -9, y: 47});
  assert.equal(240 * second.x + 46 * second.y, 2);

  const zero = extendedGcd(0, -6);
  assert.equal(zero.g, 6);
  assert.equal(0 * zero.x + -6 * zero.y, 6);
});

test('modular inverse exists exactly when gcd(a, m) = 1', () => {
  assert.equal(modInverse(3, 11), 4);
  assert.equal(modInverse(10, 17), 12);
  assert.equal(modInverse(2, 9), 5);
  assert.equal(modInverse(-3, 11), 7);
  assert.equal(modInverse(123, 1000), 187);
  assert.equal(modInverse(6, 9), null);
  assert.equal(modInverse(0, 7), null);
  assert.equal((3 * modInverse(3, 11)) % 11, 1);
  assert.throws(() => modInverse(3, 1), RangeError);
});

test('powMod matches exact modular exponentiation', () => {
  assert.equal(powMod(2, 10, 1000), 24);
  assert.equal(powMod(3, 13, 7), 3);
  assert.equal(powMod(5, 0, 7), 1);
  assert.equal(powMod(0, 0, 7), 1);
  assert.equal(powMod(7, 128, 13), 3);
  assert.equal(powMod(-2, 5, 7), 3);
  assert.equal(powMod(123456789, 987654321, 1000000007), 652541198);
  assert.equal(powMod(5, 3, 1), 0);
  assert.throws(() => powMod(2, -1, 7), RangeError);
  assert.throws(() => powMod(2, 3, 0), RangeError);
});

test('primality and sieve agree on small limits', () => {
  assert.equal(isPrime(0), false);
  assert.equal(isPrime(1), false);
  assert.equal(isPrime(2), true);
  assert.equal(isPrime(3), true);
  assert.equal(isPrime(4), false);
  assert.equal(isPrime(97), true);
  assert.equal(isPrime(221), false); // 13 * 17

  assert.deepEqual(sievePrimes(1), []);
  assert.deepEqual(sievePrimes(2), [2]);
  assert.deepEqual(sievePrimes(20), [2, 3, 5, 7, 11, 13, 17, 19]);
  assert.deepEqual(sievePrimes(50), [
    2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47
  ]);
  assert.equal(sievePrimes(50).length, 15);
});

test('factorisation, divisors and totient agree with hand computation', () => {
  assert.deepEqual(primeFactors(1), []);
  assert.deepEqual(primeFactors(12), [[2, 2], [3, 1]]);
  assert.deepEqual(primeFactors(360), [[2, 3], [3, 2], [5, 1]]);
  assert.deepEqual(primeFactors(97), [[97, 1]]);

  assert.deepEqual(divisors(1), [1]);
  assert.deepEqual(divisors(36), [1, 2, 3, 4, 6, 9, 12, 18, 36]);
  assert.deepEqual(divisors(97), [1, 97]);

  assert.equal(totient(1), 1);
  assert.equal(totient(9), 6);
  assert.equal(totient(36), 12);
  assert.equal(totient(50), 20);
  assert.equal(totient(97), 96);
});

test('binomial and Catalan coefficients are exact within the safe range', () => {
  assert.equal(nCk(10, 3), 120);
  assert.equal(nCk(10, 0), 1);
  assert.equal(nCk(10, 10), 1);
  assert.equal(nCk(10, 11), 0);
  assert.equal(nCk(52, 5), 2598960);
  assert.equal(nCk(50, 25), 126410606437752);
  assert.equal(nCk(6, 2), nCk(6, 4));
  assert.equal(catalan(0), 1);
  assert.equal(catalan(5), 42);
  assert.equal(catalan(10), 16796);
  assert.throws(() => nCk(100, 50), RangeError);
  assert.throws(() => nCk(-1, 0), RangeError);
});

test('sieve frames mark p squared and above, skipping composites', () => {
  const frames = sieveFrames(20);
  assert.deepEqual(frames.map((frame) => frame.phase), ['start', 'mark', 'mark', 'skip', 'done']);
  assert.deepEqual(frames.map((frame) => frame.p), [null, 2, 3, 4, null]);
  assert.deepEqual(frames[1].marks, [4, 6, 8, 10, 12, 14, 16, 18, 20]);
  assert.deepEqual(frames[2].marks, [9, 12, 15, 18]);
  assert.deepEqual(frames[4].primes, [2, 3, 5, 7, 11, 13, 17, 19]);

  const fifty = sieveFrames(50);
  assert.deepEqual(fifty.map((frame) => frame.phase), [
    'start', 'mark', 'mark', 'skip', 'mark', 'skip', 'mark', 'done'
  ]);
  assert.equal(fifty[1].marks.length, 24);
  assert.equal(fifty[1].marks[0], 4);
  assert.equal(fifty[1].marks[23], 50);
  assert.deepEqual(fifty[4].marks, [25, 30, 35, 40, 45, 50]);
  assert.deepEqual(fifty[6].marks, [49]);
  assert.equal(fifty[7].primes.length, 15);
  assert.equal(fifty[7].primes[14], 47);
  assert.equal(fifty[0].primes.length, 0);
  assert.equal(fifty[7].composites.filter(Boolean).length, 34);
});

test('sieve frames degrade gracefully below the first prime', () => {
  assert.deepEqual(sieveFrames(0).map((frame) => frame.phase), ['start', 'done']);
  assert.deepEqual(sieveFrames(2).map((frame) => frame.phase), ['start', 'done']);
  assert.deepEqual(sieveFrames(2)[1].primes, [2]);
  assert.deepEqual(sieveFrames(3).map((frame) => frame.phase), ['start', 'done']);
  assert.deepEqual(sieveFrames(3)[1].primes, [2, 3]);
  assert.throws(() => sieveFrames(-1), RangeError);
});

test('invalid numeric inputs are rejected', () => {
  assert.throws(() => gcd(1.5, 2), TypeError);
  assert.throws(() => isPrime('7'), TypeError);
  assert.throws(() => sievePrimes(2.5), TypeError);
  assert.throws(() => primeFactors(0), RangeError);
  assert.throws(() => divisors(0), RangeError);
  assert.throws(() => totient(0), RangeError);
  assert.throws(() => catalan(-1), RangeError);
});
