const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-advanced-strings.js');
const S = Lab.dsa.strings;

function allMatches(text, pattern) {
  const out = [];
  if (!pattern.length) return out;
  let at = text.indexOf(pattern);
  while (at >= 0) {
    out.push(at);
    at = text.indexOf(pattern, at + 1);
  }
  return out;
}

test('the prefix function of ababaca is 0,0,1,2,3,0,1', () => {
  assert.deepEqual(S.prefixFunction('ababaca'), [0, 0, 1, 2, 3, 0, 1]);
  assert.deepEqual(S.prefixFunction(''), []);
  assert.deepEqual(S.prefixFunction('a'), [0]);
  assert.deepEqual(S.prefixFunction('aaaa'), [0, 1, 2, 3]);
  assert.deepEqual(S.prefixFunction('abcd'), [0, 0, 0, 0]);
  for (const p of ['a', 'aa', 'ab', 'aba', 'abcab', 'aabaaab', 'abababab']) {
    const pi = S.prefixFunction(p);
    pi.forEach((k, i) => {
      assert.ok(k <= i);
      assert.equal(p.slice(0, k), p.slice(i - k + 1, i + 1), p + ' at ' + i);
      if (k > 0 && k < i) assert.notEqual(p.slice(0, k + 1), p.slice(i - k, i + 1));
    });
  }
  const frames = S.failureTrace('ababaca');
  assert.deepEqual(frames[frames.length - 1].pi, [0, 0, 1, 2, 3, 0, 1]);
});

test('KMP, Z-search and naive search agree with str.find on fixed and seeded strings', () => {
  assert.deepEqual(S.kmpSearch('ababaca', 'aba'), [0, 2]);
  assert.deepEqual(S.kmpSearch('aaaaa', 'aa'), [0, 1, 2, 3]);
  assert.deepEqual(S.kmpSearch('abc', 'abcd'), []);
  assert.deepEqual(S.kmpSearch('abc', ''), []);
  assert.deepEqual(S.zFunction('abacaba'), [7, 0, 1, 0, 3, 0, 1]);
  assert.deepEqual(S.zSearch('ababaca', 'aba'), [0, 2]);
  const alphabet = 'ab';
  let state = 29;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 150; trial += 1) {
    const n = next() % 18;
    let text = '';
    for (let i = 0; i < n; i += 1) text += alphabet[next() % alphabet.length];
    const m = next() % 5;
    let pat = '';
    for (let i = 0; i < m; i += 1) pat += alphabet[next() % alphabet.length];
    const want = allMatches(text, pat);
    assert.deepEqual(S.kmpSearch(text, pat), want, text + ' / ' + pat);
    assert.deepEqual(S.zSearch(text, pat), want, text + ' / ' + pat);
    assert.deepEqual(S.naiveSearch(text, pat).matches, want, text + ' / ' + pat);
    const frames = S.kmpTrace(text, pat);
    assert.deepEqual(frames[frames.length - 1].matches, want);
  }
});

test('KMP performs at most 2(n + m) comparisons on the seeded cases', () => {
  const alphabet = 'ab';
  let state = 31;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 80; trial += 1) {
    const n = 1 + (next() % 30);
    let text = '';
    for (let i = 0; i < n; i += 1) text += alphabet[next() % alphabet.length];
    const m = 1 + (next() % Math.min(6, n));
    let pat = '';
    for (let i = 0; i < m; i += 1) pat += alphabet[next() % alphabet.length];
    const frames = S.kmpTrace(text, pat);
    assert.ok(frames[frames.length - 1].comparisons <= 2 * (n + m), text + ' / ' + pat);
  }
});

test('Rabin–Karp verifies every hash hit and matches the oracle', () => {
  assert.deepEqual(S.rabinKarp('2359023141526739921', '4152', {base: 10, mod: 1000003}), [8]);
  assert.deepEqual(S.rabinKarp('aaaaa', 'aa', {base: 256, mod: 1000000007}), [0, 1, 2, 3]);
  assert.deepEqual(S.rabinKarp('abc', 'abcd'), []);
  assert.equal(S.hashOf('4152', 10, 1000003), 4152);
  const trace = S.rabinKarpTrace('2359023141526739921', '4152', {base: 10, mod: 1000003});
  assert.deepEqual(trace[trace.length - 1].matches, [8]);
  assert.ok(trace.every((f) => !f.hit || f.action !== 'slide'));
  let state = 37;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 120; trial += 1) {
    const n = next() % 20;
    let text = '';
    for (let i = 0; i < n; i += 1) text += 'abc'[next() % 3];
    const m = 1 + (next() % 4);
    let pat = '';
    for (let i = 0; i < m; i += 1) pat += 'abc'[next() % 3];
    const want = allMatches(text, pat);
    assert.deepEqual(S.rabinKarp(text, pat, {base: 3, mod: 97}), want, text + ' / ' + pat);
  }
});
