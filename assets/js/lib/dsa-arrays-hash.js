/*!
 * LearningSpace DSA hash tables — `Lab.dsa.hashing`.
 *
 * UMD-lite and DOM-free. Simulates separate chaining and linear probing with a
 * deterministic integer hash, tombstones (linear mode) and grow-by-doubling
 * rehashing. Each frame is a full snapshot of the table plus the operation, the
 * slots visited, the operation's probe count and the live entries in insertion
 * order. The last frame is the table after the last operation.
 *
 * Probe counting is stated because the two layouts count different events:
 *   chaining  probes = stored keys compared inside the bucket (0 for an empty miss)
 *   linear    probes = table slots inspected, including the terminating empty slot
 *
 *   hashKey(key, m) -> bucket in [0, m)
 *   run(mode, capacity, ops, {maxLoad}) -> {frames, result, stats}
 *       mode: 'chain' | 'linear'
 *       ops: [{type: 'put'|'get'|'del', key, value?}]
 *       frame = {mode, step, opIndex, type, key, value, found, probePath,
 *                probes, capacity, size, load, tombstones, resized,
 *                entries: [{key, value}], buckets?, slots?, message}
 *   chainUnsuccessful(alpha) -> 1 + alpha
 *   chainSuccessful(alpha) -> 1 + alpha / 2
 *   uniformUnsuccessful(alpha) -> 1 / (1 - alpha)
 *   uniformSuccessful(alpha) -> ln(1 / (1 - alpha)) / alpha, 1 at alpha = 0
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  const TOMB = 'TOMB';

  function hashKey(key, m) {
    const k = Number(key);
    return ((k % m) + m) % m;
  }

  function chainUnsuccessful(alpha) { return 1 + alpha; }
  function chainSuccessful(alpha) { return 1 + alpha / 2; }
  function uniformUnsuccessful(alpha) { return 1 / (1 - alpha); }
  function uniformSuccessful(alpha) {
    if (alpha <= 0) return 1;
    if (alpha >= 1) return Infinity;
    return Math.log(1 / (1 - alpha)) / alpha;
  }

  function snapshotChain(buckets) {
    return buckets.map(function (bucket) {
      return bucket.map(function (e) { return {key: e.key, value: e.value}; });
    });
  }

  function snapshotLinear(slots) {
    return slots.map(function (slot) {
      if (slot === null) return null;
      if (slot === TOMB) return {tomb: true};
      return {key: slot.key, value: slot.value};
    });
  }

  function run(mode, capacity, ops, options) {
    if (mode !== 'chain' && mode !== 'linear') throw new RangeError('mode must be chain or linear');
    const start = Math.max(1, Math.floor(Number(capacity) || 7));
    const opt = options || {};
    const maxLoad = opt.maxLoad === undefined
      ? (mode === 'chain' ? 0.75 : 0.5)
      : Number(opt.maxLoad);

    let cap = start;
    let size = 0;
    let tombstones = 0;
    let order = [];
    let buckets = [];
    let slots = [];
    let values = new Map();
    for (let i = 0; i < cap; i += 1) buckets.push([]);
    slots = new Array(cap).fill(null);

    function insertRaw(key, value) {
      const h = hashKey(key, cap);
      if (mode === 'chain') {
        buckets[h].push({key: key, value: value});
      } else {
        let idx = h;
        for (let steps = 0; steps < cap; steps += 1) {
          if (slots[idx] === null || slots[idx] === TOMB) {
            slots[idx] = {key: key, value: value};
            break;
          }
          idx = (idx + 1) % cap;
        }
      }
      values.set(key, value);
      order.push(key);
      size += 1;
    }

    function rebuild(nextCap) {
      const live = order.map(function (key) { return [key, values.get(key)]; });
      cap = nextCap;
      buckets = [];
      for (let i = 0; i < cap; i += 1) buckets.push([]);
      slots = new Array(cap).fill(null);
      size = 0;
      tombstones = 0;
      order = [];
      values = new Map();
      for (const pair of live) insertRaw(pair[0], pair[1]);
    }

    function entries() {
      return order.map(function (key) { return {key: key, value: values.get(key)}; });
    }

    const frames = [];
    const stats = {puts: 0, gets: 0, deletes: 0, probes: 0, resizes: 0, maxProbes: 0};

    function pushFrame(info) {
      const frame = {
        mode: mode, step: frames.length, opIndex: info.opIndex, type: info.type,
        key: info.key, value: info.value, found: info.found,
        probePath: info.probePath, probes: info.probes,
        capacity: cap, size: size, load: size / cap, tombstones: tombstones,
        resized: Boolean(info.resized), entries: entries(), message: info.message
      };
      if (mode === 'chain') frame.buckets = snapshotChain(buckets);
      else frame.slots = snapshotLinear(slots);
      frames.push(frame);
      stats.probes += info.probes;
      if (info.probes > stats.maxProbes) stats.maxProbes = info.probes;
    }

    function chainGet(key) {
      const h = hashKey(key, cap);
      const bucket = buckets[h];
      let probes = 0;
      for (const e of bucket) {
        probes += 1;
        if (e.key === key) return {found: true, value: e.value, probes: probes, path: [h]};
      }
      return {found: false, value: undefined, probes: probes, path: [h]};
    }

    function chainPut(key, value) {
      const h = hashKey(key, cap);
      const bucket = buckets[h];
      let probes = 0;
      for (const e of bucket) {
        probes += 1;
        if (e.key === key) {
          e.value = value;
          values.set(key, value);
          return {probes: probes, path: [h], existing: true};
        }
      }
      bucket.push({key: key, value: value});
      values.set(key, value);
      order.push(key);
      size += 1;
      return {probes: probes, path: [h], existing: false};
    }

    function chainDel(key) {
      const h = hashKey(key, cap);
      const bucket = buckets[h];
      let probes = 0;
      for (let i = 0; i < bucket.length; i += 1) {
        probes += 1;
        if (bucket[i].key === key) {
          bucket.splice(i, 1);
          values.delete(key);
          order = order.filter(function (k) { return k !== key; });
          size -= 1;
          return {found: true, probes: probes, path: [h]};
        }
      }
      return {found: false, probes: probes, path: [h]};
    }

    function linearFind(key) {
      const h = hashKey(key, cap);
      const path = [];
      let firstTomb = -1;
      for (let steps = 0; steps < cap; steps += 1) {
        const idx = (h + steps) % cap;
        path.push(idx);
        const slot = slots[idx];
        if (slot === null) {
          return {found: false, path: path, firstTomb: firstTomb, empty: idx};
        }
        if (slot === TOMB) {
          if (firstTomb < 0) firstTomb = idx;
          continue;
        }
        if (slot.key === key) {
          return {found: true, path: path, index: idx, firstTomb: firstTomb, empty: -1};
        }
      }
      return {found: false, path: path, firstTomb: firstTomb, empty: -1};
    }

    function linearPut(key, value) {
      const found = linearFind(key);
      if (found.found) {
        slots[found.index].value = value;
        values.set(key, value);
        return {probes: found.path.length, path: found.path, existing: true};
      }
      const target = found.firstTomb >= 0 ? found.firstTomb : found.empty;
      if (target < 0) {
        rebuild(cap * 2);
        stats.resizes += 1;
        return linearPut(key, value);
      }
      slots[target] = {key: key, value: value};
      if (found.firstTomb >= 0) tombstones -= 1;
      values.set(key, value);
      order.push(key);
      size += 1;
      return {probes: found.path.length, path: found.path, existing: false};
    }

    function linearDel(key) {
      const found = linearFind(key);
      if (!found.found) return {found: false, probes: found.path.length, path: found.path};
      slots[found.index] = TOMB;
      tombstones += 1;
      values.delete(key);
      order = order.filter(function (k) { return k !== key; });
      size -= 1;
      return {found: true, probes: found.path.length, path: found.path};
    }

    ops.forEach(function (op, opIndex) {
      const type = op.type;
      const key = op.key;
      const value = op.value;
      if (type === 'put') {
        stats.puts += 1;
        const exists = values.has(key);
        if (!exists && (size + 1) / cap > maxLoad) {
          const oldCap = cap;
          rebuild(cap * 2);
          stats.resizes += 1;
          pushFrame({
            opIndex: opIndex, type: 'resize', key: key, value: value, found: false,
            probePath: [], probes: 0, resized: true,
            message: 'Load factor ' + ((size + 1) / oldCap).toFixed(3) + ' exceeds ' + maxLoad +
              '; rehash into ' + cap + ' slots. Every live key moves once.'
          });
        }
        let got;
        if (mode === 'chain') got = chainPut(key, value);
        else got = linearPut(key, value);
        pushFrame({
          opIndex: opIndex, type: 'put', key: key, value: value, found: true,
          probePath: got.path, probes: got.probes,
          message: (got.existing ? 'Update ' : 'Insert ') + key + ' = ' + value +
            ' via bucket/slot ' + got.path[0] + '; ' + got.probes + ' probe' +
            (got.probes === 1 ? '' : 's') + ', load factor ' + (size / cap).toFixed(3) + '.'
        });
      } else if (type === 'get') {
        stats.gets += 1;
        let got;
        if (mode === 'chain') got = chainGet(key);
        else {
          const f = linearFind(key);
          got = {found: f.found, value: f.found ? slots[f.index].value : undefined, probes: f.path.length, path: f.path};
        }
        pushFrame({
          opIndex: opIndex, type: 'get', key: key, value: got.value, found: got.found,
          probePath: got.path, probes: got.probes,
          message: 'Look up ' + key + ': ' + (got.found ? 'found ' + got.value : 'absent') +
            ' after ' + got.probes + ' probe' + (got.probes === 1 ? '' : 's') + '.'
        });
      } else if (type === 'del') {
        stats.deletes += 1;
        let got;
        if (mode === 'chain') got = chainDel(key);
        else got = linearDel(key);
        pushFrame({
          opIndex: opIndex, type: 'del', key: key, value: undefined, found: got.found,
          probePath: got.path, probes: got.probes,
          message: (got.found ? 'Delete ' + key : key + ' is absent') + ' after ' + got.probes +
            ' probe' + (got.probes === 1 ? '' : 's') +
            (mode === 'linear' && got.found ? '; the slot becomes a tombstone, not empty.' : '.')
        });
      } else {
        throw new RangeError('unknown operation: ' + type);
      }
    });

    return {frames: frames, result: entries(), stats: stats, capacity: cap, mode: mode};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.hashing = {
    hashKey, run,
    chainUnsuccessful, chainSuccessful, uniformUnsuccessful, uniformSuccessful
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
