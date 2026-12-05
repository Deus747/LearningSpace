/*!
 * LearningSpace DSA — AVL and red-black insertion traces.
 * `Lab.dsa.balanced` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.balanced.traceAvlInsert(keys, key) -> Frame[]
 *       keys are inserted in order to build the initial AVL tree, then key is inserted.
 *       Frame: {nodes, path, current, rotation, done, message}; nodes carry {id,label,parent,bf,height}.
 *   Lab.dsa.balanced.avlHeight(keys) -> height
 *   Lab.dsa.balanced.avlInorder(keys) -> sorted keys
 *   Lab.dsa.balanced.traceRbInsert(keys, key) -> Frame[]
 *       Frame: {nodes, path, current, action, done, message}; nodes carry {id,label,parent,color}.
 *   Lab.dsa.balanced.rbValid(nodes) -> boolean
 *       Checks the five red-black properties from a frame's node list (null leaves excluded).
 *   Lab.dsa.balanced.minimalAvlNodes(h) -> F_{h+3} - 1
 *   Lab.dsa.balanced.rotationAnatomy(kind) -> {before, after, broken}  kind in LL|RR|LR|RL
 *   Lab.dsa.balanced.minimalAvlTree(h) -> root; toMinimalNodes(root) -> nodes
 *   Lab.dsa.balanced.balancedHeightSeries(maxN) -> [{n, bst, avl, rb}]
 *   Lab.dsa.balanced.rbPaths(keys, {breakProperty}) -> {nodes, paths, counts, equal, valid}
 *
 * Duplicate keys are rejected by both trees.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function height(node) {
    return node === null ? 0 : node.height;
  }

  function update(node) {
    node.height = 1 + Math.max(height(node.left), height(node.right));
  }

  function balanceFactor(node) {
    return node === null ? 0 : height(node.left) - height(node.right);
  }

  function avlNode(key) {
    return {key: key, left: null, right: null, height: 1};
  }

  function rotateRight(y) {
    const x = y.left;
    y.left = x.right;
    x.right = y;
    update(y);
    update(x);
    return x;
  }

  function rotateLeft(x) {
    const y = x.right;
    x.right = y.left;
    y.left = x;
    update(x);
    update(y);
    return y;
  }

  function avlInsert(node, key, frames) {
    if (node === null) return avlNode(key);
    if (key === node.key) throw new RangeError('duplicate key ' + key);
    if (key < node.key) node.left = avlInsert(node.left, key, frames);
    else node.right = avlInsert(node.right, key, frames);
    update(node);
    const bf = balanceFactor(node);
    if (bf > 1 && key < node.left.key) {
      const result = rotateRight(node);
      frames.push({rotation: 'LL', pivot: node.key, message: 'Left-left at ' + node.key + ': rotate right around ' + node.key + '.'});
      return result;
    }
    if (bf < -1 && key > node.right.key) {
      const result = rotateLeft(node);
      frames.push({rotation: 'RR', pivot: node.key, message: 'Right-right at ' + node.key + ': rotate left around ' + node.key + '.'});
      return result;
    }
    if (bf > 1 && key > node.left.key) {
      node.left = rotateLeft(node.left);
      const result = rotateRight(node);
      frames.push({rotation: 'LR', pivot: node.key, message: 'Left-right at ' + node.key + ': rotate left on the left child, then right around ' + node.key + '.'});
      return result;
    }
    if (bf < -1 && key < node.right.key) {
      node.right = rotateRight(node.right);
      const result = rotateLeft(node);
      frames.push({rotation: 'RL', pivot: node.key, message: 'Right-left at ' + node.key + ': rotate right on the right child, then left around ' + node.key + '.'});
      return result;
    }
    return node;
  }

  function toAvlNodes(root) {
    const out = [];
    (function walk(node, parent, side) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, side: side, bf: balanceFactor(node), height: node.height});
      walk(node.left, String(node.key), 'left');
      walk(node.right, String(node.key), 'right');
    })(root, null);
    return out;
  }

  function avlInorder(keys) {
    let root = null;
    for (const key of keys) root = avlInsert(root, key, []);
    const out = [];
    (function walk(node) {
      if (node === null) return;
      walk(node.left);
      out.push(node.key);
      walk(node.right);
    })(root);
    return out;
  }

  function avlHeight(keys) {
    let root = null;
    for (const key of keys) root = avlInsert(root, key, []);
    return root === null ? -1 : root.height - 1;
  }

  function traceAvlInsert(keys, key) {
    let root = null;
    const frames = [];
    for (const initial of keys) {
      if (root === null) root = avlNode(initial);
      else root = avlInsert(root, initial, []);
    }
    frames.push({nodes: toAvlNodes(root), path: [], current: null, rotation: null, done: false, message: 'Insert ' + key + ' into an AVL tree of ' + keys.length + ' nodes; every node shows its balance factor.'});
    if (root !== null && avlContains(root, key)) {
      frames.push({nodes: toAvlNodes(root), path: [], current: String(key), rotation: null, done: true, message: key + ' is already present; AVL insertion rejects duplicates.'});
      return frames;
    }
    const rotations = [];
    root = avlInsert(root, key, rotations);
    for (const rotation of rotations) {
      frames.push({nodes: toAvlNodes(root), path: [], current: String(rotation.pivot), rotation: rotation.rotation, done: false, message: rotation.message});
    }
    frames.push({nodes: toAvlNodes(root), path: [], current: String(key), rotation: rotations.length === 0 ? null : rotations[rotations.length - 1].rotation, done: true, message: rotations.length === 0 ? 'Inserted ' + key + '; every balance factor is in {−1, 0, 1}, so no rotation was needed.' : 'Inserted ' + key + ' and rebalanced with ' + rotations.map(function (r) { return r.rotation; }).join(', ') + '; every balance factor is in {−1, 0, 1}.'});
    return frames;
  }

  function avlContains(root, key) {
    let node = root;
    while (node !== null) {
      if (node.key === key) return true;
      node = key < node.key ? node.left : node.right;
    }
    return false;
  }

  function minimalAvlNodes(h) {
    const f = [0, 1];
    for (let i = 2; i <= h + 3; i += 1) f.push(f[i - 1] + f[i - 2]);
    return f[h + 3] - 1;
  }

  function rbNode(key) {
    return {key: key, color: 'red', left: null, right: null, parent: null};
  }

  function rbRotateLeft(root, x) {
    const y = x.right;
    x.right = y.left;
    if (y.left !== null) y.left.parent = x;
    y.parent = x.parent;
    if (x.parent === null) root = y;
    else if (x === x.parent.left) x.parent.left = y;
    else x.parent.right = y;
    y.left = x;
    x.parent = y;
    return root;
  }

  function rbRotateRight(root, x) {
    const y = x.left;
    x.left = y.right;
    if (y.right !== null) y.right.parent = x;
    y.parent = x.parent;
    if (x.parent === null) root = y;
    else if (x === x.parent.right) x.parent.right = y;
    else x.parent.left = y;
    y.right = x;
    x.parent = y;
    return root;
  }

  function toRbNodes(root) {
    const out = [];
    (function walk(node, parent, side) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, side: side, color: node.color});
      walk(node.left, String(node.key), 'left');
      walk(node.right, String(node.key), 'right');
    })(root, null);
    return out;
  }

  function rbInsert(root, key, frames, path) {
    const fresh = rbNode(key);
    if (root === null) {
      fresh.color = 'black';
      return fresh;
    }
    let node = root;
    let parent = null;
    while (node !== null) {
      parent = node;
      path.push(String(node.key));
      if (key === node.key) throw new RangeError('duplicate key ' + key);
      node = key < node.key ? node.left : node.right;
    }
    fresh.parent = parent;
    if (key < parent.key) parent.left = fresh;
    else parent.right = fresh;
    frames.push({nodes: toRbNodes(root), action: 'attach', message: 'Attach ' + key + ' as a red leaf under ' + parent.key + '.'});
    let current = fresh;
    while (current.parent !== null && current.parent.color === 'red') {
      const grandparent = current.parent.parent;
      if (current.parent === grandparent.left) {
        const uncle = grandparent.right;
        if (uncle !== null && uncle.color === 'red') {
          current.parent.color = 'black';
          uncle.color = 'black';
          grandparent.color = 'red';
          frames.push({nodes: toRbNodes(root), action: 'recolour', message: 'Parent and uncle of ' + current.key + ' are red: recolour both black and the grandparent ' + grandparent.key + ' red.'});
          current = grandparent;
        } else {
          if (current === current.parent.right) {
            current = current.parent;
            root = rbRotateLeft(root, current);
            frames.push({nodes: toRbNodes(root), action: 'rotate-left', message: 'Left-right case at ' + current.key + ': rotate left around ' + current.key + '.'});
          }
          current.parent.color = 'black';
          grandparent.color = 'red';
          root = rbRotateRight(root, grandparent);
          frames.push({nodes: toRbNodes(root), action: 'rotate-right', message: 'Recolour and rotate right around ' + grandparent.key + '.'});
        }
      } else {
        const uncle = grandparent.left;
        if (uncle !== null && uncle.color === 'red') {
          current.parent.color = 'black';
          uncle.color = 'black';
          grandparent.color = 'red';
          frames.push({nodes: toRbNodes(root), action: 'recolour', message: 'Parent and uncle of ' + current.key + ' are red: recolour both black and the grandparent ' + grandparent.key + ' red.'});
          current = grandparent;
        } else {
          if (current === current.parent.left) {
            current = current.parent;
            root = rbRotateRight(root, current);
            frames.push({nodes: toRbNodes(root), action: 'rotate-right', message: 'Right-left case at ' + current.key + ': rotate right around ' + current.key + '.'});
          }
          current.parent.color = 'black';
          grandparent.color = 'red';
          root = rbRotateLeft(root, grandparent);
          frames.push({nodes: toRbNodes(root), action: 'rotate-left', message: 'Recolour and rotate left around ' + grandparent.key + '.'});
        }
      }
    }
    root.color = 'black';
    return root;
  }

  function traceRbInsert(keys, key) {
    let root = null;
    const dummy = [];
    for (const initial of keys) root = rbInsert(root, initial, dummy, []);
    if (root !== null && rbContains(root, key)) {
      return [{nodes: toRbNodes(root), path: [], current: String(key), action: 'reject', done: true, message: key + ' is already present; red-black insertion rejects duplicates.'}];
    }
    const frames = [{nodes: toRbNodes(root), path: [], current: null, action: 'start', done: false, message: 'Insert ' + key + ' into a red-black tree and restore the five properties.'}];
    const path = [];
    root = rbInsert(root, key, frames, path);
    for (const frame of frames) {
      frame.path = path.slice();
      frame.current = String(key);
      frame.done = false;
    }
    frames.push({nodes: toRbNodes(root), path: path.slice(), current: String(key), action: 'done', done: true, message: 'Inserted ' + key + '; the root is black, no red node has a red child, and every root-to-null path has the same black height.'});
    return frames;
  }

  function rbContains(root, key) {
    let node = root;
    while (node !== null) {
      if (node.key === key) return true;
      node = key < node.key ? node.left : node.right;
    }
    return false;
  }

  function rbValid(nodes) {
    const byId = new Map();
    for (const node of nodes) byId.set(node.id, node);
    const children = new Map();
    for (const node of nodes) children.set(node.id, []);
    let rootId = null;
    for (const node of nodes) {
      if (node.parent === null) rootId = node.id;
      else {
        if (!children.has(node.parent)) return false;
        children.get(node.parent).push(node.id);
      }
    }
    if (rootId === null) return nodes.length === 0;
    if (byId.get(rootId).color !== 'black') return false;
    for (const node of nodes) {
      if (node.color === 'red') {
        for (const child of children.get(node.id)) if (byId.get(child).color === 'red') return false;
      }
    }
    const memo = new Map();
    function blackHeight(id) {
      if (id === null) return 1;
      if (memo.has(id)) return memo.get(id);
      const kids = children.get(id);
      if (kids.length > 2) return -1;
      const leftId = kids[0] === undefined ? null : kids[0];
      const rightId = kids[1] === undefined ? null : kids[1];
      const left = blackHeight(leftId);
      const right = blackHeight(rightId);
      if (left < 0 || right < 0 || left !== right) return -1;
      const value = left + (byId.get(id).color === 'black' ? 1 : 0);
      memo.set(id, value);
      return value;
    }
    return blackHeight(rootId) > 0;
  }


  /* ------------------------------------------------------------------ *
   * Teaching additions: rotation anatomy, minimal trees, height series,
   * red-black path black-heights.
   * ------------------------------------------------------------------ */

  function plainNode(key) {
    return {key: key, left: null, right: null, height: 1};
  }

  function plainBuild(keys) {
    function attach(node, key) {
      if (node === null) return plainNode(key);
      if (key < node.key) node.left = attach(node.left, key);
      else node.right = attach(node.right, key);
      return node;
    }
    let root = null;
    for (const key of keys) root = attach(root, key);
    if (root !== null) heightOf(root);
    return root;
  }

  function heightOf(node) {
    if (node === null) return 0;
    node.height = 1 + Math.max(heightOf(node.left), heightOf(node.right));
    return node.height;
  }

  function factorOf(node) {
    return node === null ? 0 : (node.left === null ? 0 : node.left.height) - (node.right === null ? 0 : node.right.height);
  }

  function plainNodes(root) {
    const out = [];
    (function walk(node, parent, side) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, side: side,
        height: node.height - 1, bf: factorOf(node)});
      walk(node.left, String(node.key), 'left');
      walk(node.right, String(node.key), 'right');
    })(root, null);
    return out;
  }

  function rotationAnatomy(kind) {
    const specs = {
      LL: {keys: [30, 20, 10], pivot: 30, label: 'Left-left: right rotation at 30'},
      RR: {keys: [10, 20, 30], pivot: 10, label: 'Right-right: left rotation at 10'},
      LR: {keys: [30, 10, 20], pivot: 30, label: 'Left-right: left at 10, then right at 30'},
      RL: {keys: [10, 30, 20], pivot: 10, label: 'Right-left: right at 30, then left at 10'}
    };
    const spec = specs[kind];
    if (!spec) throw new RangeError('unknown rotation case ' + kind);
    let root = plainBuild(spec.keys);
    const before = {rootKey: root.key, nodes: plainNodes(root), height: root.height - 1};
    let broken = null;
    if (kind === 'LL') {
      root = rotateRight(root);
    } else if (kind === 'RR') {
      root = rotateLeft(root);
    } else if (kind === 'LR') {
      const single = rotateRight(plainBuild(spec.keys));
      heightOf(single);
      broken = {rootKey: single.key, nodes: plainNodes(single), height: single.height - 1,
        badId: String(single.key), badBf: factorOf(single)};
      root = plainBuild(spec.keys);
      root.left = rotateLeft(root.left);
      root = rotateRight(root);
    } else {
      const single = rotateLeft(plainBuild(spec.keys));
      heightOf(single);
      broken = {rootKey: single.key, nodes: plainNodes(single), height: single.height - 1,
        badId: String(single.key), badBf: factorOf(single)};
      root = plainBuild(spec.keys);
      root.right = rotateRight(root.right);
      root = rotateLeft(root);
    }
    heightOf(root);
    return {kind: kind, label: spec.label, before: before,
      after: {rootKey: root.key, nodes: plainNodes(root), height: root.height - 1}, broken: broken};
  }

  function minimalAvlTree(h) {
    let seq = 0;
    function build(height) {
      const node = {key: 0, id: 'm' + (seq += 1), left: null, right: null, height: 1};
      if (height === 0) return node;
      if (height === 1) {
        node.left = build(0);
      } else {
        node.left = build(height - 1);
        node.right = build(height - 2);
      }
      node.height = 1 + Math.max(node.left === null ? 0 : node.left.height, node.right === null ? 0 : node.right.height);
      return node;
    }
    if (h < 0) return null;
    const root = build(h);
    // In-order keys 1..n so that the drawing is a BST.
    let next = 0;
    (function label(node) {
      if (node === null) return;
      label(node.left);
      next += 1;
      node.key = next;
      label(node.right);
    })(root);
    return root;
  }

  function toMinimalNodes(root) {
    const out = [];
    (function walk(node, parent, side) {
      if (node === null) return;
      out.push({id: node.id, label: String(node.key), parent: parent, side: side,
        height: node.height - 1, bf: (node.left === null ? 0 : node.left.height) - (node.right === null ? 0 : node.right.height)});
      walk(node.left, node.id, 'left');
      walk(node.right, node.id, 'right');
    })(root, null);
    return out;
  }

  function rbBuild(keys) {
    let root = null;
    for (const key of keys) root = rbInsert(root, key, [], []);
    return root;
  }

  function rbPaths(keys, options) {
    let root = rbBuild(keys);
    heightOfRb(root);
    let broken = null;
    if (options && options.breakProperty) {
      const leaves = [];
      (function walk(node) {
        if (node === null) return;
        if (node.left === null && node.right === null) leaves.push(node);
        walk(node.left);
        walk(node.right);
      })(root);
      const blackLeaf = leaves.find(function (node) { return node.color === 'black'; });
      if (blackLeaf) {
        blackLeaf.color = 'red';
        broken = String(blackLeaf.key);
      }
    }
    const paths = [];
    (function walk(node, trail, blacks, side) {
      if (node === null) {
        paths.push({nodes: trail.slice(), blacks: blacks + 1, side: side});
        return;
      }
      trail.push(node.key);
      walk(node.left, trail, blacks + (node.color === 'black' ? 1 : 0), 'left');
      walk(node.right, trail, blacks + (node.color === 'black' ? 1 : 0), 'right');
      trail.pop();
    })(root, [], 0, null);
    const counts = paths.map(function (path) { return path.blacks; });
    return {nodes: toRbNodes(root), paths: paths, counts: counts,
      equal: counts.every(function (count) { return count === counts[0]; }),
      blackHeight: counts[0], broken: broken, valid: rbValid(toRbNodes(root))};
  }

  function heightOfRb(root) {
    return root === null ? -1 : 1 + Math.max(heightOfRb(root.left), heightOfRb(root.right));
  }

  function balancedHeightSeries(maxN) {
    const out = [];
    for (let n = 1; n <= maxN; n += 1) {
      const keys = [];
      for (let i = 1; i <= n; i += 1) keys.push(i);
      const bst = plainBuild(keys);
      out.push({n: n, bst: bst.height - 1, avl: avlHeight(keys), rb: heightOfRb(rbBuild(keys))});
    }
    return out;
  }

  dsa.balanced = {
    rotationAnatomy: rotationAnatomy,
    minimalAvlTree: minimalAvlTree,
    toMinimalNodes: toMinimalNodes,
    rbBuild: rbBuild,
    rbPaths: rbPaths,
    balancedHeightSeries: balancedHeightSeries,
    traceAvlInsert: traceAvlInsert,
    avlHeight: avlHeight,
    avlInorder: avlInorder,
    traceRbInsert: traceRbInsert,
    rbValid: rbValid,
    minimalAvlNodes: minimalAvlNodes
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
