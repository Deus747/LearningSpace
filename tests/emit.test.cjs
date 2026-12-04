const {test} = require('node:test');
const assert = require('node:assert/strict');

const {toYaml, toLua} = require('../scripts/lib/emit.cjs');

test('toYaml always double-quotes strings so colons and hashes are safe', () => {
  assert.equal(toYaml({title: 'A: B # C', n: 2, ok: true}), 'title: "A: B # C"\nn: 2\nok: true\n');
});

test('toYaml nests objects in arrays and keeps empty containers explicit', () => {
  assert.equal(toYaml({list: [{a: 1, b: 'x'}, {a: 2, b: 'y'}], none: [], empty: {}}),
    'list:\n  - a: 1\n    b: "x"\n  - a: 2\n    b: "y"\nnone: []\nempty: {}\n');
});

test('toLua escapes quotes, backslashes and newlines, and brackets non-identifier keys', () => {
  const lua = toLua({s: 'a"b\\c\nd', 'x-y': 1, list: [1, 2]});
  assert.match(lua, /s = "a\\"b\\\\c\\nd"/);
  assert.match(lua, /\["x-y"\] = 1/);
  assert.match(lua, /list = \{\n\s+1,\n\s+2\n\s+\}/);
});
