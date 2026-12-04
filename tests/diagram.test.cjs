const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/diagram.js');
const D = Lab.diagram;

test('define registers a module and rejects malformed specs', () => {
  const spec = {requires: ['ui'], mount() {}};
  D.define('test/example', spec);
  assert.equal(D.get('test/example'), spec);
  assert.ok(D.ids().includes('test/example'));
  assert.throws(() => D.define('', spec), TypeError);
  assert.throws(() => D.define('test/no-mount', {}), TypeError);
  assert.throws(() => D.define('test/bad-requires', {mount() {}, requires: 'ui'}), TypeError);
  assert.equal(D.get('test/unknown'), undefined);
});

test('a named store is shared and the first initial value wins', () => {
  const a = D.store('shared-image', [1]);
  const b = D.store('shared-image', [2]);
  assert.equal(a, b);
  assert.deepEqual(a.get(), [1]);
});

test('store subscribers receive the value and the source and can unsubscribe', () => {
  const s = D.createStore(0);
  const seen = [];
  const off = s.subscribe((value, source) => seen.push([value, source]));
  s.set(1, 'a');
  s.set(2, 'b');
  off();
  s.set(3, 'c');
  assert.deepEqual(seen, [[1, 'a'], [2, 'b']]);
  assert.equal(s.get(), 3);
});

test('context exposes the figure, stage, props and the shared store function', () => {
  const ctx = D.context('fig', 'stage', 'x/y', {a: '1'});
  assert.equal(ctx.id, 'x/y');
  assert.equal(ctx.figure, 'fig');
  assert.equal(ctx.stage, 'stage');
  assert.deepEqual(ctx.props, {a: '1'});
  assert.equal(ctx.store('shared-image'), D.store('shared-image'));
  assert.equal(typeof ctx.onThemeChange(() => {}), 'function', 'safe to call without a DOM');
  assert.deepEqual(D.context('f', 's', 'i').props, {});
});
