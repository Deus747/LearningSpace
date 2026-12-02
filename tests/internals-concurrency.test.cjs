const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/internals-concurrency.js');
const {INCREMENT_PHASES, simulateIncrements} = Lab.lessons.internalsConcurrency;

test('an increment is three bytecode phases', () => {
  assert.deepEqual(INCREMENT_PHASES.map(phase => phase.op), ['LOAD', 'ADD', 'STORE']);
  assert.match(INCREMENT_PHASES[0].name, /LOAD counter/);
  assert.match(INCREMENT_PHASES[2].detail, /private register/);
});

test('a switch between LOAD and STORE loses the first update', () => {
  const schedule = simulateIncrements({updates: 1, switchEvery: 2, lock: false});
  assert.equal(schedule.expected, 2);
  assert.equal(schedule.final, 1);
  assert.equal(schedule.lost, 1);
  assert.equal(schedule.switches, 3);
  assert.equal(schedule.frames.length, 7);

  assert.deepEqual(schedule.frames.map(frame => frame.owner), [null, 'A', 'A', 'B', 'B', 'A', 'B']);
  assert.deepEqual(schedule.frames.map(frame => frame.op), [
    'start', 'LOAD', 'ADD', 'LOAD', 'ADD', 'STORE', 'STORE'
  ]);
  assert.deepEqual(schedule.frames.map(frame => frame.counter), [0, 0, 0, 0, 0, 1, 1]);
  assert.deepEqual(schedule.frames.map(frame => frame.switches), [0, 0, 1, 1, 2, 3, 3]);

  const last = schedule.frames[6];
  assert.equal(last.lostNow, 1);
  assert.equal(last.lostSoFar, 1);
  assert.deepEqual(last.done, {A: 1, B: 1});
  assert.match(last.note, /loaded 0 but the counter was 1/);
});

test('the lock delays the switch to the end of the increment', () => {
  const schedule = simulateIncrements({updates: 1, switchEvery: 2, lock: true});
  assert.equal(schedule.final, 2);
  assert.equal(schedule.lost, 0);
  assert.equal(schedule.switches, 1);
  assert.deepEqual(schedule.frames.map(frame => frame.owner), [null, 'A', 'A', 'A', 'B', 'B', 'B']);
  assert.deepEqual(schedule.frames.map(frame => frame.counter), [0, 0, 0, 1, 1, 1, 2]);

  const addFrame = schedule.frames[2];
  assert.equal(addFrame.op, 'ADD');
  assert.equal(addFrame.switchAfter, false);
  assert.equal(addFrame.counter, 0);
});

test('switching after every bytecode loses one update per thread', () => {
  const schedule = simulateIncrements({updates: 2, switchEvery: 1, lock: false});
  assert.equal(schedule.expected, 4);
  assert.equal(schedule.final, 2);
  assert.equal(schedule.lost, 2);
  assert.equal(schedule.frames.length, 13);

  const stores = schedule.frames.filter(frame => frame.op === 'STORE');
  assert.deepEqual(stores.map(frame => frame.lostNow), [0, 1, 0, 1]);
  assert.deepEqual(stores.map(frame => frame.lostSoFar), [0, 1, 1, 2]);
  assert.deepEqual(stores.map(frame => frame.counter), [1, 1, 2, 2]);
});

test('a later store can raise a counter that a stale store lowered', () => {
  const schedule = simulateIncrements({updates: 3, switchEvery: 7, lock: false});
  assert.equal(schedule.expected, 6);
  assert.equal(schedule.final, 5);
  assert.equal(schedule.lost, 1);

  const stores = schedule.frames.filter(frame => frame.op === 'STORE');
  assert.deepEqual(stores.map(frame => frame.lostNow), [0, 0, 0, 0, 2, -1]);
  assert.deepEqual(stores.map(frame => frame.lostSoFar), [0, 0, 0, 0, 2, 1]);
  assert.match(stores[5].note, /raises the counter by 1/);
});

test('the loss invariant holds for every supported schedule', () => {
  for (let updates = 1; updates <= 6; updates += 1) {
    for (let switchEvery = 1; switchEvery <= 12; switchEvery += 1) {
      for (const lock of [false, true]) {
        const schedule = simulateIncrements({updates, switchEvery, lock});
        assert.equal(schedule.frames.length, 2 * updates * 3 + 1);
        assert.equal(schedule.lost, schedule.expected - schedule.final);
        const signed = schedule.frames.reduce((sum, frame) => sum + frame.lostNow, 0);
        assert.equal(signed, schedule.lost);
        for (const frame of schedule.frames) {
          assert.equal(frame.lostSoFar, frame.done.A + frame.done.B - frame.counter);
          assert.ok(frame.lostSoFar >= 0);
          assert.ok(frame.counter <= frame.done.A + frame.done.B);
        }
        if (lock) {
          assert.equal(schedule.lost, 0);
          assert.equal(schedule.final, schedule.expected);
          assert.equal(schedule.frames.some(frame => frame.lostNow > 0), false);
        }
      }
    }
  }
});

test('frames snapshot the registers instead of aliasing them', () => {
  const schedule = simulateIncrements({updates: 2, switchEvery: 3});
  const first = schedule.frames[1];
  const later = schedule.frames[6];
  assert.notEqual(first.local, later.local);
  assert.equal(first.local.A, 0);
  assert.equal(first.local.B, null);
  assert.equal(later.local.B, 2);
});

test('invalid parameters are rejected', () => {
  assert.throws(() => simulateIncrements({updates: 0}), RangeError);
  assert.throws(() => simulateIncrements({updates: 7}), RangeError);
  assert.throws(() => simulateIncrements({updates: 1.5}), RangeError);
  assert.throws(() => simulateIncrements({switchEvery: 0}), RangeError);
  assert.throws(() => simulateIncrements({switchEvery: 13}), RangeError);
  assert.throws(() => simulateIncrements({switchEvery: 2.5}), RangeError);
});
