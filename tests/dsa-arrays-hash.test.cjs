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

test('successful-search probe counts: crafted chaining and linear cases', () => {
  // Keys 10, 17, 24 all hash to 3 mod 7; in insertion order they sit at
  // positions 1, 2, 3 of the bucket (chaining) or slots 3, 4, 5 (linear).
  const chain = H.probeSuccess('chain', 7, [10, 17, 24]);
  assert.deepEqual(chain.probes, [1, 2, 3]);
  assert.equal(chain.mean, 2);
  const linear = H.probeSuccess('linear', 7, [10, 17, 24]);
  assert.deepEqual(linear.probes, [1, 2, 3]);
  assert.equal(linear.max, 3);
  const double = H.probeSuccess('double', 7, [10, 17, 24]);
  assert.equal(double.inserted, 3);
  assert.ok(double.mean >= 1 && double.max <= 7);
});

test('probe experiments are deterministic and grow with the load factor', () => {
  const a = H.probeExperiment('linear', 97, 24, 7);
  const b = H.probeExperiment('linear', 97, 24, 7);
  assert.deepEqual(a, b);
  const low = H.probeExperiment('linear', 97, 24, 7).mean;
  const high = H.probeExperiment('linear', 97, 87, 7).mean;
  assert.ok(high > low + 1, `linear mean should grow: ${low} -> ${high}`);
  assert.ok(high <= 97);
  const chain = H.probeExperiment('chain', 97, 87, 7);
  assert.ok(chain.mean >= 1 && chain.mean <= 1 + 87 / 97 + 1e-9);
  assert.equal(H.seededKeys(5, 7).length, 5);
  assert.deepEqual(H.seededKeys(5, 7), H.seededKeys(5, 7));
});

test('a digit-sum hash collapses keys that a modulus spreads', () => {
  const keys = [10, 100, 1000, 10000, 100000, 2, 20, 200, 2000, 20000];
  const digits = H.bucketCounts(keys, 7, 'digits');
  assert.equal(digits.mode, 'digits');
  assert.equal(digits.max, 5);
  assert.equal(digits.nonEmpty, 2);
  const mod = H.bucketCounts(keys, 7, 'mod');
  assert.ok(mod.nonEmpty > digits.nonEmpty);
  assert.equal(mod.counts.reduce((x, y) => x + y, 0), keys.length);
  const mixed = H.bucketCounts(keys, 7, 'mix');
  assert.ok(mixed.nonEmpty > digits.nonEmpty);
  const data = H.bucketize(keys, 7, 'digits');
  assert.deepEqual(data.buckets[1], [10, 100, 1000, 10000, 100000]);
  assert.equal(data.buckets.flat().length, keys.length);
  assert.equal(H.namedBucket(100000, 7, 'digits'), 1);
  assert.equal(H.namedBucket(100, 7, 'mod'), 2);
});

test('run lengths and clustering: linear probing makes longer runs than double hashing', () => {
  assert.deepEqual(H.runLengths([true, true, false, true, true, true, false]), {runs: [2, 3], mean: 2.5, longest: 3});
  assert.deepEqual(H.runLengths([]), {runs: [], mean: 0, longest: 0});
  const linear = H.clusterExperiment('linear', 97, 75, 3);
  const double = H.clusterExperiment('double', 97, 75, 3);
  assert.equal(linear.occupied.length, 97);
  assert.equal(linear.keys.length, 75);
  assert.ok(linear.longest > double.longest, `linear ${linear.longest} vs double ${double.longest}`);
  assert.equal(linear.occupied.filter(Boolean).length, 75);
});

test('tombstones preserve a live probe path that clearing the slot destroys', () => {
  const ops = [
    {type: 'put', key: 10, value: 10}, {type: 'put', key: 17, value: 17},
    {type: 'put', key: 24, value: 24}, {type: 'del', key: 17}, {type: 'get', key: 24}
  ];
  const kept = H.tombstoneTrace({capacity: 7, useTombstones: true, ops: ops});
  const last = kept.frames[kept.frames.length - 1];
  assert.equal(last.found, true);
  assert.deepEqual(last.path, [3, 4, 5]);
  assert.equal(kept.frames[3].slots[4].tomb, true);
  const cleared = H.tombstoneTrace({capacity: 7, useTombstones: false, ops: ops});
  const miss = cleared.frames[cleared.frames.length - 1];
  assert.equal(miss.found, false);
  assert.deepEqual(miss.path, [3, 4]);
  assert.equal(cleared.frames[3].slots[4], null);
  // Every frame reports the live count and the correct number of slots.
  kept.frames.forEach((f) => {
    assert.equal(f.slots.length, 7);
    assert.equal(f.size, f.slots.filter((s) => s && !s.tomb).length);
  });
});
