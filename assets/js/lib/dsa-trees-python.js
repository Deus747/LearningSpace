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

  dsa.pytrees = {
    chain: chain,
    preorderIterative: preorderIterative,
    traceIterative: traceIterative,
    traceRecursive: traceRecursive
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
