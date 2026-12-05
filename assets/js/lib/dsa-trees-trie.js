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
 *   Lab.dsa.trie.compressed(words) -> nodes[] for the compressed (radix) trie
 *   Lab.dsa.trie.traceCompress(words) -> Frame[]
 *       Frame: {nodes, count, edges, terminals, contracted, done, message}
 *   Lab.dsa.trie.autocomplete(words, weights, prefix) -> [{word, weight}]
 *   Lab.dsa.trie.traceAutocomplete(words, weights, prefix) -> Frame[]
 *       Final frame adds {results, subtree}.
 *   Lab.dsa.trie.traceDelete(words, word, prune) -> Frame[]
 *       Frame: {nodes, dead, pruned, done, message}
 *   Lab.dsa.trie.prefixScanCost(words, prefix) -> {trieComparisons, hashComparisons, ...}
 *   Lab.dsa.trie.costSeries(words) -> [{k, trieNodes, characters, compressedNodes}]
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

  /* ---------------------------------------------------------------- compression */

  function compressedChildren(source) {
    const out = [];
    for (const ch of Object.keys(source.children).sort()) {
      let cur = source.children[ch];
      let label = ch;
      while (!cur.terminal && Object.keys(cur.children).length === 1) {
        const next = Object.keys(cur.children)[0];
        label += next;
        cur = cur.children[next];
      }
      out.push({label: label, terminal: cur.terminal, children: compressedChildren(cur)});
    }
    return out;
  }

  function compressedNodes(root) {
    const out = [{id: 'root', label: '•', parent: null, terminal: root.terminal, depth: 0, edge: ''}];
    function walk(children, parent, depth) {
      for (const child of children) {
        const id = parent === 'root' ? child.label : parent + child.label;
        out.push({id: id, label: child.label, parent: parent, terminal: child.terminal, depth: depth, edge: child.label});
        walk(child.children, id, depth + 1);
      }
    }
    walk(compressedChildren(root), 'root', 1);
    return out;
  }

  function compressed(words) {
    return compressedNodes(build(words));
  }

  function nodeKeys(node) {
    return Object.keys(node.children).sort();
  }

  function maximalPaths(root) {
    const out = [];
    function from(node, id) {
      for (const ch of nodeKeys(node)) {
        let cur = node.children[ch];
        let label = ch;
        let curId = id === 'root' ? ch : id + ch;
        while (!cur.terminal && Object.keys(cur.children).length === 1) {
          const next = Object.keys(cur.children)[0];
          label += next;
          curId += next;
          cur = cur.children[next];
        }
        out.push({from: id, ch: ch, label: label, to: curId});
        from(cur, curId);
      }
    }
    from(root, 'root');
    return out;
  }

  function displayNodes(root, contracted) {
    const out = [{id: 'root', label: '•', parent: null, terminal: root.terminal, depth: 0}];
    function walk(node, id, depth) {
      for (const ch of nodeKeys(node)) {
        let cur = node.children[ch];
        let label = ch;
        let curId = id === 'root' ? ch : id + ch;
        if (contracted.has(id + '|' + ch)) {
          while (!cur.terminal && Object.keys(cur.children).length === 1) {
            const next = Object.keys(cur.children)[0];
            label += next;
            curId += next;
            cur = cur.children[next];
          }
        }
        out.push({id: curId, label: label, parent: id, terminal: cur.terminal, depth: depth + 1});
        walk(cur, curId, depth + 1);
      }
    }
    walk(root, 'root', 0);
    return out;
  }

  function compressFrame(nodes, contracted, message, done, current) {
    return {
      nodes: nodes,
      current: current === undefined ? null : current,
      count: nodes.length,
      edges: nodes.length - 1,
      terminals: nodes.filter(function (node) { return node.terminal; }).length,
      contracted: Array.from(contracted),
      done: !!done,
      message: message
    };
  }

  function traceCompress(words) {
    const root = build(words);
    const paths = maximalPaths(root).filter(function (path) { return path.label.length > 1; });
    const contracted = new Set();
    const frames = [compressFrame(displayNodes(root, contracted), contracted,
      'Uncompressed trie: ' + toNodes(root).length + ' nodes; contract each maximal non-branching, nonterminal path.', false, null)];
    for (const path of paths) {
      contracted.add(path.from + '|' + path.ch);
      const nodes = displayNodes(root, contracted);
      frames.push(compressFrame(nodes, contracted,
        'Contract the path ' + (path.from === 'root' ? 'from the root' : 'from “' + path.from + '”') +
        ' labelled “' + path.label + '”: ' + nodes.length + ' nodes remain.', false, path.to));
    }
    const nodes = displayNodes(root, contracted);
    frames.push(compressFrame(nodes, contracted,
      'Compressed trie: ' + nodes.length + ' nodes for ' + words.length + ' words; every edge label is a substring.', true, null));
    return frames;
  }

  /* ---------------------------------------------------------------- autocomplete */

  function autocomplete(words, weights, prefix) {
    const root = build(words);
    const node = follow(root, String(prefix));
    if (node === null) return [];
    return wordsWithPrefix(root, String(prefix)).map(function (word) {
      const weight = weights && weights[word] !== undefined ? weights[word] : 1;
      return {word: word, weight: weight};
    }).sort(function (a, b) {
      return b.weight - a.weight || (a.word < b.word ? -1 : (a.word > b.word ? 1 : 0));
    });
  }

  function traceAutocomplete(words, weights, prefix) {
    const frames = tracePrefix(words, String(prefix));
    const root = build(words);
    const node = follow(root, String(prefix));
    const results = autocomplete(words, weights, prefix);
    const subtree = node === null ? [] : toNodes(root).filter(function (entry) {
      return entry.id !== 'root' && entry.id.indexOf(String(prefix)) === 0;
    }).map(function (entry) { return entry.id; });
    const last = frames[frames.length - 1];
    last.results = results;
    last.subtree = subtree;
    last.done = true;
    last.message = node === null
      ? 'The prefix “' + prefix + '” is absent: no completions.'
      : 'The subtree at “' + prefix + '” holds ' + results.length + ' completion' + (results.length === 1 ? '' : 's') +
        ', ranked by weight; the first is “' + (results.length ? results[0].word : '—') + '”.';
    return frames;
  }

  /* ---------------------------------------------------------------- deletion */

  function traceDelete(words, word, prune) {
    const text = String(word);
    const root = build(words);
    const snap = function (dead, pruned, message, done) {
      return {nodes: toNodes(root), dead: dead.slice(), pruned: pruned, done: !!done, message: message};
    };
    if (!contains(root, text)) {
      return [snap([], 0, 'The word “' + text + '” is absent: deletion changes nothing.', true)];
    }
    const frames = [snap([], 0, 'Delete “' + text + '” from the trie; follow its path to the terminal node.', false)];
    let node = root;
    const path = [{node: root, parent: null, ch: null, id: 'root'}];
    let id = '';
    for (const ch of text) {
      const child = node.children[ch];
      path.push({node: child, parent: node, ch: ch, id: id + ch});
      node = child;
      id += ch;
    }
    node.terminal = false;
    const leaf = Object.keys(node.children).length === 0;
    frames.push(snap(!prune && leaf ? [id] : [], 0,
      'Clear the terminal flag at “' + id + '”.' +
      (leaf ? (prune ? ' The node is now childless; pruning follows.' : ' The node is now childless but stays allocated as dead storage.') : ' The node keeps its children, so it cannot be pruned.'),
      false));
    let pruned = 0;
    if (prune) {
      for (let k = path.length - 1; k >= 1; k -= 1) {
        const step = path[k];
        if (step.node.terminal || Object.keys(step.node.children).length > 0) break;
        delete step.parent.children[step.ch];
        pruned += 1;
        frames.push(snap([], pruned,
          'Node “' + step.id + '” is nonterminal and childless: remove it from its parent.', false));
      }
    }
    frames.push(snap(!prune && leaf ? [id] : [], pruned,
      pruned > 0
        ? 'Deletion complete: the word is gone and ' + pruned + ' dead node' + (pruned === 1 ? '' : 's') + ' pruned.'
        : 'Deletion complete: the word is gone, but ' + (prune ? 'no node could be pruned.' : 'the childless node remains allocated.'),
      true));
    return frames;
  }

  /* ---------------------------------------------------------------- counted costs */

  function compareWord(word, prefix) {
    const limit = Math.min(word.length, prefix.length);
    let comparisons = 0;
    for (let i = 0; i < limit; i += 1) {
      comparisons += 1;
      if (word[i] !== prefix[i]) return {matched: false, comparisons: comparisons};
    }
    return {matched: prefix.length <= word.length, comparisons: comparisons};
  }

  function prefixScanCost(words, prefix) {
    const text = String(prefix);
    const root = build(words);
    const node = follow(root, text);
    const perWord = words.map(function (word) {
      const probe = compareWord(word, text);
      return {word: word, matched: probe.matched, comparisons: probe.comparisons};
    });
    const subtree = node === null ? 0 : toNodes(root).filter(function (entry) {
      return entry.id !== 'root' && entry.id.indexOf(text) === 0;
    }).length;
    return {
      prefix: text,
      trieComparisons: text.length,
      trieVisits: text.length + subtree,
      hashComparisons: perWord.reduce(function (sum, row) { return sum + row.comparisons; }, 0),
      hashWords: words.length,
      matched: perWord.filter(function (row) { return row.matched; }).length,
      perWord: perWord
    };
  }

  function costSeries(words) {
    return words.map(function (_, i) {
      const subset = words.slice(0, i + 1);
      const root = build(subset);
      const characters = subset.reduce(function (sum, word) { return sum + word.length; }, 0);
      return {
        k: i + 1,
        trieNodes: toNodes(root).length,
        characters: characters,
        compressedNodes: compressedNodes(root).length
      };
    });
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
    tracePrefix: tracePrefix,
    compressed: compressed,
    traceCompress: traceCompress,
    autocomplete: autocomplete,
    traceAutocomplete: traceAutocomplete,
    traceDelete: traceDelete,
    prefixScanCost: prefixScanCost,
    costSeries: costSeries
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
