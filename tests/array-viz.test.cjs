'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// The library only needs core.js for DOM helpers; pure helpers work without it.
try {
  require('../assets/js/lib/core.js');
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err;
}
const Lab = require('../assets/js/lib/array-viz.js');

test('memoryAddresses: decimal addresses use base + i * stride', function () {
  assert.deepEqual(
    Lab.memoryAddresses(4, 1000, 8, 'decimal'),
    ['1000', '1008', '1016', '1024']
  );
  assert.deepEqual(
    Lab.memoryAddresses(3, 0, 4),
    ['0', '4', '8'],
    'decimal is the default format'
  );
});

test('memoryAddresses: hex addresses are uppercase 0x strings', function () {
  assert.deepEqual(
    Lab.memoryAddresses(4, 1000, 8, 'hex'),
    ['0x3E8', '0x3F0', '0x3F8', '0x400']
  );
});

test('memoryAddresses: empty and invalid lengths return an empty array', function () {
  assert.deepEqual(Lab.memoryAddresses(0, 1000, 8), []);
  assert.deepEqual(Lab.memoryAddresses(-3, 1000, 8), []);
});

test('arrayLayout: one row uses cell and gap spacing', function () {
  const layout = Lab.arrayLayout(5, {cell: 50, gap: 10});
  assert.equal(layout.n, 5);
  assert.equal(layout.perRow, 5);
  assert.equal(layout.rows, 1);
  assert.equal(layout.positions.length, 5);
  assert.deepEqual(
    layout.positions.map(function (p) { return p.x; }),
    [0, 60, 120, 180, 240]
  );
  assert.deepEqual(
    layout.positions.map(function (p) { return p.y; }),
    [0, 0, 0, 0, 0]
  );
  assert.equal(layout.width, 5 * 50 + 4 * 10);
  assert.equal(layout.height, 50);
});

test('arrayLayout: wrapping starts a second row at rowGap', function () {
  const layout = Lab.arrayLayout(20, {
    cell: 50,
    gap: 5,
    wrap: true,
    maxPerRow: 16,
    rowGap: 80
  });
  assert.equal(layout.perRow, 16);
  assert.equal(layout.rows, 2);
  assert.equal(layout.positions[15].col, 15);
  assert.equal(layout.positions[15].row, 0);
  assert.equal(layout.positions[16].col, 0);
  assert.equal(layout.positions[16].row, 1);
  assert.equal(layout.positions[16].y, 80);
  assert.equal(layout.width, 16 * 50 + 15 * 5);
  assert.equal(layout.height, 80 + 50);

  const seen = new Set(layout.positions.map(function (p) { return p.x + ',' + p.y; }));
  assert.equal(seen.size, 20, 'no two cells share a position');
});

test('arrayLayout: empty arrays produce zero-size layouts', function () {
  const layout = Lab.arrayLayout(0);
  assert.deepEqual(layout.positions, []);
  assert.equal(layout.perRow, 0);
  assert.equal(layout.rows, 0);
  assert.equal(layout.width, 0);
  assert.equal(layout.height, 0);
});

test('mergePointers: same cell and side merge labels in input order', function () {
  const merged = Lab.mergePointers([
    {index: 3, label: 'M', side: 'top'},
    {index: 3, label: 'L', side: 'top', role: 'active'},
    {index: 3, label: 'H', side: 'bottom', role: 'candidate'},
    {index: 0, label: 'start'}
  ]);
  assert.equal(merged.length, 3);

  const top = merged.find(function (p) { return p.index === 3 && p.side === 'top'; });
  assert.ok(top);
  assert.equal(top.label, 'M,L');
  assert.deepEqual(top.labels, ['M', 'L']);
  assert.equal(top.role, 'active');
});

