/*!
 * Lesson logic — DSA 14: trees and binary search trees.
 *
 * Pure API (Node-safe, no DOM):
 *   SAMPLE_KEYS -> [8, 3, 10, 1, 6, 14, 4, 7, 13]
 *   buildBst(keys) -> root; duplicate keys are ignored
 *   insertKey(root, key) -> {root, inserted, comparisons}
 *   containsKey(root, key) -> {found, comparisons, path}
 *   deleteKey(root, key) -> {root, deleted, comparisons, successor,
 *                            successorSteps}
 *   inorder(root) | preorder(root) | postorder(root) | levelOrder(root) -> key[]
 *   height(root) -> edges on the longest root-to-leaf path; -1 for an empty tree
 *   size(root) -> node count
 *   isBst(root) -> boolean; checks the full lower/upper bound at every node
 *   treeNodes(root) -> [{id, label, parent}] for Lab.TreeView
 *   searchFrames(root, key) | insertFrames(root, key) | deleteFrames(root, key)
 *   bstFrames(root, op, key) -> frame[]
 *
 * A tree is a nested plain object {key, left, right}; `null` is the empty tree.
 * Keys must be finite numbers and are treated as unique. Every operation that
 * changes the tree rebuilds the visited path, so the input tree is never
 * mutated. `comparisons` counts visited non-null nodes, not pointer reads.
 * `successorSteps` counts edges followed to reach the in-order successor when
 * deleting a node with two children.
 *
 * Frame shape:
 *   {op, key, nodes, edgeRoles, pointers, comparisons, height, size,
 *    inorder, found, message}
 * `nodes` is a fresh Lab.TreeView node list per frame; roles are attached to
 * the nodes themselves. `edgeRoles` marks the edges of the visited path,
 * leaving ancestor node roles visible instead of overwriting them.
 *
 * DOM (requires core.js and tree-viz.js):
 *   Mounts #trees-and-bst-lab: TreeView, readouts, legend and a Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const SAMPLE_KEYS = [8, 3, 10, 1, 6, 14, 4, 7, 13];

  function makeNode(key, left, right) {
    return {key: key, left: left || null, right: right || null};
  }

  function checkKey(key) {
    if (typeof key !== 'number' || !Number.isFinite(key)) {
      throw new TypeError('key must be a finite number');
    }
  }

  function insertAt(node, key, stats) {
    if (node === null) {
      stats.inserted = true;
      return makeNode(key);
    }
    stats.comparisons += 1;
    if (key === node.key) {
      stats.inserted = false;
      return node;
    }
    if (key < node.key) {
      const left = insertAt(node.left, key, stats);
      return left === node.left ? node : makeNode(node.key, left, node.right);
    }
    const right = insertAt(node.right, key, stats);
    return right === node.right ? node : makeNode(node.key, node.left, right);
  }

  /** Insert a key without mutating the input tree. Duplicates are ignored. */
  function insertKey(root, key) {
    checkKey(key);
    const stats = {comparisons: 0, inserted: false};
    const next = insertAt(root || null, key, stats);
    return {root: next, inserted: stats.inserted, comparisons: stats.comparisons};
  }

  /** Build a BST by inserting keys from left to right. */
  function buildBst(keys) {
    if (!Array.isArray(keys)) throw new TypeError('keys must be an array');
    let tree = null;
    for (const key of keys) {
      checkKey(key);
      tree = insertKey(tree, key).root;
    }
    return tree;
  }

  /** Search for a key and report the visited keys, root first. */
  function containsKey(root, key) {
    checkKey(key);
    let node = root;
    let comparisons = 0;
    const path = [];
    while (node) {
      comparisons += 1;
      path.push(node.key);
      if (key === node.key) return {found: true, comparisons: comparisons, path: path};
      node = key < node.key ? node.left : node.right;
    }
    return {found: false, comparisons: comparisons, path: path};
  }

  function removeMin(node, stats) {
    if (node.left === null) {
      stats.removedMin = node.key;
      return node.right;
    }
    stats.successorSteps += 1;
    return makeNode(node.key, removeMin(node.left, stats), node.right);
  }

  function deleteAt(node, key, stats) {
    if (node === null) {
      stats.deleted = false;
      return null;
    }
    stats.comparisons += 1;
    if (key < node.key) {
      if (node.left === null) {
        stats.deleted = false;
        return node;
      }
      const left = deleteAt(node.left, key, stats);
      return left === node.left ? node : makeNode(node.key, left, node.right);
    }
    if (key > node.key) {
      if (node.right === null) {
        stats.deleted = false;
        return node;
      }
      const right = deleteAt(node.right, key, stats);
      return right === node.right ? node : makeNode(node.key, node.left, right);
    }
    stats.deleted = true;
    if (node.left === null) return node.right;
    if (node.right === null) return node.left;
    const right = removeMin(node.right, stats);
    return makeNode(stats.removedMin, node.left, right);
  }

  /**
   * Delete a key without mutating the input tree. A node with two children is
   * replaced by its in-order successor (the minimum of its right subtree).
   */
  function deleteKey(root, key) {
    checkKey(key);
    const stats = {comparisons: 0, deleted: false, removedMin: null, successorSteps: 0};
    const next = deleteAt(root || null, key, stats);
    return {
      root: next,
      deleted: stats.deleted,
      comparisons: stats.comparisons,
      successor: stats.removedMin,
      successorSteps: stats.successorSteps
    };
  }

  function inorder(root) {
    const out = [];
    function walk(node) {
      if (!node) return;
      walk(node.left);
      out.push(node.key);
      walk(node.right);
    }
    walk(root);
    return out;
  }

  function preorder(root) {
    const out = [];
    function walk(node) {
      if (!node) return;
      out.push(node.key);
      walk(node.left);
      walk(node.right);
    }
    walk(root);
    return out;
  }

  function postorder(root) {
    const out = [];
    function walk(node) {
      if (!node) return;
      walk(node.left);
      walk(node.right);
      out.push(node.key);
    }
    walk(root);
    return out;
  }

  function levelOrder(root) {
    if (!root) return [];
    const out = [];
    const queue = [root];
    for (let head = 0; head < queue.length; head += 1) {
      const node = queue[head];
      out.push(node.key);
      if (node.left) queue.push(node.left);
      if (node.right) queue.push(node.right);
    }
    return out;
  }

  function height(root) {
    if (!root) return -1;
    return 1 + Math.max(height(root.left), height(root.right));
  }

  function size(root) {
    if (!root) return 0;
    return 1 + size(root.left) + size(root.right);
  }

  function isBst(root) {
    function check(node, low, high) {
      if (!node) return true;
      if (node.key <= low || node.key >= high) return false;
      return check(node.left, low, node.key) && check(node.right, node.key, high);
    }
    return check(root, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY);
  }

  function indexTree(root) {
    const nodes = [];
    const idByKey = new Map();
    const keyById = new Map();
    function walk(node, id, parent) {
      nodes.push({id: id, label: String(node.key), parent: parent});
      idByKey.set(node.key, id);
      keyById.set(id, node.key);
      if (node.left) walk(node.left, id + 'L', id);
      if (node.right) walk(node.right, id + 'R', id);
    }
    if (root) walk(root, 'n', null);
    return {nodes: nodes, idByKey: idByKey, keyById: keyById};
  }

  /** Plain Lab.TreeView nodes for a BST, with path-based ids. */
  function treeNodes(root) {
    return indexTree(root).nodes;
  }

  function annotate(options) {
    const tree = options.tree;
    const index = indexTree(tree);
    const roles = options.roles || {};
    for (const keyText of Object.keys(roles)) {
      const key = Number(keyText);
      const id = index.idByKey.get(key);
      if (id === undefined) continue;
      const node = index.nodes.find(function (item) { return item.id === id; });
      if (node) node.role = roles[keyText];
    }
    const pointers = [];
    if (options.pointerLabel && options.pointerKey !== undefined) {
      const id = index.idByKey.get(options.pointerKey);
      if (id !== undefined) {
        pointers.push({id: id, label: options.pointerLabel, role: options.pointerRole || 'active'});
      }
    }
    const pathIds = [];
    for (const key of options.pathKeys || []) {
      const id = index.idByKey.get(key);
      if (id !== undefined && !pathIds.includes(id)) pathIds.push(id);
    }
    const parentById = new Map(index.nodes.map(function (node) { return [node.id, node.parent]; }));
    const edgeRoles = {};
    for (let i = 1; i < pathIds.length; i += 1) {
      if (parentById.get(pathIds[i]) === pathIds[i - 1]) {
        edgeRoles[pathIds[i - 1] + '-' + pathIds[i]] = 'active';
      }
    }
    return {
      op: options.op,
      key: options.key,
      nodes: index.nodes,
      edgeRoles: edgeRoles,
      pointers: pointers,
      comparisons: options.comparisons,
      height: height(tree),
      size: size(tree),
      inorder: inorder(tree),
      found: Boolean(options.found),
      message: options.message
    };
  }

  function pathRoles(pathKeys, currentKey, currentRole) {
    const roles = {};
    for (const key of pathKeys) {
      if (key !== currentKey) roles[key] = 'candidate';
    }
    if (currentKey !== undefined) roles[currentKey] = currentRole || 'active';
    return roles;
  }

  /** One frame per comparison, plus a final "not found" frame when absent. */
  function searchFrames(tree, key) {
    checkKey(key);
    const frames = [];
    if (!tree) {
      frames.push(annotate({
        tree: tree, op: 'search', key: key, comparisons: 0, found: false,
        message: 'The tree is empty, so ' + key + ' is absent after 0 comparisons.'
      }));
      return frames;
    }
    let node = tree;
    let comparisons = 0;
    const pathKeys = [];
    while (node) {
      comparisons += 1;
      pathKeys.push(node.key);
      const match = node.key === key;
      frames.push(annotate({
        tree: tree, op: 'search', key: key,
        roles: pathRoles(pathKeys, node.key, match ? 'success' : 'active'),
        pathKeys: pathKeys,
        pointerKey: node.key,
        pointerLabel: match ? 'found' : 'compare',
        pointerRole: match ? 'success' : 'active',
        comparisons: comparisons,
        found: match,
        message: match
          ? 'Found ' + key + ' after ' + comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
          : 'Compare ' + key + ' with ' + node.key + ': go ' +
            (key < node.key ? 'left' : 'right') + '.'
      }));
      if (match) return frames;
      node = key < node.key ? node.left : node.right;
    }
    const last = pathKeys[pathKeys.length - 1];
    frames.push(annotate({
      tree: tree, op: 'search', key: key,
      roles: pathRoles(pathKeys, last, 'error'),
      pathKeys: pathKeys,
      pointerKey: last,
      pointerLabel: 'null',
      pointerRole: 'error',
      comparisons: comparisons,
      found: false,
      message: key + ' is absent: the search reached a null child after ' +
        comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
    }));
    return frames;
  }

  /** Follow the insertion path, then show the tree with the new leaf. */
  function insertFrames(tree, key) {
    checkKey(key);
    const frames = [];
    let node = tree;
    let comparisons = 0;
    const pathKeys = [];
    while (node) {
      comparisons += 1;
      pathKeys.push(node.key);
      const match = node.key === key;
      frames.push(annotate({
        tree: tree, op: 'insert', key: key,
        roles: pathRoles(pathKeys, node.key, match ? 'candidate' : 'active'),
        pathKeys: pathKeys,
        pointerKey: node.key,
        pointerLabel: match ? 'already present' : 'compare',
        pointerRole: match ? 'candidate' : 'active',
        comparisons: comparisons,
        found: match,
        message: match
          ? key + ' is already present; the insert is a no-op after ' +
            comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
          : 'Compare ' + key + ' with ' + node.key + ': go ' +
            (key < node.key ? 'left' : 'right') + ' to find the insertion point.'
      }));
      if (match) return frames;
      node = key < node.key ? node.left : node.right;
    }
    const result = insertKey(tree, key);
    const finalPath = pathKeys.concat([key]);
    frames.push(annotate({
      tree: result.root, op: 'insert', key: key,
      roles: pathRoles(finalPath, key, 'success'),
      pathKeys: finalPath,
      pointerKey: key,
      pointerLabel: 'new leaf',
      pointerRole: 'success',
      comparisons: result.comparisons,
      found: true,
      message: 'Inserted ' + key + ' as a leaf after ' + result.comparisons +
        ' comparison' + (result.comparisons === 1 ? '' : 's') + '.'
    }));
    return frames;
  }

  /** Search, optionally show the successor, then show the tree after deletion. */
  function deleteFrames(tree, key) {
    checkKey(key);
    const frames = [];
    let node = tree;
    let comparisons = 0;
    const pathKeys = [];
    while (node) {
      comparisons += 1;
      pathKeys.push(node.key);
      const match = node.key === key;
      frames.push(annotate({
        tree: tree, op: 'delete', key: key,
        roles: pathRoles(pathKeys, node.key, match ? 'candidate' : 'active'),
        pathKeys: pathKeys,
        pointerKey: node.key,
        pointerLabel: match ? 'delete' : 'compare',
        pointerRole: match ? 'candidate' : 'active',
        comparisons: comparisons,
        found: match,
        message: match
          ? 'Found ' + key + ' after ' + comparisons + ' comparison' +
            (comparisons === 1 ? '' : 's') + '; inspect its children before removing it.'
          : 'Compare ' + key + ' with ' + node.key + ': go ' +
            (key < node.key ? 'left' : 'right') + '.'
      }));
      if (!match) {
        node = key < node.key ? node.left : node.right;
        continue;
      }

      let successor = null;
      const hasTwo = Boolean(node.left && node.right);
      if (hasTwo) {
        let cursor = node.right;
        const successorPath = [node.key];
        while (cursor) {
          successorPath.push(cursor.key);
          if (!cursor.left) {
            successor = cursor.key;
            break;
          }
          cursor = cursor.left;
        }
        frames.push(annotate({
          tree: tree, op: 'delete', key: key,
          roles: Object.assign(pathRoles(pathKeys, node.key, 'candidate'), {
            [node.key]: 'candidate',
            [successor]: 'success'
          }),
          pathKeys: pathKeys.concat(successorPath.slice(1)),
          pointerKey: successor,
          pointerLabel: 'successor',
          pointerRole: 'success',
          comparisons: comparisons,
          found: true,
          message: 'Successor of ' + key + ' is ' + successor +
            ': it is the minimum of the right subtree. Copy it into the target, then delete the successor node.'
        }));
      }

      const result = deleteKey(tree, key);
      const replaced = result.successor !== null;
      const finalRoles = {};
      if (replaced) {
        finalRoles[result.successor] = 'success';
      } else if (node.left || node.right) {
        finalRoles[(node.left || node.right).key] = 'success';
      } else if (pathKeys.length > 1) {
        finalRoles[pathKeys[pathKeys.length - 2]] = 'candidate';
      }
      frames.push(annotate({
        tree: result.root, op: 'delete', key: key,
        roles: finalRoles,
        pathKeys: [],
        pointerKey: undefined,
        comparisons: result.comparisons,
        found: result.deleted,
        message: hasTwo
          ? 'Deleted ' + key + ': its successor ' + result.successor + ' moved into its place.'
          : (node.left || node.right)
            ? 'Deleted ' + key + ': its single child subtree was reattached.'
            : 'Deleted ' + key + ': it was a leaf, so only the parent link changed.'
      }));
      return frames;
    }
    const last = pathKeys[pathKeys.length - 1];
    frames.push(annotate({
      tree: tree, op: 'delete', key: key,
      roles: last === undefined ? {} : pathRoles(pathKeys, last, 'error'),
      pathKeys: pathKeys,
      pointerKey: last,
      pointerLabel: 'null',
      pointerRole: 'error',
      comparisons: comparisons,
      found: false,
      message: key + ' is absent, so delete changes nothing after ' +
        comparisons + ' comparison' + (comparisons === 1 ? '' : 's') + '.'
    }));
    return frames;
  }

  function bstFrames(tree, op, key) {
    if (op === 'search') return searchFrames(tree, key);
    if (op === 'insert') return insertFrames(tree, key);
    if (op === 'delete') return deleteFrames(tree, key);
    throw new TypeError('Unknown BST operation: ' + op);
  }

  Lab.lessons.treesAndBst = {
    SAMPLE_KEYS: SAMPLE_KEYS,
    buildBst: buildBst,
    insertKey: insertKey,
    containsKey: containsKey,
    deleteKey: deleteKey,
    inorder: inorder,
    preorder: preorder,
    postorder: postorder,
    levelOrder: levelOrder,
    height: height,
    size: size,
    isBst: isBst,
    treeNodes: treeNodes,
    searchFrames: searchFrames,
    insertFrames: insertFrames,
    deleteFrames: deleteFrames,
    bstFrames: bstFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountTrees(rootNode) {
    const root = rootNode || document.getElementById('trees-and-bst-lab');
    if (!root) return;
    const operation = root.querySelector('#trees-and-bst-operation');
    const keyInput = root.querySelector('#trees-and-bst-key');
    const resetButton = root.querySelector('#trees-and-bst-reset');
    const viewHost = root.querySelector('#trees-and-bst-view');
    const readoutHost = root.querySelector('#trees-and-bst-readouts');
    const stepperHost = root.querySelector('#trees-and-bst-steps');
    const legendHost = root.querySelector('#trees-and-bst-legend');
    const statusEl = root.querySelector('#trees-and-bst-status');
    if (!operation || !keyInput || !viewHost || !readoutHost || !stepperHost || !legendHost) return;
    if (typeof Lab.TreeView !== 'function') return;

    const tree = buildBst(SAMPLE_KEYS);
    const view = new Lab.TreeView(viewHost, {nodeRadius: 19, levelHeight: 64, minGap: 14});
    const comparisons = Lab.readout({label: 'comparisons so far', value: '0'});
    const heightReadout = Lab.readout({label: 'height (edges)', value: String(height(tree))});
    const inorderReadout = Lab.readout({label: 'inorder', value: inorder(tree).join(', ')});
    readoutHost.append(comparisons.root, heightReadout.root, inorderReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current node on the search path', glyph: '●'},
      {role: 'candidate', label: 'visited ancestor / successor', glyph: '◐'},
      {role: 'success', label: 'found, inserted or promoted node', glyph: '✓'},
      {role: 'error', label: 'search ended at a null child', glyph: '✗'},
      {role: 'default', label: 'untouched subtree', glyph: '○'}
    ]));

    function paint(frame) {
      if (!frame) return;
      view.update({
        nodes: frame.nodes,
        pointers: frame.pointers,
        edgeRoles: frame.edgeRoles,
        caption: frame.message
      });
      comparisons.set(String(frame.comparisons));
      heightReadout.set(String(frame.height));
      inorderReadout.set(frame.inorder.length ? frame.inorder.join(', ') : 'empty');
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function (frame) { return frame.message; }
    });

    function rebuild() {
      const op = operation.value;
      const key = Number(keyInput.value);
      if (!Number.isInteger(key)) {
        if (statusEl) statusEl.textContent = 'Enter a whole-number key.';
        return;
      }
      try {
        stepper.setFrames(bstFrames(tree, op, key));
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
      }
    }

    operation.addEventListener('change', rebuild);
    keyInput.addEventListener('change', rebuild);
    keyInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        rebuild();
      }
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        operation.value = 'search';
        keyInput.value = '7';
        rebuild();
      });
    }
    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('trees-and-bst-lab', mountTrees);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountTrees(); });
  } else {
    mountTrees();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
