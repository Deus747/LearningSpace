const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-analysis-recurrences.js');
const R = Lab.dsa.recurrences;

test('substitution steps check the closed form at four sizes', () => {
  const frames = R.substitutionFrames();
  assert.equal(frames.length, 4);
  assert.equal(frames[3].n, 8);
  assert.equal(frames[3].value, 32);
  assert.equal(frames[3].equation, 'T(8) = 2T(4) + 8 = 2·12 + 8 = 32 = 8·3 + 8');
  assert.deepEqual(frames.map((f) => f.n), [1, 2, 4, 8]);
  assert.deepEqual(frames.map((f) => f.value), [1, 4, 12, 32]);
});

test('merge-sort levels cost n at every level of the tree', () => {
  const levels = R.mergeLevels(8);
  assert.equal(levels.depth, 3);
  assert.deepEqual(levels.levels.map((level) => level.cost), [8, 8, 8, 8]);
  assert.equal(levels.total, 32);
  assert.equal(levels.caseNumber, 2);
});

test('level costs identify the three master regions', () => {
  const leaves = R.levelCosts(4, 2, 1, 8);
  assert.equal(leaves.caseNumber, 1);
  assert.deepEqual(leaves.levels.map((level) => level.cost), [8, 16, 32, 64]);
  const root = R.levelCosts(2, 2, 2, 8);
  assert.equal(root.caseNumber, 3);
  assert.deepEqual(root.levels.map((level) => level.cost), [64, 32, 16, 8]);
});

test('master plane marker agrees with the case number', () => {
  const karatsuba = R.masterPlane(3, 2, 1);
  assert.equal(karatsuba.caseNumber, 1);
  assert.ok(karatsuba.p > 1.5 && karatsuba.p < 1.6);
  const merge = R.masterPlane(2, 2, 1);
  assert.equal(merge.caseNumber, 2);
  assert.equal(merge.relation, 'levels balance');
  const strassen = R.masterPlane(7, 2, 2);
  assert.equal(strassen.caseNumber, 1);
  assert.equal(strassen.relation, 'leaves dominate');
  assert.ok(strassen.growthRatio > 1);
  const root = R.masterPlane(2, 2, 3);
  assert.equal(root.caseNumber, 3);
  assert.ok(root.growthRatio < 1);
});

test('case comparison gives one decreasing, one flat and one increasing level sequence', () => {
  const rows = R.caseComparison(8);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].costs, [8, 16, 32, 64]);
  assert.deepEqual(rows[1].costs, [8, 8, 8, 8]);
  assert.deepEqual(rows[2].costs, [64, 32, 16, 8]);
  assert.deepEqual(rows.map((row) => row.caseNumber), [1, 2, 3]);
  assert.equal(rows[0].total, 120);
  assert.equal(rows[1].total, 32);
  assert.equal(rows[2].total, 120);
  assert.equal(rows[0].largestOverSmallest, 8);
  assert.equal(rows[1].largestOverSmallest, 1);
  assert.ok(rows[0].ratio > 1 && rows[2].ratio < 1);
});

test('Strassen level costs grow geometrically toward the leaves', () => {
  const at8 = R.levelCosts(7, 2, 2, 8);
  assert.deepEqual(at8.levels.map((level) => level.cost), [64, 112, 196, 343]);
  assert.equal(at8.total, 715);
  assert.equal(at8.caseNumber, 1);
  const at16 = R.levelCosts(7, 2, 2, 16);
  assert.deepEqual(at16.levels.map((level) => level.cost), [256, 448, 784, 1372, 2401]);
  assert.equal(at16.total, 5261);
  assert.ok(Math.abs(at16.largestOverSmallest - 9.37890625) < 1e-12);
});

test('Karatsuba saves multiplications from depth one onward', () => {
  const counts = R.karatsubaCounts(4);
  assert.equal(counts.rows.length, 5);
  assert.deepEqual(counts.rows.map((row) => row.schoolbook), [1, 4, 16, 64, 256]);
  assert.deepEqual(counts.rows.map((row) => row.karatsuba), [1, 3, 9, 27, 81]);
  assert.equal(counts.ratio, 256 / 81);
  const deep = R.karatsubaCounts(6);
  assert.equal(deep.final.schoolbook, 4096);
  assert.equal(deep.final.karatsuba, 729);
});
