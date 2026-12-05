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

test('compression preserves the stored words and contracts only long paths', () => {
  const nodes = T.compressed(WORDS);
  assert.equal(nodes.length, 7);
  assert.equal(nodes.filter((node) => node.terminal).length, 5);
  assert.deepEqual(nodes.map((node) => node.label).sort(), ['•', 'ca', 'do', 'g', 'r', 't', 't'].sort());
  const frames = T.traceCompress(WORDS);
  assert.deepEqual(frames.map((frame) => frame.count), [9, 8, 7, 7]);
  assert.equal(frames[frames.length - 1].done, true);
  assert.equal(frames[frames.length - 1].terminals, 5);
  for (const frame of frames) {
    assert.equal(frame.edges, frame.count - 1);
    assert.ok(frame.nodes.every((node) => node.parent === null || frame.nodes.some((other) => other.id === node.parent)));
  }
});

test('autocomplete ranks by weight then lexicographically', () => {
  const weights = {car: 5, cart: 3, cat: 9, dog: 4, do: 1};
  assert.deepEqual(T.autocomplete(WORDS, weights, 'ca'), [
    {word: 'cat', weight: 9},
    {word: 'car', weight: 5},
    {word: 'cart', weight: 3}
  ]);
  assert.deepEqual(T.autocomplete(WORDS, weights, 'do'), [
    {word: 'dog', weight: 4},
    {word: 'do', weight: 1}
  ]);
  assert.deepEqual(T.autocomplete(WORDS, weights, 'z'), []);
  const frames = T.traceAutocomplete(WORDS, weights, 'ca');
  const last = frames[frames.length - 1];
  assert.equal(last.results[0].word, 'cat');
  assert.deepEqual(last.subtree.sort(), ['ca', 'car', 'cart', 'cat']);
});

test('deletion prunes dead chains only in prune mode', () => {
  const pruned = T.traceDelete(WORDS, 'cat', true);
  assert.equal(pruned[0].nodes.length, 9);
  assert.equal(pruned[pruned.length - 1].nodes.length, 8);
  assert.equal(pruned[pruned.length - 1].pruned, 1);
  assert.deepEqual(pruned[pruned.length - 1].dead, []);
  const unpruned = T.traceDelete(WORDS, 'cat', false);
  assert.equal(unpruned[unpruned.length - 1].nodes.length, 9);
  assert.deepEqual(unpruned[unpruned.length - 1].dead, ['cat']);
  const prefixWord = T.traceDelete(WORDS, 'car', true);
  assert.equal(prefixWord[prefixWord.length - 1].nodes.length, 9);
  assert.equal(prefixWord[prefixWord.length - 1].pruned, 0);
  const absent = T.traceDelete(WORDS, 'zebra', true);
  assert.equal(absent.length, 1);
  assert.equal(absent[0].done, true);
});

test('prefix scan counts match the traced trie path and a char-by-char scan', () => {
  const ca = T.prefixScanCost(WORDS, 'ca');
  assert.equal(ca.trieComparisons, 2);
  assert.equal(ca.trieVisits, 6);
  assert.equal(ca.hashComparisons, 8);
  assert.equal(ca.matched, 3);
  assert.deepEqual(ca.perWord.map((row) => row.comparisons), [2, 2, 2, 1, 1]);
  const doScan = T.prefixScanCost(WORDS, 'do');
  assert.equal(doScan.trieComparisons, 2);
  assert.equal(doScan.trieVisits, 4);
  assert.equal(doScan.hashComparisons, 7);
  const absent = T.prefixScanCost(WORDS, 'xy');
  assert.equal(absent.trieVisits, 2);
  assert.equal(absent.hashComparisons, 5);
  assert.equal(absent.matched, 0);
});

test('cost series charges one node per new character and compresses prefixes', () => {
  const words = ['car', 'cart', 'cat', 'care', 'cargo', 'dog', 'do', 'dot'];
  const series = T.costSeries(words);
  assert.deepEqual(series.map((point) => point.trieNodes), [4, 5, 6, 7, 9, 12, 12, 13]);
  assert.deepEqual(series.map((point) => point.characters), [3, 7, 10, 14, 19, 22, 24, 27]);
  assert.deepEqual(series.map((point) => point.compressedNodes), [2, 3, 5, 6, 7, 8, 9, 10]);
  for (const point of series) {
    assert.ok(point.compressedNodes <= point.trieNodes);
    assert.ok(point.trieNodes <= point.characters + 1);
  }
});
