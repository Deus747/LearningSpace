const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-paradigms.js');
const P = Lab.dsa.paradigms;

function lcg(seed) {
  let x = seed >>> 0;
  return function () {
    x = (1664525 * x + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function subsetsBrute(items) {
  const out = [];
  for (let mask = 0; mask < (1 << items.length); mask += 1) {
    const row = [];
    for (let i = 0; i < items.length; i += 1) if (mask & (1 << i)) row.push(items[i]);
    out.push(row);
  }
  return out;
}

test('subsets and permutations enumerate every case exactly once', () => {
  assert.deepEqual(P.subsets([1, 2, 3]), subsetsBrute([1, 2, 3]));
  assert.equal(P.subsets([1, 2, 3, 4]).length, 16);
  const perms = P.permutations([1, 2, 3]);
  assert.equal(perms.length, 6);
  assert.deepEqual(new Set(perms.map((x) => x.join(''))), new Set(['123', '132', '213', '231', '312', '321']));
});

test('N-Queens counts match the known sequence', () => {
  const expected = [1, 0, 0, 2, 10, 4, 40, 92];
  for (let n = 1; n <= 8; n += 1) assert.equal(P.nQueens(n).count, expected[n - 1], `n=${n}`);
  const four = P.nQueens(4);
  assert.equal(four.solutions.length, 2);
  for (const board of four.solutions) {
    for (let r = 0; r < 4; r += 1) {
      for (let s = r + 1; s < 4; s += 1) {
        assert.notEqual(board[r], board[s]);
        assert.notEqual(Math.abs(board[r] - board[s]), s - r);
      }
    }
  }
});

test('N-Queens tree frames end with the searched solution count', () => {
  const frames = P.nQueensFrames(4);
  assert.ok(frames.length > 10);
  assert.equal(frames[frames.length - 1].solutions, 2);
  for (const frame of frames) {
    assert.ok(frame.nodes.length > 0);
    for (const node of frame.nodes) assert.ok(node.parent === null || typeof node.parent === 'string');
  }
});

test('subset sum counts only exact hits and counts its search nodes', () => {
  const out = P.subsetSum([3, 34, 4, 12, 5, 2], 9);
  assert.equal(out.count, 2);
  assert.deepEqual(out.solutions.sort(), [[3, 4, 2], [4, 5]]);
  assert.ok(out.nodes > out.count);
  assert.equal(P.subsetSum([1, 2], 10).count, 0);
});

test('merge sort sorts and its trace ends sorted', () => {
  const a = [5, 2, 9, 1, 5, 6, 3];
  const out = P.mergeSort(a);
  assert.deepEqual(out.sorted, a.slice().sort((x, y) => x - y));
  const frames = P.mergeSortTrace(a);
  assert.deepEqual(frames[frames.length - 1].array, out.sorted);
  assert.equal(frames[frames.length - 1].comparisons, out.comparisons);
  const tree = P.mergeTree(8);
  assert.equal(tree.levels.length, 4);
  assert.equal(tree.levels[0].cost, 8);
  assert.ok(tree.nodes.length === 15);
});

test('maximum subarray: divide and conquer equals Kadane and brute force', () => {
  const rnd = lcg(11);
  for (let trial = 0; trial < 40; trial += 1) {
    const a = Array.from({ length: 2 + Math.floor(rnd() * 8) }, () => Math.floor(rnd() * 21) - 10);
    const dc = P.maxSubarrayDC(a);
    const ka = P.maxSubarrayKadane(a);
    let brute = -Infinity;
    for (let i = 0; i < a.length; i += 1) {
      let sum = 0;
      for (let j = i; j < a.length; j += 1) { sum += a[j]; brute = Math.max(brute, sum); }
    }
    assert.equal(dc.value, brute);
    assert.equal(ka.value, brute);
  }
});

test('fast power and Karatsuba agree with ordinary arithmetic', () => {
  assert.equal(P.power(3, 13).value, 1594323);
  assert.equal(P.power(2, 0).value, 1);
  assert.equal(P.power(2, 10).multiplications, 5);
  assert.equal(P.karatsuba(12, 34).value, 408);
  assert.equal(P.karatsuba(12, 34).multiplications, 3);
  assert.equal(P.karatsuba(1234, 5678).value, 1234 * 5678);
  const rnd = lcg(5);
  for (let trial = 0; trial < 30; trial += 1) {
    const x = 1 + Math.floor(rnd() * 9999);
    const y = 1 + Math.floor(rnd() * 9999);
    assert.equal(P.karatsuba(x, y).value, x * y);
  }
  const levels = P.karatsubaLevels(8);
  assert.equal(levels[levels.length - 1].multiplications, 27);
});

test('interval scheduling agrees with exhaustive search', () => {
  const intervals = [[1, 4, 'a'], [3, 5, 'b'], [0, 6, 'c'], [5, 7, 'd'], [3, 9, 'e'], [5, 9, 'f'], [6, 10, 'g'], [8, 11, 'h'], [8, 12, 'i'], [2, 14, 'j'], [12, 16, 'k']];
  const out = P.intervalSchedule(intervals);
  assert.equal(out.count, 4);
  assert.deepEqual(out.chosen.map((x) => x.label), ['a', 'd', 'h', 'k']);
  assert.equal(P.intervalBrute(intervals), 4);
  const frames = P.intervalFrames(intervals);
  assert.equal(frames[frames.length - 1].count, 4);
});

test('fractional knapsack takes the best ratio first', () => {
  const items = [[60, 10, 'A'], [100, 20, 'B'], [120, 30, 'C']];
  const out = P.fractionalKnapsack(items, 50);
  assert.equal(out.value, 240);
  assert.deepEqual(out.fractions.map((f) => [f.label, f.fraction]), [['A', 1], ['B', 1], ['C', 2 / 3]]);
});

test('Huffman codes are prefix-free and attain the subset-DP optimum', () => {
  const freqs = [{label: 'a', weight: 45}, {label: 'b', weight: 13}, {label: 'c', weight: 12}, {label: 'd', weight: 16}, {label: 'e', weight: 9}, {label: 'f', weight: 5}];
  const out = P.huffman(freqs);
  for (const x of Object.keys(out.codes)) {
    for (const y of Object.keys(out.codes)) {
      if (x !== y) assert.ok(!out.codes[y].startsWith(out.codes[x]), `${x} is a prefix of ${y}`);
    }
  }
  assert.equal(out.cost, P.huffmanOptimal(freqs));
  const rnd = lcg(21);
  for (let trial = 0; trial < 15; trial += 1) {
    const n = 2 + Math.floor(rnd() * 5);
    const fs = Array.from({ length: n }, (_, i) => ({ label: 's' + i, weight: 1 + Math.floor(rnd() * 20) }));
    assert.equal(P.huffman(fs).cost, P.huffmanOptimal(fs), `trial ${trial}`);
  }
  const frames = P.huffmanFrames(freqs);
  assert.equal(frames[frames.length - 1].merges, 5);
});

test('greedy coin change fails where the DP succeeds', () => {
  assert.deepEqual(P.coinGreedy([1, 3, 4], 6), [4, 1, 1]);
  assert.equal(P.coinChangeDP([1, 3, 4], 6).count, 2);
  assert.deepEqual(P.coinChangeDP([1, 3, 4], 6).coins, [3, 3]);
  assert.equal(P.coinGreedy([1, 5, 6, 9], 11).length, 3);
  assert.equal(P.coinChangeDP([1, 5, 6, 9], 11).count, 2);
});

test('fibonacci memoisation counts calls and table agrees', () => {
  const memo = P.fibMemo(10);
  assert.equal(memo.value, 55);
  assert.ok(memo.hits >= 1);
  assert.equal(P.fibTable(10).values[10], 55);
  assert.equal(P.fibTable(10).additions, 9);
  const tree = P.fibCallTree(5);
  assert.equal(tree.value, 5);
  assert.ok(tree.hits >= 1);
});

test('0/1 knapsack table and reconstruction agree with brute force', () => {
  const items = [[1, 1], [3, 4], [4, 5], [5, 7]];
  const out = P.knapsack01(items, 7);
  assert.equal(out.value, 9);
  let brute = 0;
  for (let mask = 0; mask < (1 << items.length); mask += 1) {
    let w = 0;
    let v = 0;
    for (let i = 0; i < items.length; i += 1) if (mask & (1 << i)) { w += items[i][0]; v += items[i][1]; }
    if (w <= 7) brute = Math.max(brute, v);
  }
  assert.equal(out.value, brute);
  const frames = P.knapsackFrames(items, 7);
  assert.equal(frames[frames.length - 1].cells[items.length][7], brute);
});

test('LCS, edit distance and LIS match their definitions', () => {
  const a = 'ABCBDAB';
  const b = 'BDCABA';
  const l = P.lcs(a, b);
  assert.equal(l.length, 4);
  let pos = 0;
  for (const ch of l.sequence) { pos = b.indexOf(ch, pos); assert.ok(pos >= 0); pos += 1; }
  assert.equal(P.editDistance('kitten', 'sitting').distance, 3);
  assert.equal(P.editDistance('', 'abc').distance, 3);
  assert.equal(P.lis([10, 9, 2, 5, 3, 7, 101, 18]).length, 4);
  assert.equal(P.lis([3, 1, 2]).length, 2);
  const lf = P.lcsFrames(a, b);
  assert.equal(lf[lf.length - 1].cells[a.length][b.length], 4);
  const ef = P.editFrames('kitten', 'sitting');
  assert.equal(ef[ef.length - 1].cells[6][7], 3);
});

test('Held-Karp matches brute force on random five-city instances', () => {
  const rnd = lcg(31);
  for (let trial = 0; trial < 8; trial += 1) {
    const n = 5;
    const w = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) if (i !== j) w[i][j] = 1 + Math.floor(rnd() * 20);
    const dp = P.tspBitmask(w);
    const brute = P.tspBrute(w);
    assert.equal(dp.cost, brute.cost, `trial ${trial}`);
    const frames = P.tspFrames(w);
    assert.ok(frames[frames.length - 1].status.includes(String(dp.cost)));
  }
});

test('matrix chain matches exhaustive parenthesisation', () => {
  const dims = [10, 30, 5, 60];
  const out = P.matrixChain(dims);
  assert.equal(out.cost[0][3 - 1], 4500);
  assert.equal(out.order, '((A1A2)A3)');
  assert.equal(P.matrixChainBrute(dims), 4500);
  for (const d of [[5, 10, 3, 12, 5], [2, 3, 4, 5], [10, 20, 30]]) {
    assert.equal(P.matrixChain(d).cost[0][d.length - 2], P.matrixChainBrute(d));
  }
  const frames = P.matrixChainFrames(dims);
  assert.equal(frames[frames.length - 1].cells[0][2], 4500);
});

test('tree independent set matches exhaustive vertex subsets', () => {
  const parent = [-1, 0, 0, 1, 1, 2, 2];
  const weights = [3, 2, 1, 10, 1, 4, 2];
  const out = P.treeIndependentSet(parent, weights);
  assert.equal(out.value, P.treeISBrute(parent, weights));
  const chosen = new Set(out.chosen);
  for (let i = 0; i < parent.length; i += 1) {
    if (chosen.has(i)) {
      assert.ok(!(parent[i] !== -1 && chosen.has(parent[i])));
    }
  }
  let sum = 0;
  for (const i of chosen) sum += weights[i];
  assert.equal(sum, out.value);
});

test('monotone-queue DP matches the O(nk) recurrence', () => {
  const rnd = lcg(41);
  for (let trial = 0; trial < 10; trial += 1) {
    const n = 2 + Math.floor(rnd() * 12);
    const k = 1 + Math.floor(rnd() * 4);
    const cost = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 9));
    const out = P.monotoneJumps(cost, k);
    const ref = new Array(n).fill(Infinity);
    ref[0] = cost[0];
    for (let i = 1; i < n; i += 1) {
      for (let j = Math.max(0, i - k); j < i; j += 1) ref[i] = Math.min(ref[i], ref[j] + cost[i]);
    }
    assert.deepEqual(out.dp, ref);
    assert.equal(out.frames[out.frames.length - 1].dp[n - 1], ref[n - 1]);
  }
});
