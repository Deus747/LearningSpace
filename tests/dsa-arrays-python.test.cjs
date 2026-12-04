const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-arrays-python.js');
const D = Lab.dsa.arraysPython;

test('growth doubles capacity and copies exactly the old length', () => {
  const ops = Array.from({length: 9}, (_, i) => ({type: 'append', value: i + 1}));
  const frames = D.dynamicTrace(ops);
  assert.deepEqual(frames[frames.length - 1].values, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(frames[frames.length - 1].capacity, 16);
  assert.equal(frames[frames.length - 1].moves, 4 + 8);
  assert.equal(frames[frames.length - 1].resizes, 2);
  assert.deepEqual(D.dynamicTrace([])[0].values, []);
  const capacities = frames.map((f) => f.capacity);
  assert.deepEqual(capacities, [4, 4, 4, 4, 4, 8, 8, 8, 8, 8, 16, 16]);
});

test('insert counts the shifted elements, not the whole array', () => {
  const ops = [
    {type: 'append', value: 1}, {type: 'append', value: 2}, {type: 'append', value: 3},
    {type: 'insert', index: 0, value: 9}
  ];
  const frames = D.dynamicTrace(ops);
  const last = frames[frames.length - 1];
  assert.deepEqual(last.values, [9, 1, 2, 3]);
  assert.equal(last.moves, 3);
  assert.equal(last.capacity, 4);
  assert.equal(last.size, 4);
});

test('pop on empty is reported without changing the array', () => {
  const frames = D.dynamicTrace([{type: 'pop'}]);
  assert.equal(frames.length, 2);
  assert.equal(frames[1].action, 'pop-empty');
  assert.deepEqual(frames[1].values, []);
  assert.deepEqual(D.dynamicTrace([{type: 'append', value: 5}, {type: 'pop'}]).slice(-1)[0].values, []);
});

test('every frame agrees with a list oracle on seeded operation sequences', () => {
  for (let seed = 1; seed <= 6; seed += 1) {
    const ops = D.seededOps(seed, 40, 25);
    const frames = D.dynamicTrace(ops);
    const model = [];
    let frameIndex = 1;
    ops.forEach((op) => {
      if (op.type === 'append') model.push(op.value);
      else if (op.type === 'pop') { if (model.length) model.pop(); }
      else {
        const i = Math.max(0, Math.min(model.length, op.index));
        model.splice(i, 0, op.value);
      }
      // A grow frame may precede the operation frame.
      while (frameIndex < frames.length && frames[frameIndex].action === 'grow') frameIndex += 1;
      assert.deepEqual(frames[frameIndex].values, model);
      frameIndex += 1;
    });
    const last = frames[frames.length - 1];
    assert.equal(last.size, model.length);
    assert.ok(last.capacity >= last.size);
    assert.equal(last.capacity & (last.capacity - 1), 0);
    assert.equal(last.resizes, Math.ceil(Math.log2(Math.max(1, last.capacity / 4))));
  }
});

test('operation parsing rejects malformed text', () => {
  assert.deepEqual(D.parseOps('append 3; pop; insert 1 7').ops, [
    {type: 'append', value: 3}, {type: 'pop'}, {type: 'insert', index: 1, value: 7}
  ]);
  assert.equal(D.parseOps('append x').ok, false);
  assert.equal(D.parseOps('').ok, false);
  assert.equal(D.parseOps('append 1; append 2', {maxOps: 1}).ok, false);
});