test('mergePointers: different sides stay separate and default roles are neutral', function () {
  const merged = Lab.mergePointers([
    {index: 1, label: 'A', side: 'top'},
    {index: 1, label: 'B', side: 'bottom'}
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(
    merged.map(function (p) { return p.side + ':' + p.label + ':' + p.role; }),
    ['top:A:default', 'bottom:B:default']
  );
});

test('mergePointers: malformed entries are ignored', function () {
  const merged = Lab.mergePointers([
    null,
    {label: 'missing index'},
    {index: -1, label: 'negative'},
    {index: 1.5, label: 'fractional'},
    {index: 2, label: 'ok'}
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].index, 2);
  assert.equal(merged[0].label, 'ok');
});

test('isDimmed: two numbers are an inclusive range', function () {
  assert.equal(Lab.isDimmed([2, 5], 1), false);
  assert.equal(Lab.isDimmed([2, 5], 2), true);
  assert.equal(Lab.isDimmed([2, 5], 5), true);
  assert.equal(Lab.isDimmed([2, 5], 6), false);
});

test('isDimmed: longer arrays are index lists', function () {
  assert.equal(Lab.isDimmed([0, 2, 4], 1), false);
  assert.equal(Lab.isDimmed([0, 2, 4], 2), true);
  assert.equal(Lab.isDimmed([], 0), false);
  assert.equal(Lab.isDimmed({lo: 1, hi: 3}, 3), true);
  assert.equal(Lab.isDimmed(undefined, 0), false);
});

test('clampViewWidth: never upscales past the natural width', function () {
  assert.equal(Lab.clampViewWidth(350, 560), 350);
  assert.equal(Lab.clampViewWidth(900, 560), 560);
  assert.equal(Lab.clampViewWidth(0, 560), 560, 'unknown container falls back to natural');
  assert.equal(Lab.clampViewWidth(200, 560), 280, 'never below the readable minimum');
  assert.equal(Lab.clampViewWidth(900, 200), 200, 'small drawings stay at natural size');
  assert.equal(Lab.clampViewWidth(0, 0), 280);
});

test('arrayFit: shrink one row when the cells can stay readable', function () {
  const fit = Lab.arrayFit(5, {
    cell: 54,
    gap: 10,
    targetWidth: 288,
    minCell: 36,
    minGap: 4,
    wrap: false
  });
  assert.equal(fit.rows, 1);
  assert.equal(fit.perRow, 5);
  assert.equal(fit.shrunk, true);
  assert.ok(fit.cell >= 36);
  assert.ok(fit.width <= 288.001);
});

test('arrayFit: wrap into rows when one row cannot stay readable', function () {
  const fit = Lab.arrayFit(8, {
    cell: 54,
    gap: 10,
    targetWidth: 288,
    minCell: 36,
    minGap: 4,
    wrap: false
  });
  assert.equal(fit.rows, 2);
  assert.equal(fit.perRow, 4);
  assert.equal(fit.wrapped, true);
  assert.equal(fit.cell, 54);
  assert.equal(fit.width, 246);
});

test('arrayFit: medium widths keep eight cells on one shrunken row', function () {
  const fit = Lab.arrayFit(8, {
    cell: 54,
    gap: 10,
    targetWidth: 358,
    minCell: 36,
    minGap: 4,
    wrap: false
  });
  assert.equal(fit.rows, 1);
  assert.equal(fit.shrunk, true);
  assert.ok(fit.cell >= 36 && fit.cell < 54);
  assert.ok(fit.width <= 358.001);
});

test('arrayFit: wrap honour maxPerRow and empty input is zero-sized', function () {
  const fit = Lab.arrayFit(20, {
    cell: 54,
    gap: 10,
    targetWidth: 288,
    minCell: 36,
    minGap: 4,
    wrap: true,
    maxPerRow: 16
  });
  assert.equal(fit.perRow, 4);
  assert.equal(fit.rows, 5);
  assert.equal(fit.width, 246);

  const empty = Lab.arrayFit(0, {cell: 54, gap: 10, targetWidth: 288});
  assert.equal(empty.rows, 0);
  assert.equal(empty.perRow, 0);
  assert.equal(empty.width, 0);
});

test('stackPointerTags: overlapping adjacent tags stack into separate lanes', function () {
  const stacked = Lab.stackPointerTags([
    {x: 0, width: 40, row: 0, side: 'top'},
    {x: 32, width: 40, row: 0, side: 'top'},
    {x: 100, width: 40, row: 0, side: 'top'},
    {x: 0, width: 40, row: 1, side: 'bottom'}
  ], {gap: 2});
  assert.deepEqual(stacked.lanes, [0, 1, 0, 0]);
  assert.equal(stacked.maxTop, 1);
  assert.equal(stacked.maxBottom, 0);
  assert.equal(stacked.topCount, 2);
  assert.equal(stacked.bottomCount, 1);
});
