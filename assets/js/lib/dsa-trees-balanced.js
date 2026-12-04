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
    (function walk(node, parent) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, bf: balanceFactor(node), height: node.height});
      walk(node.left, String(node.key));
      walk(node.right, String(node.key));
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
    (function walk(node, parent) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent, color: node.color});
      walk(node.left, String(node.key));
      walk(node.right, String(node.key));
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

  dsa.balanced = {
    traceAvlInsert: traceAvlInsert,
    avlHeight: avlHeight,
    avlInorder: avlInorder,
    traceRbInsert: traceRbInsert,
    rbValid: rbValid,
    minimalAvlNodes: minimalAvlNodes
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
