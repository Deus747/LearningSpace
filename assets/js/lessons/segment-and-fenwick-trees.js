/*!
 * Lesson logic — DSA 25: segment and Fenwick trees.
 *
 * Pure API (Node-safe, no DOM):
 *   nextPowerOfTwo(n) -> number       smallest power of two >= n (1 for n <= 1).
 *   buildSegmentTree(values) -> {n, size, tree}
 *       1-indexed tree in a 2*size array; index 0 unused; padding leaves 0.
 *   nodeRange(index, size) -> [lo, hi]
 *       half-open array interval covered by heap node `index`.
 *   segmentQuery(structure, left, right) -> {sum, visited}
 *       half-open range sum; `visited` lists taken nodes in loop order.
 *   segmentQueryFrames(values, left, right) -> frame[]
 *       frame = {mode, kind, left, right, size, tree, l, r, nextL, nextR,
 *                nodes, sum, visited, roles, message}
 *       kind is 'start' | 'iteration' | 'done'; nodes is
 *       [{index, side, value, range}] with one or two nodes per iteration.
 *   pointAdd(structure, index, delta) -> {n, size, tree, path, oldValue,
 *       newValue, index, delta}; the input structure is not mutated.
 *   lowbit(i) -> number               i & -i for a positive integer.
 *   fenwickBuild(values) -> number[]  length n + 1; index 0 unused.
 *   fenwickPrefix(tree, count) -> number   sum of the first `count` values.
 *   fenwickRange(tree, left, right) -> number   half-open range sum.
 *   fenwickAdd(tree, index, delta) -> {tree, path, oldValue, newValue}
 *       zero-based index; returns a copy plus the touched 1-based slots.
 *   fenwickQueryFrames(values, left, right) -> frame[]
 *       frame = {mode, kind, left, right, tree, i, node, addValue, sumRight,
 *                sumLeft, result, visited, roles, message}
 *       kind is 'start' | 'prefix-right' | 'prefix-left' | 'done'.
 *
 * Frame shape is plain data so tests can assert exact node orders and sums.
 *
 * DOM (requires core.js, array-viz.js and tree-viz.js):
 *   Mounts #segment-and-fenwick-trees-lab once: mode select, two range
 *   sliders, TreeView for the segment tree, ArrayView for the Fenwick array,
 *   readouts, a Stepper, a visible legend and a live status line.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const SAMPLE = [5, 2, 7, 1, 3, 6, 4, 2];

  function checkValues(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    for (const value of values) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError('values must contain finite numbers');
      }
    }
  }

  function checkRange(n, left, right) {
    if (!Number.isInteger(left) || !Number.isInteger(right)) {
      throw new TypeError('left and right must be integers');
    }
    if (left < 0 || right > n || left > right) {
      throw new RangeError('need 0 <= left <= right <= ' + n);
    }
  }

  function nextPowerOfTwo(n) {
    if (!Number.isInteger(n) || n < 0) throw new RangeError('n must be a non-negative integer');
    let size = 1;
    while (size < n) size *= 2;
    return size;
  }

  function buildSegmentTree(values) {
    checkValues(values);
    const n = values.length;
    const size = nextPowerOfTwo(n);
    const tree = new Array(2 * size).fill(0);
    for (let i = 0; i < n; i += 1) tree[size + i] = values[i];
    for (let v = size - 1; v >= 1; v -= 1) {
      tree[v] = tree[2 * v] + tree[2 * v + 1];
    }
    return {n: n, size: size, tree: tree};
  }

  function checkStructure(structure) {
    if (!structure || !Array.isArray(structure.tree) ||
        !Number.isInteger(structure.size) || !Number.isInteger(structure.n)) {
      throw new TypeError('structure must come from buildSegmentTree');
    }
  }

  function nodeRange(index, size) {
    if (!Number.isInteger(index) || index < 1 || index >= 2 * size) {
      throw new RangeError('node index out of range');
    }
    const depth = Math.floor(Math.log2(index));
    const span = size / 2 ** depth;
    const start = (index - 2 ** depth) * span;
    return [start, start + span];
  }

  function segmentQuery(structure, left, right) {
    checkStructure(structure);
    checkRange(structure.n, left, right);
    const tree = structure.tree;
    let l = left + structure.size;
    let r = right + structure.size;
    let sum = 0;
    const visited = [];
    while (l < r) {
      if (l & 1) {
        sum += tree[l];
        visited.push(l);
        l += 1;
      }
      if (r & 1) {
        r -= 1;
        sum += tree[r];
        visited.push(r);
      }
      l = Math.floor(l / 2);
      r = Math.floor(r / 2);
    }
    return {sum: sum, visited: visited};
  }

  function segmentRoles(size, left, right, visited, active) {
    const roles = {};
    for (let i = left; i < right; i += 1) roles[size + i] = 'candidate';
    for (const node of visited) roles[node] = 'success';
    for (const node of active) roles[node] = 'active';
    return roles;
  }

  function rangeText(range) {
    return '[' + range[0] + ', ' + range[1] + ')';
  }

  function segmentQueryFrames(values, left, right) {
    const structure = buildSegmentTree(values);
    checkRange(structure.n, left, right);
    const size = structure.size;
    const tree = structure.tree;
    const frames = [];
    let l = left + size;
    let r = right + size;
    let sum = 0;
    const visited = [];

    frames.push({
      mode: 'segment',
      kind: 'start',
      left: left,
      right: right,
      size: size,
      tree: tree.slice(),
      l: l,
      r: r,
      nextL: l,
      nextR: r,
      nodes: [],
      sum: 0,
      visited: [],
      roles: segmentRoles(size, left, right, [], []),
      message: 'Query [' + left + ', ' + right + '): l = ' + l + ', r = ' + r +
        '; the loop stops when l >= r.'
    });

    while (l < r) {
      const beforeL = l;
      const beforeR = r;
      const nodes = [];
      if (l & 1) {
        nodes.push({index: l, side: 'left', value: tree[l], range: nodeRange(l, size)});
        sum += tree[l];
        visited.push(l);
        l += 1;
      }
      if (r & 1) {
        r -= 1;
        nodes.push({index: r, side: 'right', value: tree[r], range: nodeRange(r, size)});
        sum += tree[r];
        visited.push(r);
      }
      const nextL = Math.floor(l / 2);
      const nextR = Math.floor(r / 2);
      l = nextL;
      r = nextR;

      const parts = [];
      const leftNode = nodes.find(function (node) { return node.side === 'left'; });
      const rightNode = nodes.find(function (node) { return node.side === 'right'; });
      if (leftNode) {
        parts.push('l = ' + beforeL + ' is odd: take node ' + leftNode.index + ' ' +
          rangeText(leftNode.range) + ' = ' + leftNode.value + '; l becomes ' + (beforeL + 1) + '.');
      } else {
        parts.push('l = ' + beforeL + ' is even: skip the left boundary.');
      }
      if (rightNode) {
        parts.push('r = ' + beforeR + ' is odd: r becomes ' + (beforeR - 1) +
          ' and node ' + rightNode.index + ' ' + rangeText(rightNode.range) + ' = ' +
          rightNode.value + ' is taken.');
      } else {
        parts.push('r = ' + beforeR + ' is even: skip the right boundary.');
      }
      parts.push('Halve to l = ' + nextL + ', r = ' + nextR + '.');

      frames.push({
        mode: 'segment',
        kind: 'iteration',
        left: left,
        right: right,
        size: size,
        tree: tree.slice(),
        l: beforeL,
        r: beforeR,
        nextL: nextL,
        nextR: nextR,
        nodes: nodes,
        sum: sum,
        visited: visited.slice(),
        roles: segmentRoles(size, left, right, visited, nodes.map(function (node) { return node.index; })),
        message: parts.join(' ')
      });
    }

    frames.push({
      mode: 'segment',
      kind: 'done',
      left: left,
      right: right,
      size: size,
      tree: tree.slice(),
      l: l,
      r: r,
      nextL: l,
      nextR: r,
      nodes: [],
      sum: sum,
      visited: visited.slice(),
      roles: segmentRoles(size, left, right, visited, []),
      message: 'l = r = ' + l + '; the sum is ' + sum +
        (visited.length ? ' from node' + (visited.length === 1 ? ' ' : 's ') + visited.join(', ') : ' for the empty range') + '.'
    });
    return frames;
  }

  function pointAdd(structure, index, delta) {
    checkStructure(structure);
    if (!Number.isInteger(index) || index < 0 || index >= structure.n) {
      throw new RangeError('index must be in [0, ' + structure.n + ')');
    }
    if (typeof delta !== 'number' || !Number.isFinite(delta)) {
      throw new TypeError('delta must be a finite number');
    }
    const tree = structure.tree.slice();
    const leaf = structure.size + index;
    const oldValue = tree[leaf];
    tree[leaf] += delta;
    const path = [leaf];
    let v = Math.floor(leaf / 2);
    while (v >= 1) {
      tree[v] = tree[2 * v] + tree[2 * v + 1];
      path.push(v);
      v = Math.floor(v / 2);
    }
    return {
      n: structure.n,
      size: structure.size,
      tree: tree,
      path: path,
      oldValue: oldValue,
      newValue: tree[leaf],
      index: index,
      delta: delta
    };
  }

  function lowbit(i) {
    if (!Number.isInteger(i) || i <= 0) throw new RangeError('lowbit needs a positive integer');
    return i & -i;
  }

  function fenwickBuild(values) {
    checkValues(values);
    const n = values.length;
    const tree = [0].concat(values);
    for (let i = 1; i <= n; i += 1) {
      const parent = i + (i & -i);
      if (parent <= n) tree[parent] += tree[i];
    }
    return tree;
  }

  function checkFenwick(tree) {
    if (!Array.isArray(tree) || tree.length < 1) {
      throw new TypeError('tree must be a Fenwick array from fenwickBuild');
    }
  }

  function fenwickPrefix(tree, count) {
    checkFenwick(tree);
    const n = tree.length - 1;
    if (!Number.isInteger(count) || count < 0 || count > n) {
      throw new RangeError('count must be in [0, ' + n + ']');
    }
    let i = count;
    let total = 0;
    while (i > 0) {
      total += tree[i];
      i -= i & -i;
    }
    return total;
  }

  function fenwickRange(tree, left, right) {
    checkFenwick(tree);
    checkRange(tree.length - 1, left, right);
    return fenwickPrefix(tree, right) - fenwickPrefix(tree, left);
  }

  function fenwickAdd(tree, index, delta) {
    checkFenwick(tree);
    const n = tree.length - 1;
    if (!Number.isInteger(index) || index < 0 || index >= n) {
      throw new RangeError('index must be in [0, ' + n + ')');
    }
    if (typeof delta !== 'number' || !Number.isFinite(delta)) {
      throw new TypeError('delta must be a finite number');
    }
    const copy = tree.slice();
    const oldValue = fenwickPrefix(copy, index + 1) - fenwickPrefix(copy, index);
    const path = [];
    let i = index + 1;
    while (i <= n) {
      copy[i] += delta;
      path.push(i);
      i += i & -i;
    }
    return {tree: copy, path: path, oldValue: oldValue, newValue: oldValue + delta};
  }

  function fenwickRoles(tree, visited, active) {
    const roles = {0: 'inactive'};
    for (const node of visited) roles[node] = 'success';
    for (const node of active) roles[node] = 'active';
    return roles;
  }

  function fenwickQueryFrames(values, left, right) {
    const tree = fenwickBuild(values);
    checkRange(tree.length - 1, left, right);
    const frames = [];
    const visited = [];
    let sumRight = 0;
    let sumLeft = 0;

    frames.push({
      mode: 'fenwick',
      kind: 'start',
      left: left,
      right: right,
      tree: tree.slice(),
      i: right,
      node: null,
      addValue: null,
      sumRight: 0,
      sumLeft: 0,
      result: null,
      visited: [],
      roles: fenwickRoles(tree, [], []),
      message: 'Compute [' + left + ', ' + right + ') as prefix(' + right +
        ') - prefix(' + left + '). Start with i = ' + right + '.'
    });

    let i = right;
    while (i > 0) {
      const addValue = tree[i];
      sumRight += addValue;
      visited.push(i);
      const next = i - (i & -i);
      frames.push({
        mode: 'fenwick',
        kind: 'prefix-right',
        left: left,
        right: right,
        tree: tree.slice(),
        i: i,
        node: i,
        addValue: addValue,
        sumRight: sumRight,
        sumLeft: 0,
        result: null,
        visited: visited.slice(),
        roles: fenwickRoles(tree, visited.slice(0, -1), [i]),
        message: 'prefix(' + right + '): add tree[' + i + '] = ' + addValue +
          '; i becomes ' + next + '.' + (next === 0 ? ' prefix = ' + sumRight + '.' : '')
      });
      i = next;
    }

    i = left;
    while (i > 0) {
      const addValue = tree[i];
      sumLeft += addValue;
      visited.push(i);
      const next = i - (i & -i);
      frames.push({
        mode: 'fenwick',
        kind: 'prefix-left',
        left: left,
        right: right,
        tree: tree.slice(),
        i: i,
        node: i,
        addValue: addValue,
        sumRight: sumRight,
        sumLeft: sumLeft,
        result: null,
        visited: visited.slice(),
        roles: fenwickRoles(tree, visited.slice(0, -1), [i]),
        message: 'prefix(' + left + '): add tree[' + i + '] = ' + addValue +
          '; i becomes ' + next + '.' + (next === 0 ? ' prefix = ' + sumLeft + '.' : '')
      });
      i = next;
    }

    const result = sumRight - sumLeft;
    frames.push({
      mode: 'fenwick',
      kind: 'done',
      left: left,
      right: right,
      tree: tree.slice(),
      i: 0,
      node: null,
      addValue: null,
      sumRight: sumRight,
      sumLeft: sumLeft,
      result: result,
      visited: visited.slice(),
      roles: fenwickRoles(tree, visited, []),
      message: 'prefix(' + right + ') - prefix(' + left + ') = ' + sumRight +
        ' - ' + sumLeft + ' = ' + result + '.'
    });
    return frames;
  }

  Lab.lessons.segmentAndFenwickTrees = {
    nextPowerOfTwo: nextPowerOfTwo,
    buildSegmentTree: buildSegmentTree,
    nodeRange: nodeRange,
    segmentQuery: segmentQuery,
    segmentQueryFrames: segmentQueryFrames,
    pointAdd: pointAdd,
    lowbit: lowbit,
    fenwickBuild: fenwickBuild,
    fenwickPrefix: fenwickPrefix,
    fenwickRange: fenwickRange,
    fenwickAdd: fenwickAdd,
    fenwickQueryFrames: fenwickQueryFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function treeNodes(tree, size, roles) {
    const nodes = [];
    for (let v = 1; v < 2 * size; v += 1) {
      nodes.push({
        id: v,
        label: String(tree[v]),
        parent: v === 1 ? null : Math.floor(v / 2),
        role: roles[v],
        badge: String(v)
      });
    }
    return nodes;
  }

  function mountLab(rootNode) {
    const root = rootNode || document.getElementById('segment-and-fenwick-trees-lab');
    if (!root) return;
    const modeSelect = root.querySelector('#segment-and-fenwick-trees-mode');
    const leftInput = root.querySelector('#segment-and-fenwick-trees-left');
    const rightInput = root.querySelector('#segment-and-fenwick-trees-right');
    const leftOutput = root.querySelector('#segment-and-fenwick-trees-left-value');
    const rightOutput = root.querySelector('#segment-and-fenwick-trees-right-value');
    const resetButton = root.querySelector('#segment-and-fenwick-trees-reset');
    const treeHost = root.querySelector('#segment-and-fenwick-trees-tree');
    const bitsHost = root.querySelector('#segment-and-fenwick-trees-bits');
    const readoutHost = root.querySelector('#segment-and-fenwick-trees-readouts');
    const stepperHost = root.querySelector('#segment-and-fenwick-trees-steps');
    const legendHost = root.querySelector('#segment-and-fenwick-trees-legend');
    const statusEl = root.querySelector('#segment-and-fenwick-trees-status');
    if (!modeSelect || !leftInput || !rightInput || !treeHost || !bitsHost ||
        !readoutHost || !stepperHost || !legendHost) {
      return;
    }
    if (typeof Lab.TreeView !== 'function' || typeof Lab.ArrayView !== 'function' ||
        typeof Lab.Stepper !== 'function' || typeof Lab.readout !== 'function' ||
        typeof Lab.legend !== 'function') {
      return;
    }

    const treeView = new Lab.TreeView(treeHost, {nodeRadius: 15, levelHeight: 54, minGap: 6});
    const bitsView = new Lab.ArrayView(bitsHost, {showIndices: true, cell: 44, gap: 6});

    const nodesReadout = Lab.readout({label: 'nodes added', value: '0'});
    const accumulatorReadout = Lab.readout({label: 'accumulator', value: '0'});
    const resultReadout = Lab.readout({label: 'range sum', value: '–'});
    readoutHost.append(nodesReadout.root, accumulatorReadout.root, resultReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'node or block added on this step', glyph: '●'},
      {role: 'success', label: 'node or block already added', glyph: '✓'},
      {role: 'candidate', label: 'leaf inside the requested range', glyph: '◇'},
      {role: 'inactive', label: 'Fenwick index 0 (unused)', glyph: '–'}
    ]));

    function paint(frame) {
      if (!frame) return;
      if (frame.mode === 'segment') {
        treeHost.hidden = false;
        bitsHost.hidden = true;
        treeView.update({
          nodes: treeNodes(frame.tree, frame.size, frame.roles),
          caption: 'Segment tree: ' + (frame.kind === 'done'
            ? 'final nodes for [' + frame.left + ', ' + frame.right + '). '
            : 'query [' + frame.left + ', ' + frame.right + ') with l = ' + frame.l +
              ', r = ' + frame.r + '. ') + 'Small badges are node indices; leaves are a[i].'
        });
        accumulatorReadout.set(String(frame.sum));
        resultReadout.set(frame.kind === 'done' ? String(frame.sum) : '–');
      } else {
        treeHost.hidden = true;
        bitsHost.hidden = false;
        bitsView.update({
          values: frame.tree,
          roles: frame.roles,
          caption: 'Fenwick tree, 1-based: tree[i] covers ' +
            '(i - lowbit(i), i]. Index 0 is unused.'
        });
        const accumulator = frame.kind === 'prefix-left' ? frame.sumLeft : frame.sumRight;
        accumulatorReadout.set(String(accumulator));
        resultReadout.set(frame.kind === 'done' ? String(frame.result) : '–');
      }
      nodesReadout.set(String(frame.visited.length));
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function (frame) { return frame.message; }
    });

    function rebuild(event) {
      let left = Number(leftInput.value);
      let right = Number(rightInput.value);
      if (left > right) {
        if (event && event.target === rightInput) {
          left = right;
          leftInput.value = String(left);
        } else {
          right = left;
          rightInput.value = String(right);
        }
      }
      if (leftOutput) leftOutput.textContent = String(left);
      if (rightOutput) rightOutput.textContent = String(right);
      try {
        stepper.setFrames(modeSelect.value === 'fenwick'
          ? fenwickQueryFrames(SAMPLE, left, right)
          : segmentQueryFrames(SAMPLE, left, right));
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
      }
    }

    modeSelect.addEventListener('change', rebuild);
    leftInput.addEventListener('input', rebuild);
    rightInput.addEventListener('input', rebuild);
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        modeSelect.value = 'segment';
        leftInput.value = '2';
        rightInput.value = '5';
        rebuild();
      });
    }
    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('segment-and-fenwick-trees-lab', mountLab);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountLab(); });
  } else {
    mountLab();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
