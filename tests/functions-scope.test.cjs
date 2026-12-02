const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/functions-scope.js');
const {
  BUILTINS,
  SCENARIOS,
  runScenario,
  lookupName
} = Lab.lessons.functionsScope;

function finalFrame(frames) {
  return frames[frames.length - 1];
}

function binding(frame, frameLabel, name) {
  const item = frame.stack.find(entry => entry.label === frameLabel);
  assert.ok(item, 'missing frame ' + frameLabel);
  return item.bindings.find(entry => entry.name === name);
}

test('every scenario starts with an empty module namespace', () => {
  for (const key of Object.keys(SCENARIOS)) {
    const frames = runScenario(key);
    assert.ok(frames.length > 3);
    assert.equal(frames[0].index, 0);
    assert.equal(frames[0].stack.length, 1);
    assert.equal(frames[0].stack[0].kind, 'module');
    assert.deepEqual(frames[0].stack[0].bindings, []);
    assert.equal(frames[0].lookup, null);
    assert.equal(frames[0].result, null);
  }
});

test('a local assignment shadows the module name for the whole call', () => {
  const frames = runScenario('shadow');
  assert.equal(frames[3].stack.length, 2);
  const local = binding(frames[3], 'show()', 'x');
  assert.equal(local.scope, 'local');
  assert.equal(local.unbound, true);
  assert.equal(local.value, '<unbound local>');

  assert.equal(frames[4].stack.length, 2);
  assert.equal(binding(frames[4], 'show()', 'x').value, "'local'");
  assert.equal(binding(frames[4], 'module globals', 'x').value, "'global'");

  const returned = frames[5].lookup;
  assert.equal(returned.scope, 'local');
  assert.equal(returned.value, "'local'");
  assert.deepEqual(returned.path, [
    {label: 'show() locals', scope: 'local', found: true}
  ]);
  assert.equal(frames[6].result, "'local'");
  assert.equal(frames[6].stack.length, 1);
});

test('read before the local assignment is an unbound local, not the global', () => {
  const frames = runScenario('shadow');
  const lookup = lookupName(frames[3], 'x');
  assert.equal(lookup.scope, 'local');
  assert.equal(lookup.unbound, true);
  assert.equal(lookup.value, '<unbound local>');
  assert.deepEqual(lookup.path, [
    {label: 'show() locals', scope: 'local', found: true}
  ]);
});

test('module lookup after the call finds the untouched global binding', () => {
  const frames = runScenario('shadow');
  const lookup = frames[7].lookup;
  assert.equal(lookup.scope, 'global');
  assert.equal(lookup.value, "'global'");
  assert.deepEqual(lookup.path, [
    {label: 'module globals', scope: 'global', found: true}
  ]);
});

test('a closure resolves a name in the enclosing cell, not the module', () => {
  const frames = runScenario('closure');
  const inner = frames[9];
  assert.equal(inner.stack.length, 2);
  assert.deepEqual(inner.stack[1].cells, [
    {name: 'x', value: "'enclosing'", owner: 'outer'}
  ]);
  assert.equal(inner.lookup.scope, 'enclosing');
  assert.equal(inner.lookup.value, "'enclosing'");
  assert.deepEqual(inner.lookup.path, [
    {label: 'f() locals', scope: 'local', found: false},
    {label: 'f() closure', scope: 'enclosing', found: true}
  ]);

  assert.equal(frames[11].lookup.scope, 'global');
  assert.equal(frames[11].lookup.value, "'global'");
});

test('the closure cell survives after outer returns', () => {
  const frames = runScenario('closure');
  const afterReturn = frames[7];
  assert.equal(afterReturn.stack.length, 1);
  assert.equal(binding(afterReturn, 'module globals', 'f').value, '<function inner>');
  assert.equal(frames[8].stack[1].cells[0].value, "'enclosing'");
});

test('parameter binding follows the signature order exactly', () => {
  const frames = runScenario('arguments');
  const bound = frames[7];
  const call = bound.stack[1];
  assert.deepEqual(call.bindings, [
    {name: 'a', value: '1', scope: 'local'},
    {name: 'b', value: '3', scope: 'local'},
    {name: 'args', value: '(4, 5)', scope: 'local'},
    {name: 'sep', value: "':'", scope: 'local'},
    {name: 'kw', value: "{'extra': True}", scope: 'local'}
  ]);
  assert.equal(frames[8].result, "(1, 3, (4, 5), ':', {'extra': True})");
  assert.equal(frames[9].result, frames[8].result);
  assert.equal(frames[9].stack.length, 1);
});

test('a default list is created once and accumulates across calls', () => {
  const frames = runScenario('default');
  assert.deepEqual(frames[1].defaults, [{name: 'bucket', value: '[]'}]);
  assert.equal(binding(frames[2], 'add(1)', 'bucket').value, '[]');
  assert.equal(binding(frames[2], 'add(1)', 'bucket').shared, 'default');
  assert.equal(frames[4].result, '[1]');
  assert.deepEqual(frames[5].defaults, [{name: 'bucket', value: '[1]'}]);

  assert.equal(binding(frames[6], 'add(2)', 'bucket').value, '[1]');
  assert.equal(frames[8].result, '[1, 2]');
  assert.deepEqual(finalFrame(frames).defaults, [{name: 'bucket', value: '[1, 2]'}]);
});

test('lookup falls through to builtins only after locals and globals miss', () => {
  const frames = runScenario('shadow');
  const lookup = lookupName(frames[0], 'len');
  assert.equal(lookup.scope, 'builtin');
  assert.equal(lookup.value, BUILTINS.len);
  assert.deepEqual(lookup.path, [
    {label: 'module globals', scope: 'global', found: false},
    {label: 'builtins', scope: 'builtin', found: true}
  ]);

  const missing = lookupName(frames[0], 'mystery');
  assert.equal(missing.scope, 'unbound');
  assert.equal(missing.value, '<unbound>');
  assert.equal(missing.path.length, 2);
  assert.equal(missing.path[1].found, false);
});

test('frames are immutable snapshots of the call stack', () => {
  const frames = runScenario('default');
  assert.deepEqual(frames[2].stack[1].bindings[1].value, '[]');
  assert.deepEqual(frames[4].stack[1].bindings[1].value, '[1]');
  assert.deepEqual(frames[2].stack[1].bindings[1].value, '[]');
  assert.deepEqual(frames[6].stack[1].bindings[1].value, '[1]');
  assert.deepEqual(frames[9].defaults, [{name: 'bucket', value: '[1, 2]'}]);
});

test('an unknown scenario fails loudly', () => {
  assert.throws(() => runScenario('late-binding'), TypeError);
  assert.equal(SCENARIOS.shadow.source.startsWith('x = "global"'), true);
});
