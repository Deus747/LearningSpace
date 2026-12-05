/*!
 * LearningSpace DSA — recursive segment trees and Fenwick trees.
 * `Lab.dsa.range` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.range.buildSegment(values) -> node | null
 *       node = {id, lo, hi, sum, left, right}; the range is half-open [lo, hi).
 *   Lab.dsa.range.segmentNodes(root) -> [{id, label, parent, lo, hi, sum}]
 *   Lab.dsa.range.segmentQuery(values, l, r) -> {sum, nodes: string[], comparisons}
 *   Lab.dsa.range.traceSegmentQuery(values, l, r) -> Frame[]
 *   Lab.dsa.range.traceSegmentUpdate(values, index, value) -> Frame[]
 *   Lab.dsa.range.lowbit(i) -> i & -i
 *   Lab.dsa.range.buildFenwick(values) -> tree (1-indexed, tree[0] = 0)
 *   Lab.dsa.range.fenwickPrefix(tree, i) -> sum of the first i values
 *   Lab.dsa.range.fenwickUpdate(tree, i, delta) -> mutates and returns tree
 *   Lab.dsa.range.traceFenwickPrefix(values, i) -> Frame[]
 *   Lab.dsa.range.traceFenwickUpdate(values, i, delta) -> Frame[]
 *   Lab.dsa.range.traceBuild(values) -> Frame[]  (bottom-up build order)
 *   Lab.dsa.range.traceLazy(values, l, r, delta, index) -> Frame[]
 *       Applies +delta to [l, r) with pending tags, then reads a[index].
 *   Lab.dsa.range.fenwickRanges(values) -> [{i, value, lowbit, lo, hi, parent, chain}]
 *   Lab.dsa.range.comparisonCounts(values, l, r, index) -> operation counts
 *
 * Segment frames: {nodes, selected, current, visited, sum, done, message}.
 * Fenwick frames: {tree, i, bit, sum, visited, done, message}.
 * Build frames: {nodes, computed, current, rootSum, done, message}.
 * Lazy frames: {nodes, values, current, tags, phase, value, done, message}.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function makeSegment(a, lo, hi, id, parent) {
    const node = {id: id, lo: lo, hi: hi, sum: 0, lazy: 0, left: null, right: null, parent: parent};
    if (hi - lo === 1) {
      node.sum = a[lo];
      return node;
    }
    const mid = (lo + hi) >>> 1;
    node.left = makeSegment(a, lo, mid, id + 'L', id);
    node.right = makeSegment(a, mid, hi, id + 'R', id);
    node.sum = node.left.sum + node.right.sum;
    return node;
  }

  function buildSegment(values) {
    return values.length === 0 ? null : makeSegment(values, 0, values.length, 'root', null);
  }

  function segmentNodes(root) {
    const out = [];
    (function walk(node) {
      if (node === null) return;
      out.push({id: node.id, label: String(node.sum), parent: node.parent, lo: node.lo, hi: node.hi, sum: node.sum});
      walk(node.left);
      walk(node.right);
    })(root);
    return out;
  }

  function tracedQuery(node, l, r, selected, visited, frames) {
    if (node === null || r <= node.lo || node.hi <= l) {
      if (node !== null) {
        visited.push(node.id);
        frames.push({current: node.id, message: 'Node ' + node.id + ' [' + node.lo + ', ' + node.hi + ') is disjoint from [' + l + ', ' + r + '); skip it.'});
      }
      return 0;
    }
    if (l <= node.lo && node.hi <= r) {
      selected.push(node.id);
      visited.push(node.id);
      frames.push({current: node.id, message: 'Node ' + node.id + ' [' + node.lo + ', ' + node.hi + ') lies wholly inside [' + l + ', ' + r + '); take its sum ' + node.sum + '.'});
      return node.sum;
    }
    visited.push(node.id);
    frames.push({current: node.id, message: 'Node ' + node.id + ' [' + node.lo + ', ' + node.hi + ') is partially covered; split it.'});
    return tracedQuery(node.left, l, r, selected, visited, frames) + tracedQuery(node.right, l, r, selected, visited, frames);
  }

  function segmentQuery(values, l, r) {
    const root = buildSegment(values);
    if (root === null) return {sum: 0, nodes: [], comparisons: 0};
    if (!(0 <= l && l <= r && r <= values.length)) throw new RangeError('range must satisfy 0 <= l <= r <= n');
    const selected = [];
    const visited = [];
    const frames = [];
    const sum = tracedQuery(root, l, r, selected, visited, frames);
    return {sum: sum, nodes: selected, comparisons: visited.length};
  }

  function traceSegmentQuery(values, l, r) {
    const root = buildSegment(values);
    if (!(0 <= l && l <= r && r <= values.length)) throw new RangeError('range must satisfy 0 <= l <= r <= n');
    const selected = [];
    const visited = [];
    const steps = [];
    const sum = root === null ? 0 : tracedQuery(root, l, r, selected, visited, steps);
    const frames = [{
      nodes: segmentNodes(root), selected: [], current: null, visited: [], sum: 0, done: false,
      message: 'Query the sum over [' + l + ', ' + r + '); decompose it into canonical segment-tree nodes.'
    }];
    let running = 0;
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      if (selected.indexOf(step.current) >= 0) {
        const node = segmentNodes(root).filter(function (n) { return n.id === step.current; })[0];
        running += node.sum;
      }
      frames.push({
        nodes: segmentNodes(root), selected: selected.filter(function (id, index) {
          return visited.indexOf(id) <= i;
        }), current: step.current, visited: visited.slice(0, i + 1), sum: running, done: i === steps.length - 1,
        message: step.message
      });
    }
    if (frames.length === 1) {
      frames[0].done = true;
      frames[0].sum = 0;
      frames[0].message = 'The tree is empty; the query sum is 0.';
    } else {
      frames[frames.length - 1].sum = sum;
      frames[frames.length - 1].done = true;
      frames[frames.length - 1].message = 'Query complete: the selected nodes sum to ' + sum + '.';
    }
    return frames;
  }

  function traceSegmentUpdate(values, index, value) {
    if (!(0 <= index && index < values.length)) throw new RangeError('index out of range');
    const a = values.slice();
    const frames = [];
    const rootBefore = buildSegment(a);
    frames.push({nodes: segmentNodes(rootBefore), selected: [], current: null, visited: [], sum: rootBefore === null ? 0 : rootBefore.sum, done: false,
      message: 'Set a[' + index + '] = ' + value + '; update every segment on the root-to-leaf path.'});
    a[index] = value;
    const rootAfter = buildSegment(a);
    const path = ['root'];
    let cursor = rootAfter;
    while (cursor.left !== null) {
      cursor = index < cursor.left.hi ? cursor.left : cursor.right;
      path.push(cursor.id);
    }
    for (let i = 1; i < path.length; i += 1) {
      frames.push({nodes: segmentNodes(rootAfter), selected: [path[i]], current: path[i], visited: path.slice(0, i + 1), sum: rootAfter.sum, done: false,
        message: 'Recompute segment ' + path[i] + ' from its children after the point update.'});
    }
    frames.push({nodes: segmentNodes(rootAfter), selected: [path[path.length - 1]], current: path[path.length - 1], visited: path, sum: rootAfter.sum, done: true,
      message: 'Update complete; the root sum is ' + rootAfter.sum + ' after ' + path.length + ' segment changes.'});
    return frames;
  }

  function lowbit(i) {
    return i & -i;
  }

  function buildFenwick(values) {
    const n = values.length;
    const tree = new Array(n + 1).fill(0);
    for (let i = 1; i <= n; i += 1) {
      tree[i] += values[i - 1];
      const parent = i + lowbit(i);
      if (parent <= n) tree[parent] += tree[i];
    }
    return tree;
  }

  function fenwickPrefix(tree, i) {
    let sum = 0;
    let index = i;
    while (index > 0) {
      sum += tree[index];
      index -= lowbit(index);
    }
    return sum;
  }

  function fenwickUpdate(tree, i, delta) {
    for (let index = i; index < tree.length; index += lowbit(index)) tree[index] += delta;
    return tree;
  }

  function traceFenwickPrefix(values, i) {
    if (!(0 <= i && i <= values.length)) throw new RangeError('prefix index out of range');
    const tree = buildFenwick(values);
    const frames = [{tree: tree.slice(), i: i, bit: null, sum: 0, visited: [], done: false, message: 'Prefix sum of the first ' + i + ' values: walk down by clearing the lowest set bit.'}];
    let index = i;
    let sum = 0;
    const visited = [];
    while (index > 0) {
      const bit = lowbit(index);
      visited.push(index);
      sum += tree[index];
      frames.push({tree: tree.slice(), i: index, bit: bit, sum: sum, visited: visited.slice(), done: false,
        message: 'Add tree[' + index + '], which covers (' + (index - bit) + ', ' + index + '], to the sum; next index ' + (index - bit) + '.'});
      index -= bit;
    }
    frames.push({tree: tree.slice(), i: 0, bit: null, sum: sum, visited: visited.slice(), done: true,
      message: 'Prefix sum = ' + sum + ' after ' + visited.length + ' additions.'});
    return frames;
  }

  function traceFenwickUpdate(values, i, delta) {
    if (!(1 <= i && i <= values.length)) throw new RangeError('index out of range');
    const tree = buildFenwick(values);
    const frames = [{tree: tree.slice(), i: i, bit: null, sum: 0, visited: [], done: false, message: 'Add ' + delta + ' to a[' + i + ']; update tree indices by adding the lowest set bit.'}];
    const visited = [];
    let index = i;
    while (index < tree.length) {
      tree[index] += delta;
      visited.push(index);
      frames.push({tree: tree.slice(), i: index, bit: lowbit(index), sum: 0, visited: visited.slice(), done: false,
        message: 'tree[' + index + '] += ' + delta + '; next index ' + (index + lowbit(index)) + '.'});
      index += lowbit(index);
    }
    frames.push({tree: tree.slice(), i: values.length + 1, bit: null, sum: 0, visited: visited.slice(), done: true,
      message: 'Update complete after ' + visited.length + ' tree changes; total sum is ' + fenwickPrefix(tree, values.length) + '.'});
    return frames;
  }

  function traceBuild(values) {
    if (values.length === 0) {
      return [{nodes: [], computed: [], current: null, rootSum: 0, done: true, message: 'The array is empty; there is no tree to build.'}];
    }
    const root = buildSegment(values);
    const computed = new Set();
    const masked = function () {
      return segmentNodes(root).map(function (node) {
        return computed.has(node.id) ? node : {id: node.id, label: '?', parent: node.parent, lo: node.lo, hi: node.hi, sum: 0};
      });
    };
    const frames = [{nodes: masked(), computed: [], current: null, rootSum: 0, done: false,
      message: 'Build bottom-up: every leaf copies one array value, then each internal node adds its two children.'}];
    const visit = function (node) {
      if (node === null) return;
      visit(node.left);
      visit(node.right);
      computed.add(node.id);
      frames.push({nodes: masked(), computed: Array.from(computed), current: node.id, rootSum: computed.has('root') ? root.sum : 0, done: false,
        message: node.left === null
          ? 'Leaf [' + node.lo + ', ' + node.hi + ') copies a[' + node.lo + '] = ' + node.sum + '.'
          : 'Combine [' + node.lo + ', ' + node.hi + '): ' + node.left.sum + ' + ' + node.right.sum + ' = ' + node.sum + '.'});
    };
    visit(root);
    const last = frames[frames.length - 1];
    last.done = true;
    last.message = 'Build complete: ' + computed.size + ' nodes, root sum ' + root.sum + '.';
    return frames;
  }

  function lazyNodes(root) {
    const out = [];
    (function walk(node) {
      if (node === null) return;
      out.push({id: node.id, label: String(node.sum), parent: node.parent, lo: node.lo, hi: node.hi, sum: node.sum,
        lazy: node.lazy, badge: node.lazy === 0 ? '' : 'tag +' + node.lazy});
      walk(node.left);
      walk(node.right);
    })(root);
    return out;
  }

  function lazyValues(node, pending) {
    if (node === null) return [];
    if (node.left === null) return [node.sum + pending];
    const next = pending + node.lazy;
    return lazyValues(node.left, next).concat(lazyValues(node.right, next));
  }

  function lazyTagCount(root) {
    let count = 0;
    (function walk(node) {
      if (node === null) return;
      if (node.lazy !== 0) count += 1;
      walk(node.left);
      walk(node.right);
    })(root);
    return count;
  }

  function traceLazy(values, l, r, delta, index) {
    if (values.length === 0) throw new RangeError('a lazy trace needs at least one value');
    if (!(0 <= l && l < r && r <= values.length)) throw new RangeError('range must satisfy 0 <= l < r <= n');
    if (!(0 <= index && index < values.length)) throw new RangeError('index out of range');
    const root = buildSegment(values);
    let value = null;
    const snap = function (current, message, phase, done) {
      return {nodes: lazyNodes(root), values: lazyValues(root, 0), current: current, tags: lazyTagCount(root),
        phase: phase, value: value, done: !!done, message: message};
    };
    const frames = [snap(null, 'Array before the update: ' + values.join(', ') + '. Every node has tag 0.', 'update', false)];
    const push = function (node) {
      if (node === null || node.lazy === 0) return false;
      const d = node.lazy;
      for (const child of [node.left, node.right]) {
        child.sum += d * (child.hi - child.lo);
        child.lazy += d;
      }
      node.lazy = 0;
      return true;
    };
    const apply = function (node) {
      if (node === null || r <= node.lo || node.hi <= l) return;
      if (l <= node.lo && node.hi <= r) {
        const length = node.hi - node.lo;
        node.sum += delta * length;
        node.lazy += delta;
        frames.push(snap(node.id, 'Node [' + node.lo + ', ' + node.hi + ') lies inside [' + l + ', ' + r +
          '): sum += ' + delta + '·' + length + ' = ' + (delta * length) + '; tag += ' + delta + '.', 'update', false));
        return;
      }
      if (push(node)) {
        frames.push(snap(node.id, 'Push the pending tag to both children before descending into [' + node.lo + ', ' + node.hi + ').', 'update', false));
      }
      apply(node.left);
      apply(node.right);
      node.sum = node.left.sum + node.right.sum;
      frames.push(snap(node.id, 'Recompute [' + node.lo + ', ' + node.hi + ') from its children: ' + node.sum + '.', 'update', false));
    };
    apply(root);
    frames.push(snap(null, 'Update finished: root sum ' + root.sum + ', ' + lazyTagCount(root) + ' pending tag' +
      (lazyTagCount(root) === 1 ? '' : 's') + '. Now read a[' + index + '].', 'query', false));
    let cursor = root;
    while (cursor.left !== null) {
      if (push(cursor)) {
        frames.push(snap(cursor.id, 'Point query pushes the tag at [' + cursor.lo + ', ' + cursor.hi + ') to its children.', 'query', false));
      }
      cursor = index < cursor.left.hi ? cursor.left : cursor.right;
    }
    value = cursor.sum;
    frames.push(snap(cursor.id, 'The leaf [' + index + ', ' + (index + 1) + ') holds ' + value + '.', 'query', true));
    return frames;
  }

  function fenwickChain(i, n) {
    const out = [];
    let index = i;
    while (index <= n && index > 0) {
      out.push(index);
      index += lowbit(index);
    }
    return out;
  }

  function fenwickRanges(values) {
    const tree = buildFenwick(values);
    const n = values.length;
    return values.map(function (_, index) {
      const i = index + 1;
      const bit = lowbit(i);
      return {
        i: i, value: tree[i], lowbit: bit, lo: i - bit, hi: i,
        parent: i + bit <= n ? i + bit : null, chain: fenwickChain(i, n)
      };
    });
  }

  function prefixSteps(i) {
    let count = 0;
    while (i > 0) {
      count += 1;
      i -= lowbit(i);
    }
    return count;
  }

  function comparisonCounts(values, l, r, index) {
    const n = values.length;
    if (!(0 <= l && l <= r && r <= n)) throw new RangeError('range must satisfy 0 <= l <= r <= n');
    if (!(0 <= index && index < n)) throw new RangeError('index out of range');
    const root = buildSegment(values);
    let segmentUpdate = 0;
    let cursor = root;
    while (cursor !== null) {
      segmentUpdate += 1;
      if (cursor.left === null) break;
      cursor = index < cursor.left.hi ? cursor.left : cursor.right;
    }
    const query = segmentQuery(values, l, r);
    const tree = buildFenwick(values);
    const fenwickUpdate = fenwickChain(index + 1, n).length;
    return {
      n: n, l: l, r: r, index: index,
      segmentUpdate: segmentUpdate,
      segmentQuery: query.comparisons,
      segmentSelected: query.nodes.length,
      fenwickUpdate: fenwickUpdate,
      fenwickQuery: prefixSteps(r) + prefixSteps(l),
      fenwickPrefixes: [prefixSteps(r), prefixSteps(l)],
      prefixUpdate: n - index,
      prefixQuery: 1
    };
  }

  dsa.range = {
    buildSegment: buildSegment,
    segmentNodes: segmentNodes,
    segmentQuery: segmentQuery,
    traceSegmentQuery: traceSegmentQuery,
    traceSegmentUpdate: traceSegmentUpdate,
    traceBuild: traceBuild,
    traceLazy: traceLazy,
    lowbit: lowbit,
    buildFenwick: buildFenwick,
    fenwickPrefix: fenwickPrefix,
    fenwickUpdate: fenwickUpdate,
    traceFenwickPrefix: traceFenwickPrefix,
    traceFenwickUpdate: traceFenwickUpdate,
    fenwickRanges: fenwickRanges,
    comparisonCounts: comparisonCounts
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
