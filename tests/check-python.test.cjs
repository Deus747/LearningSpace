const {test} = require('node:test');
const assert = require('node:assert/strict');

const {extractBlocks, findPython, runBlock} = require('../scripts/check-python.cjs');

test('extractBlocks returns each python fence with its starting line and ignores other languages', () => {
  const text = ['intro', '```python', 'x = 1', 'assert x == 1', '```', '', '```javascript', 'var y;', '```', '```python', 'print(2)', '```'].join('\n');
  const blocks = extractBlocks(text);
  assert.deepEqual(blocks.map((b) => b.line), [2, 10]);
  assert.equal(blocks[0].code, 'x = 1\nassert x == 1\n');
  assert.equal(blocks[1].code, 'print(2)\n');
});

test('extractBlocks removes the indentation of a fence nested in a list or div', () => {
  const blocks = extractBlocks(['1. step', '', '    ```python', '    if True:', '        y = 2', '    ```'].join('\n'));
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].code, 'if True:\n    y = 2\n');
});

const python = findPython();

test('runBlock passes a block that asserts and fails one that raises, quoting the error', { skip: !python && 'no python 3 on PATH' }, () => {
  assert.equal(runBlock(python, 'assert 1 + 1 == 2\n').ok, true);
  const bad = runBlock(python, 'x = [1]\nassert x == [2], "mismatch"\n');
  assert.equal(bad.ok, false);
  assert.match(bad.message, /AssertionError: mismatch/);
});

test('runBlock stops a runaway block at the timeout', { skip: !python && 'no python 3 on PATH' }, () => {
  const r = runBlock(python, 'while True:\n    pass\n', 800);
  assert.equal(r.ok, false);
  assert.match(r.message, /timed out/);
});
