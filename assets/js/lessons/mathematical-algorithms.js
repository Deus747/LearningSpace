/*!
 * Lesson logic — DSA 27: mathematical and number-theoretic algorithms.
 *
 * Pure API (Node-safe, no DOM):
 *   gcd(a, b) -> non-negative greatest common divisor; gcd(0, 0) = 0
 *   lcm(a, b) -> non-negative least common multiple; 0 if either input is 0
 *   extendedGcd(a, b) -> {g, x, y} with a*x + b*y = g
 *   modInverse(a, m) -> number in [0, m) with a*inv ≡ 1 (mod m), or null
 *       Requires m > 1; the inverse exists iff gcd(a, m) = 1.
 *   powMod(base, exp, mod) -> base^exp mod mod
 *       Exact via BigInt internally; exp >= 0, mod >= 1.
 *   isPrime(n) -> boolean (trial division up to sqrt(n))
 *   sievePrimes(n) -> ascending primes <= n (sieve of Eratosthenes)
 *   primeFactors(n) -> [[p, e], ...] for n >= 1, ascending p
 *   divisors(n) -> ascending positive divisors of n >= 1
 *   totient(n) -> Euler phi(n) for n >= 1
 *   nCk(n, k) -> binomial coefficient as a Number
 *       Throws RangeError when the exact value exceeds Number.MAX_SAFE_INTEGER.
 *   catalan(n) -> Catalan number C_n as a Number, same overflow rule.
 *   sieveFrames(n) -> frame[]
 *       One frame per prime whose multiples are crossed out, plus skip and
 *       terminal frames. frame = {p, marks, composites, primes, phase, message};
 *       phase is 'start' | 'mark' | 'skip' | 'done'. Arrays are snapshots.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #mathematical-algorithms-lab: a limit slider, MatrixView, readouts,
 *   legend and a Stepper over the sieve.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  function assertInteger(value, name) {
    if (!Number.isSafeInteger(value)) throw new TypeError(name + ' must be a safe integer');
  }

  function assertLimit(value, name) {
    assertInteger(value, name);
    if (value < 0) throw new RangeError(name + ' must be non-negative');
  }

  function gcd(a, b) {
    assertInteger(a, 'a');
    assertInteger(b, 'b');
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const remainder = x % y;
      x = y;
      y = remainder;
    }
    return x;
  }

  function lcm(a, b) {
    assertInteger(a, 'a');
    assertInteger(b, 'b');
    const g = gcd(a, b);
    if (g === 0) return 0;
    const result = Math.abs(a / g) * Math.abs(b);
    if (!Number.isSafeInteger(result)) throw new RangeError('lcm exceeds Number.MAX_SAFE_INTEGER');
    return result;
  }

  function extendedGcd(a, b) {
    assertInteger(a, 'a');
    assertInteger(b, 'b');
    const signA = a < 0 ? -1 : 1;
    const signB = b < 0 ? -1 : 1;
    let oldR = Math.abs(a);
    let r = Math.abs(b);
    let oldS = 1;
    let s = 0;
    let oldT = 0;
    let t = 1;
    while (r !== 0) {
      const q = Math.floor(oldR / r);
      const nextR = oldR - q * r;
      oldR = r;
      r = nextR;
      const nextS = oldS - q * s;
      oldS = s;
      s = nextS;
      const nextT = oldT - q * t;
      oldT = t;
      t = nextT;
    }
    return {g: oldR, x: oldS * signA, y: oldT * signB};
  }

  function modInverse(a, m) {
    assertInteger(a, 'a');
    assertInteger(m, 'm');
    if (m <= 1) throw new RangeError('m must be greater than 1');
    const value = ((a % m) + m) % m;
    if (value === 0) return null;
    const result = extendedGcd(value, m);
    if (result.g !== 1) return null;
    return ((result.x % m) + m) % m;
  }

  function powMod(base, exp, mod) {
    assertInteger(base, 'base');
    assertInteger(exp, 'exp');
    assertInteger(mod, 'mod');
    if (exp < 0) throw new RangeError('exp must be non-negative');
    if (mod < 1) throw new RangeError('mod must be at least 1');
    if (mod === 1) return 0;

    const m = BigInt(mod);
    let b = BigInt(base) % m;
    if (b < 0n) b += m;
    let e = BigInt(exp);
    let result = 1n;
    while (e > 0n) {
      if ((e & 1n) === 1n) result = (result * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(result);
  }

  function isPrime(n) {
    assertInteger(n, 'n');
    if (n < 2) return false;
    if (n === 2) return true;
    if (n % 2 === 0) return false;
    for (let p = 3; p <= Math.floor(n / p); p += 2) {
      if (n % p === 0) return false;
    }
    return true;
  }

  function sievePrimes(n) {
    assertLimit(n, 'n');
    const composite = new Array(n + 1).fill(false);
    for (let p = 2; p <= Math.floor(n / p); p += 1) {
      if (composite[p]) continue;
      for (let multiple = p * p; multiple <= n; multiple += p) composite[multiple] = true;
    }
    const primes = [];
    for (let value = 2; value <= n; value += 1) {
      if (!composite[value]) primes.push(value);
    }
    return primes;
  }

  function primeFactors(n) {
    assertInteger(n, 'n');
    if (n < 1) throw new RangeError('n must be at least 1');
    const factors = [];
    let remaining = n;
    for (let p = 2; p <= Math.floor(remaining / p); p += 1) {
      if (remaining % p !== 0) continue;
      let exponent = 0;
      while (remaining % p === 0) {
        remaining /= p;
        exponent += 1;
      }
      factors.push([p, exponent]);
    }
    if (remaining > 1) factors.push([remaining, 1]);
    return factors;
  }

  function divisors(n) {
    assertInteger(n, 'n');
    if (n < 1) throw new RangeError('n must be at least 1');
    const small = [];
    const large = [];
    for (let d = 1; d <= Math.floor(n / d); d += 1) {
      if (n % d !== 0) continue;
      small.push(d);
      if (d !== n / d) large.push(n / d);
    }
    large.reverse();
    return small.concat(large);
  }

  function totient(n) {
    assertInteger(n, 'n');
    if (n < 1) throw new RangeError('n must be at least 1');
    let result = n;
    for (const pair of primeFactors(n)) {
      result -= result / pair[0];
    }
    return result;
  }

  function nCk(n, k) {
    assertInteger(n, 'n');
    assertInteger(k, 'k');
    if (n < 0) throw new RangeError('n must be non-negative');
    if (k < 0 || k > n) return 0;
    const chosen = Math.min(k, n - k);
    let result = 1n;
    for (let i = 1; i <= chosen; i += 1) {
      result = (result * BigInt(n - chosen + i)) / BigInt(i);
    }
    if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new RangeError('binomial coefficient exceeds Number.MAX_SAFE_INTEGER; use BigInt');
    }
    return Number(result);
  }

  function catalan(n) {
    assertInteger(n, 'n');
    if (n < 0) throw new RangeError('n must be non-negative');
    let result = 1n;
    for (let i = 0; i < n; i += 1) {
      result = (result * BigInt(2 * (2 * i + 1))) / BigInt(i + 2);
    }
    if (result > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new RangeError('Catalan number exceeds Number.MAX_SAFE_INTEGER; use BigInt');
    }
    return Number(result);
  }

  function preview(values, max) {
    if (values.length === 0) return 'none';
    if (values.length <= max) return values.join(', ');
    return values.slice(0, max).join(', ') + ', …, ' + values[values.length - 1];
  }

  function sieveFrames(n) {
    assertLimit(n, 'n');
    const composite = new Array(n + 1).fill(false);
    const primes = [];
    const frames = [];

    frames.push({
      p: null,
      marks: [],
      composites: composite.slice(),
      primes: [],
      phase: 'start',
      message: 'Every integer from 2 to ' + n + ' starts as a candidate. Begin with p = 2.'
    });

    const limit = Math.floor(Math.sqrt(n));
    for (let p = 2; p <= limit; p += 1) {
      if (composite[p]) {
        frames.push({
          p: p,
          marks: [],
          composites: composite.slice(),
          primes: primes.slice(),
          phase: 'skip',
          message: 'p = ' + p + ' is already crossed out, so it is composite; skip it.'
        });
        continue;
      }
      primes.push(p);
      const marks = [];
      for (let multiple = p * p; multiple <= n; multiple += p) {
        composite[multiple] = true;
        marks.push(multiple);
      }
      frames.push({
        p: p,
        marks: marks,
        composites: composite.slice(),
        primes: primes.slice(),
        phase: 'mark',
        message: 'p = ' + p + ' is prime. Cross out multiples from p² = ' + (p * p) + ': ' +
          preview(marks, 6) + ' (' + marks.length + ' values).'
      });
    }

    for (let value = 2; value <= n; value += 1) {
      if (!composite[value] && primes.indexOf(value) === -1) primes.push(value);
    }

    frames.push({
      p: null,
      marks: [],
      composites: composite.slice(),
      primes: primes.slice(),
      phase: 'done',
      message: 'Sieve complete: ' + primes.length + ' primes ≤ ' + n + ': ' + preview(primes, 8) + '.'
    });
    return frames;
  }

  /* ------------------------------------------------------------------ DOM */

  function mountMathematicalAlgorithms(root) {
    const slider = root.querySelector('#d27-n');
    const output = root.querySelector('#d27-n-value');
    const gridHost = root.querySelector('#d27-grid');
    const readoutHost = root.querySelector('#d27-readouts');
    const stepsHost = root.querySelector('#d27-steps');
    const legendHost = root.querySelector('#d27-legend');
    const statusEl = root.querySelector('#d27-status');
    const resetButton = root.querySelector('#d27-reset');
    if (!slider || !gridHost || !readoutHost || !stepsHost || !legendHost) return;

    const grid = new Lab.MatrixView(gridHost, {cellWidth: 48, cellHeight: 34});
    const readouts = {};
    [['n', 'limit N'], ['p', 'current p'], ['marks', 'marked this step'], ['primes', 'primes found']].forEach(function (pair) {
      const readout = Lab.readout({label: pair[1], value: '–'});
      readoutHost.append(readout.root);
      readouts[pair[0]] = readout;
    });

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current prime p', glyph: '◐'},
      {role: 'candidate', label: 'crossed out in this step', glyph: '×'},
      {role: 'inactive', label: 'already composite', glyph: '–'},
      {role: 'success', label: 'confirmed prime', glyph: '✓'},
      {role: 'default', label: 'not examined yet', glyph: '·'}
    ]));

    let currentN = 50;

    function paint(frame) {
      if (!frame) return;
      const columns = 10;
      const cells = [];
      const roles = {};
      let row = 0;
      let col = 0;
      for (let value = 2; value <= currentN; value += 1) {
        if (!cells[row]) cells[row] = [];
        cells[row][col] = value;
        let role = 'default';
        if (frame.phase === 'mark' && value === frame.p) role = 'active';
        else if (frame.marks.indexOf(value) !== -1) role = 'candidate';
        else if (frame.composites[value]) role = 'inactive';
        else if (frame.primes.indexOf(value) !== -1) role = 'success';
        roles[row + ',' + col] = role;
        col += 1;
        if (col === columns) {
          col = 0;
          row += 1;
        }
      }
      const last = cells.length === 0 ? null : cells[cells.length - 1];
      if (last) {
        while (last.length < columns) last.push(null);
      }

      let crossed = 0;
      for (let value = 2; value <= currentN; value += 1) {
        if (frame.composites[value]) crossed += 1;
      }

      grid.update({
        cells: cells,
        roles: roles,
        placeholder: '–',
        caption: 'Numbers 2–' + currentN + ' after the current sieve step. ' +
          crossed + ' are crossed out; ' + frame.primes.length + ' primes identified so far.'
      });

      readouts.n.set(String(currentN));
      readouts.p.set(frame.p === null ? '–' : String(frame.p));
      readouts.marks.set(String(frame.marks.length));
      readouts.primes.set(String(frame.primes.length));
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: sieveFrames(currentN),
      render: paint,
      explain: function () { return ''; }
    });

    function rebuild() {
      currentN = Number(slider.value);
      if (output) output.textContent = String(currentN);
      stepper.setFrames(sieveFrames(currentN));
    }

    slider.addEventListener('input', rebuild);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        slider.value = '50';
        rebuild();
      });
    }
    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('mathematical-algorithms-lab', mountMathematicalAlgorithms);
  } else if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountMathematicalAlgorithms(document.getElementById('mathematical-algorithms-lab')); });
  } else if (typeof document !== 'undefined') {
    mountMathematicalAlgorithms(document.getElementById('mathematical-algorithms-lab'));
  }

  Lab.lessons.mathematicalAlgorithms = {
    gcd: gcd,
    lcm: lcm,
    extendedGcd: extendedGcd,
    modInverse: modInverse,
    powMod: powMod,
    isPrime: isPrime,
    sievePrimes: sievePrimes,
    primeFactors: primeFactors,
    divisors: divisors,
    totient: totient,
    nCk: nCk,
    catalan: catalan,
    sieveFrames: sieveFrames
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
