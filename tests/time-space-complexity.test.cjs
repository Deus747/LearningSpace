const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/time-space-complexity.js');
const {growthValue, growthRows, formatOps, formatRatio} = Lab.lessons.complexity;

function row(rows, kind) {
  return rows.find(item => item.kind === kind);
}

test('the five growth functions use exact integer operation counts', () => {
  assert.equal(growthValue('log', 1), 0);
  assert.equal(growthValue('log', 8), 3);
  assert.equal(growthValue('log', 16), 4);
  assert.equal(growthValue('log', 32), 5);
  assert.equal(growthValue('log', 64), 6);

  assert.equal(growthValue('linear', 1), 1);
  assert.equal(growthValue('linear', 64), 64);

  assert.equal(growthValue('linearithmic', 1), 0);
  assert.equal(growthValue('linearithmic', 8), 24);
  assert.equal(growthValue('linearithmic', 16), 64);
  assert.equal(growthValue('linearithmic', 32), 160);
  assert.equal(growthValue('linearithmic', 64), 384);

  assert.equal(growthValue('quadratic', 8), 64);
  assert.equal(growthValue('quadratic', 16), 256);
  assert.equal(growthValue('quadratic', 32), 1024);

  assert.equal(growthValue('exponential', 8), 256);
  assert.equal(growthValue('exponential', 16), 65536);
  assert.equal(growthValue('exponential', 32), 4294967296);
});

test('doubling ratios match the growth class', () => {
  const rows = growthRows(16);
  assert.equal(rows.length, 5);

  assert.equal(row(rows, 'log').ratio, 1.25);
  assert.equal(row(rows, 'linear').ratio, 2);
  assert.equal(row(rows, 'linearithmic').ratio, 2.5);
  assert.equal(row(rows, 'quadratic').ratio, 4);
  assert.equal(row(rows, 'exponential').ratio, 65536);

  assert.equal(row(rows, 'log').effect, 'adds one level');
  assert.equal(row(rows, 'linear').effect, 'doubles');
  assert.equal(row(rows, 'linearithmic').effect, 'more than doubles');
  assert.equal(row(rows, 'quadratic').effect, 'quadruples');
  assert.equal(row(rows, 'exponential').effect, 'squares the work');
});

test('a ratio is undefined when the count is zero, never NaN', () => {
  const rows = growthRows(1);
  assert.equal(row(rows, 'log').ratio, null);
  assert.equal(row(rows, 'linearithmic').ratio, null);
  assert.ok(rows.every(item => item.ratio === null || Number.isFinite(item.ratio)));
});

test('bar widths are log-scaled, bounded and maximal for the fastest growth', () => {
  const rows = growthRows(16);
  const exponential = row(rows, 'exponential');
  assert.equal(exponential.width, 100);
  assert.ok(rows.every(item => item.width >= 2 && item.width <= 100));
  assert.ok(row(rows, 'quadratic').width < exponential.width);
  assert.ok(row(rows, 'linear').width < row(rows, 'quadratic').width);
});

test('operation counts are monotone in n for every class', () => {
  for (const kind of ['log', 'linear', 'linearithmic', 'quadratic', 'exponential']) {
    for (let n = 1; n < 64; n += 1) {
      assert.ok(growthValue(kind, n + 1) >= growthValue(kind, n));
    }
  }
});

test('large counts are formatted compactly', () => {
  assert.equal(formatOps(0), '0');
  assert.equal(formatOps(999), '999');
  assert.equal(formatOps(1000), '1,000');
  assert.equal(formatOps(65536), '65,536');
  assert.equal(formatOps(4294967296), '4.29 × 10^9');
  assert.equal(formatOps(null), '–');
  assert.equal(formatOps(Infinity), '–');
});

test('ratios are compact, including the exponential blow-up', () => {
  assert.equal(formatRatio(null), '–');
  assert.equal(formatRatio(1.25), '1.25');
  assert.equal(formatRatio(2), '2.00');
  assert.equal(formatRatio(2.5), '2.50');
  assert.equal(formatRatio(65536), '65,536');
  assert.equal(formatRatio(18446744073709551616), '1.84 × 10^19');
});

test('invalid inputs fail loudly', () => {
  assert.throws(() => growthValue('cubic', 8), TypeError);
  assert.throws(() => growthValue('linear', 0), RangeError);
  assert.throws(() => growthValue('linear', -3), RangeError);
});
