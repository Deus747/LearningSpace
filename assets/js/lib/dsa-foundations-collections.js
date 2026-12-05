/*!
 * LearningSpace DSA foundations — built-in collection figures (`Lab.dsa.collections`).
 *
 * UMD-lite and DOM-free:
 *   OPERATION_ROWS / operationGrid()   cost table as data
 *   membershipSeries(kind,nMax)        comparisons for a miss: scan vs one hash probe
 *   capacityLedger(m)                  doubling model costs, copies, credits
 *   ringState()                        deque head/length through end operations
 *   KEY_CANDIDATES / keyAdmission(id)  hashable or not, with the reason
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  const OPERATION_ROWS = [
    {op: 'x[i]', list: 'O(1)', tuple: 'O(1)', dict: '—', set: '—', deque: 'O(1) at an end'},
    {op: 'x in s', list: 'O(n)', tuple: 'O(n)', dict: 'O(1) avg', set: 'O(1) avg', deque: 'O(n)'},
    {op: 'append / add', list: 'amortised O(1)', tuple: '—', dict: 'O(1) avg', set: 'O(1) avg', deque: 'O(1)'},
    {op: 'insert at front', list: 'O(n)', tuple: '—', dict: '—', set: '—', deque: 'O(1)'},
    {op: 'delete at front', list: 'O(n)', tuple: '—', dict: '—', set: '—', deque: 'O(1)'},
    {op: 'insert in middle', list: 'O(n)', tuple: '—', dict: '—', set: '—', deque: 'O(n)'},
    {op: 'iterate', list: 'O(n)', tuple: 'O(n)', dict: 'O(n)', set: 'O(n)', deque: 'O(n)'}
  ];

  function operationGrid() {
    return OPERATION_ROWS.map(function (row) { return Object.assign({}, row); });
  }

  /**
   * Comparisons to establish that a key is absent: a list scan examines every
   * element, a set performs one bucket probe under uniform hashing.
   */
  function membershipSeries(kind, nMax) {
    const points = [];
    for (let n = 1; n <= nMax; n += 1) {
      const count = kind === 'set' ? 1 : n;
      points.push({n: n, count: count});
    }
    return {kind: kind === 'set' ? 'set' : 'list', points: points};
  }

  /**
   * Doubling append model: costs, copies and a per-append credit balance.
   * Credit rule: each append is charged 3; a resize draws 1 + copied from the
   * account. The balance is the account after each append and never negative.
   */
  function capacityLedger(m) {
    const rows = [];
    let capacity = 0;
    let size = 0;
    let balance = 0;
    let copies = 0;
    for (let append = 1; append <= m; append += 1) {
      let copied = 0;
      let resized = false;
      if (size === capacity) {
        capacity = capacity === 0 ? 1 : capacity * 2;
        copied = size;
        copies += copied;
        resized = true;
      }
      size += 1;
      const actual = 1 + copied;
      balance += 3 - actual;
      rows.push({append: append, size: size, capacity: capacity, copied: copied, actual: actual, resized: resized, balance: balance});
    }
    return {rows: rows, copies: copies, actual: rows.reduce(function (sum, row) { return sum + row.actual; }, 0), finalBalance: balance};
  }

  /**
   * A model ring buffer of capacity 8. Each operation updates head and length;
   * the contents are the logical order from head.
   */
  function ringState() {
    const capacity = 8;
    const slots = new Array(capacity).fill(null);
    let head = 0;
    let length = 0;
    const events = [{op: 'empty', head: 0, length: 0, capacity: capacity, values: [], note: 'no elements stored'}];
    function push(kind, value) {
      if (length === capacity) {
        events.push({op: kind + '(' + value + ')', head: head, length: length, capacity: capacity, values: logical(), note: 'full: the model rejects the operation'});
        return;
      }
      if (kind === 'append') {
        slots[(head + length) % capacity] = value;
      } else {
        head = (head - 1 + capacity) % capacity;
        slots[head] = value;
      }
      length += 1;
      events.push({op: kind + '(' + value + ')', head: head, length: length, capacity: capacity, values: logical(), note: kind === 'append' ? 'write at (head + len) mod 8' : 'decrement head mod 8'});
    }
    function shift(kind) {
      if (length === 0) {
        events.push({op: kind + '()', head: head, length: length, capacity: capacity, values: [], note: 'empty: the model rejects the operation'});
        return;
      }
      const value = slots[head];
      if (kind === 'popleft') {
        slots[head] = null;
        head = (head + 1) % capacity;
      } else {
        slots[(head + length - 1) % capacity] = null;
      }
      length -= 1;
      events.push({op: kind + '()', head: head, length: length, capacity: capacity, values: logical(), note: kind === 'popleft' ? 'read head, then increment head mod 8' : 'read the last slot'});
      return value;
    }
    function logical() {
      const out = [];
      for (let i = 0; i < length; i += 1) out.push(slots[(head + i) % capacity]);
      return out;
    }
    push('append', 'a');
    push('append', 'b');
    push('appendleft', 'z');
    shift('popleft');
    push('append', 'c');
    push('append', 'd');
    push('append', 'e');
    push('append', 'f');
    push('append', 'g');
    push('append', 'h');
    push('append', 'i');
    shift('pop');
    return {capacity: capacity, events: events, final: {head: head, length: length, values: logical()}};
  }

  const KEY_CANDIDATES = [
    {id: 'int', label: '1', hashable: true, reason: 'immutable value; its hash is constant'},
    {id: 'str', label: '"key"', hashable: true, reason: 'immutable sequence; its hash is constant'},
    {id: 'tuple', label: '(1, 2)', hashable: true, reason: 'every element is hashable'},
    {id: 'frozenset', label: 'frozenset({1, 2})', hashable: true, reason: 'immutable set'},
    {id: 'list', label: '[1, 2]', hashable: false, reason: 'mutable: appending would change the hash'},
    {id: 'tuple-list', label: '(1, [2])', hashable: false, reason: 'the inner list is unhashable, so the tuple is too'},
    {id: 'dict', label: '{"a": 1}', hashable: false, reason: 'mutable mapping'}
  ];

  function keyAdmission(id) {
    const key = KEY_CANDIDATES.filter(function (entry) { return entry.id === id; })[0];
    if (!key) throw new Error('unknown key ' + id);
    return Object.assign({}, key);
  }

  Lab.dsa.collections = {
    OPERATION_ROWS: OPERATION_ROWS,
    operationGrid: operationGrid,
    membershipSeries: membershipSeries,
    capacityLedger: capacityLedger,
    ringState: ringState,
    KEY_CANDIDATES: KEY_CANDIDATES,
    keyAdmission: keyAdmission
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
