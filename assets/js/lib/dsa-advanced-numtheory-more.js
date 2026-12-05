/*!
 * LearningSpace DSA number theory figure models — `Lab.dsa.numtheory`.
 *
 * UMD-lite, DOM-free. Pure models behind the number-theory figures that the
 * page's steppers and tables render: Euclid as a rectangle tiled by squares,
 * the Fibonacci worst case, square-and-multiply with the exponent bits, the
 * multiplication table modulo m, CRT reconstruction frames and the
 * Miller–Rabin witness table.
 *
 * Requires `dsa-advanced-numbers` (`Lab.dsa.numbers`) for modular exponentiation
 * and inverses; load that library first. All arithmetic is exact in the ranges
 * the page uses (n <= 4096, moduli m <= 128).
 *
 *   tiling(a, b) -> {a, b, gcd, steps, squares, frames}
 *       frame = {x, y, w, h, squares, step, quotient, action, message}
 *   fibWorst(n) -> {n, a, b, steps, bound, quotients, divisions}
 *   fibSeries(maxN) -> [{n, a, b, steps, bound, ratio}]
 *   modexpBits(base, exponent, mod) -> {bits, frames, result, multiplies, squarings}
 *       frame = {bits, bitIndex, bit, result, base, baseBefore, multiplied, action, message}
 *   mulTable(m) -> {m, rows, units}
 *       row = {a, values, isUnit, inverse, hasOne}
 *   crtFrames(residues, moduli) -> {x, M, frames, matches} | {error}
 *       frame = {i, residue, modulus, Mi, inverse, term, running, runningMod, message}
 *   mrWitnessTable(n, bases) -> {n, d, s, rows, liars, witnesses}
 *       row = {base, seq, pass, witness}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function numbers() {
    if (!Lab.dsa || !Lab.dsa.numbers) throw new Error('Lab.dsa.numbers is required (load dsa-advanced-numbers.js first)');
    return Lab.dsa.numbers;
  }

  function gcd(a, b) {
    let x = Math.abs(Math.floor(a)), y = Math.abs(Math.floor(b));
    while (y) { const t = x % y; x = y; y = t; }
    return x;
  }

  function tiling(a, b) {
    const A = Math.floor(a), B = Math.floor(b);
    if (!(A > 0) || !(B > 0)) {
      return {a: A, b: B, gcd: 0, steps: 0, squares: [], frames: []};
    }
    let w = Math.max(A, B), h = Math.min(A, B);
    let x = 0, y = 0, step = 0;
    const squares = [];
    const frames = [];
    frames.push({
      x: x, y: y, w: w, h: h, squares: [], step: 0, quotient: null, action: 'start',
      message: 'Tile the ' + w + ' x ' + h + ' rectangle: each step places q squares of the shorter side, leaving a smaller rectangle.'
    });
    while (h > 0) {
      let q, side, placed = [];
      if (w >= h) {
        q = Math.floor(w / h);
        side = h;
        for (let k = 0; k < q; k += 1) placed.push({x: x + k * h, y: y, size: h});
        x += q * h;
        w -= q * h;
      } else {
        q = Math.floor(h / w);
        side = w;
        for (let k = 0; k < q; k += 1) placed.push({x: x, y: y + k * w, size: w});
        y += q * w;
        h -= q * w;
      }
      step += 1;
      placed.forEach(function (s) { s.step = step; squares.push(s); });
      const done = (w === 0 || h === 0);
      frames.push({
        x: x, y: y, w: w, h: h, squares: squares.slice(), step: step, quotient: q, action: done ? 'done' : 'place',
        message: q + ' square' + (q === 1 ? '' : 's') + ' of side ' + side + ' placed; ' +
          (done ? 'the tiling is complete with gcd = ' + side + '.'
            : w + ' x ' + h + ' remains, so the next squares have side ' + Math.min(w, h) + '.')
      });
      if (done) break;
    }
    const g = squares.length ? squares[squares.length - 1].size : 0;
    return {a: Math.max(A, B), b: Math.min(A, B), gcd: g, steps: step, squares: squares, frames: frames};
  }

  function fibWorst(n) {
    const size = Math.max(2, Math.floor(n));
    const fib = [0, 1];
    for (let i = 2; i <= size + 1; i += 1) fib.push(fib[i - 1] + fib[i - 2]);
    const a = fib[size + 1], b = fib[size];
    const divisions = [];
    let x = a, y = b;
    while (y) {
      const q = Math.floor(x / y), r = x % y;
      divisions.push({a: x, b: y, q: q, r: r});
      x = y; y = r;
    }
    const bound = Math.log(a) / Math.log((1 + Math.sqrt(5)) / 2);
    return {n: size, a: a, b: b, steps: divisions.length, bound: bound,
      quotients: divisions.map(function (d) { return d.q; }), divisions: divisions};
  }

  function fibSeries(maxN) {
    const rows = [];
    for (let n = 4; n <= Math.max(4, Math.floor(maxN)); n += 1) {
      const w = fibWorst(n);
      rows.push({n: n, a: w.a, b: w.b, steps: w.steps, bound: w.bound, ratio: w.steps / w.bound});
    }
    return rows;
  }

  function modexpBits(base, exponent, mod) {
    const N = numbers();
    const b0 = ((Math.floor(base) % mod) + mod) % mod;
    const e = Math.floor(exponent);
    if (e < 0) throw new RangeError('negative exponent');
    const bits = e === 0 ? '0' : e.toString(2);
    const lsb = e === 0 ? [] : bits.split('').reverse();
    let result = 1 % mod, b = b0;
    let multiplies = 0, squarings = 0;
    const frames = [];
    frames.push({
      bits: bits, bitIndex: -1, bit: null, result: result, base: b, baseBefore: b,
      multiplied: false, action: 'start', exponent: e, mod: mod,
      message: e === 0 ? 'Exponent 0: the loop runs no iterations and the result is 1.' : 'Write the exponent ' + e + ' as ' + bits + ' in binary; start with result 1 and base ' + b + '.'
    });
    for (let i = 0; i < lsb.length; i += 1) {
      const bit = lsb[i];
      const resultBefore = result, baseBefore = b;
      let multiplied = false;
      if (bit === '1') { result = (result * b) % mod; multiplies += 1; multiplied = true; }
      b = (b * b) % mod;
      squarings += 1;
      frames.push({
        bits: bits, bitIndex: i, bit: bit, result: result, base: b, baseBefore: baseBefore,
        resultBefore: resultBefore, multiplied: multiplied, action: multiplied ? 'multiply' : 'square',
        exponent: e, mod: mod,
        message: 'Bit ' + i + ' (from the least significant) is ' + bit + ': ' +
          (multiplied ? 'multiply result by base (' + resultBefore + ' x ' + baseBefore + ' = ' + result + '), then ' : 'keep result ' + result + ', then ') +
          'square the base to ' + b + '.'
      });
    }
    return {bits: bits, frames: frames, result: result, multiplies: multiplies, squarings: squarings};
  }

  function mulTable(m) {
    const size = Math.max(2, Math.floor(m));
    const rows = [];
    const units = [];
    for (let a = 1; a < size; a += 1) {
      const values = [];
      let hasOne = false;
      for (let x = 0; x < size; x += 1) {
        const v = (a * x) % size;
        values.push(v);
        if (v === 1) hasOne = true;
      }
      const isUnit = gcd(a, size) === 1;
      const inverse = isUnit ? numbers().modInverse(a, size) : null;
      if (isUnit) units.push(a);
      rows.push({a: a, values: values, isUnit: isUnit, inverse: inverse, hasOne: hasOne});
    }
    return {m: size, rows: rows, units: units};
  }

  function crtFrames(residues, moduli) {
    const N = numbers();
    if (!Array.isArray(residues) || !Array.isArray(moduli) || residues.length === 0 || residues.length !== moduli.length) {
      return {error: 'residues and moduli must be non-empty lists of equal length'};
    }
    for (const m of moduli) {
      if (!(m > 0) || Math.floor(m) !== m) return {error: 'every modulus must be a positive integer'};
    }
    for (let i = 0; i < moduli.length; i += 1) {
      for (let j = i + 1; j < moduli.length; j += 1) {
        if (gcd(moduli[i], moduli[j]) !== 1) return {error: 'moduli ' + moduli[i] + ' and ' + moduli[j] + ' are not coprime'};
      }
    }
    let M = 1;
    for (const m of moduli) M *= m;
    let running = 0;
    const frames = [{
      i: -1, residue: null, modulus: null, Mi: null, inverse: null, term: 0, running: 0, runningMod: 0,
      message: 'M = ' + moduli.join(' x ') + ' = ' + M + '; add one term per congruence.'
    }];
    for (let i = 0; i < residues.length; i += 1) {
      const m = moduli[i];
      const Mi = M / m;
      const inverse = N.modInverse(Mi, m);
      if (inverse === null) return {error: 'no inverse of ' + Mi + ' modulo ' + m};
      const term = residues[i] * Mi * inverse;
      running += term;
      frames.push({
        i: i, residue: residues[i], modulus: m, Mi: Mi, inverse: inverse, term: term,
        running: running, runningMod: ((running % M) + M) % M,
        message: 'Term ' + (i + 1) + ': ' + residues[i] + ' x ' + Mi + ' x ' + inverse + ' = ' + term +
          '; running total ' + running + ' = ' + (((running % M) + M) % M) + ' mod ' + M + '.'
      });
    }
    const x = ((running % M) + M) % M;
    frames[frames.length - 1].action = 'done';
    frames[frames.length - 1].message = 'x = ' + running + ' = ' + x + ' mod ' + M + '; every other term vanishes modulo its own modulus.';
    const matches = [];
    for (let v = 0; v < M; v += 1) {
      let ok = true;
      for (let i = 0; i < residues.length; i += 1) {
        if (v % moduli[i] !== ((residues[i] % moduli[i]) + moduli[i]) % moduli[i]) { ok = false; break; }
      }
      if (ok) matches.push(v);
    }
    return {x: x, M: M, frames: frames, matches: matches};
  }

  function strongSeq(n, a) {
    const N = numbers();
    let d = n - 1, s = 0;
    while (d % 2 === 0) { d /= 2; s += 1; }
    let x = N.modexp(a, d, n);
    const seq = [x];
    for (let r = 1; r < s; r += 1) { x = (x * x) % n; seq.push(x); }
    return {d: d, s: s, seq: seq};
  }

  function mrWitnessTable(n, bases) {
    const size = Math.floor(n);
    if (size < 5 || size % 2 === 0) return {n: size, d: 0, s: 0, rows: [], liars: 0, witnesses: 0};
    let d = size - 1, s = 0;
    while (d % 2 === 0) { d /= 2; s += 1; }
    const rows = [];
    let liars = 0, witnesses = 0;
    for (const raw of bases || []) {
      const a = Math.floor(raw) % size;
      if (a <= 1 || a >= size - 1) continue;
      const got = strongSeq(size, a);
      const pass = got.seq[0] === 1 || got.seq.indexOf(size - 1) >= 0;
      if (pass) liars += 1; else witnesses += 1;
      rows.push({base: a, seq: got.seq, pass: pass, witness: !pass});
    }
    return {n: size, d: d, s: s, rows: rows, liars: liars, witnesses: witnesses};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.numtheory = {tiling, fibWorst, fibSeries, modexpBits, mulTable, crtFrames, mrWitnessTable, strongSeq};
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
