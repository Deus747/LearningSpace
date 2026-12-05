/*!
 * LearningSpace DSA linked-list models — `Lab.dsa.listModels`.
 *
 * UMD-lite, DOM-free. Pure models used by the linked-list figures:
 *
 *   insertCostMap(n) -> [{index, arrayWrites, listVisits, listWrites, listTotal}]
 *       Inserting at index i into a dynamic array shifts n-i elements; into a
 *       singly linked list with only a head reference it walks i nodes and
 *       rewrites two next fields. index runs 0..n.
 *   insertCostAt(n, index) -> one row of insertCostMap.
 *   mergeCounted(a, b) -> frames {out, i, j, comparisons, action, message}
 *       Stable merge with an exact comparison counter; the last frame holds
 *       the full output and the total.
 *   sentinelTrace(values, mode) -> frames
 *       mode: 'sentinel' (header sentinel), 'plain' (head/tail special cases),
 *       'buggy' (plain list whose single-node deletion forgets the tail).
 *       The operation sequence is delete head, delete tail, delete the last
 *       element, delete on empty, append 40. A frame carries the full doubly
 *       linked state, the branch taken, cumulative field writes, reachability,
 *       and an error flag for the buggy variant.
 *   floydModTrace(mu, lambda) -> frames {t, slow, fast, slowResidue,
 *       fastResidue, meeting, tStar, entry, mu, lambda, phase, action, message}
 *       The rho list has mu tail nodes and lambda cycle nodes; frame t places
 *       the slow pointer at distance t and the fast at 2t. Residues are shown
 *       once a pointer is in the cycle. The first meeting found by the
 *       advancing loop is the smallest positive multiple of lambda that is at
 *       least mu (lambda itself when mu = 0).
 *
 * No DOM, no randomness. Node ids are integers; -1 is the header sentinel.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function clampInt(value, lo, hi) {
    const x = Math.floor(Number(value));
    if (!Number.isFinite(x)) return lo;
    return Math.max(lo, Math.min(hi, x));
  }

  /* ------------------------------------------------------- insertion costs */
  function insertCostMap(n) {
    const size = clampInt(n, 1, 40);
    const rows = [];
    for (let i = 0; i <= size; i += 1) {
      rows.push({
        index: i,
        arrayWrites: size - i,
        listVisits: i,
        listWrites: 2,
        listTotal: i + 2
      });
    }
    return rows;
  }

  function insertCostAt(n, index) {
    const rows = insertCostMap(n);
    const at = clampInt(index, 0, rows.length - 1);
    return rows[at];
  }

  /* ------------------------------------------------------- counted merge */
  function mergeCounted(a, b) {
    const left = (a || []).slice();
    const right = (b || []).slice();
    const frames = [];
    const out = [];
    let i = 0;
    let j = 0;
    let comparisons = 0;

    function push(action, message) {
      frames.push({out: out.slice(), i: i, j: j, comparisons: comparisons, action: action, message: message});
    }

    push('start', 'Merge [' + left.join(', ') + '] and [' + right.join(', ') + '].');
    while (i < left.length && j < right.length) {
      comparisons += 1;
      if (left[i] <= right[j]) {
        out.push(left[i]);
        push('take a', 'Compare a[' + i + '] = ' + left[i] + ' with b[' + j + '] = ' + right[j] +
          '; a[' + i + '] <= b[' + j + '], so take a[' + i + ']. Comparison ' + comparisons + '.');
        i += 1;
      } else {
        out.push(right[j]);
        push('take b', 'Compare a[' + i + '] = ' + left[i] + ' with b[' + j + '] = ' + right[j] +
          '; b[' + j + '] < a[' + i + '], so take b[' + j + ']. Comparison ' + comparisons + '.');
        j += 1;
      }
    }
    while (i < left.length) {
      out.push(left[i]);
      push('drain a', 'Drain a[' + i + '] = ' + left[i] + ' without a comparison.');
      i += 1;
    }
    while (j < right.length) {
      out.push(right[j]);
      push('drain b', 'Drain b[' + j + '] = ' + right[j] + ' without a comparison.');
      j += 1;
    }
    push('done', 'Merged [' + out.join(', ') + '] after ' + comparisons + ' comparisons.');
    return frames;
  }

  /* ------------------------------------------- sentinel / doubly deletion */
  function sentinelTrace(values, mode) {
    const variant = mode === 'plain' || mode === 'buggy' ? mode : 'sentinel';
    const source = (values || []).slice(0, 5).map(function (v) { return Number(v); });
    const nodes = source.map(function (value, i) {
      return {id: i, value: value, prev: null, next: null};
    });
    let head = nodes.length ? 0 : null;
    let tail = nodes.length ? nodes.length - 1 : null;
    let nextId = nodes.length;
    let writes = 0;
    const sentinelId = -1;

    function nodeById(id) {
      for (let k = 0; k < nodes.length; k += 1) if (nodes[k].id === id) return nodes[k];
      return null;
    }

    if (variant === 'sentinel') {
      for (let i = 0; i < nodes.length; i += 1) {
        nodes[i].prev = i > 0 ? i - 1 : sentinelId;
        nodes[i].next = i + 1 < nodes.length ? i + 1 : sentinelId;
      }
      nodes.push({id: sentinelId, value: null, prev: null, next: null});
      const header = nodeById(sentinelId);
      if (source.length) {
        header.next = head;
        header.prev = tail;
      } else {
        header.next = sentinelId;
        header.prev = sentinelId;
      }
    } else {
      for (let i = 0; i < nodes.length; i += 1) {
        nodes[i].prev = i > 0 ? i - 1 : null;
        nodes[i].next = i + 1 < nodes.length ? i + 1 : null;
      }
    }

    function refresh() {
      if (variant !== 'sentinel') return;
      const header = nodeById(sentinelId);
      head = header.next === sentinelId ? null : header.next;
      tail = header.prev === sentinelId ? null : header.prev;
    }

    function reachable() {
      const out = [];
      const seen = new Set();
      let at = head;
      while (at !== null && at !== undefined && at !== sentinelId && !seen.has(at) && out.length < 12) {
        seen.add(at);
        out.push(at);
        const node = nodeById(at);
        at = node === null ? null : node.next;
      }
      return out;
    }

    const frames = [];

    function pushFrame(action, extra) {
      const reach = reachable();
      /* A sentinel node has value null; reachableValues lists only elements. */
      const valuesOut = reach.map(function (id) { return nodeById(id).value; });
      frames.push(Object.assign({
        nodes: nodes.map(function (node) {
          return {id: node.id, value: node.value, prev: node.prev, next: node.next};
        }),
        head: head,
        tail: tail,
        sentinel: variant === 'sentinel',
        variant: variant,
        reachable: reach,
        reachableValues: valuesOut,
        action: action,
        writes: writes,
        stepWrites: 0,
        branch: null,
        op: null,
        target: null,
        pred: null,
        succ: null,
        removed: null,
        stale: false,
        error: false,
        message: ''
      }, extra || {}));
    }

    function deleteTarget(opLabel, targetId) {
      const targetNode = nodeById(targetId);
      const predId = targetNode.prev;
      const succId = targetNode.next;
      const targetValue = targetNode.value;
      pushFrame('begin', {
        op: opLabel, target: targetId, pred: predId, succ: succId,
        message: opLabel + ': target node #' + targetId + ' (value ' + targetValue + '), prev = ' +
          (predId === null ? 'null' : '#' + predId) + ', next = ' +
          (succId === null ? 'null' : '#' + succId) + '.'
      });

      let branch = '';
      let stepWrites = 0;
      let error = false;
      let stale = false;
      if (variant === 'sentinel') {
        const predNode = nodeById(predId);
        const succNode = nodeById(succId);
        predNode.next = succId;
        succNode.prev = predId;
        targetNode.prev = null;
        targetNode.next = null;
        stepWrites = 4;
        branch = 'header splice';
        writes += stepWrites;
        refresh();
      } else if (variant === 'buggy' && targetId === head && targetId === tail) {
        head = null;
        targetNode.prev = null;
        targetNode.next = null;
        stepWrites = 2;
        branch = 'single, tail missed';
        error = true;
        stale = true;
        writes += stepWrites;
      } else if (targetId === head && targetId === tail) {
        head = null;
        tail = null;
        targetNode.prev = null;
        targetNode.next = null;
        stepWrites = 2;
        branch = 'single';
        writes += stepWrites;
      } else if (targetId === head) {
        head = succId;
        if (succId !== null) nodeById(succId).prev = null;
        targetNode.prev = null;
        targetNode.next = null;
        stepWrites = 2;
        branch = 'head';
        writes += stepWrites;
      } else if (targetId === tail) {
        tail = predId;
        if (predId !== null) nodeById(predId).next = null;
        targetNode.prev = null;
        targetNode.next = null;
        stepWrites = 2;
        branch = 'tail';
        writes += stepWrites;
      } else {
        const predNode = nodeById(predId);
        const succNode = nodeById(succId);
        predNode.next = succId;
        succNode.prev = predId;
        targetNode.prev = null;
        targetNode.next = null;
        stepWrites = 4;
        branch = 'middle';
        writes += stepWrites;
      }

      pushFrame('delete', {
        op: opLabel, target: targetId, pred: predId, succ: succId, removed: targetId,
        branch: branch, stepWrites: stepWrites, error: error, stale: stale,
        message: branch + ': removed node #' + targetId + ' (value ' + targetValue + '); ' +
          stepWrites + ' pointer fields updated. Reachable values [' +
          reachable().map(function (id) { return nodeById(id).value; }).join(', ') + ']' +
          (stale ? '; tail still points at a detached node.' : '.')
      });
    }

    function deleteEmpty(opLabel) {
      const label = opLabel || 'Delete on empty';
      pushFrame('begin', {op: label, message: label + ': there is no node to remove.'});
      pushFrame('empty', {
        op: label, branch: 'empty', error: true,
        message: 'Empty case: check ' + (variant === 'sentinel' ? 'header.next == header' : 'head == null') +
          ' and reject without touching a link.'
      });
    }

    pushFrame('start', {op: 'Initial list', message: 'Initial ' + (variant === 'sentinel' ? 'circular doubly linked list with header H' : 'doubly linked list with head and tail') + '.'});

    function deleteStep(opLabel, pick) {
      const target = pick();
      if (target === null || target === undefined) deleteEmpty(opLabel);
      else deleteTarget(opLabel, target);
    }

    deleteStep('Delete head', function () { return head; });
    deleteStep('Delete tail', function () { return tail; });
    deleteStep('Delete the last element', function () { return head; });
    deleteEmpty('Delete on empty');

    /* Append 40 last: in the buggy variant the stale tail is used. */
    pushFrame('begin', {op: 'Append 40', message: 'Append 40 at the back; the append uses the tail reference.'});
    const id = nextId;
    nextId += 1;
    nodes.push({id: id, value: 40, prev: null, next: null});
    const newNode = nodeById(id);
    let appendBranch = 'append';
    let appendWrites = 0;
    let appendError = false;
    let appendStale = false;

    if (variant === 'sentinel') {
      const header = nodeById(sentinelId);
      if (head === null) {
        header.next = id;
        header.prev = id;
        newNode.prev = sentinelId;
        newNode.next = sentinelId;
      } else {
        const last = header.prev;
        nodeById(last).next = id;
        newNode.prev = last;
        newNode.next = sentinelId;
        header.prev = id;
      }
      appendWrites = 4;
      appendBranch = 'header append';
      writes += appendWrites;
      refresh();
    } else if (variant === 'buggy' && head === null && tail !== null) {
      nodeById(tail).next = id;
      newNode.prev = tail;
      newNode.next = null;
      tail = id;
      appendWrites = 2;
      appendBranch = 'append through stale tail';
      appendError = true;
      appendStale = true;
      writes += appendWrites;
    } else if (head === null) {
      head = id;
      tail = id;
      newNode.prev = null;
      newNode.next = null;
      appendWrites = 2;
      writes += appendWrites;
    } else {
      nodeById(tail).next = id;
      newNode.prev = tail;
      newNode.next = null;
      tail = id;
      appendWrites = 2;
      writes += appendWrites;
    }

    pushFrame('append', {
      op: 'Append 40', branch: appendBranch, stepWrites: appendWrites,
      target: id, error: appendError, stale: appendStale,
      message: appendBranch + ': node #' + id + ' (value 40); reachable values [' +
        reachable().map(function (nodeId) { return nodeById(nodeId).value; }).join(', ') + ']' +
        (appendStale ? '; head is null, so the new node is unreachable from the head.' : '.')
    });

    return frames;
  }

  /* ------------------------------------------------------- Floyd residues */
  function floydModTrace(mu, lambda) {
    const m = clampInt(mu, 0, 5);
    const l = clampInt(lambda, 1, 7);
    const n = m + l;
    const tStar = Math.max(l, Math.ceil(m / l) * l);
    const entry = m;

    function distanceToNode(distance) {
      if (distance < m) return distance;
      return m + ((distance - m) % l + l) % l;
    }

    function residue(distance) {
      if (distance < m) return null;
      return ((distance - m) % l + l) % l;
    }

    const frames = [];
    for (let t = 0; t <= tStar; t += 1) {
      const slowDistance = t;
      const fastDistance = 2 * t;
      const slow = distanceToNode(slowDistance);
      const fast = distanceToNode(fastDistance);
      const meeting = t > 0 && t >= m && t % l === 0;
      frames.push({
        phase: meeting ? 'done' : 'detect',
        t: t,
        slow: slow,
        fast: fast,
        slowDistance: slowDistance,
        fastDistance: fastDistance,
        slowResidue: residue(slowDistance),
        fastResidue: residue(fastDistance),
        meeting: meeting,
        mu: m,
        lambda: l,
        n: n,
        tStar: tStar,
        entry: entry,
        action: meeting ? 'meeting' : (t === 0 ? 'start' : 'advance'),
        message: meeting
          ? 't = ' + t + ': both pointers are at node #' + slow + ' (cycle residues ' +
            residue(slowDistance) + ' and ' + residue(fastDistance) + '). This is the first meeting; ' +
            'resetting one pointer to the head and advancing both one step at a time reaches the entry #' +
            entry + ' after mu = ' + m + ' steps.'
          : 't = ' + t + ': slow at distance ' + slowDistance + ' (node #' + slow + '), fast at distance ' +
            fastDistance + ' (node #' + fast + '); residues ' +
            (residue(slowDistance) === null ? 'tail' : String(residue(slowDistance))) + ' and ' +
            (residue(fastDistance) === null ? 'tail' : String(residue(fastDistance))) + '.'
      });
    }

    /* Final frame states the entry phase explicitly. */
    const last = frames[frames.length - 1];
    frames.push({
      phase: 'entry', t: last.t, slow: entry, fast: entry,
      slowDistance: entry, fastDistance: entry,
      slowResidue: 0, fastResidue: 0, meeting: true,
      mu: m, lambda: l, n: n, tStar: tStar, entry: entry,
      action: 'entry',
      message: 'Reset one pointer to the head and keep the other at node #' + last.slow +
        '; after mu = ' + m + ' common steps both are at the entry node #' + entry + '.'
    });
    return frames;
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.listModels = {
    insertCostMap: insertCostMap,
    insertCostAt: insertCostAt,
    mergeCounted: mergeCounted,
    sentinelTrace: sentinelTrace,
    floydModTrace: floydModTrace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
