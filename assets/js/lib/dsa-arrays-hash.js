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


  /** Deterministic distinct keys for probe experiments; no Math.random. */
  function seededKeys(n, seed) {
    const out = [];
    const seen = new Set();
    let x = (Number(seed) || 1) >>> 0;
    let guard = 0;
    while (out.length < n && guard < n * 20 + 100) {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      const key = x % 1000003;
      if (!seen.has(key)) { seen.add(key); out.push(key); }
      guard += 1;
    }
    return out;
  }

  function openInsert(mode, m, keys) {
    const slots = new Array(m).fill(null);
    for (const key of keys) {
      const h = hashKey(key, m);
      const step = mode === 'double' ? 1 + hashKey(key, m - 1) : 1;
      let placed = false;
      for (let i = 0; i < m; i += 1) {
        const index = (h + i * step) % m;
        if (slots[index] === null) { slots[index] = key; placed = true; break; }
      }
      if (!placed) break;
    }
    return slots;
  }

  function successProbesOpen(mode, m, slots, keys) {
    const probes = [];
    for (const key of keys) {
      if (slots.indexOf(key) < 0) continue;
      const h = hashKey(key, m);
      const step = mode === 'double' ? 1 + hashKey(key, m - 1) : 1;
      let count = 0;
      for (let i = 0; i < m; i += 1) {
        const index = (h + i * step) % m;
        if (slots[index] === null) break;
        count += 1;
        if (slots[index] === key) break;
      }
      probes.push(count);
    }
    return probes;
  }

  /** Successful-search probe counts for chaining, linear or double hashing on given keys. */
  function probeSuccess(mode, m, keys) {
    const cap = Math.max(1, Math.floor(Number(m) || 7));
    const list = Array.isArray(keys) ? keys.map(Number) : [];
    let probes;
    if (mode === 'chain') {
      const buckets = [];
      for (let i = 0; i < cap; i += 1) buckets.push([]);
      for (const key of list) buckets[hashKey(key, cap)].push(key);
      probes = [];
      for (const key of list) {
        const bucket = buckets[hashKey(key, cap)];
        const at = bucket.indexOf(key);
        if (at >= 0) probes.push(at + 1);
      }
    } else {
      if (mode !== 'linear' && mode !== 'double') throw new RangeError('mode must be chain, linear or double');
      probes = successProbesOpen(mode, cap, openInsert(mode, cap, list), list);
    }
    const mean = probes.length ? probes.reduce(function (a, b) { return a + b; }, 0) / probes.length : 0;
    const max = probes.length ? Math.max.apply(null, probes) : 0;
    return {probes: probes, mean: mean, max: max, inserted: probes.length, load: probes.length / cap};
  }

  /** Seeded experiment: n random keys in m slots; returns the successful-search statistics. */
  function probeExperiment(mode, m, n, seed) {
    const cap = Math.max(2, Math.floor(Number(m) || 97));
    const count = Math.max(0, Math.min(cap, Math.floor(Number(n) || 0)));
    const keys = seededKeys(count, seed || 1);
    const out = probeSuccess(mode, cap, keys);
    out.keys = keys;
    out.capacity = cap;
    return out;
  }

  /** Bucket of one key under a named hash: 'mod', 'digits' (digit sum) or 'mix' (Knuth). */
  function namedBucket(key, m, mode) {
    const cap = Math.max(1, Math.floor(Number(m) || 7));
    const k = Number(key);
    if (mode === 'digits') {
      let sum = 0, x = Math.abs(Math.trunc(k));
      do { sum += x % 10; x = Math.floor(x / 10); } while (x > 0);
      return sum % cap;
    }
    if (mode === 'mix') return (Math.imul(k, 2654435761) >>> 0) % cap;
    return hashKey(k, cap);
  }

  /** Bucket histogram and contents under a named hash: 'mod', 'digits' or 'mix'. */
  function bucketize(keys, m, mode) {
    const cap = Math.max(1, Math.floor(Number(m) || 7));
    const chosen = mode === 'digits' || mode === 'mix' ? mode : 'mod';
    const buckets = [];
    const counts = new Array(cap).fill(0);
    for (let i = 0; i < cap; i += 1) buckets.push([]);
    for (const raw of keys || []) {
      const key = Number(raw);
      const bucket = namedBucket(key, cap, chosen);
      buckets[bucket].push(key);
      counts[bucket] += 1;
    }
    return {mode: chosen, buckets: buckets, counts: counts,
      nonEmpty: counts.filter(function (c) { return c > 0; }).length,
      max: Math.max.apply(null, counts)};
  }

  function bucketCounts(keys, m, mode) {
    const out = bucketize(keys, m, mode);
    return {mode: out.mode, counts: out.counts, nonEmpty: out.nonEmpty, max: out.max};
  }

  /** Consecutive occupied runs in a boolean occupancy array. */
  function runLengths(occupied) {
    const runs = [];
    let current = 0;
    for (const bit of occupied || []) {
      if (bit) current += 1;
      else if (current) { runs.push(current); current = 0; }
    }
    if (current) runs.push(current);
    const mean = runs.length ? runs.reduce(function (a, b) { return a + b; }, 0) / runs.length : 0;
    return {runs: runs, mean: mean, longest: runs.length ? Math.max.apply(null, runs) : 0};
  }

  /** Occupied runs for a seeded set of keys inserted by linear or double hashing. */
  function clusterExperiment(mode, m, n, seed) {
    const cap = Math.max(2, Math.floor(Number(m) || 97));
    const keys = seededKeys(Math.max(0, Math.min(cap - 1, Math.floor(Number(n) || 0))), seed || 1);
    const slots = openInsert(mode === 'double' ? 'double' : 'linear', cap, keys);
    const occupied = slots.map(function (slot) { return slot !== null; });
    const runs = runLengths(occupied);
    return {slots: slots, occupied: occupied, keys: keys, runs: runs.runs, longest: runs.longest,
      mean: runs.mean, load: keys.length / cap, capacity: cap};
  }

  /**
   * Linear probing with or without tombstones. Each operation pushes a frame with
   * the full table and the slots inspected; `useTombstones: false` clears deleted
   * slots, which can cut a live key's probe path short.
   */
  function tombstoneTrace(options) {
    const opt = options || {};
    const cap = Math.max(2, Math.floor(Number(opt.capacity) || 7));
    const useTombstones = opt.useTombstones !== false;
    const slots = new Array(cap).fill(null);
    const frames = [];
    function find(key) {
      const path = [];
      for (let step = 0; step < cap; step += 1) {
        const index = (hashKey(key, cap) + step) % cap;
        path.push(index);
        const slot = slots[index];
        if (slot === null) return {found: false, path: path, index: -1};
        if (slot === TOMB) continue;
        if (slot.key === key) return {found: true, path: path, index: index};
      }
      return {found: false, path: path, index: -1};
    }
    for (const op of opt.ops || []) {
      const key = Number(op.key);
      let found = false, path = [];
      if (op.type === 'put') {
        const hit = find(key);
        path = hit.path;
        if (hit.found) {
          slots[hit.index].value = op.value;
          found = true;
        } else {
          let target = -1;
          for (let step = 0; step < cap; step += 1) {
            const index = (hashKey(key, cap) + step) % cap;
            if (slots[index] === null || slots[index] === TOMB) { target = index; break; }
          }
          if (target < 0) throw new RangeError('tombstoneTrace: table full');
          slots[target] = {key: key, value: op.value};
          found = true;
        }
      } else if (op.type === 'del') {
        const hit = find(key);
        path = hit.path;
        if (hit.found) {
          found = true;
          slots[hit.index] = useTombstones ? TOMB : null;
        }
      } else if (op.type === 'get') {
        const hit = find(key);
        path = hit.path;
        found = hit.found;
      } else {
        throw new RangeError('tombstoneTrace: unknown operation ' + op.type);
      }
      const snapshot = slots.map(function (slot) {
        if (slot === null) return null;
        if (slot === TOMB) return {tomb: true};
        return {key: slot.key, value: slot.value};
      });
      const live = snapshot.filter(function (slot) { return slot && !slot.tomb; }).length;
      frames.push({
        type: op.type, key: key, found: found, path: path, capacity: cap, size: live,
        slots: snapshot, useTombstones: useTombstones,
        message: op.type === 'del'
          ? (found ? 'Delete ' + key + ' after ' + path.length + ' probe(s); the slot becomes ' +
            (useTombstones ? 'a tombstone.' : 'empty.') : key + ' is absent.')
          : op.type === 'get'
            ? 'Look up ' + key + ': ' + (found ? 'found' : 'absent') + ' after ' + path.length + ' probe(s).'
            : 'Insert ' + key + ' after ' + path.length + ' probe(s).'
      });
    }
    return {frames: frames, slots: slots, useTombstones: useTombstones, capacity: cap};
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.hashing = {
    hashKey, run,
    chainUnsuccessful, chainSuccessful, uniformUnsuccessful, uniformSuccessful,
    seededKeys, probeSuccess, probeExperiment, namedBucket, bucketize, bucketCounts,
    runLengths, clusterExperiment, tombstoneTrace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
