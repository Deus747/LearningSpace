/*!
 * LearningSpace DSA paradigms — additional explanatory views.
 *
 * UMD-lite, DOM-free. Adds the small derived views that the concept pages use:
 * Fibonacci call trees with shared subproblems, N-Queens board frames, a
 * pruning series for subset sum, the maximum-subarray crossing split,
 * Karatsuba's three products, exponentiation-by-squaring steps, an interval
 * exchange witness, greedy versus optimal coin change, a knapsack traceback,
 * LIS patience piles, a Held–Karp state lattice, matrix-chain tree data,
 * tree independent-set decisions, rolling-row counts, generator yields and a
 * recursion-limit model.
 *
 * Depends on dsa-paradigms.js (load it first).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function P() {
    if (!dsa.paradigms) throw new Error('dsa-paradigms.js must load before dsa-paradigms-more.js');
    return dsa.paradigms;
  }

  /* ------------------------------------------------------------ Fibonacci */

  function naiveFibTree(n) {
    const nodes = [];
    let id = 0;
    function build(k, parent) {
      const me = 'n' + id;
      id += 1;
      nodes.push({id: me, parent: parent, label: 'F(' + k + ')', depth: 0});
      if (k >= 2) {
        const left = build(k - 1, me);
        const right = build(k - 2, me);
        nodes.find(function (x) { return x.id === me; }).children = [left, right];
      }
      return me;
    }
    build(n, null);
    const counts = {};
    for (const node of nodes) counts[node.label] = (counts[node.label] || 0) + 1;
    for (const node of nodes) {
      if (counts[node.label] > 1 && node.children) node.role = 'candidate';
      if (counts[node.label] > 1 && !node.children) node.role = 'success';
    }
    return {nodes: nodes, calls: nodes.length, repeats: counts};
  }

  function fibView(n) {
    const memo = P().fibCallTree(n);
    const naive = naiveFibTree(n);
    const memoNodes = memo.nodes.map(function (node) { return Object.assign({}, node); });
    return {
      n: n,
      value: memo.frames[0].badge ? null : null,
      naive: naive,
      memo: {nodes: memoNodes, calls: memo.calls, hits: memo.hits},
      counts: {naive: naive.calls, memo: memo.calls, hits: memo.hits, saved: naive.calls - memo.calls}
    };
  }

  function fibSeries(maxN) {
    const P0 = P();
    const rows = [];
    const naive = [1, 1];
    for (let n = 2; n <= maxN; n += 1) naive[n] = naive[n - 1] + naive[n - 2] + 1;
    for (let n = 2; n <= maxN; n += 1) {
      const memo = P0.fibMemo(n);
      rows.push({n: n, naive: naive[n], memo: memo.calls, hits: memo.hits});
    }
    return {maxN: maxN, rows: rows};
  }

  /* ------------------------------------------------------------- N-Queens */

  function queensBoardFrames(n) {
    const placed = new Array(n).fill(-1);
    const frames = [];
    let solutions = 0;
    let attempts = 0;

    function attacks(board) {
      const out = [];
      for (let r = 0; r < n; r += 1) {
        if (board[r] < 0) continue;
        for (let rr = 0; rr < n; rr += 1) {
          for (let cc = 0; cc < n; cc += 1) {
            if (rr === r) continue;
            if (board[rr] >= 0) continue;
            if (cc === board[r] || Math.abs(cc - board[r]) === Math.abs(rr - r)) out.push([rr, cc]);
          }
        }
      }
      return out;
    }

    function push(row, col, ok, status) {
      frames.push({
        n: n,
        placed: placed.slice(),
        row: row,
        col: col,
        ok: ok,
        attacks: attacks(placed),
        solutions: solutions,
        attempts: attempts,
        status: status
      });
    }

    function solve(row) {
      if (row === n) {
        solutions += 1;
        push(-1, -1, true, 'All ' + n + ' rows are placed; solution ' + solutions + ': columns ' + placed.join(', ') + '.');
        return;
      }
      for (let col = 0; col < n; col += 1) {
        attempts += 1;
        let ok = true;
        for (let r = 0; r < row; r += 1) {
          if (placed[r] === col || Math.abs(placed[r] - col) === row - r) { ok = false; break; }
        }
        if (ok) {
          placed[row] = col;
          push(row, col, true, 'Place a queen at row ' + row + ', column ' + col + '; no earlier queen attacks it.');
          solve(row + 1);
          placed[row] = -1;
        } else {
          placed[row] = col;
          push(row, col, false, 'Column ' + col + ' in row ' + row + ' is attacked; prune this branch.');
          placed[row] = -1;
        }
      }
    }

    solve(0);
    frames.push({
      n: n, placed: new Array(n).fill(-1), row: -1, col: -1, ok: true, attacks: [], solutions: solutions,
      attempts: attempts, status: 'Search complete: ' + solutions + ' solutions in ' + attempts + ' placement attempts.'
    });
    return frames;
  }

  /* ---------------------------------------------------------- subset sum */

  function pruningSeries() {
    const P0 = P();
    const nums = [3, 34, 4, 12, 5, 2];
    const targets = [9, 30, 60];
    const full = Math.pow(2, nums.length + 1) - 1;
    const rows = targets.map(function (target) {
      const r = P0.subsetSum(nums, target);
      return {target: target, nodes: r.nodes, pruned: r.pruned, solutions: r.count, full: full};
    });
    return {nums: nums, full: full, rows: rows};
  }

  /* --------------------------------------------------------- max crossing */

  function maxCrossing(a) {
    const mid = Math.floor(a.length / 2);
    let leftSum = -Infinity;
    let sum = 0;
    let leftLo = mid;
    for (let i = mid - 1; i >= 0; i -= 1) {
      sum += a[i];
      if (sum > leftSum) { leftSum = sum; leftLo = i; }
    }
    let rightSum = -Infinity;
    let rightHi = mid;
    sum = 0;
    for (let i = mid; i < a.length; i += 1) {
      sum += a[i];
      if (sum > rightSum) { rightSum = sum; rightHi = i + 1; }
    }
    const whole = P().maxSubarrayDC(a);
    return {
      a: a,
      mid: mid,
      left: {lo: leftLo, hi: mid, sum: leftSum},
      right: {lo: mid, hi: rightHi, sum: rightSum},
      crossing: {lo: leftLo, hi: rightHi, sum: leftSum + rightSum},
      best: whole,
      kadane: P().maxSubarrayKadane(a)
    };
  }

  /* ----------------------------------------------------------- Karatsuba */

  function karatsubaPieces(x, y) {
    const digits = Math.max(String(x).length, String(y).length);
    const half = Math.floor(digits / 2);
    const base = Math.pow(10, half);
    const a = Math.floor(x / base);
    const b = x % base;
    const c = Math.floor(y / base);
    const d = y % base;
    const z0 = b * d;
    const z2 = a * c;
    const z1 = (a + b) * (c + d) - z0 - z2;
    const value = z2 * Math.pow(10, 2 * half) + z1 * base + z0;
    const k = P().karatsuba(x, y);
    return {
      x: x, y: y, digits: digits, half: half, base: base,
      a: a, b: b, c: c, d: d,
      z0: z0, z1: z1, z2: z2,
      value: value, checked: k.value, multiplications: k.multiplications,
      combine: String(z2) + '·10^' + (2 * half) + ' + ' + z1 + '·10^' + half + ' + ' + z0
    };
  }

  /* ------------------------------------------------------- exponentiation */

  function powerSteps(base, exp) {
    const bits = exp.toString(2).split('').map(Number);
    let result = 1;
    let b = base;
    let multiplications = 0;
    const steps = [{bit: null, result: 1, base: b, multiplications: 0, status: 'Start with result 1 and base ' + base + '.'}];
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      if (bits[i] === 1) {
        result *= b;
        multiplications += 1;
        steps.push({bit: i, result: result, base: b, multiplications: multiplications,
          status: 'Bit ' + i + ' is 1: multiply result by ' + b + ' → ' + result + '.'});
      } else {
        steps.push({bit: i, result: result, base: b, multiplications: multiplications,
          status: 'Bit ' + i + ' is 0: result stays ' + result + '.'});
      }
      if (i > 0) {
        b *= b;
        multiplications += 1;
        steps.push({bit: i, result: result, base: b, multiplications: multiplications,
          status: 'Square the base: ' + Math.sqrt(b) + '² = ' + b + '.'});
      }
    }
    const checked = P().power(base, exp);
    return {base: base, exp: exp, bits: bits, steps: steps, value: result, checked: checked.value, multiplications: multiplications};
  }

  /* ------------------------------------------------------------- exchange */

  function exchangeView() {
    const intervals = [
      {id: 'A', lo: 1, hi: 4},
      {id: 'B', lo: 2, hi: 5},
      {id: 'C', lo: 4, hi: 6},
      {id: 'D', lo: 5, hi: 7}
    ];
    const greedy = P().intervalSchedule(intervals.map(function (x) { return [x.lo, x.hi]; }));
    const optimal = [intervals[1], intervals[3]];
    return {
      intervals: intervals,
      greedy: {ids: ['A', 'C'], count: greedy.count},
      optimal: {ids: ['B', 'D'], count: optimal.length},
      swap: {out: 'B', in: 'A', kept: 'D'},
      feasibleAfterSwap: intervals[0].hi <= intervals[3].lo
    };
  }

  /* ---------------------------------------------------------------- coins */

  function coinComparison() {
    const coins = [1, 3, 4];
    const amount = 6;
    const greedy = P().coinGreedy(coins, amount);
    const dp = P().coinChangeDP(coins, amount);
    return {
      coins: coins, amount: amount,
      greedy: {coins: greedy, count: greedy.length},
      optimal: {coins: dp.coins, count: dp.count},
      table: dp.table
    };
  }

  /* ------------------------------------------------------------ knapsack */

  function knapsackTrace(items, cap) {
    const P0 = P();
    const result = P0.knapsack01(items, cap);
    const table = result.table;
    const n = items.length;
    let w = cap;
    const cells = [];
    for (let i = n; i > 0; i -= 1) {
      cells.push([i, w]);
      if (w >= items[i - 1][0] && table[i][w] === table[i - 1][w - items[i - 1][0]] + items[i - 1][1]) {
        w -= items[i - 1][0];
        cells[cells.length - 1].push('take');
      } else {
        cells[cells.length - 1].push('skip');
      }
    }
    cells.push([0, w, 'start']);
    return {items: items, cap: cap, table: table, value: result.value, chosen: result.chosen, cells: cells};
  }

  /* ------------------------------------------------------------------ LIS */

  function lisPiles(a) {
    const piles = [];
    const history = [];
    for (const x of a) {
      let lo = 0;
      let hi = piles.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (piles[mid][piles[mid].length - 1] < x) lo = mid + 1;
        else hi = mid;
      }
      if (lo === piles.length) piles.push([x]);
      else piles[lo].push(x);
      history.push({x: x, pile: lo, piles: piles.map(function (p) { return p.slice(); })});
    }
    return {
      a: a, piles: piles, history: history,
      length: piles.length, tops: piles.map(function (p) { return p[p.length - 1]; }),
      checked: P().lis(a).length
    };
  }

  /* ------------------------------------------------------------ bitmask DP */

  function tspLattice(w) {
    const n = w.length;
    const states = [];
    const byMask = new Map();
    for (let mask = 1; mask < (1 << n); mask += 1) {
      if (!(mask & 1)) continue;
      for (let last = 0; last < n; last += 1) {
        if ((mask & (1 << last)) === 0) continue;
        if (last === 0 && mask !== 1) continue;
        const key = mask + ':' + last;
        const item = {id: key, mask: mask, last: last, pop: popcount(mask), cost: null};
        states.push(item);
        byMask.set(key, item);
      }
    }
    for (const state of states) {
      if (state.mask === 1) state.cost = 0;
    }
    const transitions = [];
    for (const state of states) {
      for (let j = 1; j < n; j += 1) {
        if (state.mask & (1 << j)) continue;
        const next = (state.mask | (1 << j)) + ':' + j;
        transitions.push({from: state.id, to: next, w: w[state.last][j]});
      }
    }
    return {n: n, w: w, states: states, count: states.length, transitions: transitions, checked: P().tspBitmask(w)};
  }

  function popcount(x) {
    let c = 0;
    while (x) { c += x & 1; x >>= 1; }
    return c;
  }

  /* --------------------------------------------------------- matrix chain */

  function matrixChainView(dims) {
    const P0 = P();
    const result = P0.matrixChain(dims);
    const tree = P0.matrixChainTree(dims);
    const minCost = result.cost[0][dims.length - 2];
    return {dims: dims, result: result, tree: tree, table: result.cost, minCost: minCost, order: result.order};
  }

  /* -------------------------------------------------------------- tree DP */

  function treeDPView(parent, weights) {
    const P0 = P();
    const result = P0.treeIndependentSet(parent, weights);
    const chosen = new Set(result.chosen);
    const nodes = parent.map(function (p, i) {
      return {
        id: i, label: String(i), parent: p < 0 ? null : p,
        role: chosen.has(i) ? 'success' : 'inactive',
        badge: 'T' + result.take[i] + '/S' + result.skip[i]
      };
    });
    return {parent: parent, weights: weights, result: result, nodes: nodes, value: result.value};
  }

  /* ------------------------------------------------------------- rolling */

  function rollingRows(a, b) {
    const P0 = P();
    const table = P0.editDistance(a, b).table;
    const rows = [];
    for (let i = 0; i <= a.length; i += 1) {
      rows.push({
        i: i,
        prev: i > 0 ? table[i - 1].slice() : null,
        current: table[i].slice()
      });
    }
    return {
      a: a, b: b, table: table,
      fullCells: (a.length + 1) * (b.length + 1),
      twoRowCells: 2 * (b.length + 1),
      rows: rows,
      distance: table[a.length][b.length]
    };
  }

  /* ---------------------------------------------------------- generators */

  function yieldFrames(items) {
    const all = P().subsets(items);
    const frames = [];
    const produced = [];
    for (let i = 0; i < all.length; i += 1) {
      produced.push(all[i]);
      frames.push({
        index: i,
        produced: produced.map(function (x) { return x.slice(); }),
        current: all[i].slice(),
        total: all.length,
        status: 'next() resumes the generator and yields [' + all[i].join(', ') + ']; work before this yield: ' + (i + 1) + ' branch decisions.'
      });
    }
    frames.push({
      index: all.length, produced: produced.map(function (x) { return x.slice(); }), current: [],
      total: all.length, status: 'The generator is exhausted after ' + all.length + ' yields; the next call raises StopIteration.'
    });
    return {items: items, frames: frames, count: all.length};
  }

  /* ------------------------------------------------------ recursion limit */

  function limitFrames(limit, depth) {
    const frames = [];
    for (let d = 0; d <= depth; d += 1) {
      frames.push({
        depth: d, limit: limit, ok: d < limit,
        status: d < limit
          ? 'Call depth ' + d + ' of ' + depth + ' is below the model limit ' + limit + '; push a frame.'
          : 'Call depth ' + d + ' reaches the model limit ' + limit + '; the recursive version raises RecursionError here.'
      });
    }
    return {limit: limit, depth: depth, errorAt: limit, frames: frames};
  }

  dsa.paradigmsMore = {
    fibView: fibView,
    fibSeries: fibSeries,
    naiveFibTree: naiveFibTree,
    queensBoardFrames: queensBoardFrames,
    pruningSeries: pruningSeries,
    maxCrossing: maxCrossing,
    karatsubaPieces: karatsubaPieces,
    powerSteps: powerSteps,
    exchangeView: exchangeView,
    coinComparison: coinComparison,
    knapsackTrace: knapsackTrace,
    lisPiles: lisPiles,
    tspLattice: tspLattice,
    matrixChainView: matrixChainView,
    treeDPView: treeDPView,
    rollingRows: rollingRows,
    yieldFrames: yieldFrames,
    limitFrames: limitFrames
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
