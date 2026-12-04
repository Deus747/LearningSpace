/*!
 * LearningSpace DSA paradigms — pure algorithms and plain-data traces for `dsa/paradigms/*`.
 *
 * UMD-lite, DOM-free. Diagram modules draw the frames; every frame is exactly the
 * state named in its `status` sentence, and the last frame equals the result of the
 * corresponding bare algorithm.
 *
 * Backtracking
 *   subsets(items) -> any[][]                       bitmask order
 *   permutations(items) -> any[][]
 *   nQueens(n) -> {solutions:number[][], count, nodes, pruned}     (n <= 9)
 *   nQueensTree(n, maxNodes=600) -> {nodes, solutions, count, pruned}
 *       nodes: {id, parent, label, badge, depth, role?} ready for Lab.TreeView
 *   nQueensFrames(n) -> frames                     preorder walk of the search tree
 *   subsetsTree(items) | subsetsFrames(items)
 *   subsetSum(nums, target) -> {solutions, nodes, pruned, count}
 *
 * Divide and conquer
 *   mergeSort(a) -> {sorted, comparisons}
 *   mergeSortTrace(a) -> frames
 *   mergeTree(n) -> {nodes, levels}                recursion ranges, cost n per level
 *   maxSubarrayDC(a) -> {value, lo, hi, comparisons}
 *   maxSubarrayKadane(a) -> {value, lo, hi}
 *   power(base, exp) -> {value, multiplications}
 *   karatsuba(x, y) -> {value, multiplications, additions}
 *   karatsubaLevels(digits) -> [{level, subproblems, size, multiplications}]
 *
 * Greedy
 *   intervalSchedule(intervals) -> {chosen, count}
 *   intervalFrames(intervals) -> frames
 *   intervalBrute(intervals) -> number
 *   fractionalKnapsack(items, capacity) -> {value, fractions}
 *   huffman(freqs) -> {nodes, root, codes, cost, merges}
 *   huffmanFrames(freqs) -> frames
 *   huffmanOptimal(freqs) -> number                subset DP oracle, n <= 8
 *   coinGreedy(coins, amount) -> number[] | null
 *   coinChange(coins, amount) -> {count, coins}
 *
 * Dynamic programming
 *   fibMemo(n) -> {value, calls, hits, cache}
 *   fibTable(n) -> {values, additions}
 *   knapsack01(items, cap) -> {value, chosen, table}
 *   lcs(a, b) -> {length, sequence, table}
 *   editDistance(a, b) -> {distance, table}
 *   lis(a) -> {length, sequence, table}
 *   coinChangeDP(coins, amount) -> {count, coins, table}
 *   lcsFrames(a,b) | editFrames(a,b) | knapsackFrames(items,cap)
 *
 * Advanced
 *   tspBitmask(w) -> {cost, tour, states}
 *   tspBrute(w) -> {cost, tour}
 *   tspFrames(w) -> frames
 *   matrixChain(dims) -> {cost, split, order, table}
 *   matrixChainBrute(dims) -> number
 *   matrixChainFrames(dims) -> frames
 *   matrixChainTree(dims) -> {nodes, root}
 *   treeIndependentSet(parent, weights) -> {value, chosen}
 *   treeISBrute(parent, weights) -> number
 *   monotoneJumps(cost, k) -> {dp, parent, frames}
 *   fibCallTree(n) -> {nodes, frames, calls, hits}
 *
 * Frames are plain JSON-like data: {status, ...state}. No DOM, no randomness.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  /* ------------------------------------------------------------------ backtracking */

  function subsets(items) {
    const out = [];
    const n = items.length;
    for (let mask = 0; mask < (1 << n); mask += 1) {
      const row = [];
      for (let i = 0; i < n; i += 1) if (mask & (1 << i)) row.push(items[i]);
      out.push(row);
    }
    return out;
  }

  function permutations(items) {
    const out = [];
    const used = new Array(items.length).fill(false);
    const current = [];
    function rec() {
      if (current.length === items.length) { out.push(current.slice()); return; }
      for (let i = 0; i < items.length; i += 1) {
        if (used[i]) continue;
        used[i] = true; current.push(items[i]);
        rec();
        current.pop(); used[i] = false;
      }
    }
    rec();
    return out;
  }

  function nQueens(n) {
    if (n < 1 || n > 9) throw new RangeError('nQueens supports 1 <= n <= 9');
    const solutions = [];
    const cols = new Array(n).fill(-1);
    let nodes = 0;
    let pruned = 0;
    function safe(row, col) {
      for (let r = 0; r < row; r += 1) {
        if (cols[r] === col || Math.abs(cols[r] - col) === row - r) return false;
      }
      return true;
    }
    function rec(row) {
      nodes += 1;
      if (row === n) { solutions.push(cols.slice()); return; }
      for (let col = 0; col < n; col += 1) {
        if (safe(row, col)) { cols[row] = col; rec(row + 1); cols[row] = -1; }
        else pruned += 1;
      }
    }
    rec(0);
    return {solutions: solutions, count: solutions.length, nodes: nodes, pruned: pruned};
  }

  function nQueensTree(n, maxNodes) {
    const limit = maxNodes === undefined ? 600 : maxNodes;
    const nodes = [];
    const solutions = [];
    let pruned = 0;
    let nextId = 0;
    function add(parent, label, depth, role, badge) {
      const node = {id: 'n' + nextId, parent: parent, label: label, depth: depth};
      if (role) node.role = role;
      if (badge !== undefined) node.badge = badge;
      nextId += 1;
      nodes.push(node);
      return node.id;
    }
    const cols = new Array(n).fill(-1);
    function safe(row, col) {
      for (let r = 0; r < row; r += 1) {
        if (cols[r] === col || Math.abs(cols[r] - col) === row - r) return false;
      }
      return true;
    }
    function rec(row, parent, pathLabel) {
      if (nodes.length >= limit) return;
      if (row === n) {
        solutions.push(cols.slice());
        add(parent, '✓', row, 'success', 'solution');
        return;
      }
      for (let col = 0; col < n; col += 1) {
        if (nodes.length >= limit) return;
        const label = 'r' + row + 'c' + col;
        if (safe(row, col)) {
          cols[row] = col;
          const id = add(parent, label, row + 1, null, 'Q' + (row + 1));
          rec(row + 1, id, pathLabel + '/' + col);
          cols[row] = -1;
        } else {
          pruned += 1;
          add(parent, label + '×', row + 1, 'error', 'conflict');
        }
      }
    }
    const root = add(null, 'start', 0, null, 'n=' + n);
    rec(0, root, '');
    return {nodes: nodes, solutions: solutions, count: solutions.length, pruned: pruned};
  }

  function nQueensFrames(n) {
    const tree = nQueensTree(n);
    const parentOf = new Map(tree.nodes.map(function (node) { return [node.id, node.parent]; }));
    const children = new Map();
    for (const node of tree.nodes) {
      if (!children.has(node.id)) children.set(node.id, []);
      if (node.parent !== null) {
        if (!children.has(node.parent)) children.set(node.parent, []);
        children.get(node.parent).push(node.id);
      }
    }
    const frames = [];
    let visited = 0;
    let found = 0;
    let prunedSeen = 0;
    function pathTo(id) {
      const path = [];
      let cur = id;
      while (cur !== null) { path.push(cur); cur = parentOf.get(cur); }
      return path.reverse();
    }
    function walk(id) {
      const node = tree.nodes.find(function (x) { return x.id === id; });
      visited += 1;
      if (node.role === 'error') prunedSeen += 1;
      if (node.role === 'success') found += 1;
      const path = new Set(pathTo(id));
      const roles = {};
      for (const item of tree.nodes) {
        if (item.role === 'error') roles[item.id] = 'error';
        else if (item.role === 'success') roles[item.id] = 'success';
        else if (path.has(item.id)) roles[item.id] = 'active';
      }
      frames.push({
        nodes: tree.nodes.map(function (item) {
          const copy = {id: item.id, parent: item.parent, label: item.label, badge: item.badge};
          if (roles[item.id]) copy.role = roles[item.id];
          return copy;
        }),
        active: id,
        visited: visited,
        pruned: prunedSeen,
        solutions: found,
        status: 'Visit ' + node.label + (node.role === 'error' ? ': conflict, so this branch is pruned.' : node.role === 'success' ? ': complete placement, one solution.' : ': partial placement is consistent.'),
        title: 'N-Queens search tree, n=' + n
      });
      for (const child of children.get(id) || []) walk(child);
    }
    walk(tree.nodes[0].id);
    return frames;
  }

  function subsetsTree(items) {
    const nodes = [];
    const leaves = [];
    let nextId = 0;
    function add(parent, label, depth, role, badge) {
      const node = {id: 's' + nextId, parent: parent, label: label, depth: depth};
      if (role) node.role = role;
      if (badge !== undefined) node.badge = badge;
      nextId += 1;
      nodes.push(node);
      return node.id;
    }
    function rec(index, parent, chosen) {
      if (index === items.length) {
        const label = chosen.length ? '{' + chosen.join(',') + '}' : '∅';
        leaves.push(label);
        add(parent, label, index + 1, 'success', 'leaf');
        return;
      }
      const take = add(parent, 'take ' + items[index], index + 1, 'candidate', '+' + items[index]);
      rec(index + 1, take, chosen.concat([items[index]]));
      const skip = add(parent, 'skip ' + items[index], index + 1, 'inactive', '−' + items[index]);
      rec(index + 1, skip, chosen);
    }
    const root = add(null, 'start', 0, null, 'n=' + items.length);
    rec(0, root, []);
    return {nodes: nodes, leaves: leaves, count: leaves.length};
  }

  function subsetsFrames(items) {
    const tree = subsetsTree(items);
    const parentOf = new Map(tree.nodes.map(function (node) { return [node.id, node.parent]; }));
    const children = new Map();
    for (const node of tree.nodes) {
      if (!children.has(node.id)) children.set(node.id, []);
      if (node.parent !== null) children.get(node.parent).push(node.id);
    }
    const frames = [];
    let visited = 0;
    let found = 0;
    function walk(id) {
      visited += 1;
      const node = tree.nodes.find(function (x) { return x.id === id; });
      if (node.role === 'success') found += 1;
      const path = new Set();
      let cur = id;
      while (cur !== null) { path.add(cur); cur = parentOf.get(cur); }
      frames.push({
        nodes: tree.nodes.map(function (item) {
          const copy = {id: item.id, parent: item.parent, label: item.label, badge: item.badge};
          if (item.role === 'success') copy.role = 'success';
          else if (path.has(item.id)) copy.role = 'active';
          else if (item.role) copy.role = item.role;
          return copy;
        }),
        active: id,
        visited: visited,
        leaves: found,
        status: 'Visit "' + node.label + '": the path from the root fixes the include/exclude choices so far.',
        title: 'Subset search tree for ' + items.length + ' items'
      });
      for (const child of children.get(id) || []) walk(child);
    }
    walk(tree.nodes[0].id);
    return frames;
  }

  function subsetSum(nums, target) {
    let nodes = 0;
    let pruned = 0;
    const solutions = [];
    const chosen = [];
    function rec(i, sum) {
      nodes += 1;
      if (sum > target) { pruned += 1; return; }
      if (i === nums.length) {
        if (sum === target) solutions.push(chosen.slice());
        return;
      }
      chosen.push(nums[i]);
      rec(i + 1, sum + nums[i]);
      chosen.pop();
      rec(i + 1, sum);
    }
    rec(0, 0);
    return {solutions: solutions, count: solutions.length, nodes: nodes, pruned: pruned};
  }

  /* ------------------------------------------------------------------ divide and conquer */

  function mergeSort(a) {
    let comparisons = 0;
    function sort(x) {
      if (x.length <= 1) return x.slice();
      const mid = x.length >> 1;
      const left = sort(x.slice(0, mid));
      const right = sort(x.slice(mid));
      const out = [];
      let i = 0;
      let j = 0;
      while (i < left.length && j < right.length) {
        comparisons += 1;
        if (left[i] <= right[j]) out.push(left[i++]);
        else out.push(right[j++]);
      }
      while (i < left.length) out.push(left[i++]);
      while (j < right.length) out.push(right[j++]);
      return out;
    }
    const sorted = sort(a);
    return {sorted: sorted, comparisons: comparisons};
  }

  function mergeSortTrace(a) {
    const values = a.slice();
    const frames = [];
    let comparisons = 0;
    function push(status, lo, hi, roles, extra) {
      const frame = {
        array: values.slice(),
        lo: lo, hi: hi,
        comparisons: comparisons,
        status: status
      };
      if (roles) frame.roles = roles;
      if (extra) Object.assign(frame, extra);
      frames.push(frame);
    }
    function sort(lo, hi) {
      if (hi - lo <= 1) {
        push('Range [' + lo + ', ' + hi + ') has ' + (hi - lo) + ' element; it is sorted.', lo, hi, null, {depth: 0});
        return;
      }
      const mid = (lo + hi) >> 1;
      push('Split [' + lo + ', ' + hi + ') into [' + lo + ', ' + mid + ') and [' + mid + ', ' + hi + ').', lo, hi, {[lo]: 'active', [mid]: 'candidate'});
      sort(lo, mid);
      sort(mid, hi);
      const left = values.slice(lo, mid);
      const right = values.slice(mid, hi);
      let i = 0;
      let j = 0;
      let k = lo;
      while (i < left.length && j < right.length) {
        comparisons += 1;
        if (left[i] <= right[j]) values[k++] = left[i++];
        else values[k++] = right[j++];
      }
      while (i < left.length) values[k++] = left[i++];
      while (j < right.length) values[k++] = right[j++];
      const roles = {};
      for (let t = lo; t < hi; t += 1) roles[t] = 'success';
      push('Merge [' + lo + ', ' + mid + ') with [' + mid + ', ' + hi + '); the merged range is sorted.', lo, hi, roles);
    }
    sort(0, values.length);
    push('The whole array is sorted; comparisons = ' + comparisons + '.', 0, values.length, null);
    return frames;
  }

  function mergeTree(n) {
    const nodes = [];
    const levels = [];
    let nextId = 0;
    function add(lo, hi, parent, depth) {
      const id = 'm' + nextId;
      nextId += 1;
      const node = {id: id, parent: parent, label: '[' + lo + ',' + hi + ')', depth: depth, badge: 'n=' + (hi - lo)};
      nodes.push(node);
      if (!levels[depth]) levels[depth] = {level: depth, nodes: 0, cost: 0};
      levels[depth].nodes += 1;
      if (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        const left = add(lo, mid, id, depth + 1);
        const right = add(mid, hi, id, depth + 1);
        node.children = [left, right];
      }
      return id;
    }
    if (n > 0) add(0, n, null, 0);
    const total = levels.map(function (row) { return {level: row.level, subproblems: row.nodes, size: Math.ceil(n / Math.pow(2, row.level)), cost: n}; });
    return {nodes: nodes, levels: total};
  }

  function maxSubarrayDC(a) {
    if (!a.length) return {value: 0, lo: 0, hi: 0, comparisons: 0};
    let comparisons = 0;
    function best(lo, hi) {
      if (hi - lo === 1) return {value: a[lo], lo: lo, hi: hi};
      const mid = (lo + hi) >> 1;
      const left = best(lo, mid);
      const right = best(mid, hi);
      let sum = 0;
      let leftBest = -Infinity;
      let leftLo = mid - 1;
      for (let i = mid - 1; i >= lo; i -= 1) {
        sum += a[i];
        comparisons += 1;
        if (sum > leftBest) { leftBest = sum; leftLo = i; }
      }
      sum = 0;
      let rightBest = -Infinity;
      let rightHi = mid;
      for (let i = mid; i < hi; i += 1) {
        sum += a[i];
        comparisons += 1;
        if (sum > rightBest) { rightBest = sum; rightHi = i + 1; }
      }
      const crossing = {value: leftBest + rightBest, lo: leftLo, hi: rightHi};
      let winner = left;
      if (right.value > winner.value) winner = right;
      if (crossing.value > winner.value) winner = crossing;
      return winner;
    }
    const out = best(0, a.length);
    return {value: out.value, lo: out.lo, hi: out.hi, comparisons: comparisons};
  }

  function maxSubarrayKadane(a) {
    if (!a.length) return {value: 0, lo: 0, hi: 0};
    let best = -Infinity;
    let bestLo = 0;
    let bestHi = 0;
    let current = 0;
    let start = 0;
    for (let i = 0; i < a.length; i += 1) {
      if (current <= 0) { current = a[i]; start = i; }
      else current += a[i];
      if (current > best) { best = current; bestLo = start; bestHi = i + 1; }
    }
    return {value: best, lo: bestLo, hi: bestHi};
  }

  function power(base, exp) {
    let result = 1;
    let b = base;
    let e = exp;
    let multiplications = 0;
    while (e > 0) {
      if (e & 1) { result *= b; multiplications += 1; }
      e >>= 1;
      if (e > 0) { b *= b; multiplications += 1; }
    }
    return {value: result, multiplications: multiplications};
  }

  function karatsuba(x, y) {
    function rec(a, b) {
      if (a < 10 || b < 10) return {value: a * b, multiplications: 1, additions: 0};
      const digits = Math.max(String(a).length, String(b).length);
      const half = Math.floor(digits / 2);
      const base = Math.pow(10, half);
      const a1 = Math.floor(a / base);
      const a0 = a % base;
      const b1 = Math.floor(b / base);
      const b0 = b % base;
      const z0 = rec(a0, b0);
      const z2 = rec(a1, b1);
      const z1 = rec(a0 + a1, b0 + b1);
      const middle = z1.value - z2.value - z0.value;
      return {
        value: z2.value * base * base + middle * base + z0.value,
        multiplications: z0.multiplications + z2.multiplications + z1.multiplications,
        additions: z0.additions + z2.additions + z1.additions + 6
      };
    }
    return rec(x, y);
  }

  function karatsubaLevels(digits) {
    const levels = [];
    let n = digits;
    let level = 0;
    while (n > 1) {
      levels.push({level: level, subproblems: Math.pow(3, level), size: n, multiplications: Math.pow(3, level)});
      n = Math.ceil(n / 2);
      level += 1;
    }
    levels.push({level: level, subproblems: Math.pow(3, level), size: 1, multiplications: Math.pow(3, level)});
    return levels;
  }

  /* ------------------------------------------------------------------ greedy */

  function intervalSchedule(intervals) {
    const items = intervals.map(function (x, i) {
      return {start: x[0], end: x[1], label: x[2] === undefined ? String(i) : x[2], index: i};
    }).sort(function (a, b) { return a.end - b.end || a.start - b.start || a.index - b.index; });
    const chosen = [];
    let lastEnd = -Infinity;
    for (const item of items) {
      if (item.start >= lastEnd) {
        chosen.push(item);
        lastEnd = item.end;
      }
    }
    return {chosen: chosen, count: chosen.length, sorted: items};
  }

  function intervalFrames(intervals) {
    const result = intervalSchedule(intervals);
    const frames = [];
    let lastEnd = -Infinity;
    const chosen = [];
    for (const item of result.sorted) {
      const previousEnd = lastEnd;
      const accepted = item.start >= previousEnd;
      if (accepted) { chosen.push(item); lastEnd = item.end; }
      frames.push({
        intervals: result.sorted.map(function (x) {
          let role = 'inactive';
          if (chosen.some(function (c) { return c.index === x.index; })) role = 'success';
          if (x.index === item.index) role = accepted ? 'active' : 'error';
          return {start: x.start, end: x.end, label: x.label, role: role};
        }),
        selected: chosen.map(function (x) { return x.label; }),
        active: item.label,
        lastEnd: lastEnd,
        count: chosen.length,
        status: 'Consider ' + item.label + ' [' + item.start + ', ' + item.end + '): ' +
          (accepted ? 'it starts at or after ' + (previousEnd === -Infinity ? '−∞' : previousEnd) + ', so take it.' : 'it overlaps the last chosen interval ending at ' + previousEnd + ', so skip it.'),
        title: 'Interval scheduling by earliest finish time'
      });
    }
    frames.push({
      intervals: result.sorted.map(function (x) {
        return {start: x.start, end: x.end, label: x.label, role: chosen.some(function (c) { return c.index === x.index; }) ? 'success' : 'inactive'};
      }),
      selected: result.chosen.map(function (x) { return x.label; }),
      active: null, lastEnd: lastEnd, count: result.count,
      status: 'Finished: ' + result.count + ' intervals chosen (' + result.chosen.map(function (x) { return x.label; }).join(', ') + ').',
      title: 'Interval scheduling by earliest finish time'
    });
    return frames;
  }

  function intervalBrute(intervals) {
    const n = intervals.length;
    let best = 0;
    for (let mask = 0; mask < (1 << n); mask += 1) {
      const rows = [];
      let ok = true;
      for (let i = 0; i < n; i += 1) if (mask & (1 << i)) rows.push(intervals[i]);
      rows.sort(function (a, b) { return a[0] - b[0]; });
      for (let i = 1; i < rows.length; i += 1) if (rows[i][0] < rows[i - 1][1]) ok = false;
      if (ok) best = Math.max(best, rows.length);
    }
    return best;
  }

  function fractionalKnapsack(items, capacity) {
    const rows = items.map(function (x, i) {
      return {value: x[0], weight: x[1], label: x[2] === undefined ? String(i) : x[2], index: i};
    }).sort(function (a, b) {
      return (b.value * a.weight) - (a.value * b.weight) || a.index - b.index;
    });
    let left = capacity;
    let value = 0;
    const fractions = [];
    for (const row of rows) {
      const take = Math.min(left, row.weight);
      const fraction = row.weight === 0 ? 0 : take / row.weight;
      fractions.push({label: row.label, fraction: fraction, weight: take, value: row.value * fraction});
      value += row.value * fraction;
      left -= take;
      if (left <= 1e-12) break;
    }
    return {value: value, fractions: fractions, order: rows};
  }

  function huffman(freqs) {
    const leaves = freqs.map(function (f, i) {
      const item = typeof f === 'number' ? {label: String(i), weight: f} : {label: f.label === undefined ? String(i) : f.label, weight: f.weight};
      return {id: 'l' + i, label: item.label, weight: item.weight, left: null, right: null};
    });
    const nodes = leaves.map(function (leaf) { return {id: leaf.id, parent: null, label: leaf.label, badge: String(leaf.weight)}; });
    let forest = leaves.slice();
    let merges = 0;
    let counter = 0;
    while (forest.length > 1) {
      forest.sort(function (a, b) { return a.weight - b.weight || String(a.id).localeCompare(String(b.id)); });
      const a = forest.shift();
      const b = forest.shift();
      const parent = {id: 'i' + counter, label: a.label + '+' + b.label, weight: a.weight + b.weight, left: a, right: b};
      counter += 1;
      merges += 1;
      for (const node of nodes) {
        if (node.id === a.id || node.id === b.id) node.parent = parent.id;
      }
      nodes.push({id: parent.id, parent: null, label: 'Σ', badge: String(parent.weight)});
      forest.push(parent);
    }
    const root = forest[0];
    const codes = {};
    function walk(node, prefix) {
      if (!node.left && !node.right) { codes[node.label] = prefix || '0'; return; }
      walk(node.left, prefix + '0');
      walk(node.right, prefix + '1');
    }
    walk(root, '');
    let cost = 0;
    for (const leaf of leaves) cost += leaf.weight * codes[leaf.label].length;
    return {nodes: nodes, root: root, codes: codes, cost: cost, merges: merges, leaves: leaves};
  }

  function huffmanFrames(freqs) {
    const leaves = freqs.map(function (f, i) {
      const item = typeof f === 'number' ? {label: String(i), weight: f} : f;
      return {id: 'l' + i, label: item.label === undefined ? String(i) : item.label, weight: item.weight, left: null, right: null};
    });
    const nodes = leaves.map(function (leaf) { return {id: leaf.id, parent: null, label: leaf.label, badge: String(leaf.weight)}; });
    let forest = leaves.slice();
    const frames = [];
    let counter = 0;
    function push(status, active) {
      const roots = new Set(forest.map(function (x) { return x.id; }));
      const roles = {};
      if (active) for (const id of active) roles[id] = 'candidate';
      frames.push({
        nodes: nodes.map(function (node) {
          const copy = {id: node.id, parent: roots.has(node.id) ? null : node.parent, label: node.label, badge: node.badge};
          if (roles[node.id]) copy.role = roles[node.id];
          return copy;
        }),
        forest: forest.map(function (x) { return {id: x.id, weight: x.weight}; }).sort(function (a, b) { return a.weight - b.weight || String(a.id).localeCompare(String(b.id)); }),
        merges: counter,
        status: status,
        title: 'Huffman merging'
      });
    }
    push('Start with ' + leaves.length + ' singleton trees, one per symbol.', null);
    while (forest.length > 1) {
      forest.sort(function (a, b) { return a.weight - b.weight || String(a.id).localeCompare(String(b.id)); });
      const a = forest.shift();
      const b = forest.shift();
      const id = 'i' + counter;
      counter += 1;
      const parent = {id: id, label: 'Σ', weight: a.weight + b.weight, left: a, right: b};
      for (const node of nodes) if (node.id === a.id || node.id === b.id) node.parent = id;
      nodes.push({id: id, parent: null, label: 'Σ', badge: String(parent.weight)});
      forest.push(parent);
      push('Merge ' + a.label + ' (' + a.weight + ') and ' + b.label + ' (' + b.weight + ') into a tree of weight ' + parent.weight + '.', [a.id, b.id]);
    }
    const result = huffman(freqs);
    push('One tree remains; the code length of each symbol is its depth, total cost ' + result.cost + '.', null);
    return frames;
  }

  function huffmanOptimal(freqs) {
    const weights = freqs.map(function (f) { return typeof f === 'number' ? f : f.weight; });
    const n = weights.length;
    if (n <= 1) return 0;
    const sum = new Array(1 << n).fill(0);
    for (let mask = 1; mask < (1 << n); mask += 1) {
      let low = mask & -mask;
      let i = 0;
      while (!(low & (1 << i))) i += 1;
      sum[mask] = sum[mask ^ low] + weights[i];
    }
    const memo = new Map();
    function cost(mask) {
      if ((mask & (mask - 1)) === 0) return 0;
      if (memo.has(mask)) return memo.get(mask);
      let best = Infinity;
      const low = mask & -mask;
      const rest = mask ^ low;
      let sub = rest;
      for (;;) {
        const a = sub | low;
        if (a !== mask) best = Math.min(best, cost(a) + cost(mask ^ a) + sum[mask]);
        if (sub === 0) break;
        sub = (sub - 1) & rest;
      }
      memo.set(mask, best);
      return best;
    }
    return cost((1 << n) - 1);
  }

  function coinGreedy(coins, amount) {
    const sorted = coins.slice().sort(function (a, b) { return b - a; });
    const used = [];
    let left = amount;
    for (const c of sorted) {
      while (left >= c) { used.push(c); left -= c; }
    }
    return left === 0 ? used : null;
  }

  function coinChangeDP(coins, amount) {
    const dp = new Array(amount + 1).fill(Infinity);
    const take = new Array(amount + 1).fill(-1);
    dp[0] = 0;
    for (let x = 1; x <= amount; x += 1) {
      for (const c of coins) {
        if (c <= x && dp[x - c] + 1 < dp[x]) { dp[x] = dp[x - c] + 1; take[x] = c; }
      }
    }
    if (dp[amount] === Infinity) return {count: null, coins: [], table: dp};
    const used = [];
    for (let x = amount; x > 0; x -= take[x]) used.push(take[x]);
    return {count: dp[amount], coins: used, table: dp};
  }

  /* ------------------------------------------------------------------ DP */

  function fibMemo(n) {
    const cache = new Map();
    let calls = 0;
    let hits = 0;
    function fib(k) {
      calls += 1;
      if (k <= 1) return k;
      if (cache.has(k)) { hits += 1; return cache.get(k); }
      const value = fib(k - 1) + fib(k - 2);
      cache.set(k, value);
      return value;
    }
    const value = fib(n);
    return {value: value, calls: calls, hits: hits, cache: cache};
  }

  function fibTable(n) {
    const values = [0, 1];
    let additions = 0;
    for (let i = 2; i <= n; i += 1) { values.push(values[i - 1] + values[i - 2]); additions += 1; }
    return {values: values.slice(0, n + 1), additions: additions};
  }

  function knapsack01(items, cap) {
    const n = items.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) table.push(new Array(cap + 1).fill(0));
    for (let i = 1; i <= n; i += 1) {
      const w = items[i - 1][0];
      const v = items[i - 1][1];
      for (let c = 0; c <= cap; c += 1) {
        table[i][c] = table[i - 1][c];
        if (w <= c) table[i][c] = Math.max(table[i][c], table[i - 1][c - w] + v);
      }
    }
    const chosen = [];
    let c = cap;
    for (let i = n; i >= 1; i -= 1) {
      if (table[i][c] !== table[i - 1][c]) { chosen.push(i - 1); c -= items[i - 1][0]; }
    }
    chosen.reverse();
    return {value: table[n][cap], chosen: chosen, table: table};
  }

  function lcs(a, b) {
    const n = a.length;
    const m = b.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) table.push(new Array(m + 1).fill(0));
    for (let i = 1; i <= n; i += 1) {
      for (let j = 1; j <= m; j += 1) {
        table[i][j] = a[i - 1] === b[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1]);
      }
    }
    const seq = [];
    let i = n;
    let j = m;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) { seq.push(a[i - 1]); i -= 1; j -= 1; }
      else if (table[i - 1][j] >= table[i][j - 1]) i -= 1;
      else j -= 1;
    }
    seq.reverse();
    return {length: table[n][m], sequence: seq, table: table};
  }

  function editDistance(a, b) {
    const n = a.length;
    const m = b.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) {
      table.push(new Array(m + 1).fill(0));
      table[i][0] = i;
    }
    for (let j = 0; j <= m; j += 1) table[0][j] = j;
    for (let i = 1; i <= n; i += 1) {
      for (let j = 1; j <= m; j += 1) {
        table[i][j] = a[i - 1] === b[j - 1]
          ? table[i - 1][j - 1]
          : 1 + Math.min(table[i - 1][j - 1], table[i - 1][j], table[i][j - 1]);
      }
    }
    return {distance: table[n][m], table: table};
  }

  function lis(a) {
    const n = a.length;
    if (!n) return {length: 0, sequence: [], table: [], parent: []};
    const dp = new Array(n).fill(1);
    const parent = new Array(n).fill(-1);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < i; j += 1) {
        if (a[j] < a[i] && dp[j] + 1 > dp[i]) { dp[i] = dp[j] + 1; parent[i] = j; }
      }
    }
    let best = 0;
    for (let i = 1; i < n; i += 1) if (dp[i] > dp[best]) best = i;
    const seq = [];
    for (let i = best; i !== -1; i = parent[i]) seq.push(a[i]);
    seq.reverse();
    return {length: n ? dp[best] : 0, sequence: seq, table: dp, parent: parent};
  }

  function knapsackFrames(items, cap) {
    const n = items.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) table.push(new Array(cap + 1).fill(null));
    for (let c = 0; c <= cap; c += 1) table[0][c] = 0;
    const frames = [];
    function push(i, c, roles, arrows, status) {
      frames.push({
        cells: table.map(function (row) { return row.slice(); }),
        roles: roles || {},
        arrows: arrows || [],
        rowLabels: ['∅'].concat(items.map(function (x, k) { return 'w' + x[0] + '/v' + x[1] + '#' + (k + 1); })),
        colLabels: Array.from({length: cap + 1}, function (_, x) { return String(x); }),
        row: i, col: c,
        status: status,
        title: '0/1 knapsack table'
      });
    }
    push(0, 0, {'0,0': 'active'}, [], 'Row 0 is all zero: no item can add value.');
    for (let i = 1; i <= n; i += 1) {
      const w = items[i - 1][0];
      const v = items[i - 1][1];
      for (let c = 0; c <= cap; c += 1) {
        table[i][c] = table[i - 1][c];
        const roles = {};
        roles[i + ',' + c] = 'active';
        const arrows = [{from: [i - 1, c], to: [i, c]}];
        let status = 'Cell (' + i + ',' + c + '): skipping item ' + i + ' gives ' + table[i - 1][c] + '.';
        if (w <= c && table[i - 1][c - w] + v > table[i][c]) {
          table[i][c] = table[i - 1][c - w] + v;
          arrows.push({from: [i - 1, c - w], to: [i, c]});
          status = 'Cell (' + i + ',' + c + '): taking item ' + i + ' (weight ' + w + ', value ' + v + ') gives ' + table[i][c] + ' > ' + table[i - 1][c] + '.';
        }
        push(i, c, roles, arrows, status);
      }
    }
    const chosen = [];
    let c = cap;
    for (let i = n; i >= 1; i -= 1) {
      if (table[i][c] !== table[i - 1][c]) { chosen.push(i - 1); c -= items[i - 1][0]; }
    }
    const roles = {};
    c = cap;
    for (let i = n; i >= 1; i -= 1) {
      roles[i + ',' + c] = 'success';
      if (table[i][c] !== table[i - 1][c]) c -= items[i - 1][0];
    }
    push(0, cap, roles, [], 'Traceback marks the chosen items; the optimum is ' + table[n][cap] + '.');
    return frames;
  }

  function lcsFrames(a, b) {
    const n = a.length;
    const m = b.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) table.push(new Array(m + 1).fill(null));
    for (let i = 0; i <= n; i += 1) table[i][0] = 0;
    for (let j = 0; j <= m; j += 1) table[0][j] = 0;
    const frames = [];
    function push(i, j, roles, arrows, status) {
      frames.push({
        cells: table.map(function (row) { return row.slice(); }),
        roles: roles || {},
        arrows: arrows || [],
        rowLabels: ['∅'].concat(a.split('')),
        colLabels: ['∅'].concat(b.split('')),
        row: i, col: j, status: status, title: 'LCS table'
      });
    }
    push(0, 0, {'0,0': 'active'}, [], 'First row and column are zero: an empty prefix shares nothing.');
    for (let i = 1; i <= n; i += 1) {
      for (let j = 1; j <= m; j += 1) {
        const roles = {};
        roles[i + ',' + j] = 'active';
        const arrows = [];
        let status;
        if (a[i - 1] === b[j - 1]) {
          table[i][j] = table[i - 1][j - 1] + 1;
          arrows.push({from: [i - 1, j - 1], to: [i, j]});
          status = 'Match "' + a[i - 1] + '": diagonal ' + (table[i - 1][j - 1]) + ' + 1 = ' + table[i][j] + '.';
        } else {
          table[i][j] = Math.max(table[i - 1][j], table[i][j - 1]);
          arrows.push({from: [i - 1, j], to: [i, j]});
          arrows.push({from: [i, j - 1], to: [i, j]});
          status = 'Mismatch "' + a[i - 1] + '" / "' + b[j - 1] + '": max(' + table[i - 1][j] + ', ' + table[i][j - 1] + ') = ' + table[i][j] + '.';
        }
        push(i, j, roles, arrows, status);
      }
    }
    let i = n;
    let j = m;
    const path = {};
    while (i > 0 && j > 0) {
      path[i + ',' + j] = 'success';
      if (a[i - 1] === b[j - 1]) { i -= 1; j -= 1; }
      else if (table[i - 1][j] >= table[i][j - 1]) i -= 1;
      else j -= 1;
    }
    push(0, 0, path, [], 'Traceback gives the LCS "' + lcs(a, b).sequence.join('') + '" of length ' + table[n][m] + '.');
    return frames;
  }

  function editFrames(a, b) {
    const n = a.length;
    const m = b.length;
    const table = [];
    for (let i = 0; i <= n; i += 1) { table.push(new Array(m + 1).fill(null)); table[i][0] = i; }
    for (let j = 0; j <= m; j += 1) table[0][j] = j;
    const frames = [];
    function push(i, j, roles, arrows, status) {
      frames.push({
        cells: table.map(function (row) { return row.slice(); }),
        roles: roles || {}, arrows: arrows || [],
        rowLabels: ['∅'].concat(a.split('')),
        colLabels: ['∅'].concat(b.split('')),
        row: i, col: j, status: status, title: 'Edit-distance table'
      });
    }
    push(0, 0, {'0,0': 'active'}, [], 'Deleting all of the first string or inserting all of the second costs the prefix length.');
    for (let i = 1; i <= n; i += 1) {
      for (let j = 1; j <= m; j += 1) {
        const roles = {};
        roles[i + ',' + j] = 'active';
        const arrows = [{from: [i - 1, j], to: [i, j]}, {from: [i, j - 1], to: [i, j]}];
        let status;
        if (a[i - 1] === b[j - 1]) {
          table[i][j] = table[i - 1][j - 1];
          arrows.push({from: [i - 1, j - 1], to: [i, j]});
          status = 'Match "' + a[i - 1] + '": copy the diagonal ' + table[i][j] + '.';
        } else {
          const best = Math.min(table[i - 1][j - 1], table[i - 1][j], table[i][j - 1]);
          table[i][j] = 1 + best;
          arrows.push({from: [i - 1, j - 1], to: [i, j]});
          status = 'Substitute/insert/delete: 1 + min(' + table[i - 1][j - 1] + ', ' + table[i - 1][j] + ', ' + table[i][j - 1] + ') = ' + table[i][j] + '.';
        }
        push(i, j, roles, arrows, status);
      }
    }
    push(n, m, {[n + ',' + m]: 'success'}, [], 'The edit distance is ' + table[n][m] + '.');
    return frames;
  }

  /* ------------------------------------------------------------------ advanced DP */

  function tspBitmask(w) {
    const n = w.length;
    if (n === 0) return {cost: 0, tour: [], states: 0};
    if (n === 1) return {cost: 0, tour: [0, 0], states: 1, dp: [[0]]};
    const size = 1 << n;
    const dp = [];
    const parent = [];
    for (let mask = 0; mask < size; mask += 1) {
      dp.push(new Array(n).fill(Infinity));
      parent.push(new Array(n).fill(-1));
    }
    dp[1][0] = 0;
    let states = 0;
    for (let mask = 1; mask < size; mask += 1) {
      for (let last = 0; last < n; last += 1) {
        if (!(mask & (1 << last)) || dp[mask][last] === Infinity) continue;
        states += 1;
        for (let next = 0; next < n; next += 1) {
          if (mask & (1 << next)) continue;
          const nextMask = mask | (1 << next);
          const candidate = dp[mask][last] + w[last][next];
          if (candidate < dp[nextMask][next]) {
            dp[nextMask][next] = candidate;
            parent[nextMask][next] = last;
          }
        }
      }
    }
    let best = Infinity;
    let last = -1;
    for (let v = 1; v < n; v += 1) {
      const candidate = dp[size - 1][v] + w[v][0];
      if (candidate < best) { best = candidate; last = v; }
    }
    const tour = [];
    let mask = size - 1;
    let cur = last;
    while (cur !== -1) {
      tour.push(cur);
      const p = parent[mask][cur];
      mask ^= 1 << cur;
      cur = p;
    }
    tour.reverse();
    tour.push(0);
    return {cost: best, tour: tour, states: states, dp: dp};
  }

  function tspBrute(w) {
    const n = w.length;
    const rest = [];
    for (let i = 1; i < n; i += 1) rest.push(i);
    let best = Infinity;
    let bestTour = null;
    const used = new Array(n).fill(false);
    const current = [0];
    function rec() {
      if (current.length === n) {
        let cost = 0;
        for (let i = 0; i < n; i += 1) cost += w[current[i]][current[(i + 1) % n]];
        if (cost < best) { best = cost; bestTour = current.concat([0]); }
        return;
      }
      for (const v of rest) {
        if (used[v]) continue;
        used[v] = true; current.push(v);
        rec();
        current.pop(); used[v] = false;
      }
    }
    rec();
    return {cost: best, tour: bestTour};
  }

  function tspFrames(w) {
    const n = w.length;
    const size = 1 << n;
    const dp = [];
    for (let mask = 0; mask < size; mask += 1) dp.push(new Array(n).fill(null));
    dp[1][0] = 0;
    const frames = [];
    function push(mask, roles, status) {
      frames.push({
        cells: dp.map(function (row) { return row.slice(); }),
        roles: roles || {},
        rowLabels: Array.from({length: size}, function (_, m) { return m.toString(2).padStart(n, '0'); }),
        colLabels: Array.from({length: n}, function (_, v) { return 'v' + v; }),
        mask: mask,
        status: status,
        title: 'Held–Karp table'
      });
    }
    push(1, {'1,0': 'active'}, 'Base: mask {0} ends at vertex 0 with cost 0.');
    for (let mask = 1; mask < size; mask += 1) {
      for (let last = 0; last < n; last += 1) {
        if (dp[mask][last] === null) continue;
        for (let next = 0; next < n; next += 1) {
          if (mask & (1 << next)) continue;
          const nextMask = mask | (1 << next);
          const candidate = dp[mask][last] + w[last][next];
          if (dp[nextMask][next] === null || candidate < dp[nextMask][next]) {
            dp[nextMask][next] = candidate;
            push(nextMask, {[nextMask + ',' + next]: 'active'}, 'Extend mask ' + mask + ' ending at ' + last + ' to vertex ' + next + ' at cost ' + candidate + '.');
          }
        }
      }
    }
    let best = Infinity;
    let bestLast = -1;
    for (let v = 1; v < n; v += 1) {
      const candidate = dp[size - 1][v] + w[v][0];
      if (candidate < best) { best = candidate; bestLast = v; }
    }
    push(size - 1, {[size - 1 + ',' + bestLast]: 'success'}, 'All masks filled; the best tour closes through vertex ' + bestLast + ' with cost ' + best + '.');
    return frames;
  }

  function matrixChain(dims) {
    const n = dims.length - 1;
    const cost = [];
    const split = [];
    for (let i = 0; i < n; i += 1) {
      cost.push(new Array(n).fill(0));
      split.push(new Array(n).fill(-1));
    }
    for (let len = 2; len <= n; len += 1) {
      for (let i = 0; i + len - 1 < n; i += 1) {
        const j = i + len - 1;
        cost[i][j] = Infinity;
        for (let k = i; k < j; k += 1) {
          const candidate = cost[i][k] + cost[k + 1][j] + dims[i] * dims[k + 1] * dims[j + 1];
          if (candidate < cost[i][j]) { cost[i][j] = candidate; split[i][j] = k; }
        }
      }
    }
    function order(i, j) {
      if (i === j) return 'A' + (i + 1);
      return '(' + order(i, split[i][j]) + order(split[i][j] + 1, j) + ')';
    }
    return {cost: cost, split: split, order: n ? order(0, n - 1) : '', table: cost, n: n};
  }

  function matrixChainBrute(dims) {
    const n = dims.length - 1;
    const memo = new Map();
    function rec(i, j) {
      if (i === j) return 0;
      const key = i + ',' + j;
      if (memo.has(key)) return memo.get(key);
      let best = Infinity;
      for (let k = i; k < j; k += 1) {
        best = Math.min(best, rec(i, k) + rec(k + 1, j) + dims[i] * dims[k + 1] * dims[j + 1]);
      }
      memo.set(key, best);
      return best;
    }
    return rec(0, n - 1);
  }

  function matrixChainFrames(dims) {
    const n = dims.length - 1;
    const cost = [];
    const split = [];
    for (let i = 0; i < n; i += 1) { cost.push(new Array(n).fill(null)); split.push(new Array(n).fill(null)); }
    for (let i = 0; i < n; i += 1) cost[i][i] = 0;
    const frames = [];
    function push(status, active) {
      frames.push({
        cells: cost.map(function (row) { return row.slice(); }),
        roles: active ? {[active]: 'active'} : {},
        rowLabels: Array.from({length: n}, function (_, i) { return 'A' + (i + 1); }),
        colLabels: Array.from({length: n}, function (_, j) { return 'A' + (j + 1); }),
        status: status,
        title: 'Matrix-chain cost table'
      });
    }
    push('Single matrices cost 0 along the diagonal.', null);
    for (let len = 2; len <= n; len += 1) {
      for (let i = 0; i + len - 1 < n; i += 1) {
        const j = i + len - 1;
        cost[i][j] = Infinity;
        let bestK = i;
        let explanation = [];
        for (let k = i; k < j; k += 1) {
          const candidate = cost[i][k] + cost[k + 1][j] + dims[i] * dims[k + 1] * dims[j + 1];
          explanation.push('k=' + k + ': ' + candidate);
          if (candidate < cost[i][j]) { cost[i][j] = candidate; bestK = k; }
        }
        split[i][j] = bestK;
        push('Interval ' + (i + 1) + '..' + (j + 1) + ': min of ' + explanation.join(', ') + ' is ' + cost[i][j] + ' at k=' + bestK + '.', i + ',' + j);
      }
    }
    push('Full product costs ' + cost[0][n - 1] + '; split at ' + (split[0][n - 1] + 1) + '.', '0,' + (n - 1));
    return frames;
  }

  function matrixChainTree(dims) {
    const result = matrixChain(dims);
    const nodes = [];
    let nextId = 0;
    function build(i, j, parent) {
      const id = 'p' + nextId;
      nextId += 1;
      const node = {id: id, parent: parent, label: i === j ? 'A' + (i + 1) : '×', depth: 0};
      nodes.push(node);
      if (i !== j) {
        const k = result.split[i][j];
        const left = build(i, k, id);
        const right = build(k + 1, j, id);
        node.children = [left, right];
      }
      return id;
    }
    const root = build(0, result.n - 1, null);
    return {nodes: nodes, root: root, result: result};
  }

  function treeIndependentSet(parent, weights) {
    const n = parent.length;
    const children = Array.from({length: n}, function () { return []; });
    let root = 0;
    for (let i = 0; i < n; i += 1) {
      if (parent[i] === -1 || parent[i] === null) root = i;
      else children[parent[i]].push(i);
    }
    const take = new Array(n).fill(0);
    const skip = new Array(n).fill(0);
    const choice = new Array(n).fill(false);
    function rec(u) {
      take[u] = weights[u];
      skip[u] = 0;
      for (const v of children[u]) {
        rec(v);
        take[u] += skip[v];
        skip[u] += Math.max(take[v], skip[v]);
      }
      choice[u] = take[u] > skip[u];
    }
    rec(root);
    const chosen = [];
    function collect(u, parentTaken) {
      if (parentTaken) { collectChildren(u, true); return; }
      if (take[u] > skip[u]) { chosen.push(u); collectChildren(u, true); }
      else collectChildren(u, false);
    }
    function collectChildren(u, taken) {
      for (const v of children[u]) {
        if (taken) collectChildren(v, false);
        else collect(v, false);
      }
    }
    collect(root, false);
    return {value: Math.max(take[root], skip[root]), chosen: chosen, take: take, skip: skip};
  }

  function treeISBrute(parent, weights) {
    const n = parent.length;
    let best = 0;
    for (let mask = 0; mask < (1 << n); mask += 1) {
      let ok = true;
      let sum = 0;
      for (let i = 0; i < n; i += 1) {
        if (!(mask & (1 << i))) continue;
        sum += weights[i];
        if (parent[i] !== -1 && (mask & (1 << parent[i]))) ok = false;
      }
      if (ok) best = Math.max(best, sum);
    }
    return best;
  }

  function monotoneJumps(cost, k) {
    const n = cost.length;
    const dp = new Array(n).fill(Infinity);
    const parent = new Array(n).fill(-1);
    const deque = [];
    const frames = [];
    dp[0] = cost[0];
    deque.push(0);
    function push(i, status) {
      frames.push({
        dp: dp.map(function (x) { return x === Infinity ? null : x; }),
        deque: deque.slice(),
        parent: parent.slice(),
        index: i,
        status: status,
        title: 'Monotone-queue DP'
      });
    }
    push(0, 'dp[0] = ' + cost[0] + '; the deque holds index 0.');
    for (let i = 1; i < n; i += 1) {
      while (deque.length && deque[0] < i - k) deque.shift();
      dp[i] = dp[deque[0]] + cost[i];
      parent[i] = deque[0];
      while (deque.length && dp[deque[deque.length - 1]] >= dp[i]) deque.pop();
      deque.push(i);
      push(i, 'Window [' + Math.max(0, i - k) + ', ' + i + ']: the front is ' + parent[i] + ' with dp ' + dp[parent[i]] + ', so dp[' + i + '] = ' + dp[i] + '.');
    }
    return {dp: dp, parent: parent, frames: frames};
  }

  function fibCallTree(n) {
    const nodes = [];
    const frames = [];
    const cache = new Map();
    let nextId = 0;
    let calls = 0;
    let hits = 0;
    function build(k, parent, depth) {
      const id = 'f' + nextId;
      nextId += 1;
      calls += 1;
      const cached = cache.has(k);
      if (cached) hits += 1;
      const node = {id: id, parent: parent, label: 'F(' + k + ')', depth: depth, badge: cached ? 'hit' : ''};
      nodes.push(node);
      if (k <= 1) {
        cache.set(k, k);
        node.role = 'success';
        node.badge = String(k);
      } else if (cached) {
        node.role = 'candidate';
        node.badge = 'cache=' + cache.get(k);
      } else {
        const left = build(k - 1, id, depth + 1);
        const right = build(k - 2, id, depth + 1);
        node.children = [left, right];
        cache.set(k, cache.get(k - 1) + cache.get(k - 2));
        node.badge = 'v=' + cache.get(k);
      }
      return id;
    }
    const root = build(n, null, 0);
    frames.push({
      nodes: nodes.map(function (node) {
        const copy = {id: node.id, parent: node.parent, label: node.label, badge: node.badge};
        if (node.role) copy.role = node.role;
        return copy;
      }),
      calls: calls, hits: hits,
      status: 'Memoised F(' + n + ') evaluates ' + calls + ' nodes and hits the cache ' + hits + ' times.',
      title: 'Call tree of memoised Fibonacci'
    });
    return {nodes: nodes, root: root, frames: frames, calls: calls, hits: hits, value: fibMemo(n).value};
  }

  dsa.paradigms = {
    subsets: subsets,
    permutations: permutations,
    nQueens: nQueens,
    nQueensTree: nQueensTree,
    nQueensFrames: nQueensFrames,
    subsetsTree: subsetsTree,
    subsetsFrames: subsetsFrames,
    subsetSum: subsetSum,
    mergeSort: mergeSort,
    mergeSortTrace: mergeSortTrace,
    mergeTree: mergeTree,
    maxSubarrayDC: maxSubarrayDC,
    maxSubarrayKadane: maxSubarrayKadane,
    power: power,
    karatsuba: karatsuba,
    karatsubaLevels: karatsubaLevels,
    intervalSchedule: intervalSchedule,
    intervalFrames: intervalFrames,
    intervalBrute: intervalBrute,
    fractionalKnapsack: fractionalKnapsack,
    huffman: huffman,
    huffmanFrames: huffmanFrames,
    huffmanOptimal: huffmanOptimal,
    coinGreedy: coinGreedy,
    coinChangeDP: coinChangeDP,
    fibMemo: fibMemo,
    fibTable: fibTable,
    knapsack01: knapsack01,
    lcs: lcs,
    editDistance: editDistance,
    lis: lis,
    knapsackFrames: knapsackFrames,
    lcsFrames: lcsFrames,
    editFrames: editFrames,
    tspBitmask: tspBitmask,
    tspBrute: tspBrute,
    tspFrames: tspFrames,
    matrixChain: matrixChain,
    matrixChainBrute: matrixChainBrute,
    matrixChainFrames: matrixChainFrames,
    matrixChainTree: matrixChainTree,
    treeIndependentSet: treeIndependentSet,
    treeISBrute: treeISBrute,
    monotoneJumps: monotoneJumps,
    fibCallTree: fibCallTree
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
