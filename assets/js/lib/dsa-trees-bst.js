/*!
 * LearningSpace DSA — binary search trees, traversals and operation traces.
 * `Lab.dsa.bst` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.bst.build(keys) -> root | null
 *   Lab.dsa.bst.insert(root, key) -> {root, inserted}
 *   Lab.dsa.bst.remove(root, key) -> {root, removed}
 *   Lab.dsa.bst.contains(root, key) -> boolean
 *   Lab.dsa.bst.inorder(root) / preorder / postorder / levelorder -> key[]
 *   Lab.dsa.bst.height(root) -> edges (-1 for empty, 0 for a leaf)
 *   Lab.dsa.bst.size(root) -> number of nodes
 *   Lab.dsa.bst.toNodes(root) -> [{id, label, parent}] for drawing
 *   Lab.dsa.bst.traceInsert(keys, key) -> Frame[]
 *   Lab.dsa.bst.traceSearch(keys, key) -> Frame[]
 *   Lab.dsa.bst.traceDelete(keys, key) -> Frame[]
 *   Lab.dsa.bst.traceTraversal(keys, kind) -> Frame[]  kind in pre|in|post|level
 *   Lab.dsa.bst.traceTraversalWalk(keys, kind) -> Frame[]  visit path + frontier + output
 *   Lab.dsa.bst.traceDeleteCase(keys, key) -> Frame[]  leaf / one-child / two-child with successor
 *   Lab.dsa.bst.boundsInfo(keys, key) -> {path, found, interval}
 *   Lab.dsa.bst.violationsOf(root) -> {pairs, inorder, sorted, inversion}
 *   Lab.dsa.bst.heightSeries(sizes, seeds) -> [{n, sorted, random, randomHeights, log2}]
 *
 * Frame fields: {nodes, visited, path, current, result, done, message, kind}.
 * `nodes` is a plain snapshot suitable for a tree drawing; `visited` lists ids in
 * traversal order; `path` lists ids compared on the search path.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function makeNode(key) {
    return {key: key, left: null, right: null};
  }

  function insert(root, key) {
    const fresh = makeNode(key);
    if (root === null) return {root: fresh, inserted: true};
    let current = root;
    for (;;) {
      if (key === current.key) return {root: root, inserted: false};
      if (key < current.key) {
        if (current.left === null) { current.left = fresh; return {root: root, inserted: true}; }
        current = current.left;
      } else {
        if (current.right === null) { current.right = fresh; return {root: root, inserted: true}; }
        current = current.right;
      }
    }
  }

  function build(keys) {
    let root = null;
    for (const key of keys) root = insert(root, key).root;
    return root;
  }

  function contains(root, key) {
    let current = root;
    while (current !== null) {
      if (key === current.key) return true;
      current = key < current.key ? current.left : current.right;
    }
    return false;
  }

  function minimum(node) {
    let current = node;
    while (current.left !== null) current = current.left;
    return current;
  }

  function removeNode(node, key) {
    if (node === null) return {node: null, removed: false};
    if (key < node.key) {
      const result = removeNode(node.left, key);
      node.left = result.node;
      return {node: node, removed: result.removed};
    }
    if (key > node.key) {
      const result = removeNode(node.right, key);
      node.right = result.node;
      return {node: node, removed: result.removed};
    }
    if (node.left === null) return {node: node.right, removed: true};
    if (node.right === null) return {node: node.left, removed: true};
    const successor = minimum(node.right);
    node.key = successor.key;
    const result = removeNode(node.right, successor.key);
    node.right = result.node;
    return {node: node, removed: true};
  }

  function remove(root, key) {
    const result = removeNode(root, key);
    return {root: result.node, removed: result.removed};
  }

  function inorder(root) {
    const out = [];
    (function walk(node) {
      if (node === null) return;
      walk(node.left);
      out.push(node.key);
      walk(node.right);
    })(root);
    return out;
  }

  function preorder(root) {
    const out = [];
    (function walk(node) {
      if (node === null) return;
      out.push(node.key);
      walk(node.left);
      walk(node.right);
    })(root);
    return out;
  }

  function postorder(root) {
    const out = [];
    (function walk(node) {
      if (node === null) return;
      walk(node.left);
      walk(node.right);
      out.push(node.key);
    })(root);
    return out;
  }

  function levelorder(root) {
    const out = [];
    if (root === null) return out;
    const queue = [root];
    while (queue.length > 0) {
      const node = queue.shift();
      out.push(node.key);
      if (node.left !== null) queue.push(node.left);
      if (node.right !== null) queue.push(node.right);
    }
    return out;
  }

  function height(root) {
    if (root === null) return -1;
    return 1 + Math.max(height(root.left), height(root.right));
  }

  function size(root) {
    if (root === null) return 0;
    return 1 + size(root.left) + size(root.right);
  }

  function toNodes(root) {
    const out = [];
    (function walk(node, parent, side) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, side: side});
      walk(node.left, String(node.key), 'left');
      walk(node.right, String(node.key), 'right');
    })(root, null);
    return out;
  }

  function idsOnPath(root, key) {
    const path = [];
    let current = root;
    while (current !== null) {
      path.push(String(current.key));
      if (key === current.key) break;
      current = key < current.key ? current.left : current.right;
    }
    return path;
  }

  function traceSearch(keys, key) {
    const root = build(keys);
    const frames = [];
    const path = [];
    let current = root;
    frames.push({nodes: toNodes(root), visited: [], path: [], current: null, result: false, done: false, message: 'Search for ' + key + ' from the root.'});
    while (current !== null) {
      path.push(String(current.key));
      const found = current.key === key;
      frames.push({
        nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: String(current.key),
        result: found, done: found,
        message: found ? 'Found ' + key + ' at node ' + key + ' after ' + path.length + ' comparisons.' :
          'Compare ' + key + ' with ' + current.key + ': go ' + (key < current.key ? 'left' : 'right') + '.'
      });
      if (found) return frames;
      current = key < current.key ? current.left : current.right;
    }
    frames.push({
      nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: null,
      result: false, done: true,
      message: key + ' is absent after ' + path.length + ' comparisons; a search would insert it at the null link reached.'
    });
    return frames;
  }

  function traceInsert(keys, key) {
    const root = build(keys);
    if (root !== null && contains(root, key)) {
      return [{
        nodes: toNodes(root), visited: idsOnPath(root, key), path: idsOnPath(root, key), current: String(key),
        result: false, done: true, kind: 'insert',
        message: key + ' is already present; this implementation rejects duplicates.'
      }];
    }
    const frames = [];
    const path = [];
    frames.push({nodes: toNodes(root), visited: [], path: [], current: null, result: true, done: false, kind: 'insert', message: 'Insert ' + key + ' by walking from the root to a null link.'});
    if (root === null) {
      const newRoot = makeNode(key);
      frames.push({nodes: toNodes(newRoot), visited: [String(key)], path: [String(key)], current: String(key), result: true, done: true, kind: 'insert', message: 'The tree was empty: ' + key + ' becomes the root.'});
      return frames;
    }
    let current = root;
    for (;;) {
      path.push(String(current.key));
      const next = key < current.key ? current.left : current.right;
      if (next === null) {
        const attached = key < current.key ? 'left' : 'right';
        const fresh = makeNode(key);
        if (key < current.key) current.left = fresh;
        else current.right = fresh;
        frames.push({
          nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: String(key),
          result: true, done: true, kind: 'insert',
          message: 'The ' + attached + ' link of ' + current.key + ' is null; attach ' + key + ' there after ' + path.length + ' comparisons.'
        });
        return frames;
      }
      frames.push({
        nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: String(current.key),
        result: true, done: false, kind: 'insert',
        message: 'Compare ' + key + ' with ' + current.key + ': go ' + (key < current.key ? 'left' : 'right') + '.'
      });
      current = next;
    }
  }

  function traceDelete(keys, key) {
    const root = build(keys);
    if (!contains(root, key)) {
      const path = idsOnPath(root, key);
      return [{
        nodes: toNodes(root), visited: path, path: path, current: null, result: false, done: true, kind: 'delete',
        message: key + ' is absent after ' + path.length + ' comparisons; the tree is unchanged.'
      }];
    }
    const frames = [];
    const path = [];
    frames.push({nodes: toNodes(root), visited: [], path: [], current: null, result: true, done: false, kind: 'delete', message: 'Delete ' + key + ': first locate the node.'});
    let current = root;
    while (current.key !== key) {
      path.push(String(current.key));
      frames.push({
        nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: String(current.key),
        result: true, done: false, kind: 'delete',
        message: 'Compare ' + key + ' with ' + current.key + ': go ' + (key < current.key ? 'left' : 'right') + '.'
      });
      current = key < current.key ? current.left : current.right;
    }
    path.push(String(current.key));
    const node = current;
    const children = (node.left === null ? 0 : 1) + (node.right === null ? 0 : 1);
    if (children === 2) {
      const successor = minimum(node.right);
      frames.push({
        nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: String(node.key),
        result: true, done: false, kind: 'delete',
        message: 'Found ' + key + ' with two children; its in-order successor is ' + successor.key + ' (leftmost node of the right subtree).'
      });
      node.key = successor.key;
      node.right = removeNode(node.right, successor.key).node;
      frames.push({
        nodes: toNodes(root), visited: path.slice(), path: path.slice(), current: String(successor.key),
        result: true, done: true, kind: 'delete',
        message: 'Copy the successor ' + successor.key + ' into the deleted node and remove the successor from the right subtree. The in-order sequence is unchanged.'
      });
    } else {
      const child = children === 1 ? (node.left !== null ? node.left : node.right) : null;
      const result = remove(root, key);
      frames.push({
        nodes: toNodes(result.root), visited: path.slice(), path: path.slice(), current: child === null ? null : String(child.key),
        result: true, done: true, kind: 'delete',
        message: children === 1
          ? 'The node has one child; splice the child into its parent link. The in-order sequence loses only ' + key + '.'
          : 'The node is a leaf; remove the link. The in-order sequence loses only ' + key + '.'
      });
    }
    return frames;
  }

  function traceTraversal(keys, kind) {
    const root = build(keys);
    const order = kind === 'pre' ? preorder(root) : kind === 'post' ? postorder(root) : kind === 'level' ? levelorder(root) : inorder(root);
    const frames = [{
      nodes: toNodes(root), visited: [], path: [], current: null, result: order.slice(), done: order.length === 0, kind: kind,
      message: 'Traverse in ' + kind + '-order; the visiting order is built one node per step.'
    }];
    const visited = [];
    for (const key of order) {
      visited.push(String(key));
      frames.push({
        nodes: toNodes(root), visited: visited.slice(), path: visited.slice(), current: String(key),
        result: order.slice(), done: visited.length === order.length, kind: kind,
        message: 'Visit ' + key + '; visited so far: ' + visited.join(', ') + '.'
      });
    }
    return frames;
  }

  /* ------------------------------------------------------------------ *
   * Teaching additions: the four traversals as walks with a frontier,
   * inherited bounds, the three deletion cases, validity pairs, height.
   * ------------------------------------------------------------------ */

  function toIdentNodes(root) {
    const out = [];
    (function walk(node, parent, side) {
      if (node === null) return;
      out.push({id: node.id, label: String(node.key), parent: parent, side: side});
      walk(node.left, node.id, 'left');
      walk(node.right, node.id, 'right');
    })(root, null);
    return out;
  }

  function buildIdent(keys) {
    function attach(node, key, id) {
      if (node === null) return {key: key, id: id, left: null, right: null};
      if (key < node.key) node.left = attach(node.left, key, id);
      else if (key > node.key) node.right = attach(node.right, key, id);
      return node;
    }
    let root = null;
    keys.forEach(function (key, index) { root = attach(root, key, 'n' + index); });
    return root;
  }

  function identInorder(root) {
    const out = [];
    (function walk(node) {
      if (node === null) return;
      walk(node.left);
      out.push(node.key);
      walk(node.right);
    })(root);
    return out;
  }

  function removeIdent(root, id) {
    if (root === null) return null;
    if (root.id === id) return root.left !== null ? root.left : root.right;
    root.left = removeIdent(root.left, id);
    root.right = removeIdent(root.right, id);
    return root;
  }

  function traceTraversalWalk(keys, kind) {
    const root = build(keys);
    const order = kind === 'pre' ? preorder(root) : kind === 'post' ? postorder(root) : kind === 'level' ? levelorder(root) : inorder(root);
    const parent = new Map();
    (function walk(node, up) {
      if (node === null) return;
      parent.set(node, up);
      walk(node.left, node);
      walk(node.right, node);
    })(root, null);
    function pathOf(node) {
      const out = [];
      let current = node;
      while (current !== null) { out.unshift(String(current.key)); current = parent.get(current); }
      return out;
    }
    function frontierText(list) { return list.length === 0 ? 'empty' : list.map(function (n) { return n.key; }).join(', '); }
    const labels = {in: 'stack of pending ancestors', pre: 'stack of nodes to visit', post: 'stack of open calls', level: 'queue of nodes to visit'};
    const frames = [{
      nodes: toNodes(root), current: null, path: [], visited: [], frontier: root === null ? [] : [String(root.key)],
      done: order.length === 0, kind: kind,
      message: root === null ? 'The tree is empty; the traversal produces no keys.' : 'Traverse in ' + (kind === 'in' ? 'in-order' : kind + '-order') + '. The ' + labels[kind] + ' starts with the root.'
    }];
    const visited = [];
    function emit(node, frontier) {
      visited.push(String(node.key));
      frames.push({
        nodes: toNodes(root), current: String(node.key), path: pathOf(node), visited: visited.slice(),
        frontier: frontier.map(function (n) { return String(n.key); }),
        done: visited.length === order.length, kind: kind,
        message: 'Visit ' + node.key + '; output is now ' + visited.join(', ') + '. ' + labels[kind] + ': ' + (frontier.length === 0 ? 'empty' : frontierText(frontier)) + '.'
      });
    }
    if (root !== null) {
      if (kind === 'level') {
        const queue = [root];
        while (queue.length > 0) {
          const node = queue.shift();
          emit(node, queue.slice());
          if (node.left !== null) queue.push(node.left);
          if (node.right !== null) queue.push(node.right);
        }
      } else if (kind === 'pre') {
        const stack = [root];
        while (stack.length > 0) {
          const node = stack.pop();
          emit(node, stack.slice());
          if (node.right !== null) stack.push(node.right);
          if (node.left !== null) stack.push(node.left);
        }
      } else if (kind === 'post') {
        const stack = [[root, false]];
        while (stack.length > 0) {
          const entry = stack.pop();
          const node = entry[0];
          if (entry[1]) {
            emit(node, stack.map(function (pair) { return pair[0]; }));
          } else {
            stack.push([node, true]);
            if (node.right !== null) stack.push([node.right, false]);
            if (node.left !== null) stack.push([node.left, false]);
          }
        }
      } else {
        const stack = [];
        let node = root;
        while (stack.length > 0 || node !== null) {
          while (node !== null) { stack.push(node); node = node.left; }
          const done = stack.pop();
          emit(done, stack.slice());
          node = done.right;
        }
      }
    }
    frames.push({
      nodes: toNodes(root), current: null, path: [], visited: visited.slice(), frontier: [], done: true, kind: kind,
      message: 'Traversal complete: ' + (visited.length === 0 ? 'no keys' : visited.join(', ')) + '.'
    });
    return frames;
  }

  function nodeIntervals(root) {
    const out = [];
    (function walk(node, lo, hi, parent, depth, side) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, side: side, lo: lo, hi: hi, depth: depth});
      walk(node.left, lo, node.key, String(node.key), depth + 1, 'left');
      walk(node.right, node.key, hi, String(node.key), depth + 1, 'right');
    })(root, null, null, null, 0);
    return out;
  }

  function boundsInfo(keys, key) {
    const root = build(keys);
    const path = [];
    let node = root;
    let lo = null;
    let hi = null;
    let found = false;
    while (node !== null) {
      const decision = node.key === key ? 'found' : key < node.key ? 'left' : 'right';
      path.push({id: String(node.key), key: node.key, lo: lo, hi: hi, decision: decision});
      if (decision === 'found') { found = true; break; }
      if (decision === 'left') hi = node.key;
      else lo = node.key;
      node = decision === 'left' ? node.left : node.right;
    }
    return {
      path: path, found: found, interval: [lo, hi], nodes: nodeIntervals(root),
      insertAs: node === null ? 'a null link' : 'the node reached'
    };
  }

  function traceDeleteCase(keys, key) {
    let root = buildIdent(keys);
    const frames = [];
    const path = [];
    let node = root;
    let comparisons = 0;
    function snap(extra) {
      return Object.assign({
        nodes: toIdentNodes(root), path: path.slice(), current: null, successor: null, caseName: null,
        inorder: identInorder(root), comparisons: comparisons, done: false, result: null
      }, extra || {});
    }
    frames.push(snap({message: 'Delete ' + key + ': first locate the node by the ordering comparisons.'}));
    while (node !== null) {
      comparisons += 1;
      path.push(node.id);
      const found = node.key === key;
      frames.push(snap({
        current: node.id,
        message: found ? 'Found ' + key + ' after ' + comparisons + ' comparisons.' : 'Compare ' + key + ' with ' + node.key + ': go ' + (key < node.key ? 'left' : 'right') + '.'
      }));
      if (found) break;
      node = key < node.key ? node.left : node.right;
    }
    const base = {comparisons: comparisons};
    if (node === null) {
      frames.push(snap(Object.assign({}, base, {done: true, message: key + ' is absent after ' + comparisons + ' comparisons; the tree is unchanged.'})));
      return frames;
    }
    const children = (node.left !== null ? 1 : 0) + (node.right !== null ? 1 : 0);
    const caseName = children === 2 ? 'two children' : children === 1 ? 'one child' : 'leaf';
    frames.push(snap(Object.assign({}, base, {current: node.id, caseName: caseName,
      message: caseName === 'leaf' ? 'The node is a leaf: unlink it.' :
        caseName === 'one child' ? 'The node has one child: splice the child into its parent link.' :
          'The node has two children: replace it by its in-order successor, the minimum of the right subtree.'})));
    if (children === 2) {
      let successor = node.right;
      frames.push(snap(Object.assign({}, base, {current: node.id, successor: successor.id, caseName: caseName,
        message: 'The successor is the minimum of the right subtree: start at its root ' + successor.key + ' and descend leftwards.'})));
      while (successor.left !== null) {
        successor = successor.left;
        frames.push(snap(Object.assign({}, base, {current: node.id, successor: successor.id, caseName: caseName,
          message: 'Descend left to ' + successor.key + '; the minimum is the leftmost node.'})));
      }
      const successorKey = successor.key;
      frames.push(snap(Object.assign({}, base, {current: node.id, successor: successor.id, caseName: caseName,
        message: 'Successor is ' + successorKey + '; it is greater than every key in the left subtree and smaller than the rest of the right subtree.'})));
      node.key = successorKey;
      frames.push(snap(Object.assign({}, base, {current: node.id, successor: successor.id, successorKey: successorKey, caseName: caseName,
        message: 'Copy ' + successorKey + ' into the node with id ' + node.id + '. The in-order sequence is still complete; the successor now appears twice.'})));
      root = removeIdent(root, successor.id);
      frames.push(snap(Object.assign({}, base, {current: node.id, successorKey: successorKey, caseName: caseName, done: true,
        result: {inorder: identInorder(root), removed: key},
        message: 'Remove the successor node (it had no left child); the in-order sequence is the original with ' + key + ' deleted.'})));
    } else {
      root = removeIdent(root, node.id);
      frames.push(snap(Object.assign({}, base, {done: true,
        result: {inorder: identInorder(root), removed: key},
        message: 'Unlink the node; the in-order sequence is the original with ' + key + ' deleted.'})));
    }
    return frames;
  }

  function fromSpec(spec) {
    if (spec === null || spec === undefined) return null;
    return {key: spec.key, left: fromSpec(spec.left), right: fromSpec(spec.right)};
  }

  function violationsOf(root) {
    const pairs = [];
    const order = [];
    (function walk(node) {
      if (node === null) return;
      walk(node.left);
      order.push(node.key);
      walk(node.right);
    })(root);
    (function scan(node, ancestors) {
      if (node === null) return;
      for (const ancestor of ancestors) {
        if (ancestor.branch === 'left' && node.key > ancestor.key) {
          pairs.push({ancestor: String(ancestor.key), descendant: String(node.key), branch: 'left',
            message: node.key + ' lies in the left subtree of ' + ancestor.key + ' but is greater.'});
        }
        if (ancestor.branch === 'right' && node.key < ancestor.key) {
          pairs.push({ancestor: String(ancestor.key), descendant: String(node.key), branch: 'right',
            message: node.key + ' lies in the right subtree of ' + ancestor.key + ' but is smaller.'});
        }
      }
      scan(node.left, ancestors.concat({key: node.key, branch: 'left'}));
      scan(node.right, ancestors.concat({key: node.key, branch: 'right'}));
    })(root, []);
    let inversion = -1;
    for (let i = 0; i + 1 < order.length; i += 1) if (order[i] >= order[i + 1]) { inversion = i; break; }
    return {pairs: pairs, inorder: order, sorted: inversion === -1, inversion: inversion,
      nodes: toNodes(root)};
  }

  function mulberry32(seed) {
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(values, seed) {
    const next = mulberry32(seed);
    const out = values.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      const swap = out[i]; out[i] = out[j]; out[j] = swap;
    }
    return out;
  }

  function heightSeries(sizes, seeds) {
    const seedList = seeds || [11, 23, 37, 41, 53];
    return sizes.map(function (n) {
      const keys = [];
      for (let i = 1; i <= n; i += 1) keys.push(i);
      const randomHeights = seedList.map(function (seed) {
        return height(build(shuffled(keys, seed)));
      });
      const mean = randomHeights.reduce(function (a, b) { return a + b; }, 0) / randomHeights.length;
      return {n: n, sorted: height(build(keys)), random: mean, randomHeights: randomHeights, log2: Math.log2(n)};
    });
  }

  dsa.bst = {
    traceTraversalWalk: traceTraversalWalk,
    traceDeleteCase: traceDeleteCase,
    boundsInfo: boundsInfo,
    nodeIntervals: nodeIntervals,
    fromSpec: fromSpec,
    violationsOf: violationsOf,
    heightSeries: heightSeries,
    build: build,
    insert: insert,
    remove: remove,
    contains: contains,
    inorder: inorder,
    preorder: preorder,
    postorder: postorder,
    levelorder: levelorder,
    height: height,
    size: size,
    toNodes: toNodes,
    traceInsert: traceInsert,
    traceSearch: traceSearch,
    traceDelete: traceDelete,
    traceTraversal: traceTraversal
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
