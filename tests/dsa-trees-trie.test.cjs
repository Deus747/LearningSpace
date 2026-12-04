const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-trees-trie.js');
const T = Lab.dsa.trie;

const WORDS = ['car', 'cart', 'cat', 'dog', 'do'];

test('the worked trie has nine nodes and the exact prefix counts', () => {
  const root = T.build(WORDS);
  const nodes = T.toNodes(root);
  assert.equal(nodes.length, 9);
  assert.equal(nodes.filter((node) => node.terminal).length, 5);
  assert.equal(T.countPrefix(root, 'ca'), 3);
  assert.equal(T.countPrefix(root, 'car'), 2);
  assert.equal(T.countPrefix(root, 'do'), 2);
  assert.equal(T.countPrefix(root, 'd'), 2);
  assert.equal(T.countPrefix(root, 'x'), 0);
  assert.deepEqual(T.wordsWithPrefix(root, 'ca'), ['car', 'cart', 'cat']);
  assert.equal(T.contains(root, 'car'), true);
  assert.equal(T.contains(root, 'ca'), false);
  assert.equal(T.contains(root, 'cab'), false);
});

test('insertion rejects duplicates and deletion prunes leaves', () => {
  const root = T.build(WORDS);
  assert.equal(T.insert(root, 'car'), false);
  assert.equal(T.insert(root, 'cab'), true);
  assert.equal(T.countPrefix(root, 'ca'), 4);
  assert.equal(T.remove(root, 'cab'), true);
  assert.equal(T.countPrefix(root, 'ca'), 3);
  assert.equal(T.remove(root, 'cab'), false);
  for (const word of WORDS) assert.equal(T.remove(root, word), true);
  assert.equal(T.toNodes(root).length, 1);
  assert.equal(T.countPrefix(root, ''), 0);
});

test('trie operations match set and startswith oracles on seeded words', () => {
  const rnd = Lab.rng(2025);
  const alphabet = 'abc';
  for (let trial = 0; trial < 60; trial += 1) {
    const words = new Set();
    const root = T.build([]);
    for (let step = 0; step < 40; step += 1) {
      const length = rnd.int(0, 5);
      let word = '';
      for (let i = 0; i < length; i += 1) word += alphabet[rnd.int(0, alphabet.length)];
      if (rnd.next() < 0.65) {
        const added = T.insert(root, word);
        assert.equal(added, !words.has(word));
        words.add(word);
      } else {
        const removed = T.remove(root, word);
        assert.equal(removed, words.has(word));
        words.delete(word);
      }
      const prefix = word.slice(0, rnd.int(0, word.length + 1));
      const expected = Array.from(words).filter((w) => w.startsWith(prefix)).length;
      assert.equal(T.countPrefix(root, prefix), expected, 'prefix ' + prefix);
    }
  }
});

test('build, search and prefix traces end with the expected frame', () => {
  const build = T.traceBuild(WORDS);
  assert.equal(build[build.length - 1].done, true);
  assert.equal(build[build.length - 1].terminals, 5);
  assert.equal(build[build.length - 1].nodes.length, 9);

  const found = T.traceSearch(WORDS, 'cart');
  assert.equal(found[found.length - 1].done, true);
  assert.deepEqual(found[found.length - 1].path, ['c', 'ca', 'car', 'cart']);
  assert.equal(found[found.length - 1].count, 1);

  const prefixOnly = T.traceSearch(WORDS, 'ca');
  assert.equal(prefixOnly[prefixOnly.length - 1].count, 0);
  assert.ok(prefixOnly[prefixOnly.length - 1].message.includes('not terminal'));

  const absent = T.traceSearch(WORDS, 'cab');
  assert.equal(absent[absent.length - 1].done, true);
  assert.equal(absent[absent.length - 1].count, 0);

  const prefix = T.tracePrefix(WORDS, 'ca');
  assert.equal(prefix[prefix.length - 1].count, 3);
  assert.deepEqual(prefix[prefix.length - 1].path, ['c', 'ca']);
  const noPrefix = T.tracePrefix(WORDS, 'xy');
  assert.equal(noPrefix[noPrefix.length - 1].count, 0);
});

test('every node id is unique and the root has no parent', () => {
  const nodes = T.toNodes(T.build(WORDS));
  assert.equal(new Set(nodes.map((node) => node.id)).size, nodes.length);
  const root = nodes.filter((node) => node.parent === null);
  assert.equal(root.length, 1);
  assert.equal(root[0].id, 'root');
  for (const node of nodes) {
    if (node.parent !== null) assert.ok(nodes.some((other) => other.id === node.parent));
  }
});
