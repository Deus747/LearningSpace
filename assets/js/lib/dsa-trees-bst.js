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
    (function walk(node, parent) {
      if (node === null) return;
      out.push({id: String(node.key), label: String(node.key), parent: parent});
      walk(node.left, String(node.key));
      walk(node.right, String(node.key));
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

  dsa.bst = {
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
