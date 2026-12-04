const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-advanced-numbers.js');
const N = Lab.dsa.numbers;

function bruteGcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) { const t = x % y; x = y; y = t; }
  return x;
}

test('Euclid and extended Euclid satisfy the Bezout identity', () => {
  assert.equal(N.gcd(48, 18), 6);
  assert.equal(N.gcd(0, 5), 5);
  assert.equal(N.gcd(5, 0), 5);
  assert.equal(N.gcd(0, 0), 0);
  const trace = N.gcdTrace(48, 18);
  assert.equal(trace[trace.length - 1].a, 6);
  assert.equal(trace[trace.length - 1].steps, 3);
  for (let a = 0; a <= 40; a += 1) {
    for (let b = 0; b <= 40; b += 1) {
      assert.equal(N.gcd(a, b), bruteGcd(a, b));
      const e = N.extendedGcd(a, b);
      assert.equal(e.g, bruteGcd(a, b));
      assert.equal(a * e.x + b * e.y, e.g, 'Bezout ' + a + ',' + b);
    }
  }
  const eg = N.extendedGcd(240, 46);
  assert.deepEqual(eg, {g: 2, x: -9, y: 47});
  assert.equal(240 * eg.x + 46 * eg.y, 2);
  const frames = N.extendedGcdTrace(240, 46);
  const last = frames[frames.length - 1];
  assert.equal(last.oldR, 2);
  assert.equal(240 * last.oldS + 46 * last.oldT, 2);
});

test('exponentiation by squaring agrees with repeated multiplication', () => {
  assert.equal(N.modexp(3, 13, 7), 3);
  assert.equal(N.modexp(2, 10, 1000), 24);
  assert.equal(N.modexp(7, 0, 13), 1);
  assert.equal(N.modexp(7, 1, 13), 7);
  assert.equal(N.modexp(2, 20, 1), 0);
  for (let base = 0; base < 12; base += 1) {
    for (let e = 0; e < 20; e += 1) {
      for (const mod of [2, 3, 7, 97, 1000]) {
        let want = 1 % mod;
        for (let i = 0; i < e; i += 1) want = (want * base) % mod;
        assert.equal(N.modexp(base, e, mod), want, base + '^' + e + ' mod ' + mod);
      }
    }
  }
  const frames = N.modexpTrace(3, 13, 7);
  assert.equal(frames[frames.length - 1].result, 3);
  frames.forEach((f) => {
    assert.ok(f.exponent >= 0);
    assert.ok(f.result >= 0 && f.result < 7);
  });
});

test('the sieve agrees with trial division and marks every composite once', () => {
  assert.deepEqual(N.sieve(30), [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  assert.deepEqual(N.sieve(1), []);
  assert.deepEqual(N.sieve(2), [2]);
  const primes = N.sieve(200);
  const set = new Set(primes);
  for (let n = 2; n <= 200; n += 1) {
    let isPrime = n >= 2;
    for (let d = 2; d * d <= n; d += 1) if (n % d === 0) isPrime = false;
    assert.equal(set.has(n), isPrime, 'n=' + n);
  }
  const frames = N.sieveTrace(30);
  const last = frames[frames.length - 1];
  assert.deepEqual(last.primes, N.sieve(30));
  assert.equal(last.marked, 19);
  frames.forEach((f) => assert.equal(f.states.length, 31));
});

test('the Chinese remainder theorem reconstructs the residue', () => {
  assert.deepEqual(N.crt([2, 3, 2], [3, 5, 7]), {x: 23, M: 105});
  assert.deepEqual(N.crt([1, 2], [2, 4]), null);
  assert.deepEqual(N.crt([0], [5]), {x: 0, M: 5});
  for (let x = 0; x < 105; x += 1) {
    const r = [x % 3, x % 5, x % 7];
    assert.equal(N.crt(r, [3, 5, 7]).x, x);
  }
});

test('modular inverses exist exactly for coprime arguments', () => {
  assert.equal(N.modInverse(3, 11), 4);
  assert.equal(N.modInverse(10, 17), 12);
  assert.equal(N.modInverse(1, 7), 1);
  assert.equal(N.modInverse(6, 9), null);
  for (let a = 1; a < 20; a += 1) {
    for (let m = 1; m < 20; m += 1) {
      const inv = N.modInverse(a, m);
      if (bruteGcd(a, m) === 1) assert.equal((a * inv) % m, 1 % m, a + ' mod ' + m);
      else assert.equal(inv, null);
    }
  }
});
