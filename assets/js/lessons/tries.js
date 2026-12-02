/*!
 * Lesson logic — DSA 16: tries (prefix trees).
 *
 * Pure API (Node-safe, no DOM):
 *   createNode() -> {children: {}, terminal: false}
 *   buildTrie(words) -> root; inserts in order, empty strings are allowed
 *   cloneTrie(root) -> deep copy
 *   insertWord(root, word) -> {root, inserted, created, steps}
 *       returns a copy; `inserted` is false when the word was already terminal;
 *       `created` counts new nodes; `steps` counts characters processed
 *   findNode(root, text) -> {node, steps, missing}
 *       `missing` is null when every character had an edge, otherwise the
 *       first character without one
 *   searchWord(root, word) -> boolean (terminal node, not merely a prefix)
 *   startsWith(root, prefix) -> boolean (the prefix path exists)
 *   wordsWithPrefix(root, prefix) -> string[] sorted lexicographically
 *   countNodes(root) -> number
 *   height(root) -> edges on the longest root-to-node path; -1 for null
 *   trieNodes(root) -> [{id, label, parent, badge}] for Lab.TreeView
 *   trieFrames(root, op, word) -> frame[]
 *       op: 'search' | 'prefix' | 'insert'
 *       frame = {op, word, nodes, edgeRoles, pointers, steps, matches,
 *                found, nodeCount, height, message}
 *
 * Every key is stored as characters along root-to-node paths. A node's
 * `terminal` flag distinguishes a complete word from a prefix that only exists
 * because a longer word passes through it. The trie is case-sensitive.
 *
 * DOM (requires core.js and tree-viz.js):
 *   Mounts #tries-lab: TreeView, readouts, legend and a Stepper.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const ROOT_ID = 'r';

  function createNode() {
    return {children: {}, terminal: false};
  }

  function checkText(text) {
    if (typeof text !== 'string') throw new TypeError('text must be a string');
  }

  function cloneTrie(node) {
    if (!node) return null;
    const copy = createNode();
    copy.terminal = Boolean(node.terminal);
    for (const character of Object.keys(node.children || {})) {
      copy.children[character] = cloneTrie(node.children[character]);
    }
    return copy;
  }

  function insertMutable(node, word) {
    let current = node;
    let created = 0;
    let steps = 0;
    for (const character of word) {
      steps += 1;
      if (!Object.prototype.hasOwnProperty.call(current.children, character)) {
        current.children[character] = createNode();
        created += 1;
      }
      current = current.children[character];
    }
    const inserted = !current.terminal;
    current.terminal = true;
    return {inserted: inserted, created: created, steps: steps};
  }

  function buildTrie(words) {
    if (!Array.isArray(words)) throw new TypeError('words must be an array');
    const root = createNode();
    for (const word of words) {
      checkText(word);
      insertMutable(root, word);
    }
    return root;
  }

  function insertWord(root, word) {
    checkText(word);
    const copy = cloneTrie(root || createNode());
    const result = insertMutable(copy, word);
    return {
      root: copy,
      inserted: result.inserted,
      created: result.created,
      steps: result.steps
    };
  }

  function findNode(root, text) {
    checkText(text);
    let node = root;
    let steps = 0;
    for (const character of text) {
      if (!node || !Object.prototype.hasOwnProperty.call(node.children, character)) {
        return {node: node, steps: steps, missing: character};
      }
      node = node.children[character];
      steps += 1;
    }
    return {node: node, steps: steps, missing: null};
  }

  function searchWord(root, word) {
    checkText(word);
    const found = findNode(root, word);
    return Boolean(found.node) && found.missing === null && found.node.terminal;
  }

  function startsWith(root, prefix) {
    checkText(prefix);
    const found = findNode(root, prefix);
    return Boolean(found.node) && found.missing === null;
  }

  function wordsWithPrefix(root, prefix) {
    checkText(prefix);
    const found = findNode(root, prefix);
    if (!found.node || found.missing !== null) return [];
    const out = [];
    function collect(node, text) {
      if (node.terminal) out.push(text);
      for (const character of Object.keys(node.children).sort()) {
        collect(node.children[character], text + character);
      }
    }
    collect(found.node, prefix);
    return out;
  }

  function countNodes(root) {
    if (!root) return 0;
    let total = 1;
    for (const character of Object.keys(root.children || {})) {
      total += countNodes(root.children[character]);
    }
    return total;
  }

  function height(root) {
    if (!root) return -1;
    let best = 0;
    for (const character of Object.keys(root.children || {})) {
      best = Math.max(best, 1 + height(root.children[character]));
    }
    return best;
  }

  function indexTrie(root) {
    const nodes = [];
    const idByPrefix = new Map();
    function walk(node, id, parent, prefix) {
      idByPrefix.set(prefix, id);
      nodes.push({
        id: id,
        label: prefix === '' ? 'root' : prefix.slice(-1),
        parent: parent,
        badge: node.terminal ? '★' : undefined
      });
      for (const character of Object.keys(node.children || {}).sort()) {
        walk(node.children[character], id + ':' + character, id, prefix + character);
      }
    }
    if (root) walk(root, ROOT_ID, null, '');
    return {nodes: nodes, idByPrefix: idByPrefix};
  }

  function trieNodes(root) {
    return indexTrie(root).nodes;
  }

  function annotate(options) {
    const index = indexTrie(options.root);
    const roles = options.roles || {};
    for (const id of Object.keys(roles)) {
      const node = index.nodes.find(function (item) { return item.id === id; });
      if (node) node.role = roles[id];
    }
    const pointers = [];
    if (options.pointerPrefix !== undefined) {
      const id = index.idByPrefix.get(options.pointerPrefix);
      if (id !== undefined) {
        pointers.push({id: id, label: options.pointerLabel || 'here', role: options.pointerRole || 'active'});
      }
    }
    const pathIds = [];
    if (options.pathPrefixes) {
      for (const prefix of options.pathPrefixes) {
        const id = index.idByPrefix.get(prefix);
        if (id !== undefined && !pathIds.includes(id)) pathIds.push(id);
      }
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
      word: options.word,
      nodes: index.nodes,
      edgeRoles: edgeRoles,
      pointers: pointers,
      steps: options.steps,
      matches: options.matches || [],
      found: Boolean(options.found),
      nodeCount: index.nodes.length,
      height: height(options.root),
      message: options.message
    };
  }

  function prefixesOf(text, limit) {
    const out = [''];
    const stop = limit === undefined ? text.length : limit;
    for (let i = 0; i < stop; i += 1) out.push(text.slice(0, i + 1));
    return out;
  }

  function searchFrames(root, word) {
    checkText(word);
    const frames = [];
    frames.push(annotate({
      root: root, op: 'search', word: word, steps: 0, found: false,
      message: 'Start at the root, which represents the empty prefix.'
    }));
    let node = root;
    const path = [''];
    for (let i = 0; i < word.length; i += 1) {
      const character = word[i];
      if (!node || !Object.prototype.hasOwnProperty.call(node.children, character)) {
        frames.push(annotate({
          root: root, op: 'search', word: word,
          roles: pathRoles(root, path, 'error'),
          pathPrefixes: path,
          pointerPrefix: word.slice(0, i),
          pointerLabel: 'no edge for "' + character + '"',
          pointerRole: 'error',
          steps: i,
          found: false,
          message: 'No "' + character + '" edge below "' + word.slice(0, i) +
            '", so "' + word + '" is absent after ' + i + ' matched character' +
            (i === 1 ? '' : 's') + '.'
        }));
        return frames;
      }
      node = node.children[character];
      path.push(word.slice(0, i + 1));
      frames.push(annotate({
        root: root, op: 'search', word: word,
        roles: pathRoles(root, path, 'active'),
        pathPrefixes: path,
        pointerPrefix: word.slice(0, i + 1),
        pointerLabel: 'matched "' + character + '"',
        pointerRole: 'active',
        steps: i + 1,
        found: false,
        message: 'Follow the "' + character + '" edge to node "' +
          word.slice(0, i + 1) + '".'
      }));
    }
    const isWord = Boolean(node && node.terminal);
    frames.push(annotate({
      root: root, op: 'search', word: word,
      roles: pathRoles(root, path, isWord ? 'success' : 'error'),
      pathPrefixes: path,
      pointerPrefix: word,
      pointerLabel: isWord ? 'word' : 'prefix only',
      pointerRole: isWord ? 'success' : 'error',
      steps: word.length,
      matches: isWord ? [word] : [],
      found: isWord,
      message: isWord
        ? 'The node for "' + word + '" is terminal, so "' + word + '" is a word.'
        : 'The path for "' + word + '" exists but its node is not terminal, so "' +
          word + '" is only a prefix of longer words.'
    }));
    return frames;
  }

  function prefixFrames(root, word) {
    checkText(word);
    const frames = [];
    frames.push(annotate({
      root: root, op: 'prefix', word: word, steps: 0,
      message: 'Start at the root and follow the prefix characters.'
    }));
    let node = root;
    const path = [''];
    for (let i = 0; i < word.length; i += 1) {
      const character = word[i];
      if (!node || !Object.prototype.hasOwnProperty.call(node.children, character)) {
        frames.push(annotate({
          root: root, op: 'prefix', word: word,
          roles: pathRoles(root, path, 'error'),
          pathPrefixes: path,
          pointerPrefix: word.slice(0, i),
          pointerLabel: 'no edge for "' + character + '"',
          pointerRole: 'error',
          steps: i,
          found: false,
          message: 'No "' + character + '" edge below "' + word.slice(0, i) +
            '", so no word starts with "' + word + '".'
        }));
        return frames;
      }
      node = node.children[character];
      path.push(word.slice(0, i + 1));
      frames.push(annotate({
        root: root, op: 'prefix', word: word,
        roles: pathRoles(root, path, 'active'),
        pathPrefixes: path,
        pointerPrefix: word.slice(0, i + 1),
        pointerLabel: 'prefix "' + word.slice(0, i + 1) + '"',
        pointerRole: 'active',
        steps: i + 1,
        message: 'Follow the "' + character + '" edge; the prefix "' +
          word.slice(0, i + 1) + '" exists.'
      }));
    }
    const matches = wordsWithPrefix(root, word);
    frames.push(annotate({
      root: root, op: 'prefix', word: word,
      roles: pathRoles(root, path, matches.length ? 'success' : 'error'),
      pathPrefixes: path,
      pointerPrefix: word,
      pointerLabel: 'prefix node',
      pointerRole: matches.length ? 'success' : 'error',
      steps: word.length,
      matches: matches,
      found: matches.length > 0,
      message: matches.length
        ? 'The subtree below "' + word + '" contains ' + matches.length +
          ' terminal word' + (matches.length === 1 ? '' : 's') + ': ' + matches.join(', ') + '.'
        : 'No terminal node lies below "' + word + '".'
    }));
    return frames;
  }

  function insertFrames(root, word) {
    checkText(word);
    let working = cloneTrie(root || createNode());
    const frames = [];
    frames.push(annotate({
      root: working, op: 'insert', word: word, steps: 0,
      message: 'Start at the root. Edges are created only where the word needs them.'
    }));
    let node = working;
    let created = 0;
    const path = [''];
    for (let i = 0; i < word.length; i += 1) {
      const character = word[i];
      let made = false;
      if (!Object.prototype.hasOwnProperty.call(node.children, character)) {
        node.children[character] = createNode();
        created += 1;
        made = true;
      }
      node = node.children[character];
      path.push(word.slice(0, i + 1));
      frames.push(annotate({
        root: working, op: 'insert', word: word,
        roles: pathRoles(root, path, made ? 'success' : 'active'),
        pathPrefixes: path,
        pointerPrefix: word.slice(0, i + 1),
        pointerLabel: made ? 'created node' : 'followed existing edge',
        pointerRole: made ? 'success' : 'active',
        steps: i + 1,
        message: made
          ? 'Created the "' + character + '" edge; the prefix "' + word.slice(0, i + 1) +
            '" did not exist before.'
          : 'The "' + character + '" edge already exists; reuse it and share the prefix.'
      }));
    }
    const already = node.terminal;
    node.terminal = true;
    frames.push(annotate({
      root: working, op: 'insert', word: word,
      roles: pathRoles(root, path, 'success'),
      pathPrefixes: path,
      pointerPrefix: word,
      pointerLabel: already ? 'already terminal' : 'new word',
      pointerRole: 'success',
      steps: word.length,
      matches: [word],
      found: true,
      message: already
        ? '"' + word + '" was already a word; no node or flag changed.'
        : 'Marked the node for "' + word + '" terminal; ' + created +
          ' new node' + (created === 1 ? '' : 's') + ' created.'
    }));
    return frames;
  }

  function pathRoles(root, pathPrefixes, role) {
    const index = indexTrie(root);
    const roles = {};
    for (const prefix of pathPrefixes) {
      const id = index.idByPrefix.get(prefix);
      if (id !== undefined) roles[id] = 'candidate';
    }
    const last = pathPrefixes[pathPrefixes.length - 1];
    const lastId = last === undefined ? undefined : index.idByPrefix.get(last);
    if (lastId !== undefined) roles[lastId] = role;
    return roles;
  }

  function trieFrames(root, op, word) {
    checkText(word);
    if (op === 'search') return searchFrames(root, word);
    if (op === 'prefix') return prefixFrames(root, word);
    if (op === 'insert') return insertFrames(root, word);
    throw new TypeError('Unknown trie operation: ' + op);
  }

  Lab.lessons.tries = {
    ROOT_ID: ROOT_ID,
    createNode: createNode,
    buildTrie: buildTrie,
    cloneTrie: cloneTrie,
    insertWord: insertWord,
    findNode: findNode,
    searchWord: searchWord,
    startsWith: startsWith,
    wordsWithPrefix: wordsWithPrefix,
    countNodes: countNodes,
    height: height,
    trieNodes: trieNodes,
    trieFrames: trieFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const SAMPLE_WORDS = ['cat', 'car', 'card', 'dog', 'do'];

  function mountTries(rootNode) {
    const root = rootNode || document.getElementById('tries-lab');
    if (!root) return;
    const operation = root.querySelector('#tries-operation');
    const wordInput = root.querySelector('#tries-word');
    const resetButton = root.querySelector('#tries-reset');
    const viewHost = root.querySelector('#tries-view');
    const readoutHost = root.querySelector('#tries-readouts');
    const stepperHost = root.querySelector('#tries-steps');
    const legendHost = root.querySelector('#tries-legend');
    const statusEl = root.querySelector('#tries-status');
    if (!operation || !wordInput || !viewHost || !readoutHost || !stepperHost || !legendHost) return;
    if (typeof Lab.TreeView !== 'function') return;

    const tree = buildTrie(SAMPLE_WORDS);
    const view = new Lab.TreeView(viewHost, {nodeRadius: 17, levelHeight: 58, minGap: 10});
    const stepsReadout = Lab.readout({label: 'characters matched', value: '0'});
    const nodesReadout = Lab.readout({label: 'nodes in trie', value: String(countNodes(tree))});
    const matchesReadout = Lab.readout({label: 'words found', value: '–'});
    readoutHost.append(stepsReadout.root, nodesReadout.root, matchesReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current character / prefix node', glyph: '●'},
      {role: 'success', label: 'terminal word or newly created node', glyph: '✓'},
      {role: 'error', label: 'missing edge or non-terminal prefix', glyph: '✗'},
      {role: 'default', label: 'other branches', glyph: '○'}
    ]));

    function paint(frame) {
      if (!frame) return;
      view.update({
        nodes: frame.nodes,
        pointers: frame.pointers,
        edgeRoles: frame.edgeRoles,
        caption: frame.message
      });
      stepsReadout.set(String(frame.steps));
      nodesReadout.set(String(frame.nodeCount));
      matchesReadout.set(frame.matches.length ? frame.matches.join(', ') : '–');
      if (statusEl) statusEl.textContent = frame.message;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function (frame) { return frame.message; }
    });

    function rebuild() {
      const op = operation.value;
      const word = wordInput.value.trim().toLowerCase();
      if (!/^[a-z]*$/.test(word)) {
        if (statusEl) statusEl.textContent = 'Use lowercase letters a–z only.';
        return;
      }
      try {
        stepper.setFrames(trieFrames(tree, op, word));
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message;
      }
    }

    operation.addEventListener('change', rebuild);
    wordInput.addEventListener('input', rebuild);
    wordInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        rebuild();
      }
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        operation.value = 'search';
        wordInput.value = 'care';
        rebuild();
      });
    }
    rebuild();
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('tries-lab', mountTries);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountTries(); });
  } else {
    mountTries();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
