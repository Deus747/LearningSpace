const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-arrays-hash.js');
const H = Lab.dsa.hashing;

const OPS = [
  {type: 'put', key: 10, value: 10},
  {type: 'put', key: 22, value: 22},
  {type: 'put', key: 31, value: 31},
  {type: 'put', key: 4, value: 4},
  {type: 'put', key: 15, value: 15},
  {type: 'put', key: 28, value: 28},
  {type: 'put', key: 17, value: 17},
  {type: 'get', key: 17},
  {type: 'del', key: 31},
  {type: 'get', key: 31},
  {type: 'get', key: 17}
];

test('hashKey is a non-negative bucket index', () => {
  assert.equal(H.hashKey(10, 7), 3);
  assert.equal(H.hashKey(-1, 7), 6);
  assert.equal(H.hashKey(0, 7), 0);
  assert.equal(H.hashKey(31, 7), 3);
});

test('chaining reproduces the worked bucket layout and probe counts', () => {
  const r = H.run('chain', 7, OPS, {maxLoad: 1});
  assert.equal(r.capacity, 7);
  assert.equal(r.stats.resizes, 0);
  const last = r.frames[r.frames.length - 1];
  assert.equal(last.size, 6);
  assert.deepEqual(last.entries.map((e) => e.key), [10, 22, 4, 15, 28, 17]);
  const puts = r.frames.filter((f) => f.type === 'put');
  assert.deepEqual(puts.map((f) => f.probes), [0, 0, 1, 0, 1, 0, 2]);
  const gets = r.frames.filter((f) => f.type === 'get');
  assert.equal(gets[0].found, true);
  assert.equal(gets[0].value, 17);
  assert.equal(gets[0].probes, 3);
  assert.equal(gets[1].found, false);
  assert.equal(gets[2].found, true);
  assert.equal(gets[2].probes, 2);
});

test('linear probing reproduces the worked table, tombstone deletion and later lookup', () => {
  const r = H.run('linear', 7, OPS, {maxLoad: 1});
  const afterPuts = r.frames.filter((f) => f.type === 'put').slice(-1)[0];
  assert.deepEqual(afterPuts.slots.map((s) => (s ? s.key : null)), [28, 22, 15, 10, 31, 4, 17]);
  const del = r.frames.find((f) => f.type === 'del');
  assert.equal(del.found, true);
  assert.equal(del.probes, 2);
  assert.equal(del.tombstones, 1);
  const gets = r.frames.filter((f) => f.type === 'get');
  assert.equal(gets[0].probes, 4);
  assert.equal(gets[1].found, false);
  assert.equal(gets[2].found, true);
  assert.equal(gets[2].probes, 4);
  assert.equal(r.frames[r.frames.length - 1].slots[4].tomb, true);
});

test('every frame agrees with a Map oracle for long seeded operation sequences', () => {
  for (const mode of ['chain', 'linear']) {
    for (let seed = 1; seed <= 8; seed += 1) {
      let state = seed;
      const next = () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state;
      };
      const ops = [];
      const oracle = new Map();
      const expected = [];
      for (let i = 0; i < 80; i += 1) {
        const key = next() % 40;
        const kind = next() % 3;
        if (kind === 0) {
          ops.push({type: 'put', key: key, value: i});
          oracle.set(key, i);
        } else if (kind === 1) {
          ops.push({type: 'get', key: key});
          expected.push(oracle.has(key));
        } else {
          ops.push({type: 'del', key: key});
          oracle.delete(key);
        }
      }
      const r = H.run(mode, 5, ops);
      const final = new Map(r.result.map((e) => [e.key, e.value]));
      assert.deepEqual([...final.entries()].sort(), [...oracle.entries()].sort());
      let getIndex = 0;
      const serial = (m) => [...m.entries()].sort((a, b) => a[0] - b[0]);
      r.frames.forEach((frame) => {
        const replay = new Map();
        const upto = frame.type === 'resize' ? frame.opIndex : frame.opIndex + 1;
        for (let i = 0; i < upto; i += 1) {
          if (ops[i].type === 'put') replay.set(ops[i].key, ops[i].value);
          else if (ops[i].type === 'del') replay.delete(ops[i].key);
        }
        const frameMap = new Map(frame.entries.map((e) => [e.key, e.value]));
        assert.deepEqual(serial(frameMap), serial(replay));
        assert.equal(frame.size, frame.entries.length);
        assert.ok(frame.capacity >= frame.size);
        assert.ok(Math.abs(frame.load - frame.size / frame.capacity) < 1e-12);
        if (frame.type === 'get') {
          assert.equal(frame.found, expected[getIndex]);
          getIndex += 1;
        }
      });
      assert.equal(getIndex, expected.length);
    }
  }
});

test('growing rehashes once per doubling and keeps every live key', () => {
  const ops = [];
  for (let i = 0; i < 12; i += 1) ops.push({type: 'put', key: i * 3, value: i});
  const r = H.run('chain', 4, ops, {maxLoad: 0.5});
  assert.ok(r.capacity >= 16);
  assert.equal(r.capacity & (r.capacity - 1), 0);
  assert.ok(r.stats.resizes >= 1);
  const final = new Map(r.result.map((e) => [e.key, e.value]));
  for (let i = 0; i < 12; i += 1) assert.equal(final.get(i * 3), i);
  r.frames.forEach((frame) => {
    assert.ok(frame.size <= frame.capacity);
    assert.equal(new Set(frame.entries.map((e) => e.key)).size, frame.entries.length);
  });
});

test('deleting and reinserting reuses the first tombstone under linear probing', () => {
  const ops = [
    {type: 'put', key: 10, value: 1}, {type: 'put', key: 17, value: 2},
    {type: 'del', key: 10}, {type: 'put', key: 24, value: 3}
  ];
  const r = H.run('linear', 7, ops, {maxLoad: 1});
  const rec = r.frames.filter((f) => f.type === 'put').slice(-1)[0];
  assert.equal(rec.probes, 3);
  assert.equal(rec.slots[3].key, 24);
  assert.equal(rec.tombstones, 0);
});

test('the derived probe functions behave at the endpoints', () => {
  assert.equal(H.chainUnsuccessful(0), 1);
  assert.equal(H.chainSuccessful(1), 1.5);
  assert.equal(H.uniformUnsuccessful(0.5), 2);
  assert.ok(Math.abs(H.uniformSuccessful(0.5) - Math.log(2) / 0.5) < 1e-12);
  assert.equal(H.uniformSuccessful(0), 1);
  assert.ok(Math.abs(H.uniformUnsuccessful(0.9) - 10) < 1e-12);
});
