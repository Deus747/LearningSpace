'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/tries.js');
const {
  createNode,
  buildTrie,
  cloneTrie,
  insertWord,
  findNode,
  searchWord,
  startsWith,
  wordsWithPrefix,
  countNodes,
  height,
  trieNodes,
  trieFrames
} = Lab.lessons.tries;

const WORDS = ['cat', 'car', 'card', 'dog', 'do'];
const TRIE = buildTrie(WORDS);

test('the sample trie shares prefixes and counts nine nodes', () => {
  assert.equal(countNodes(TRIE), 9);
  assert.equal(height(TRIE), 4);
  assert.equal(countNodes(createNode()), 1);
  assert.equal(height(createNode()), 0);
  assert.equal(countNodes(null), 0);
  assert.equal(height(null), -1);
});

test('search distinguishes a word from a prefix', () => {
  assert.equal(searchWord(TRIE, 'car'), true);
  assert.equal(searchWord(TRIE, 'card'), true);
  assert.equal(searchWord(TRIE, 'ca'), false);
  assert.equal(searchWord(TRIE, 'care'), false);
  assert.equal(searchWord(TRIE, 'do'), true);
  assert.equal(startsWith(TRIE, 'ca'), true);
  assert.equal(startsWith(TRIE, 'car'), true);
  assert.equal(startsWith(TRIE, 'care'), false);
  assert.equal(startsWith(TRIE, 'z'), false);
});

test('findNode reports the matched length and the first missing edge', () => {
  const found = findNode(TRIE, 'card');
  assert.equal(found.steps, 4);
  assert.equal(found.missing, null);
  assert.equal(found.node.terminal, true);

  const missing = findNode(TRIE, 'care');
  assert.equal(missing.steps, 3);
  assert.equal(missing.missing, 'e');
  assert.equal(findNode(TRIE, '').steps, 0);
});

test('wordsWithPrefix returns terminal words in lexicographic order', () => {
  assert.deepEqual(wordsWithPrefix(TRIE, 'ca'), ['car', 'card', 'cat']);
  assert.deepEqual(wordsWithPrefix(TRIE, 'car'), ['car', 'card']);
  assert.deepEqual(wordsWithPrefix(TRIE, 'do'), ['do', 'dog']);
  assert.deepEqual(wordsWithPrefix(TRIE, ''), ['car', 'card', 'cat', 'do', 'dog']);
  assert.deepEqual(wordsWithPrefix(TRIE, 'z'), []);
});

test('insertWord copies the trie and reports created nodes', () => {
  const result = insertWord(TRIE, 'care');
  assert.equal(result.inserted, true);
  assert.equal(result.created, 1);
  assert.equal(result.steps, 4);
  assert.equal(searchWord(result.root, 'care'), true);
  assert.equal(searchWord(result.root, 'ca'), false);
  assert.equal(searchWord(TRIE, 'care'), false, 'the original trie is unchanged');
  assert.equal(countNodes(result.root), 10);
  assert.deepEqual(wordsWithPrefix(result.root, 'care'), ['care']);
  assert.deepEqual(wordsWithPrefix(result.root, 'ca'), ['car', 'card', 'care', 'cat']);
});

test('inserting an existing word changes nothing but still reports success', () => {
  const result = insertWord(TRIE, 'card');
  assert.equal(result.inserted, false);
  assert.equal(result.created, 0);
  assert.equal(result.steps, 4);
  assert.equal(countNodes(result.root), 9);
  assert.deepEqual(wordsWithPrefix(result.root, 'ca'), ['car', 'card', 'cat']);
});

test('empty strings are supportable terminal words', () => {
  const root = buildTrie(['', 'a']);
  assert.equal(searchWord(root, ''), true);
  assert.equal(startsWith(root, ''), true);
  assert.deepEqual(wordsWithPrefix(root, ''), ['', 'a']);
  assert.equal(countNodes(root), 2);
  assert.equal(searchWord(buildTrie([]), ''), false);
});

