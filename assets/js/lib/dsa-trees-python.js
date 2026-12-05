/*!
 * LearningSpace DSA — recursive versus explicit-stack traversal traces.
 * `Lab.dsa.pytrees` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.pytrees.chain(n) -> nodes
 *       A right-leaning chain 0 -> 1 -> ... -> n-1, represented as
 *       [{id,label,parent,side}] with side 'right' (or null for the root).
 *   Lab.dsa.pytrees.preorderIterative(n) -> key[]
 *   Lab.dsa.pytrees.traceIterative(n) -> Frame[]
 *   Lab.dsa.pytrees.traceRecursive(n, limit) -> Frame[]
 *       A frame is {nodes, visited, stack, current, depth, maxDepth, error, done, message}.
 *       The recursive trace stops with error = true when depth > limit.
 *   Lab.dsa.pytrees.balanced(n) -> nodes for keys 1..n laid out as a balanced BST
 *   Lab.dsa.pytrees.traceInorderGenerator(n) -> Frame[]
 *       Frame: {nodes, chain, output, current, done, message}
 *   Lab.dsa.pytrees.checkBST(nodes) -> {ok, violations, inorder, count}
 *   Lab.dsa.pytrees.bstNodes(kind) -> nodes for 'valid' or 'broken'
 *   Lab.dsa.pytrees.traceHeapOps(ops) -> Frame[]
 *       ops: [{op:'push', value} | {op:'pop'}]; frame: {hand, heap, extracted, ...}
 *   Lab.dsa.pytrees.depthSeries(maxN, limit) -> {points, limit}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function chain(n) {
    const out = [];
    for (let i = 0; i < n; i += 1) out.push({id: String(i), label: String(i), parent: i === 0 ? null : String(i - 1), side: i === 0 ? null : 'right'});
    return out;
  }

  function preorderIterative(n) {
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(i);
    return out;
  }

  function traceIterative(n) {
    const nodes = chain(n);
    const frames = [];
    const visited = [];
    const stack = [];
    let maxDepth = 0;
    frames.push({nodes: nodes, visited: [], stack: [], current: null, depth: 0, maxDepth: 0, error: false, done: false,
      message: 'Iterative pre-order of a right chain of ' + n + ' nodes: push the root, pop it, visit it and push its right child.'});
    if (n > 0) stack.push('0');
    while (stack.length > 0) {
      const id = stack.pop();
      const index = Number(id);
      visited.push(index);
      maxDepth = Math.max(maxDepth, stack.length + 1);
      frames.push({nodes: nodes, visited: visited.slice(), stack: stack.slice(), current: id, depth: stack.length + 1, maxDepth: maxDepth, error: false, done: false,
        message: 'Pop node ' + id + ' and visit it; the explicit stack holds ' + stack.length + ' node' + (stack.length === 1 ? '' : 's') + '.'});
      if (index + 1 < n) stack.push(String(index + 1));
    }
    frames.push({nodes: nodes, visited: visited.slice(), stack: [], current: null, depth: 0, maxDepth: maxDepth, error: false, done: true,
      message: 'Done: ' + visited.length + ' nodes visited; the maximum explicit-stack depth was ' + maxDepth + '.'});
    return frames;
  }

  function traceRecursive(n, limit) {
    const nodes = chain(n);
    const frames = [];
    const visited = [];
    let maxDepth = 0;
    frames.push({nodes: nodes, visited: [], stack: [], current: null, depth: 0, maxDepth: 0, error: false, done: false,
      message: 'Recursive pre-order with a call-depth limit of ' + limit + '; every call frame stays on the Python stack.'});
    let error = false;
    for (let i = 0; i < n; i += 1) {
      const depth = i + 1;
      maxDepth = Math.max(maxDepth, depth);
      if (depth > limit) {
        frames.push({nodes: nodes, visited: visited.slice(), stack: Array.from({length: depth}, function (_, k) { return String(k); }), current: String(i), depth: depth, maxDepth: maxDepth, error: true, done: true,
          message: 'Depth ' + depth + ' exceeds the limit ' + limit + ': recursion raises RecursionError before node ' + i + ' is visited.'});
        error = true;
        break;
      }
      visited.push(i);
      frames.push({nodes: nodes, visited: visited.slice(), stack: Array.from({length: depth}, function (_, k) { return String(k); }), current: String(i), depth: depth, maxDepth: maxDepth, error: false, done: i === n - 1,
        message: 'Call depth ' + depth + ': visit node ' + i + ' and recurse on its right child.'});
    }
    if (!error) {
      frames.push({nodes: nodes, visited: visited.slice(), stack: [], current: null, depth: 0, maxDepth: maxDepth, error: false, done: true,
        message: 'Done: ' + visited.length + ' nodes visited; the maximum call depth was ' + maxDepth + '.'});
    }
    return frames;
  }

  function balanced(n) {
    const out = [];
    const keys = [];
    for (let i = 1; i <= n; i += 1) keys.push(i);
    function build(lo, hi, parent, side) {
      if (lo >= hi) return null;
      const mid = Math.floor((lo + hi) / 2);
      const key = keys[mid];
      const id = String(key);
      out.push({id: id, label: id, parent: parent, side: side});
      build(lo, mid, id, 'left');
      build(mid + 1, hi, id, 'right');
      return id;
    }
    build(0, keys.length, null);
    return out;
  }

  function childMap(nodes) {
    const map = Object.create(null);
    for (const node of nodes) {
      const parent = node.parent === null || node.parent === undefined ? null : String(node.parent);
      if (parent === null) continue;
      if (!map[parent]) map[parent] = [];
      map[parent].push(String(node.id));
    }
    for (const key of Object.keys(map)) map[key].sort(function (a, b) { return Number(a) - Number(b); });
    return map;
  }

  function traceInorderGenerator(n) {
    const nodes = balanced(n);
    if (n === 0) return [{nodes: [], chain: [], output: [], current: null, done: true, message: 'The tree is empty; inorder yields nothing.'}];
    const kids = childMap(nodes);
    const root = String(nodes[0].id);
    const frames = [];
    const output = [];
    const chain = [];
    const snap = function (message, current, done) {
      return {nodes: nodes, chain: chain.map(function (entry) { return {id: entry.id, phase: entry.phase}; }),
        output: output.slice(), current: current, done: !!done, message: message};
    };
    frames.push(snap('Call ' + 'inorder(root)' + ': the outermost generator frame is entered before any value is emitted.', null, false));
    function walk(id) {
      chain.push({id: id, phase: 'left'});
      frames.push(snap('Enter the generator frame for node ' + id + '; it first delegates to its left child with yield from.', id, false));
      const children = kids[id] || [];
      if (children[0]) walk(children[0]);
      else frames.push(snap('Node ' + id + ' has no left child; its frame is ready to yield ' + id + '.', id, false));
      chain[chain.length - 1].phase = 'yield';
      output.push(Number(id));
      frames.push(snap('yield ' + id + ': the frame suspends at the yield and keeps its local node; ' + output.length + ' of ' + n + ' values emitted.', id, false));
      chain[chain.length - 1].phase = 'right';
      if (children[1]) walk(children[1]);
      chain.pop();
      frames.push(snap('Frame ' + id + ' is exhausted; the delegated caller resumes after its yield from.', null, false));
    }
    walk(root);
    frames.push(snap('Traversal complete: inorder emitted ' + output.join(', ') + '.', null, true));
    return frames;
  }

  function checkBST(nodes) {
    const byId = new Map();
    for (const node of nodes) byId.set(String(node.id), node);
    const kids = childMap(nodes);
    const violations = [];
    const order = [];
    function walk(id, low, high) {
      const node = byId.get(String(id));
      if (!node) return;
      const key = node.key !== undefined ? node.key : Number(node.label);
      if (!(low < key && key < high)) violations.push({id: String(id), key: key, low: low, high: high});
      const children = kids[String(id)] || [];
      if (children[0]) walk(children[0], low, key);
      order.push(key);
      if (children[1]) walk(children[1], key, high);
    }
    if (nodes.length) walk(String(nodes[0].id), -Infinity, Infinity);
    return {ok: violations.length === 0, violations: violations, inorder: order, count: nodes.length};
  }

  function bstNodes(kind) {
    if (kind === 'broken') {
      return [
        {id: '10', label: '10', parent: null},
        {id: '5', label: '5', parent: '10'},
        {id: '15', label: '15', parent: '10'},
        {id: '3', label: '3', parent: '5'},
        {id: '9', label: '9', parent: '5'},
        {id: '8', label: '8', parent: '15'},
        {id: '18', label: '18', parent: '15'}
      ];
    }
    return [
      {id: '10', label: '10', parent: null},
      {id: '5', label: '5', parent: '10'},
      {id: '15', label: '15', parent: '10'},
      {id: '3', label: '3', parent: '5'},
      {id: '9', label: '9', parent: '5'},
      {id: '12', label: '12', parent: '15'},
      {id: '18', label: '18', parent: '15'}
    ];
  }

  function maxSiftUp(a, i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent] >= a[i]) break;
      const temp = a[parent]; a[parent] = a[i]; a[i] = temp;
      i = parent;
    }
  }

  function maxSiftDown(a, i) {
    for (;;) {
      const left = 2 * i + 1;
      if (left >= a.length) return;
      let large = left;
      if (left + 1 < a.length && a[left + 1] > a[left]) large = left + 1;
      if (a[large] <= a[i]) return;
      const temp = a[large]; a[large] = a[i]; a[i] = temp;
      i = large;
    }
  }

  function minSiftUp(a, i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent] <= a[i]) break;
      const temp = a[parent]; a[parent] = a[i]; a[i] = temp;
      i = parent;
    }
  }

  function minSiftDown(a, i) {
    for (;;) {
      const left = 2 * i + 1;
      if (left >= a.length) return;
      let small = left;
      if (left + 1 < a.length && a[left + 1] < a[left]) small = left + 1;
      if (a[small] >= a[i]) return;
      const temp = a[small]; a[small] = a[i]; a[i] = temp;
      i = small;
    }
  }

  function traceHeapOps(ops) {
    const hand = [];
    const heap = [];
    const extracted = [];
    const frames = [{hand: [], heap: [], extracted: [], op: 'start', top: null, done: false,
      message: 'An empty max-heap and an empty heapq list of negated priorities: the two arrays are mirrors.'}];
    for (const item of ops) {
      if (item.op === 'push') {
        hand.push(item.value);
        maxSiftUp(hand, hand.length - 1);
        heap.push(-item.value);
        minSiftUp(heap, heap.length - 1);
        frames.push({hand: hand.slice(), heap: heap.map(function (v) { return -v; }), extracted: extracted.slice(),
          op: 'push ' + item.value, top: hand.length ? hand[0] : null, done: false,
          message: 'Push ' + item.value + ': the hand-written max-heap and heapq on negative priorities store the same order; top ' + hand[0] + '.'});
      } else {
        if (hand.length === 0) {
          frames.push({hand: [], heap: [], extracted: extracted.slice(), op: 'pop', top: null, done: true,
            message: 'Pop on an empty heap raises IndexError; the frame records the failed operation.'});
          continue;
        }
        const maximum = hand[0];
        const last = hand.pop();
        if (hand.length) { hand[0] = last; maxSiftDown(hand, 0); }
        const negated = heap[0];
        const negLast = heap.pop();
        if (heap.length) { heap[0] = negLast; minSiftDown(heap, 0); }
        extracted.push(-negated);
        frames.push({hand: hand.slice(), heap: heap.map(function (v) { return -v; }), extracted: extracted.slice(),
          op: 'pop', top: hand.length ? hand[0] : null, done: false,
          message: 'Pop returns ' + maximum + ': heapq pops ' + negated + ' (negated ' + maximum + '); both arrays remove the same root.'});
      }
    }
    const lastFrame = frames[frames.length - 1];
    lastFrame.done = true;
    lastFrame.message = 'Sequence complete: popped ' + extracted.join(', ') + '; the two arrays still agree.';
    return frames;
  }

  function depthSeries(maxN, limit) {
    const points = [];
    for (let n = 1; n <= maxN; n += 1) points.push({n: n, recursive: n, stack: 1, limit: limit});
    return {points: points, limit: limit};
  }

  dsa.pytrees = {
    chain: chain,
    preorderIterative: preorderIterative,
    traceIterative: traceIterative,
    traceRecursive: traceRecursive,
    balanced: balanced,
    traceInorderGenerator: traceInorderGenerator,
    checkBST: checkBST,
    bstNodes: bstNodes,
    traceHeapOps: traceHeapOps,
    depthSeries: depthSeries
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
