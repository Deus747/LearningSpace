/*!
 * LearningSpace DSA linked lists — `Lab.dsa.linear`.
 *
 * UMD-lite, DOM-free. A list is `{nodes, head}` where each node is
 * `{id, value, next}` and `next` is a node id or null. Ids are 0..n-1 and the
 * input order is the list order; a cycle may be introduced by pointing the last
 * node at `cycleAt`.
 *
 *   buildList(values, {cycleAt}) -> {nodes, head, cycleStart}
 *   listToArray(nodes, head, limit) -> values (stops before a repeated node)
 *   reverseList(nodes, head) -> {nodes, head}
 *   reverseTrace(values) -> frames
 *       {nodes, head, prev, curr, next, reversed, action, message}
 *   mergeSorted(a, b) -> array
 *   mergeTrace(a, b) -> frames {out, i, j, action, message}
 *   floyd(nodes, head) -> {meeting, mu, lambda, steps} | null
 *   floydTrace(nodes, head) -> frames
 *       {phase, slow, fast, steps, meeting, mu, lambda, action, message}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  function buildList(values, options) {
    const opt = options || {};
    const nodes = values.map(function (value, i) {
      return {id: i, value: value, next: i + 1 < values.length ? i + 1 : null};
    });
    let cycleStart = -1;
    if (nodes.length > 0 && opt.cycleAt !== undefined && opt.cycleAt !== null && opt.cycleAt >= 0) {
      const at = Math.min(nodes.length - 1, Math.floor(opt.cycleAt));
      nodes[nodes.length - 1].next = at;
      cycleStart = at;
    }
    return {nodes: nodes, head: nodes.length ? 0 : null, cycleStart: cycleStart};
  }

  function cloneNodes(nodes) {
    return nodes.map(function (n) { return {id: n.id, value: n.value, next: n.next}; });
  }

  function listToArray(nodes, head, limit) {
    const out = [];
    const seen = new Set();
    let at = head;
    const cap = limit === undefined ? 200 : limit;
    while (at !== null && at !== undefined && !seen.has(at) && out.length < cap) {
      seen.add(at);
      out.push(nodes[at].value);
      at = nodes[at].next;
    }
    return out;
  }

  function reverseList(nodes, head) {
    const copy = cloneNodes(nodes);
    let prev = null, curr = head;
    while (curr !== null) {
      const next = copy[curr].next;
      copy[curr].next = prev;
      prev = curr;
      curr = next;
    }
    return {nodes: copy, head: prev};
  }

  function reverseTrace(values) {
    const built = buildList(values);
    const nodes = built.nodes;
    let head = built.head;
    const frames = [];
    let prev = null, curr = head, moves = 0;

    function push(action, message) {
      frames.push({
        nodes: cloneNodes(nodes), head: head, prev: prev, curr: curr,
        next: curr === null ? null : nodes[curr].next, moves: moves,
        action: action, message: message
      });
    }

    push('start', 'Head at node ' + (head === null ? 'null' : head) + '; prev = null, curr = head.');
    while (curr !== null) {
      const next = nodes[curr].next;
      nodes[curr].next = prev;
      moves += 1;
      push('reverse', 'Point node ' + curr + ' (value ' + nodes[curr].value + ') to ' +
        (prev === null ? 'null' : String(prev)) + '; advance prev to ' + curr + ' and curr to ' +
        (next === null ? 'null' : String(next)) + '.');
      prev = curr;
      curr = next;
    }
    head = prev;
    push('done', 'List reversed; new head is node ' + (head === null ? 'null' : head) + '.');
    return frames;
  }

  function insertTrace(values, index, value) {
    const built = buildList(values);
    const nodes = built.nodes;
    let head = built.head;
    const at = Math.max(0, Math.min(values.length, Math.floor(Number(index) || 0)));
    const id = nodes.length;
    nodes.push({id: id, value: value, next: null});
    const frames = [];
    function push(action, message, prev, curr) {
      frames.push({
        nodes: cloneNodes(nodes), head: head, prev: prev, curr: curr,
        action: action, message: message
      });
    }
    push('start', 'Insert ' + value + ' at position ' + at + '; walk from the head to the insertion point.', null, head);
    if (at === 0) {
      nodes[id].next = head;
      head = id;
      push('insert', 'Insert at the head: node ' + id + ' points to the old head ' + (nodes[id].next === null ? 'null' : String(nodes[id].next)) + '.', null, id);
      return frames;
    }
    let prev = null, curr = head;
    for (let step = 0; step < at && curr !== null; step += 1) {
      prev = curr;
      curr = nodes[curr].next;
      push('walk', 'Advance: prev = ' + prev + ', curr = ' + (curr === null ? 'null' : String(curr)) + '.', prev, curr);
    }
    nodes[id].next = curr;
    nodes[prev].next = id;
    push('insert', 'Node ' + prev + ' now points to ' + id + '; node ' + id + ' points to ' + (curr === null ? 'null' : String(curr)) + '.', prev, id);
    return frames;
  }

  function deleteTrace(values, index) {
    const built = buildList(values);
    const nodes = built.nodes;
    let head = built.head;
    const at = Math.max(0, Math.min(values.length - 1, Math.floor(Number(index) || 0)));
    const frames = [];
    if (nodes.length === 0) {
      return [{nodes: [], head: null, prev: null, curr: null, action: 'empty', message: 'The list is empty: nothing to delete.'}];
    }
    function push(action, message, prev, curr) {
      frames.push({nodes: cloneNodes(nodes), head: head, prev: prev, curr: curr, action: action, message: message});
    }
    push('start', 'Delete position ' + at + '.', null, head);
    if (at === 0) {
      const old = head;
      head = nodes[old].next;
      nodes[old].next = null;
      push('delete', 'Delete the head node ' + old + ' (value ' + nodes[old].value + '); the new head is ' + (head === null ? 'null' : String(head)) + '.', null, head);
      return frames;
    }
    let prev = null, curr = head;
    for (let step = 0; step < at; step += 1) {
      prev = curr;
      curr = nodes[curr].next;
      push('walk', 'Advance: prev = ' + prev + ', curr = ' + (curr === null ? 'null' : String(curr)) + '.', prev, curr);
    }
    const next = nodes[curr].next;
    nodes[prev].next = next;
    nodes[curr].next = null;
    push('delete', 'Delete node ' + curr + ' (value ' + nodes[curr].value + '); node ' + prev + ' points to ' + (next === null ? 'null' : String(next)) + '.', prev, next);
    return frames;
  }

  function mergeSorted(a, b) {
    const out = [];
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] <= b[j]) out.push(a[i++]);
      else out.push(b[j++]);
    }
    while (i < a.length) out.push(a[i++]);
    while (j < b.length) out.push(b[j++]);
    return out;
  }

  function mergeTrace(a, b) {
    const frames = [];
    let i = 0, j = 0;
    const out = [];
    function push(action, message) {
      frames.push({out: out.slice(), i: i, j: j, action: action, message: message});
    }
    push('start', 'Merge ' + JSON.stringify(a) + ' and ' + JSON.stringify(b) + '.');
    while (i < a.length && j < b.length) {
      if (a[i] <= b[j]) {
        out.push(a[i]);
        push('take a', 'Take a[' + i + '] = ' + a[i] + ' (<= b[' + j + '] = ' + b[j] + ').');
        i += 1;
      } else {
        out.push(b[j]);
        push('take b', 'Take b[' + j + '] = ' + b[j] + ' (< a[' + i + '] = ' + a[i] + ').');
        j += 1;
      }
    }
    while (i < a.length) { out.push(a[i]); push('drain a', 'Take the remaining a[' + i + '] = ' + a[i] + '.'); i += 1; }
    while (j < b.length) { out.push(b[j]); push('drain b', 'Take the remaining b[' + j + '] = ' + b[j] + '.'); j += 1; }
    push('done', 'Merged output ' + JSON.stringify(out) + '.');
    return frames;
  }

  function nextOf(nodes, at) {
    return at === null || at === undefined ? null : nodes[at].next;
  }

  function floyd(nodes, head) {
    if (head === null) return null;
    let slow = head, fast = head;
    let steps = 0;
    const limit = nodes.length + 1;
    while (fast !== null && nextOf(nodes, fast) !== null && steps <= limit) {
      slow = nextOf(nodes, slow);
      fast = nextOf(nodes, nextOf(nodes, fast));
      steps += 1;
      if (slow === fast) {
        let mu = 0;
        let p = head, q = slow;
        while (p !== q) { p = nextOf(nodes, p); q = nextOf(nodes, q); mu += 1; }
        let lam = 1;
        q = nextOf(nodes, p);
        while (q !== p) { q = nextOf(nodes, q); lam += 1; }
        return {meeting: slow, mu: mu, lambda: lam, steps: steps};
      }
    }
    return null;
  }

  function floydTrace(nodes, head) {
    const frames = [];
    if (head === null) {
      return [{phase: 'done', slow: null, fast: null, steps: 0, meeting: null, mu: null, lambda: null, action: 'empty', message: 'Empty list: no cycle.'}];
    }
    let slow = head, fast = head, steps = 0;
    function push(phase, action, message) {
      frames.push({
        phase: phase, slow: slow, fast: fast, steps: steps,
        meeting: null, mu: null, lambda: null, action: action, message: message
      });
    }
    push('detect', 'start', 'slow and fast start at node ' + head + '.');
    const limit = nodes.length + 1;
    while (fast !== null && nextOf(nodes, fast) !== null && steps <= limit) {
      slow = nextOf(nodes, slow);
      fast = nextOf(nodes, nextOf(nodes, fast));
      steps += 1;
      push('detect', 'advance', 'Step ' + steps + ': slow at ' + slow + ', fast at ' + fast + '.');
      if (slow === fast) {
        let mu = 0;
        let p = head, q = slow;
        while (p !== q) { p = nextOf(nodes, p); q = nextOf(nodes, q); mu += 1; }
        let lam = 1;
        q = nextOf(nodes, p);
        while (q !== p) { q = nextOf(nodes, q); lam += 1; }
        frames[frames.length - 1].meeting = slow;
        frames[frames.length - 1].mu = mu;
        frames[frames.length - 1].lambda = lam;
        frames[frames.length - 1].message = 'They meet at node ' + slow + ' after ' + steps +
          ' steps; resetting one pointer to the head and advancing both by mu = ' + mu +
          ' reaches the cycle start, whose length is lambda = ' + lam + '.';
        frames.push({
          phase: 'done', slow: p, fast: p, steps: steps, meeting: slow, mu: mu, lambda: lam,
          action: 'done', message: 'Cycle starts at node ' + p + ' (mu = ' + mu + ', lambda = ' + lam + ').'
        });
        return frames;
      }
    }
    push('done', 'no cycle', 'fast reached null after ' + steps + ' steps: the list is acyclic.');
    return frames;
  }

  Lab.dsa = Lab.dsa || {};
  Lab.dsa.linear = {
    buildList, listToArray, reverseList, reverseTrace, insertTrace, deleteTrace, mergeSorted, mergeTrace, floyd, floydTrace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
