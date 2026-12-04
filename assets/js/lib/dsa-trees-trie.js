/*!
 * LearningSpace DSA — tries with prefix counts.
 * `Lab.dsa.trie` (pure, DOM-free; loads in Node).
 *
 *   Lab.dsa.trie.build(words) -> root
 *   Lab.dsa.trie.insert(root, word) -> boolean (false if the word already exists)
 *   Lab.dsa.trie.contains(root, word) -> boolean
 *   Lab.dsa.trie.countPrefix(root, prefix) -> number of stored words with the prefix
 *   Lab.dsa.trie.wordsWithPrefix(root, prefix) -> string[]
 *   Lab.dsa.trie.remove(root, word) -> boolean
 *   Lab.dsa.trie.toNodes(root) -> [{id, label, parent, terminal, depth}]
 *       id is the path string; label is the last character ('•' for the root).
 *   Lab.dsa.trie.traceBuild(words) -> Frame[]
 *   Lab.dsa.trie.traceSearch(words, query) -> Frame[]
 *   Lab.dsa.trie.tracePrefix(words, prefix) -> Frame[]
 *   Frame: {nodes, path, current, count, terminals, done, message, operation}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const dsa = Lab.dsa = Lab.dsa || {};

  function makeNode() {
    return {children: Object.create(null), terminal: false};
  }

  function insert(root, word) {
    let node = root;
    for (const ch of String(word)) {
      if (!node.children[ch]) node.children[ch] = makeNode();
      node = node.children[ch];
    }
    if (node.terminal) return false;
    node.terminal = true;
    return true;
  }

  function build(words) {
    const root = makeNode();
    for (const word of words) insert(root, word);
    return root;
  }

  function follow(root, text) {
    let node = root;
    for (const ch of String(text)) {
      if (!node.children[ch]) return null;
      node = node.children[ch];
    }
    return node;
  }

  function contains(root, word) {
    const node = follow(root, word);
    return node !== null && node.terminal;
  }

  function countFrom(node, prefix) {
    let count = node.terminal ? 1 : 0;
    for (const ch of Object.keys(node.children)) count += countFrom(node.children[ch], prefix + ch);
    return count;
  }

  function countPrefix(root, prefix) {
    const node = follow(root, prefix);
    return node === null ? 0 : countFrom(node, String(prefix));
  }

  function collect(node, prefix, out) {
    if (node.terminal) out.push(prefix);
    for (const ch of Object.keys(node.children)) collect(node.children[ch], prefix + ch, out);
    return out;
  }

  function wordsWithPrefix(root, prefix) {
    const node = follow(root, prefix);
    return node === null ? [] : collect(node, String(prefix), []).sort();
  }

  function prune(node, word, depth) {
    if (depth === word.length) {
      node.terminal = false;
      return Object.keys(node.children).length === 0;
    }
    const ch = word[depth];
    const child = node.children[ch];
    if (!child) return false;
    const empty = prune(child, word, depth + 1);
    if (empty) delete node.children[ch];
    return !node.terminal && Object.keys(node.children).length === 0;
  }

  function remove(root, word) {
    if (!contains(root, word)) return false;
    prune(root, String(word), 0);
    return true;
  }

  function toNodes(root) {
    const out = [];
    out.push({id: 'root', label: '•', parent: null, terminal: root.terminal, depth: 0});
    function walk(node, id, label, parent, depth) {
      out.push({id: id, label: label, parent: parent, terminal: node.terminal, depth: depth});
      const keys = Object.keys(node.children).sort();
      for (const ch of keys) walk(node.children[ch], id + ch, ch, id, depth + 1);
    }
    const keys = Object.keys(root.children).sort();
    for (const ch of keys) walk(root.children[ch], ch, ch, 'root', 1);
    return out;
  }

  function frame(root, path, current, count, done, message, operation) {
    const nodes = toNodes(root);
    return {
      nodes: nodes, path: path.slice(), current: current, count: count,
      terminals: nodes.filter(function (node) { return node.terminal; }).length,
      done: !!done, message: message, operation: operation
    };
  }

  function traceBuild(words) {
    const root = makeNode();
    const frames = [frame(root, [], null, 0, false, 'Start with an empty trie; each edge is one character.', 'build')];
    let inserted = 0;
    for (const word of words) {
      const added = insert(root, word);
      if (added) inserted += 1;
      const path = [];
      let node = root;
      for (const ch of String(word)) {
        node = node.children[ch];
        path.push(node);
      }
      const idPath = [];
      let cursor = root;
      let id = '';
      for (const ch of String(word)) { cursor = cursor.children[ch]; id += ch; idPath.push(id); }
      frames.push(frame(root, idPath, idPath[idPath.length - 1], inserted, false,
        (added ? 'Insert ' : 'Skip duplicate ') + '“' + word + '”; the path is ' + (idPath.length ? idPath.join(' → ') : '(root)') + '. ' + inserted + ' terminal word' + (inserted === 1 ? '' : 's') + ' now.', 'build'));
    }
    frames.push(frame(root, [], null, inserted, true, 'Trie built: ' + inserted + ' words and ' + toNodes(root).length + ' nodes.', 'build'));
    return frames;
  }

  function traceSearch(words, query) {
    const root = build(words);
    const frames = [frame(root, [], null, 0, false, 'Search for “' + query + '” by following one edge per character.', 'search')];
    const idPath = [];
    let id = '';
    let node = root;
    for (const ch of String(query)) {
      if (!node.children[ch]) {
        frames.push(frame(root, idPath.slice(), id, 0, true, 'No edge labelled “' + ch + '” after “' + id + '”: “' + query + '” is absent.', 'search'));
        return frames;
      }
      node = node.children[ch];
      id += ch;
      idPath.push(id);
      frames.push(frame(root, idPath.slice(), id, 0, false, 'Follow edge “' + ch + '” to node “' + id + '”.', 'search'));
    }
    const found = node.terminal;
    frames.push(frame(root, idPath.slice(), id, found ? 1 : 0, true,
      found ? 'The path ends at a terminal node: “' + query + '” is present.' : 'The path exists but the node is not terminal: “' + query + '” is only a prefix of stored words.', 'search'));
    return frames;
  }

  function tracePrefix(words, prefix) {
    const root = build(words);
    const count = countPrefix(root, prefix);
    const frames = [frame(root, [], null, count, false, 'Count stored words with prefix “' + prefix + '”.', 'prefix')];
    const idPath = [];
    let id = '';
    let node = root;
    for (const ch of String(prefix)) {
      if (!node.children[ch]) {
        frames.push(frame(root, idPath.slice(), id, 0, true, 'The prefix path breaks at “' + ch + '”: no word has this prefix.', 'prefix'));
        return frames;
      }
      node = node.children[ch];
      id += ch;
      idPath.push(id);
      frames.push(frame(root, idPath.slice(), id, count, false, 'Follow edge “' + ch + '” to “' + id + '”.', 'prefix'));
    }
    frames.push(frame(root, idPath.slice(), id, count, true, 'The subtree at “' + id + '” contains ' + count + ' terminal word' + (count === 1 ? '' : 's') + '.', 'prefix'));
    return frames;
  }

  dsa.trie = {
    build: build,
    insert: insert,
    contains: contains,
    countPrefix: countPrefix,
    wordsWithPrefix: wordsWithPrefix,
    remove: remove,
    toNodes: toNodes,
    traceBuild: traceBuild,
    traceSearch: traceSearch,
    tracePrefix: tracePrefix
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
