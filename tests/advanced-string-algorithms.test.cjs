'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/advanced-string-algorithms.js');
const {
  prefixFunction,
  prefixFrames,
  borderLength,
  smallestPeriod,
  zFunction,
  kmpMatches,
  rabinKarp,
  isPalindrome,
  longestPalindrome
} = Lab.lessons.advancedStringAlgorithms;

test('prefix function matches the hand-computed borders', () => {
  assert.deepEqual(prefixFunction('ababaca'), [0, 0, 1, 2, 3, 0, 1]);
  assert.deepEqual(prefixFunction('aabaaab'), [0, 1, 0, 1, 2, 2, 3]);
  assert.deepEqual(prefixFunction('aaaa'), [0, 1, 2, 3]);
  assert.deepEqual(prefixFunction('abcabcd'), [0, 0, 0, 1, 2, 3, 0]);
  assert.deepEqual(prefixFunction(''), []);
  assert.deepEqual(prefixFunction('a'), [0]);
});

test('prefix frames end at the same values and expose each fallback', () => {
  const frames = prefixFrames('ababaca');
  assert.deepEqual(frames.map((frame) => frame.kind), [
    'start', 'zero', 'match', 'match', 'match', 'fallback', 'fallback', 'zero', 'match', 'done'
  ]);
  assert.deepEqual(frames[frames.length - 1].pi, [0, 0, 1, 2, 3, 0, 1]);
  assert.equal(frames[5].i, 5);
  assert.equal(frames[5].j, 1);
  assert.equal(frames[6].j, 0);
  assert.match(frames[5].message, /fall back to π\[2\] = 1/);
  assert.match(frames[6].message, /fall back to π\[0\] = 0/);

  const aabaaab = prefixFrames('aabaaab');
  assert.deepEqual(aabaaab[aabaaab.length - 1].pi, [0, 1, 0, 1, 2, 2, 3]);
  assert.deepEqual(prefixFrames('').map((frame) => frame.kind), ['done']);
  assert.deepEqual(prefixFrames('')[0].pi, []);
});

test('border length and shortest period follow n - pi[n-1]', () => {
  assert.equal(borderLength('ababaca'), 1);
  assert.equal(borderLength('aaaa'), 3);
  assert.equal(borderLength(''), 0);
  assert.equal(smallestPeriod('abab'), 2);
  assert.equal(smallestPeriod('abcab'), 3);
  assert.equal(smallestPeriod('aaaa'), 1);
  assert.equal(smallestPeriod('abc'), 3);
  assert.equal(smallestPeriod(''), 0);
});

test('Z-function uses z[0] = 0 and exact LCP lengths', () => {
  assert.deepEqual(zFunction('aaabaab'), [0, 2, 1, 0, 2, 1, 0]);
  assert.deepEqual(zFunction('aabxaab'), [0, 1, 0, 0, 3, 1, 0]);
  assert.deepEqual(zFunction('ababaca'), [0, 0, 3, 0, 1, 0, 1]);
  assert.deepEqual(zFunction('aaaa'), [0, 3, 2, 1]);
  assert.deepEqual(zFunction(''), []);
});

test('KMP returns every start index, including overlaps', () => {
  assert.deepEqual(kmpMatches('abababacababaca', 'ababaca'), [2, 8]);
  assert.deepEqual(kmpMatches('aaaaa', 'aa'), [0, 1, 2, 3]);
  assert.deepEqual(kmpMatches('abracadabra', 'abra'), [0, 7]);
  assert.deepEqual(kmpMatches('aaaa', 'b'), []);
  assert.deepEqual(kmpMatches('abc', 'abcd'), []);
  assert.deepEqual(kmpMatches('ababab', 'ab'), [0, 2, 4]);
  assert.deepEqual(kmpMatches('anything', ''), []);
});

test('Rabin-Karp agrees with KMP on the running example', () => {
  assert.deepEqual(rabinKarp('abracadabra', 'abra'), [0, 7]);
  assert.deepEqual(rabinKarp('abababacababaca', 'ababaca'), [2, 8]);
  assert.deepEqual(rabinKarp('aaaaa', 'aa'), [0, 1, 2, 3]);
  assert.deepEqual(rabinKarp('aaaa', 'b'), []);
  assert.deepEqual(rabinKarp('abc', 'abcd'), []);
  assert.deepEqual(rabinKarp('abc', ''), []);
  assert.deepEqual(rabinKarp('abc', 'abc', 2, 7), [0]);
});

test('Rabin-Karp verifies hash hits instead of trusting them', () => {
  // Modulo 2 keeps only parity, so many windows collide; verification must
  // still return only real matches.
  assert.deepEqual(rabinKarp('abab', 'ab', 2, 2), [0, 2]);
  assert.throws(() => rabinKarp('abc', 'a', 1, 7), RangeError);
  assert.throws(() => rabinKarp('abc', 'a', 31, 1), RangeError);
});

test('palindrome helpers handle odd, even and absent centres', () => {
  assert.equal(isPalindrome(''), true);
  assert.equal(isPalindrome('a'), true);
  assert.equal(isPalindrome('abba'), true);
  assert.equal(isPalindrome('abca'), false);
  assert.equal(longestPalindrome('babad'), 'bab');
  assert.equal(longestPalindrome('cbbd'), 'bb');
  assert.equal(longestPalindrome('aaaa'), 'aaaa');
  assert.equal(longestPalindrome('abacdfgdcaba'), 'aba');
  assert.equal(longestPalindrome(''), '');
  assert.equal(longestPalindrome('a'), 'a');
});

test('invalid inputs fail loudly', () => {
  assert.throws(() => prefixFunction(null), TypeError);
  assert.throws(() => prefixFrames(7), TypeError);
  assert.throws(() => kmpMatches('abc', undefined), TypeError);
  assert.throws(() => rabinKarp('abc', 3), TypeError);
  assert.throws(() => longestPalindrome(null), TypeError);
  assert.throws(() => rabinKarp('abc', 'a', 2.5), TypeError);
});
