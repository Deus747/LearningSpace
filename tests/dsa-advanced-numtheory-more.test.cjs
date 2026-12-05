const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-advanced-numbers.js');
require('../assets/js/lib/dsa-advanced-numtheory-more.js');
const T = Lab.dsa.numtheory;
const N = Lab.dsa.numbers;

function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) { const t = x % y; x = y; y = t; }
  return x;
}

function isPrime(n) {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return false;
  return true;
}

// Independent strong probable prime test, by repeated squaring without the library.
function strongPass(n, a) {
  let d = n - 1, s = 0;
  while (d % 2 === 0) { d /= 2; s += 1; }
  let x = 1, b = a % n, e = d;
  while (e > 0) {
    if (e % 2 === 1) x = (x * b) % n;
    b = (b * b) % n;
    e = Math.floor(e / 2);
  }
  if (x === 1 || x === n - 1) return true;
  for (let r = 1; r < s; r += 1) {
    x = (x * x) % n;
    if (x === n - 1) return true;
  }
  return false;
}

test('the square tiling has the rectangle area, ends at the gcd and never overlaps', () => {
  const t = T.tiling(34, 21);
  assert.equal(t.gcd, 1);
  assert.equal(t.steps, 7);
  assert.equal(t.squares.length, 8);
  assert.deepEqual(t.frames[0].squares, []);
  assert.equal(t.frames.length, t.steps + 1);
  for (let a = 1; a <= 40; a += 1) {
    for (let b = 1; b <= 40; b += 1) {
      const got = T.tiling(a, b);
      assert.equal(got.gcd, gcd(a, b), a + ',' + b);
      const ordered = N.gcdTrace(Math.max(a, b), Math.min(a, b));
      assert.equal(got.steps, ordered[ordered.length - 1].steps, 'steps ' + a + ',' + b);
      let area = 0;
      for (const s of got.squares) {
        assert.ok(s.x >= 0 && s.y >= 0, 'inside');
        assert.ok(s.x + s.size <= Math.max(a, b) + 1e-9, 'right edge');
        assert.ok(s.y + s.size <= Math.min(a, b) + 1e-9, 'top edge');
        area += s.size * s.size;
      }
      assert.equal(area, a * b, 'area ' + a + ',' + b);
      const last = got.frames[got.frames.length - 1];
      assert.deepEqual(last.squares, got.squares);
      assert.equal(last.action, 'done');
    }
  }
  assert.deepEqual(T.tiling(0, 5).frames, []);
});

test('Fibonacci pairs force the division count against the logarithmic bound', () => {
  const w = T.fibWorst(10);
  assert.equal(w.a, 89);
  assert.equal(w.b, 55);
  assert.equal(w.steps, 9);
  assert.ok(Math.abs(w.bound - 9.3278) < 1e-3);
  assert.deepEqual(w.quotients, [1, 1, 1, 1, 1, 1, 1, 1, 2]);
  const rows = T.fibSeries(30);
  assert.equal(rows.length, 27);
  rows.forEach((row) => {
    assert.ok(row.steps <= row.bound);
    assert.ok(row.ratio <= 1 && row.ratio > 0.85);
    const d = N.gcdTrace(row.a, row.b);
    assert.equal(d[d.length - 1].steps, row.steps);
  });
  // Every pair with a <= F(n+1) needs at most n-1 divisions; the Fibonacci pair attains it.
  for (let n = 4; n <= 12; n += 1) {
    const top = T.fibWorst(n);
    for (let a = 2; a <= top.a; a += 1) {
      for (let b = 1; b < a; b += 1) {
        const steps = N.gcdTrace(a, b);
        assert.ok(steps[steps.length - 1].steps <= top.steps, a + ',' + b);
      }
    }
  }
});

test('square-and-multiply frames satisfy the bit invariant and match pow', () => {
  for (let base = 0; base < 16; base += 1) {
    for (let e = 0; e <= 80; e += 1) {
      for (const mod of [2, 3, 7, 97, 1000]) {
        const got = T.modexpBits(base, e, mod);
        assert.equal(got.result, N.modexp(base, e, mod), base + '^' + e + ' mod ' + mod);
        const frames = got.frames;
        assert.equal(frames[0].bitIndex, -1);
        assert.equal(frames[0].result, 1 % mod);
        let squares = 0, multiplies = 0;
        frames.slice(1).forEach((f, idx) => {
          assert.equal(f.bitIndex, idx);
          const bit = (e >> idx) & 1;
          assert.equal(f.bit, String(bit) === '1' ? '1' : '0');
          assert.equal(f.result, N.modexp(base, e % Math.pow(2, idx + 1), mod), 'partial ' + base + '^' + e);
          assert.equal(f.base, N.modexp(base, Math.pow(2, idx + 1), mod), 'base ' + base + ',' + e);
          if (bit) multiplies += 1;
          squares += 1;
        });
        assert.equal(multiplies, got.multiplies);
        assert.equal(squares, got.squarings);
        assert.equal(got.bits, e.toString(2));
      }
    }
  }
  const f = T.modexpBits(3, 13, 7);
  assert.equal(f.result, 3);
  assert.deepEqual(f.frames.map((x) => x.bit).slice(1), ['1', '0', '1', '1']);
});

