const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/motion.js');
const anime = require('../assets/js/vendor/anime.umd.min.js');
const M = Lab.motion;

function withReducedMotion(fn) {
  const saved = globalThis.matchMedia;
  globalThis.matchMedia = () => ({matches: true});
  try { return fn(); } finally {
    if (saved === undefined) delete globalThis.matchMedia;
    else globalThis.matchMedia = saved;
  }
}

test('without the library every helper lands on the end state immediately', () => {
  M.use(null);
  assert.equal(M.enabled(), false);
  const seen = [];
  let completed = 0;
  M.tween({from: 0, to: 5, onUpdate: (v) => seen.push(v), onComplete: () => { completed += 1; }});
  assert.deepEqual(seen, [5]);
  assert.equal(completed, 1);
});

test('prefers-reduced-motion and the disabled switch both turn animation off', () => {
  M.use(anime);
  assert.equal(M.enabled(), true);
  withReducedMotion(() => {
    assert.equal(M.reduced(), true);
    assert.equal(M.enabled(), false);
    const seen = [];
    M.tween({from: 0, to: 9, onUpdate: (v) => seen.push(v)});
    assert.deepEqual(seen, [9]);
  });
  M.disabled = true;
  assert.equal(M.enabled(), false);
  M.disabled = false;
  assert.equal(M.enabled(), true);
});

test('a real Anime.js tween ends exactly on the target and can be cancelled', async () => {
  M.use(anime);
  const seen = [];
  await new Promise((resolve) => {
    M.tween({from: 0, to: 10, duration: 60, onUpdate: (v) => seen.push(v), onComplete: resolve});
  });
  assert.equal(seen[seen.length - 1], 10);
  assert.ok(seen.every((v, i) => i === 0 || v >= seen[i - 1]), 'values never run backwards');

  let last = 0;
  const handle = M.tween({from: 0, to: 100, duration: 400, onUpdate: (v) => { last = v; }});
  await new Promise((resolve) => setTimeout(resolve, 80));
  handle.cancel();
  const frozen = last;
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(last, frozen);
  assert.ok(frozen > 0 && frozen < 100);
});

test('entrance helpers clean up inline styles when motion is off', () => {
  M.use(null);
  const removed = [];
  const node = {style: {removeProperty: (name) => removed.push(name)}};
  M.enter([node]);
  assert.deepEqual(removed.sort(), ['opacity', 'transform']);
  assert.doesNotThrow(() => M.enter([]));
  assert.doesNotThrow(() => M.hide([node]));
  assert.doesNotThrow(() => M.pulse([node]));
  assert.doesNotThrow(() => M.draw([node]));
  assert.doesNotThrow(() => M.sequence([[node]]));
});

test('whenVisible falls back to running the callback when there is no observer', () => {
  let calls = 0;
  M.whenVisible({}, () => { calls += 1; });
  assert.equal(calls, 1);
  assert.equal(M.lerp(2, 6, 0.25), 3);
});

test('draw puts back dash patterns that the drawable effect overwrites', () => {
  const makeShape = (attrs) => {
    const store = Object.assign({}, attrs);
    return {
      getAttribute: (name) => (name in store ? store[name] : null),
      setAttribute: (name, value) => { store[name] = String(value); },
      removeAttribute: (name) => { delete store[name]; },
      store
    };
  };
  let params = null;
  const fake = {
    stagger: (ms) => ms,
    svg: {
      // Mirrors Anime.js 5: the drawable rewrites both attributes on the shape.
      createDrawable: (shapes) => {
        shapes.forEach((s) => { s.setAttribute('stroke-dasharray', '1000 0'); s.setAttribute('pathLength', '1000'); });
        return shapes;
      }
    },
    animate: (targets, p) => { params = p; return {cancel() {}}; }
  };
  M.use(fake);
  const dashed = makeShape({'stroke-dasharray': '8 5'});
  const plain = makeShape({});
  M.draw([dashed, plain]);
  assert.equal(dashed.store['stroke-dasharray'], '1000 0', 'the effect really overwrote it');
  params.onComplete();
  assert.equal(dashed.store['stroke-dasharray'], '8 5');
  assert.equal('pathLength' in dashed.store, false);
  assert.equal('stroke-dasharray' in plain.store, false, 'an attribute that was absent is removed again');

  const cancelled = makeShape({'stroke-dasharray': '2 5'});
  M.draw([cancelled]).cancel();
  assert.equal(cancelled.store['stroke-dasharray'], '2 5');
  M.use(anime);
});
