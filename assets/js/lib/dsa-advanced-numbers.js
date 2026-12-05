/*!
 * LearningSpace DSA number theory — `Lab.dsa.numbers`.
 *
 * UMD-lite, DOM-free. Euclid and extended Euclid with a coefficient trace,
 * modular exponentiation by squaring, a sieve trace, the Chinese remainder
 * theorem for pairwise-coprime moduli, and modular inverses.
 *
 * Arithmetic uses JavaScript numbers, so `modexp` requires mod <= 2^26 to keep
 * every intermediate product below 2^53. The Python page uses exact integers.
 *
 *   gcd(a, b) -> number
 *   gcdTrace(a, b) -> frames {a, b, q, r, steps, action, message}
 *   extendedGcd(a, b) -> {g, x, y}       a*x + b*y = g
 *   extendedGcdTrace(a, b) -> frames {a, b, x, y, oldR, r, oldS, s, oldT, t, q, action, message}
 *   modexp(base, exponent, mod) -> number
 *   modexpTrace(base, exponent, mod) -> frames {base, exponent, result, action, message}
 *   sieve(n) -> number[]
 *   sieveTrace(n) -> frames {p, states, primes, action, message}
 *   crt(residues, moduli) -> {x, M} | null
 *   modInverse(a, m) -> number | null
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function gcd(a, b) {
    let x = Math.abs(Math.floor(a)), y = Math.abs(Math.floor(b));
    while (y) { const t = x % y; x = y; y = t; }
    return x;
  }

  function gcdTrace(a, b) {
    let x = Math.abs(Math.floor(a)), y = Math.abs(Math.floor(b));
    const frames = [];
    let steps = 0;
    frames.push({a: x, b: y, q: null, r: null, steps: 0, action: 'start',
      message: 'Compute gcd(' + x + ', ' + y + ') by repeated division with remainder.'});
    while (y !== 0) {
      const q = Math.floor(x / y);
      const r = x % y;
      steps += 1;
      frames.push({a: x, b: y, q: q, r: r, steps: steps, action: 'divide',
        message: x + ' = ' + q + ' * ' + y + ' + ' + r + '; replace (' + x + ', ' + y + ') by (' + y + ', ' + r + ').'});
      x = y; y = r;
    }
    frames.push({a: x, b: 0, q: null, r: null, steps: steps, action: 'done',
      message: 'gcd = ' + x + ' after ' + steps + ' division' + (steps === 1 ? '' : 's') + '.'});
    return frames;
  }

  function extendedGcd(a, b) {
    let oldR = Math.abs(Math.floor(a)), r = Math.abs(Math.floor(b));
    let oldS = 1, s = 0, oldT = 0, t = 1;
    while (r !== 0) {
      const q = Math.floor(oldR / r);
      const nr = oldR - q * r;
      const ns = oldS - q * s;
      const nt = oldT - q * t;
      oldR = r; r = nr;
      oldS = s; s = ns;
      oldT = t; t = nt;
    }
    const signA = a < 0 ? -1 : 1;
    const signB = b < 0 ? -1 : 1;
    return {g: oldR, x: oldS * signA, y: oldT * signB};
  }

  function extendedGcdTrace(a, b) {
    let oldR = Math.abs(Math.floor(a)), r = Math.abs(Math.floor(b));
    let oldS = 1, s = 0, oldT = 0, t = 1;
    const frames = [];
    frames.push({
      a: a, b: b, oldR: oldR, r: r, oldS: oldS, s: s, oldT: oldT, t: t, q: null,
      action: 'start',
      message: 'Invariant oldR = a*oldS + b*oldT and r = a*s + b*t; start with (oldR, r) = (' + oldR + ', ' + r + ').'
    });
    while (r !== 0) {
      const q = Math.floor(oldR / r);
      const nr = oldR - q * r, ns = oldS - q * s, nt = oldT - q * t;
      oldR = r; r = nr; oldS = s; s = ns; oldT = t; t = nt;
      frames.push({
        a: a, b: b, oldR: oldR, r: r, oldS: oldS, s: s, oldT: oldT, t: t, q: q,
        action: 'reduce',
        message: 'q = ' + q + ': ' + oldR + ' = a*' + oldS + ' + b*' + oldT + '; remainder ' + r + ' = a*' + s + ' + b*' + t + '.'
      });
    }
    frames.push({
      a: a, b: b, oldR: oldR, r: r, oldS: oldS, s: s, oldT: oldT, t: t, q: null,
      action: 'done',
      message: 'g = ' + oldR + ' = ' + a + '*(' + oldS + ') + ' + b + '*(' + oldT + ').'
    });
    return frames;
  }

  function modexp(base, exponent, mod) {
    let b = ((Math.floor(base) % mod) + mod) % mod;
    let e = Math.floor(exponent);
    let result = 1 % mod;
    if (e < 0) throw new RangeError('negative exponent');
    while (e > 0) {
      if (e & 1) result = (result * b) % mod;
      b = (b * b) % mod;
      e = Math.floor(e / 2);
    }
    return result;
  }

  function modexpTrace(base, exponent, mod) {
    if (mod > 67108864) throw new RangeError('mod must be <= 2^26 in this simulation');
    let b = ((Math.floor(base) % mod) + mod) % mod;
    let e = Math.floor(exponent);
    let result = 1 % mod;
    const frames = [];
    frames.push({base: b, exponent: e, result: result, action: 'start',
      message: 'Invariant result * base^exponent = ' + ((Math.floor(base) % mod) + mod) % mod + '^' + Math.floor(exponent) + ' mod ' + mod + '.'});
    while (e > 0) {
      if (e & 1) {
        result = (result * b) % mod;
        frames.push({base: b, exponent: e, result: result, action: 'multiply',
          message: 'Exponent is odd: multiply result by base, giving ' + result + '; halve the exponent.'});
      } else {
        frames.push({base: b, exponent: e, result: result, action: 'halve',
          message: 'Exponent is even: result unchanged; square the base and halve the exponent.'});
      }
      b = (b * b) % mod;
      e = Math.floor(e / 2);
    }
    frames.push({base: b, exponent: 0, result: result, action: 'done',
      message: 'Result ' + result + '.'});
    return frames;
  }

  function sieve(n) {
    const limit = Math.max(0, Math.floor(n));
    const composite = new Array(limit + 1).fill(false);
    const primes = [];
    for (let p = 2; p <= limit; p += 1) {
      if (!composite[p]) {
        primes.push(p);
        for (let multiple = p * p; multiple <= limit; multiple += p) composite[multiple] = true;
      }
    }
    return primes;
  }

  function sieveTrace(n) {
    const limit = Math.max(0, Math.floor(n));
    const composite = new Array(limit + 1).fill(false);
    const frames = [];
    const primes = [];
    let marked = 0;
    function states(confirmedThrough) {
      const out = [];
      for (let i = 0; i <= limit; i += 1) {
        if (i < 2) out.push('unit');
        else if (composite[i]) out.push('composite');
        else if (i <= confirmedThrough) out.push('prime');
        else out.push('unmarked');
      }
      return out;
    }
    frames.push({p: null, states: states(-1), primes: [], marked: 0, action: 'start',
      message: 'Sieve up to ' + limit + '; 0 and 1 are neither prime nor composite.'});
    for (let p = 2; p <= limit; p += 1) {
      if (!composite[p]) {
        const count = Math.max(0, Math.floor(limit / p) - p + 1);
        for (let multiple = p * p; multiple <= limit; multiple += p) {
          if (!composite[multiple]) { composite[multiple] = true; marked += 1; }
        }
        primes.push(p);
        frames.push({p: p, states: states(p), primes: primes.slice(), marked: marked, action: 'mark',
          message: count > 0
            ? 'Prime ' + p + ': mark ' + count + ' multiple' + (count === 1 ? '' : 's') + ' from ' + (p * p) + ' to ' +
              (Math.floor(limit / p) * p) + '; ' + marked + ' composites marked so far.'
            : 'Prime ' + p + ': ' + (p * p) + ' exceeds ' + limit + ', so it marks no multiple; ' + marked + ' composites marked so far.'});
      }
    }
    frames.push({p: null, states: states(limit), primes: primes.slice(), marked: marked, action: 'done',
      message: 'Primes up to ' + limit + ': ' + JSON.stringify(primes) + ' (' + primes.length + ' of them).'});
    return frames;
  }

  function crt(residues, moduli) {
    if (residues.length !== moduli.length || residues.length === 0) return null;
    let M = 1;
    for (const m of moduli) M *= m;
    let x = 0;
    for (let i = 0; i < residues.length; i += 1) {
      const mi = M / moduli[i];
      const inv = modInverse(mi, moduli[i]);
      if (inv === null) return null;
      x += residues[i] * mi * inv;
    }
    return {x: ((x % M) + M) % M, M: M};
  }

  function modInverse(a, m) {
    const r = extendedGcd(((Math.floor(a) % m) + m) % m, m);
    if (r.g !== 1) return null;
    return ((r.x % m) + m) % m;
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.numbers = {gcd, gcdTrace, extendedGcd, extendedGcdTrace, modexp, modexpTrace, sieve, sieveTrace, crt, modInverse};
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