test('cloneTrie is deep and independent', () => {
  const copy = cloneTrie(TRIE);
  copy.children.c.children.a.children.t.terminal = false;
  assert.equal(searchWord(TRIE, 'cat'), true);
  assert.equal(searchWord(copy, 'cat'), false);
  assert.equal(countNodes(copy), 9);
});

test('trieNodes emits unique path ids and consistent parents', () => {
  const nodes = trieNodes(TRIE);
  assert.equal(nodes.length, 9);
  const ids = new Set(nodes.map(function (node) { return node.id; }));
  assert.equal(ids.size, 9);
  for (const node of nodes) {
    if (node.parent === null) continue;
    assert.ok(ids.has(node.parent), 'parent id exists');
    assert.notEqual(node.parent, node.id);
  }
  const root = nodes.find(function (node) { return node.id === 'r'; });
  assert.equal(root.label, 'root');
  assert.equal(root.parent, null);
  const card = nodes.find(function (node) { return node.id === 'r:c:a:r:d'; });
  assert.equal(card.label, 'd');
  assert.equal(card.badge, '★');
});

test('search frames stop at the first missing edge', () => {
  const frames = trieFrames(TRIE, 'search', 'care');
  assert.equal(frames.length, 5);
  const last = frames[frames.length - 1];
  assert.equal(last.found, false);
  assert.equal(last.steps, 3);
  assert.equal(last.pointers[0].id, 'r:c:a:r');
  assert.equal(last.pointers[0].label, 'no edge for "e"');
  const carNode = last.nodes.find(function (node) { return node.id === 'r:c:a:r'; });
  assert.equal(carNode.role, 'error');
});

test('search frames mark a terminal word and a prefix-only path differently', () => {
  const word = trieFrames(TRIE, 'search', 'car');
  const wordLast = word[word.length - 1];
  assert.equal(wordLast.found, true);
  assert.deepEqual(wordLast.matches, ['car']);
  assert.equal(wordLast.pointers[0].label, 'word');
  assert.equal(word[1].edgeRoles['r-r:c'], 'active');
  assert.equal(word[3].edgeRoles['r:c:a-r:c:a:r'], 'active');

  const prefix = trieFrames(TRIE, 'search', 'ca');
  const prefixLast = prefix[prefix.length - 1];
  assert.equal(prefixLast.found, false);
  assert.deepEqual(prefixLast.matches, []);
  assert.equal(prefixLast.pointers[0].label, 'prefix only');
  assert.match(prefixLast.message, /only a prefix/);
});

test('prefix frames list every terminal word below the prefix', () => {
  const frames = trieFrames(TRIE, 'prefix', 'ca');
  const last = frames[frames.length - 1];
  assert.equal(last.found, true);
  assert.deepEqual(last.matches, ['car', 'card', 'cat']);
  assert.equal(last.steps, 2);
  assert.match(last.message, /contains 3 terminal words/);

  const absent = trieFrames(TRIE, 'prefix', 'z');
  assert.equal(absent[absent.length - 1].found, false);
  assert.equal(absent[absent.length - 1].steps, 0);
});

test('insert frames grow the trie one edge at a time', () => {
  const frames = trieFrames(TRIE, 'insert', 'cab');
  assert.equal(frames.length, 5);
  assert.equal(frames[1].nodeCount, 9, 'existing c edge reused');
  assert.equal(frames[2].nodeCount, 9, 'existing a edge reused');
  assert.equal(frames[3].nodeCount, 10, 'new b edge created');
  const last = frames[frames.length - 1];
  assert.equal(last.nodeCount, 10);
  assert.equal(last.nodes.find(function (node) { return node.id === 'r:c:a:b'; }).badge, '★');
  assert.equal(searchWord(TRIE, 'cab'), false, 'the source trie is untouched');
});

test('trieFrames rejects unknown operations and non-string words', () => {
  assert.throws(function () { trieFrames(TRIE, 'delete', 'cat'); }, TypeError);
  assert.throws(function () { trieFrames(TRIE, 'search', 7); }, TypeError);
  assert.throws(function () { buildTrie('cat'); }, TypeError);
  assert.throws(function () { insertWord(TRIE, null); }, TypeError);
});