test('the multiplication table marks exactly the units and their inverses', () => {
  for (let m = 2; m <= 24; m += 1) {
    const table = T.mulTable(m);
    assert.deepEqual(table.units, table.rows.filter((r) => gcd(r.a, m) === 1).map((r) => r.a));
    table.rows.forEach((row) => {
      assert.equal(row.values.length, m);
      assert.equal(row.hasOne, row.isUnit, 'row ' + row.a + ' mod ' + m);
      if (row.isUnit) {
        assert.equal((row.a * row.inverse) % m, 1 % m);
        assert.ok(row.values.includes(1));
      } else {
        assert.equal(row.inverse, null);
        assert.ok(!row.values.includes(1));
      }
    });
  }
  const eight = T.mulTable(8);
  assert.deepEqual(eight.units, [1, 3, 5, 7]);
  assert.equal(eight.rows[1].inverse, null);
  assert.equal(eight.rows[1].values[3], 6);
});

test('CRT frames accumulate the construction and enumerate one solution', () => {
  const c = T.crtFrames([2, 3, 2], [3, 5, 7]);
  assert.equal(c.x, 23);
  assert.equal(c.M, 105);
  assert.deepEqual(c.matches, [23]);
  assert.equal(c.frames[0].running, 0);
  c.frames.forEach((f) => {
    if (f.i >= 0) {
      const expected = [2, 3, 2].slice(0, f.i + 1).reduce((sum, a, i) => {
        const Mi = 105 / [3, 5, 7][i];
        const inv = N.modInverse(Mi, [3, 5, 7][i]);
        return sum + a * Mi * inv;
      }, 0);
      assert.equal(f.running, expected);
      assert.equal(f.runningMod, ((expected % 105) + 105) % 105);
    }
  });
  for (let x = 0; x < 105; x += 1) {
    assert.deepEqual(T.crtFrames([x % 3, x % 5, x % 7], [3, 5, 7]).matches, [x]);
  }
  const bad = T.crtFrames([1, 2], [2, 4]);
  assert.ok(bad.error && /not coprime/.test(bad.error));
  assert.ok(T.crtFrames([1], [0]).error);
  assert.ok(T.crtFrames([], []).error);
  for (let a = 0; a < 4; a += 1) {
    for (let b = 0; b < 4; b += 1) {
      for (let cc = 0; cc < 4; cc += 1) {
        const got = T.crtFrames([a, b, cc], [2, 3, 5]);
        assert.equal(got.M, 30);
        assert.equal(got.matches.length, 1);
        const x = got.matches[0];
        assert.equal(x % 2, a % 2);
        assert.equal(x % 3, b % 3);
        assert.equal(x % 5, cc % 5);
      }
    }
  }
});

test('the Miller–Rabin table matches an independent strong test', () => {
  const bases = Array.from({length: 36}, (_, k) => k + 2);
  let compositesWithNoWitness = 0;
  for (let n = 5; n < 500; n += 2) {
    const table = T.mrWitnessTable(n, bases);
    if (n > 40) assert.equal(table.rows.length, bases.length);
    table.rows.forEach((row) => {
      assert.equal(row.pass, strongPass(n, row.base), 'n=' + n + ' a=' + row.base);
      assert.equal(row.seq[0], N.modexp(row.base, table.d, n));
      assert.equal(row.seq.length, table.s);
    });
    if (isPrime(n)) {
      assert.equal(table.witnesses, 0, 'prime ' + n);
    } else if (table.witnesses === 0) {
      compositesWithNoWitness += 1;
    }
    assert.equal(table.liars + table.witnesses, table.rows.length);
  }
  assert.equal(compositesWithNoWitness, 0, 'bases 2..37 reject every odd composite below 500');
  const n91 = T.mrWitnessTable(91, bases);
  assert.equal(n91.liars, 7);
  assert.deepEqual(n91.rows.filter((r) => r.pass).map((r) => r.base), [9, 10, 12, 16, 17, 22, 29]);
  const liar = n91.rows.find((r) => r.base === 9);
  assert.ok(liar.pass);
  assert.ok(liar.seq[0] === 1 || liar.seq.includes(90));
  const witness = n91.rows.find((r) => r.base === 2);
  assert.ok(witness.witness);
  assert.ok(witness.seq[0] !== 1 && !witness.seq.includes(90));
  assert.deepEqual(T.mrWitnessTable(4, bases).rows, []);
});
