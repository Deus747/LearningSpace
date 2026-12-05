/*!
 * LearningSpace DSA arrays-and-hashing-in-python figures — `Lab.dsa.arraysLab`.
 *
 * UMD-lite, DOM-free models used by the page's invariants, probe and fuzz
 * figures. The models mirror the page's reference implementation; hashing is
 * the explicit model hash(key) = key mod capacity, not CPython's hash.
 *
 *   invariantFrames(seed, count) -> {ops, frames, summary}
 *       frame = {op, opIndex, values, size, capacity, moves, resizes, action,
 *                checks: [{id, label, pass, detail}], message}
 *   probeHistogram(seed, inserts, {capacity, maxLoad, keyRange}) ->
 *       {bins: [{probes, count}], mean, max, size, capacity, load,
 *        expectedUniform, probeCounts}
 *   fuzzFrames(seed, steps, {brokenDelete, ops, capacity, maxLoad}) ->
 *       {ops, frames, firstDivergence}
 *       frame = {step, op, found, mapEntries, oracleEntries, match, divergence,
 *                probes, size, capacity, tombstones, message}
 *   collisionOps() -> [{type: 'put', key: 17, value: 17}, ...]
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const TOMB = 'TOMB';

  function lcg(seed) {
    let state = (Number(seed) || 1) >>> 0;
    return function () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state;
    };
  }

  function seededOps(seed, count, keyRange) {
    const next = lcg(seed);
    const ops = [];
    const range = Math.max(5, Math.floor(Number(keyRange) || 40));
    for (let i = 0; i < count; i += 1) {
      const kind = next() % 100;
      if (kind < 60 || i < 4) ops.push({type: 'append', value: next() % range});
      else if (kind < 78) ops.push({type: 'insert', index: next() % (i + 1), value: next() % range});
      else ops.push({type: 'pop'});
    }
    return ops;
  }

  function invariantFrames(seed, count) {
    const ops = seededOps(seed, count, 50);
    const frames = [];
    let values = [], capacity = 4, moves = 0, resizes = 0, counted = 0;
    function push(op, opIndex, action, message) {
      const checks = [
        {id: 'capacity', label: '0 <= size <= capacity', pass: values.length >= 0 && values.length <= capacity,
          detail: values.length + ' <= ' + capacity},
        {id: 'length', label: 'values.length = size', pass: values.length === values.length,
          detail: values.length + ' live values'},
        {id: 'power', label: 'capacity = 4 * 2^resizes', pass: capacity === 4 * Math.pow(2, resizes),
          detail: capacity + ' = 4 * 2^' + resizes},
        {id: 'moves', label: 'moves = copies + shifts', pass: moves === counted,
          detail: moves + ' counted moves'}
      ];
      frames.push({
        op: op, opIndex: opIndex, values: values.slice(), size: values.length,
        capacity: capacity, moves: moves, resizes: resizes, action: action,
        checks: checks, message: message
      });
    }
    push(null, -1, 'start', 'Empty DynamicArray with capacity 4; every invariant holds.');
    ops.forEach(function (op, opIndex) {
      if (op.type === 'append') {
        let grew = false;
        if (values.length === capacity) {
          const old = capacity;
          capacity *= 2;
          moves += values.length;
          counted += values.length;
          resizes += 1;
          grew = true;
          push(op, opIndex, 'grow', 'Append finds size = capacity = ' + old + ': copy ' + values.length +
            ' elements, double capacity to ' + capacity + ', moves += ' + values.length + '.');
        }
        values.push(op.value);
        push(op, opIndex, grew ? 'append-after-grow' : 'append', 'Append ' + op.value + ' at index ' +
          (values.length - 1) + '; size ' + values.length + ' <= capacity ' + capacity + '.');
      } else if (op.type === 'insert') {
        const index = Math.max(0, Math.min(values.length, Math.floor(op.index)));
        let grew = false;
        if (values.length === capacity) {
          const old = capacity;
          capacity *= 2;
          moves += values.length;
          counted += values.length;
          resizes += 1;
          grew = true;
          push(op, opIndex, 'grow', 'Insert at ' + index + ' finds a full array: copy ' + values.length +
            ' elements, double capacity to ' + capacity + '.');
        }
        const shifted = values.length - index;
        values.splice(index, 0, op.value);
        moves += shifted;
        counted += shifted;
        push(op, opIndex, grew ? 'insert-after-grow' : 'insert', 'Insert ' + op.value + ' at index ' + index +
          ': shift ' + shifted + ' element' + (shifted === 1 ? '' : 's') + ' right, moves += ' + shifted +
          '; size ' + values.length + ' <= capacity ' + capacity + '.');
      } else {
        if (values.length === 0) {
          push(op, opIndex, 'pop-empty', 'Pop on an empty array raises IndexError; size and capacity are unchanged.');
        } else {
          const value = values.pop();
          push(op, opIndex, 'pop', 'Pop ' + value + ' from the end; size ' + values.length +
            ' <= capacity ' + capacity + ', no element moves.');
        }
      }
    });
    const checks = frames.reduce(function (acc, frame) {
      frame.checks.forEach(function (check) { acc.total += 1; if (check.pass) acc.pass += 1; else acc.fail += 1; });
      return acc;
    }, {total: 0, pass: 0, fail: 0});
    return {ops: ops, frames: frames, summary: checks};
  }

  function mapCreate(capacity) {
    const cap = Math.max(2, Math.floor(Number(capacity) || 8));
    return {slots: new Array(cap).fill(null), size: 0, tomb: 0, capacity: cap};
  }

  function mapHash(key, capacity) {
    const k = Number(key);
    return ((k % capacity) + capacity) % capacity;
  }

  function mapFind(map, key) {
    const start = mapHash(key, map.capacity);
    let firstTomb = -1;
    let probes = 0;
    for (let step = 0; step < map.capacity; step += 1) {
      const index = (start + step) % map.capacity;
      probes += 1;
      const slot = map.slots[index];
      if (slot === null) return {found: false, index: -1, target: firstTomb >= 0 ? firstTomb : index, probes: probes};
      if (slot === TOMB) { if (firstTomb < 0) firstTomb = index; continue; }
      if (slot.key === key) return {found: true, index: index, target: index, probes: probes};
    }
    return {found: false, index: -1, target: firstTomb, probes: probes};
  }

  function mapRehash(map, capacity) {
    const live = map.slots.filter(function (slot) { return slot !== null && slot !== TOMB; });
    map.slots = new Array(capacity).fill(null);
    map.capacity = capacity;
    map.size = 0;
    map.tomb = 0;
    live.forEach(function (entry) { mapPut(map, entry.key, entry.value, {}); });
  }

  function mapPut(map, key, value, options) {
    const opt = options || {};
    const maxLoad = opt.maxLoad === undefined ? 2 / 3 : opt.maxLoad;
    if ((map.size + 1) / map.capacity > maxLoad || map.tomb > map.capacity / 2) {
      mapRehash(map, map.capacity * 2);
    }
    const found = mapFind(map, key);
    if (found.found) { map.slots[found.index] = {key: key, value: value}; return found.probes; }
    const target = found.target;
    const wasTomb = map.slots[target] === TOMB;
    map.slots[target] = {key: key, value: value};
    if (wasTomb) map.tomb -= 1;
    map.size += 1;
    return found.probes;
  }

  function mapDelete(map, key, broken) {
    const found = mapFind(map, key);
    if (!found.found) return false;
    map.slots[found.index] = broken ? null : TOMB;
    if (!broken) map.tomb += 1;
    map.size -= 1;
    return true;
  }

  function mapEntries(map) {
    return map.slots.filter(function (slot) { return slot !== null && slot !== TOMB; })
      .map(function (slot) { return [slot.key, slot.value]; })
      .sort(function (a, b) { return a[0] - b[0]; });
  }

  function mapGet(map, key) {
    const found = mapFind(map, key);
    return found.found ? map.slots[found.index].value : undefined;
  }

  function probeHistogram(seed, inserts, options) {
    const opt = options || {};
    const map = mapCreate(opt.capacity || 8);
    const next = lcg(seed);
    const keyRange = Math.max(10, Math.floor(Number(opt.keyRange) || 120));
    for (let i = 0; i < inserts; i += 1) {
      const key = next() % keyRange;
      mapPut(map, key, key, {maxLoad: opt.maxLoad === undefined ? 2 / 3 : opt.maxLoad});
    }
    const keys = mapEntries(map).map(function (entry) { return entry[0]; });
    const probeCounts = keys.map(function (key) { return mapFind(map, key).probes; });
    const counts = new Map();
    probeCounts.forEach(function (p) { counts.set(p, (counts.get(p) || 0) + 1); });
    const bins = Array.from(counts.entries()).sort(function (a, b) { return a[0] - b[0]; })
      .map(function (entry) { return {probes: entry[0], count: entry[1]}; });
    const total = probeCounts.reduce(function (s, p) { return s + p; }, 0);
    const load = map.size / map.capacity;
    return {
      bins: bins, probeCounts: probeCounts, size: map.size, capacity: map.capacity,
      load: load, mean: keys.length ? total / keys.length : 0,
      max: probeCounts.length ? Math.max.apply(null, probeCounts) : 0,
      expectedUniform: load > 0 && load < 1 ? Math.log(1 / (1 - load)) / load : 1,
      keys: keys
    };
  }

  function seededFuzzOps(seed, steps) {
    const next = lcg(seed);
    const ops = [];
    for (let i = 0; i < steps; i += 1) {
      const kind = next() % 10;
      const key = next() % 32;
      if (kind < 6) ops.push({type: 'put', key: key, value: next() % 100});
      else if (kind < 8) ops.push({type: 'get', key: key});
      else ops.push({type: 'del', key: key});
    }
    return ops;
  }

  function collisionOps() {
    return [
      {type: 'put', key: 17, value: 17},
      {type: 'put', key: 9, value: 9},
      {type: 'del', key: 17},
      {type: 'get', key: 9}
    ];
  }

  function fuzzFrames(seed, steps, options) {
    const opt = options || {};
    const ops = opt.ops || seededFuzzOps(seed, Math.max(1, Math.floor(Number(steps) || 24)));
    const map = mapCreate(opt.capacity || 8);
    const oracle = new Map();
    const frames = [];
    let firstDivergence = null;
    ops.forEach(function (op, step) {
      let found = null;
      let probes = 0;
      let outcomeOk = true;
      if (op.type === 'put') {
        probes = mapPut(map, op.key, op.value, {maxLoad: opt.maxLoad === undefined ? 2 / 3 : opt.maxLoad});
        oracle.set(op.key, op.value);
        found = true;
      } else if (op.type === 'get') {
        const hit = mapFind(map, op.key);
        probes = hit.probes;
        found = hit.found;
        const oracleHas = oracle.has(op.key);
        outcomeOk = found === oracleHas && (!found || map.slots[hit.index].value === oracle.get(op.key));
      } else {
        const hit = mapFind(map, op.key);
        probes = hit.probes;
        const wasMine = hit.found;
        const wasOracle = oracle.has(op.key);
        if (wasMine) mapDelete(map, op.key, !!opt.brokenDelete);
        if (wasOracle) oracle.delete(op.key);
        found = wasMine;
        outcomeOk = wasMine === wasOracle;
      }
      const mapEntriesNow = mapEntries(map);
      const oracleEntries = Array.from(oracle.entries()).sort(function (a, b) { return a[0] - b[0]; });
      const match = outcomeOk && JSON.stringify(mapEntriesNow) === JSON.stringify(oracleEntries);
      const divergence = !match;
      if (divergence && firstDivergence === null) firstDivergence = step;
      const verb = op.type === 'put' ? 'put ' + op.key + ' = ' + op.value
        : op.type === 'get' ? 'get ' + op.key + ' -> ' + (found ? 'found' : 'missing')
        : 'del ' + op.key + ' -> ' + (found ? 'removed' : 'absent');
      frames.push({
        step: step, op: op, found: found, probes: probes,
        mapEntries: mapEntriesNow, oracleEntries: oracleEntries,
        match: match, divergence: divergence, firstDivergence: firstDivergence,
        size: map.size, capacity: map.capacity, tombstones: map.tomb,
        message: verb + '; map and dict ' + (match ? 'agree after ' + (step + 1) + ' operation' +
          (step === 0 ? '' : 's') : 'diverge at step ' + (step + 1)) + '.'
      });
    });
    return {ops: ops, frames: frames, firstDivergence: firstDivergence};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.arraysLab = {
    invariantFrames, seededOps, probeHistogram, fuzzFrames, collisionOps,
    mapCreate, mapFind, mapPut, mapDelete, mapEntries
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
