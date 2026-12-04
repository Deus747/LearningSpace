const {test} = require('node:test');
const assert = require('node:assert/strict');

globalThis.__LS_ROOT = '../../';
const R = require('../assets/js/runtime/boot.js').runtime;

test('registered libraries keep their dependencies; unregistered names resolve to lib/<name>.js', () => {
  assert.deepEqual(R.libEntry('motion'), {src: 'lib/motion.js', needs: ['anime']});
  assert.deepEqual(R.libEntry('dsa-sorting'), {src: 'lib/dsa-sorting.js'});
  assert.deepEqual(R.libEntry('hash2'), {src: 'lib/hash2.js'});
});

test('library names that are not plain lowercase-hyphen words are rejected', () => {
  for (const bad of ['../secret', 'a/b', 'Core', 'a_b', '', 'a b', '-a', 'a--b', 'x.js']) assert.equal(R.libEntry(bad), null, bad);
});

test('an inherited object property name is treated as a plain library name, not as a registered entry', () => {
  assert.deepEqual(R.libEntry('constructor'), {src: 'lib/constructor.js'});
  assert.deepEqual(R.libEntry('toString'.toLowerCase()), {src: 'lib/tostring.js'});
});

test('style names map to assets/css/diagrams under the page root, and reject traversal', () => {
  assert.equal(R.styleUrl('dsa/hashing'), '../../assets/css/diagrams/dsa/hashing.css');
  assert.equal(R.styleUrl('dsa'), '../../assets/css/diagrams/dsa.css');
  for (const bad of ['../x', '/abs', 'a//b', 'A/b', 'a/..', 'a.css', '']) assert.equal(R.styleUrl(bad), null, bad);
});
