const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/exceptions-modules-context-managers.js');
const {
  isSubclass,
  matchException,
  runFlow
} = Lab.lessons.exceptionsModulesContextManagers;

function phases(flow) {
  return flow.frames.map(frame => frame.phase);
}

function status(flow, id) {
  return flow.blocks.find(block => block.id === id).status;
}

test('the exception hierarchy follows the subclass chain', () => {
  assert.equal(isSubclass('KeyError', 'LookupError'), true);
  assert.equal(isSubclass('KeyError', 'Exception'), true);
  assert.equal(isSubclass('Exception', 'BaseException'), true);
  assert.equal(isSubclass('BaseException', 'Exception'), false);
  assert.equal(isSubclass('ValueError', 'LookupError'), false);
  assert.equal(isSubclass('ZeroDivisionError', 'ArithmeticError'), true);
  assert.equal(isSubclass('RuntimeError', 'RecursionError'), false);
  assert.equal(isSubclass('UnknownError', 'Exception'), false);
});

test('handlers are tested in order and the first match wins', () => {
  const result = matchException('KeyError', ['ValueError', 'LookupError', 'Exception']);
  assert.equal(result.matched, 1);
  assert.deepEqual(result.checks, [
    {type: 'ValueError', matches: false},
    {type: 'LookupError', matches: true},
    {type: 'Exception', matches: true}
  ]);
  assert.equal(matchException('TypeError', ['ValueError', 'KeyError']).matched, -1);
});

test('a clean try runs else and finally, then yields the value', () => {
  const flow = runFlow('clean');
  assert.deepEqual(phases(flow), ['enter', 'try', 'else', 'finally', 'result']);
  assert.equal(flow.frames.length, 5);
  assert.equal(status(flow, 'try'), 'done');
  assert.equal(status(flow, 'except'), 'skipped');
  assert.equal(status(flow, 'else'), 'done');
  assert.equal(status(flow, 'finally'), 'done');
  assert.deepEqual(flow.outcome, {kind: 'value', value: 8080, label: '8080'});
});

test('a caught ValueError skips else but still runs finally', () => {
  const flow = runFlow('handled');
  assert.deepEqual(phases(flow), ['enter', 'try', 'match', 'handler', 'else', 'finally', 'result']);
  assert.equal(status(flow, 'try'), 'raised');
  assert.equal(status(flow, 'except'), 'done');
  assert.equal(status(flow, 'else'), 'skipped');
  assert.equal(status(flow, 'finally'), 'done');
  assert.deepEqual(flow.outcome, {kind: 'value', value: 0, label: '0'});
  assert.equal(flow.frames[2].active.type, 'ValueError');
  assert.equal(flow.frames[3].active, null, 'handling clears the active exception');
});

test('an unmatched exception keeps propagating after finally', () => {
  const flow = runFlow('unhandled');
  assert.deepEqual(phases(flow), ['enter', 'try', 'match', 'else', 'finally', 'result']);
  assert.equal(status(flow, 'except'), 'skipped');
  assert.equal(status(flow, 'else'), 'skipped');
  assert.equal(status(flow, 'finally'), 'done');
  assert.equal(flow.outcome.kind, 'raise');
  assert.equal(flow.outcome.type, 'ValueError');
  assert.equal(flow.outcome.context, null);
  assert.equal(flow.frames[2].active.type, 'ValueError');
  assert.equal(flow.frames[2].blocks[1].detail, 'no match: ValueError is not a KeyError');
});

test('an exception raised in else is not caught by the same except clause', () => {
  const flow = runFlow('else_raises');
  assert.deepEqual(phases(flow), ['enter', 'try', 'else', 'match', 'finally', 'result']);
  assert.equal(status(flow, 'else'), 'raised');
  assert.equal(status(flow, 'except'), 'skipped');
  assert.equal(flow.outcome.kind, 'raise');
  assert.equal(flow.outcome.type, 'ValueError');
  assert.equal(flow.outcome.message, 'port out of range: 70000');
  assert.match(flow.frames[3].note, /not applied/);
});

test('an exception raised in finally replaces the original and keeps it as context', () => {
  const flow = runFlow('finally_replaces');
  assert.equal(status(flow, 'finally'), 'raised');
  assert.equal(flow.outcome.kind, 'raise');
  assert.equal(flow.outcome.type, 'RuntimeError');
  assert.equal(flow.outcome.message, 'log backend closed');
  assert.equal(flow.outcome.context, 'ValueError');
  assert.equal(flow.frames[flow.frames.length - 2].active.context, 'ValueError');
});

test('every intermediate frame is an independent snapshot', () => {
  const flow = runFlow('handled');
  const afterTry = flow.frames[1].blocks.map(block => block.status);
  const final = flow.frames[flow.frames.length - 1].blocks.map(block => block.status);
  assert.deepEqual(afterTry, ['raised', 'pending', 'pending', 'pending']);
  assert.deepEqual(final, ['raised', 'done', 'skipped', 'done']);
  assert.notEqual(flow.frames[1].blocks, flow.frames[2].blocks);
});

test('an unknown scenario is a programming error', () => {
  assert.throws(() => runFlow('missing'), TypeError);
});
