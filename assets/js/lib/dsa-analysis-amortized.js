/*!
 * LearningSpace DSA analysis — amortised-cost models (`Lab.dsa.amortized`).
 *
 * UMD-lite and DOM-free. Every function returns complete frames so that a
 * diagram only draws and wires; no display state is kept here.
 *
 *   popcount(x)
 *   arrayFrames(m, shrinkFactor)   appends to a doubling array, cost = writes + copies
 *   counterFrames(m)               binary-counter increments, cost = bit flips
 *   potentialFrames(kind, m)       Φ before/after and actual + ΔΦ per operation
 *   ledger(kind, m)                aggregate, accounting and potential books
 *   counterSeries(m)               cumulative flips against the 2m line
 *   thrashTrace(policy, pairs)     append/pop thrash under half- or quarter-full shrink
 *   arrayExactTotal(m)             m + 2^ceil(log2 m) - 1 reference writes
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  function popcount(value) {
    let x = Math.max(0, Math.trunc(Number(value)));
    let count = 0;
    while (x > 0) { count += x & 1; x >>= 1; }
    return count;
  }

  function requireCount(value, name, max) {
    if (!Number.isInteger(value) || value < 0 || value > max) {
      throw new Error(name + ' must be an integer in 0..' + max);
    }
  }

  function arrayFrames(m, shrinkFactor) {
    requireCount(m, 'm', 64);
    const factor = shrinkFactor === undefined ? 0 : Number(shrinkFactor);
    if (factor !== 0 && !(factor > 0 && factor < 1)) throw new Error('shrinkFactor must be 0 or in (0,1)');
    let capacity = 0;
    let size = 0;
    let total = 0;
    const frames = [{
      step: 0, size: 0, capacity: 0, copies: 0, cost: 0, total: 0,
      potential: 0, amortized: 0, delta: 0,
      message: 'Empty array: size 0, capacity 0, potential Φ = 2·size − capacity = 0.'
    }];
    for (let k = 1; k <= m; k += 1) {
      let copies = 0;
      const oldCapacity = capacity;
      const beforePhi = 2 * size - capacity;
      if (size === capacity) {
        capacity = capacity === 0 ? 1 : capacity * 2;
        copies = size;
      }
      const actual = 1 + copies;
      size += 1;
      const afterPhi = 2 * size - capacity;
      total += actual;
      frames.push({
        step: k, size: size, capacity: capacity, copies: copies, cost: actual, total: total,
        potential: afterPhi, amortized: actual + afterPhi - beforePhi, delta: afterPhi - beforePhi,
        message: 'Append ' + k + ': ' + (copies ? 'grow to capacity ' + capacity + ', copying ' + copies + '; ' : 'no resize; ') +
          'actual cost ' + actual + ', Φ = ' + afterPhi + ', amortised ' + (actual + afterPhi - beforePhi) + '.'
      });
    }
    return {m: m, frames: frames, total: total, finalPotential: 2 * size - capacity, copies: m ? frames[frames.length - 1].total - m : 0};
  }

  function counterFrames(m) {
    requireCount(m, 'm', 128);
    const width = Math.max(1, Math.floor(Math.log2(Math.max(1, m))) + 2);
    const bits = new Array(width).fill(0);
    let cumulative = 0;
    const frames = [{
      step: 0, bits: bits.slice(), flipped: 0, cumulative: 0, total: 0,
      potential: 0, amortized: 0, delta: 0,
      message: 'Counter 0: all bits zero, potential Φ = 0.'
    }];
    for (let k = 1; k <= m; k += 1) {
      const before = bits.slice();
      let t = 0;
      while (t < width && bits[t] === 1) { bits[t] = 0; t += 1; }
      bits[t] = 1;
      const flipped = t + 1;
      const beforePhi = before.reduce(function (sum, bit) { return sum + bit; }, 0);
      const afterPhi = bits.reduce(function (sum, bit) { return sum + bit; }, 0);
      cumulative += flipped;
      frames.push({
        step: k, bits: bits.slice(), flipped: flipped, cumulative: cumulative, total: cumulative,
        potential: afterPhi, amortized: flipped + afterPhi - beforePhi, delta: afterPhi - beforePhi,
        message: 'Increment ' + k + ': ' + flipped + ' bit(s) flip; Φ = ' + afterPhi + ', amortised ' + (flipped + afterPhi - beforePhi) + '.'
      });
    }
    return {m: m, frames: frames, total: cumulative, finalPotential: bits.reduce(function (sum, bit) { return sum + bit; }, 0)};
  }

  function modelFor(kind, m) {
    if (kind === 'array') return arrayFrames(m);
    if (kind === 'counter') return counterFrames(m);
    throw new Error('unknown model "' + kind + '"');
  }

  function potentialFrames(kind, m) {
    const trace = modelFor(kind, m);
    return {
      kind: kind, m: m, frames: trace.frames, total: trace.total,
      finalPotential: trace.finalPotential,
      sumAmortized: trace.frames.reduce(function (sum, frame) { return sum + frame.amortized; }, 0)
    };
  }

  function ledger(kind, m) {
    const trace = modelFor(kind, m);
    const actual = trace.total;
    const charge = kind === 'array' ? 3 * m : 2 * m;
    const credit = charge - actual;
    const amortisedSum = trace.frames.reduce(function (sum, frame) { return sum + frame.amortized; }, 0);
    const finalPotential = trace.finalPotential;
    if (credit < -1e-9) throw new Error('credit balance went negative');
    if (Math.abs(amortisedSum - finalPotential - actual) > 1e-9) throw new Error('potential books do not telescope');
    const rows = [
      {
        method: 'Aggregate', formula: 'Σ actual costs',
        running: actual, adjustment: 0, derived: actual,
        note: 'Sum the writes and copies directly.'
      },
      {
        method: 'Accounting', formula: 'Σ charges ' + (kind === 'array' ? '3m' : '2m') + ' = ' + charge,
        running: charge, adjustment: -credit, derived: charge - credit,
        note: 'Return the unspent credit balance ' + credit + ' at the end.'
      },
      {
        method: 'Potential', formula: 'Σ amortised = ' + amortisedSum,
        running: amortisedSum, adjustment: -finalPotential, derived: amortisedSum - finalPotential,
        note: 'Subtract the final potential Φ = ' + finalPotential + '.'
      }
    ];
    rows.forEach(function (row) {
      if (Math.abs(row.derived - actual) > 1e-9) throw new Error('ledger rows disagree at m = ' + m);
    });
    return {
      kind: kind, m: m, actual: actual, charge: charge, credit: credit,
      amortisedSum: amortisedSum, finalPotential: finalPotential,
      bound: kind === 'array' ? 3 * m : 2 * m, rows: rows,
      frames: trace.frames
    };
  }

  function counterSeries(m) {
    const trace = counterFrames(m);
    const points = trace.frames.map(function (frame) {
      return {step: frame.step, flips: frame.flipped, cumulative: frame.cumulative, bound: 2 * frame.step, potential: frame.potential};
    });
    let maxFlips = 0;
    points.forEach(function (point) { maxFlips = Math.max(maxFlips, point.flips); });
    return {m: m, points: points, total: trace.total, bound: 2 * m, maxFlips: maxFlips, finalPotential: trace.finalPotential};
  }

  /* Grow to capacity 8, pop to the half-full boundary, then alternate append/pop.
   * Under half-full shrinking every pair copies the whole live array again. */
  function thrashOps(pairs) {
    requireCount(pairs, 'pairs', 20);
    const ops = [];
    for (let k = 0; k < 8; k += 1) ops.push({kind: 'append'});
    for (let k = 0; k < 4; k += 1) ops.push({kind: 'pop'});
    for (let k = 0; k < pairs; k += 1) {
      ops.push({kind: 'append'});
      ops.push({kind: 'pop'});
    }
    return ops;
  }

  function thrashTrace(policy, pairs) {
    if (policy !== 'half' && policy !== 'quarter') throw new Error('policy must be "half" or "quarter"');
    requireCount(pairs, 'pairs', 20);
    const factor = policy === 'half' ? 0.5 : 0.25;
    let capacity = 0;
    let size = 0;
    let total = 0;
    let maxAmortized = 0;
    const violations = [];
    const frames = [];
    thrashOps(pairs).forEach(function (op, index) {
      let copies = 0;
      let oldCapacity = capacity;
      const beforePhi = 2 * size - capacity;
      let actual = 0;
      if (op.kind === 'append') {
        if (size === capacity) {
          capacity = capacity === 0 ? 1 : capacity * 2;
          copies = size;
        }
        actual = 1 + copies;
        size += 1;
      } else {
        if (size === 0) throw new Error('pop from an empty array');
        size -= 1;
        if (capacity > 1 && size <= capacity * factor) {
          oldCapacity = capacity;
          capacity = Math.max(1, Math.floor(capacity / 2));
          copies = size;
          actual = copies;
        }
      }
      const afterPhi = 2 * size - capacity;
      if (afterPhi < 0) throw new Error('potential went negative');
      const amortized = actual + afterPhi - beforePhi;
      maxAmortized = Math.max(maxAmortized, amortized);
      if (amortized > 3 + 1e-9) violations.push(index + 1);
      total += actual;
      frames.push({
        step: index + 1, kind: op.kind, size: size, capacity: capacity, oldCapacity: oldCapacity,
        copies: copies, cost: actual, total: total,
        potential: afterPhi, delta: afterPhi - beforePhi, amortized: amortized,
        message: (op.kind === 'append' ? 'Append' : 'Pop') + ' ' + (index + 1) + ': cost ' + actual +
          (copies ? ', copying ' + copies + ' elements' : '') + '; Φ = ' + afterPhi + '; amortised ' + amortized + '.'
      });
    });
    const bound = 3 * frames.length;
    return {
      policy: policy, pairs: pairs, ops: frames.length, frames: frames, total: total,
      bound: bound, withinBound: total <= bound && violations.length === 0,
      maxAmortized: maxAmortized, violations: violations, finalPotential: 2 * size - capacity,
      copies: frames.reduce(function (sum, frame) { return sum + frame.copies; }, 0)
    };
  }

  function arrayExactTotal(m) {
    requireCount(m, 'm', 1024);
    if (m === 0) return 0;
    return m + Math.pow(2, Math.ceil(Math.log2(m))) - 1;
  }

  Lab.dsa.amortized = {
    popcount: popcount,
    arrayFrames: arrayFrames,
    counterFrames: counterFrames,
    potentialFrames: potentialFrames,
    ledger: ledger,
    counterSeries: counterSeries,
    thrashTrace: thrashTrace,
    arrayExactTotal: arrayExactTotal
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
