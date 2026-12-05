const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-linear-stacks.js');
const S = Lab.dsa.stacks;
const Q = require('../assets/js/lib/dsa-linear-queues-models.js').dsa.queueModels;

test('circular size strategy holds capacity items and wraps both indices', () => {
  const ops = [1, 2, 3, 4, 5].map((value) => ({type: 'push', value}))
    .concat([{type: 'pop'}, {type: 'push', value: 6}]);
  const frames = Q.circularTrace(5, ops, 'size');
  const last = frames[frames.length - 1];
  assert.equal(last.capacity, 5);
  assert.equal(last.head, 1);
  assert.equal(last.tail, 1);
  assert.equal(last.size, 5);
  assert.deepEqual(last.logical, [2, 3, 4, 5, 6]);
  assert.equal(last.nextWrite, 1);
  assert.ok(frames.some((frame) => frame.full && frame.action === 'push'));
  const full = frames.find((frame) => frame.action === 'push' && frame.value === 5);
  assert.equal(full.full, true);
  assert.equal(full.error, false);
});

test('circular gap strategy keeps one slot empty and wraps the tail', () => {
  const ops = [1, 2, 3, 4, 5].map((value) => ({type: 'push', value}))
    .concat([{type: 'pop'}, {type: 'push', value: 6}]);
  const frames = Q.circularTrace(5, ops, 'gap');
  const fifth = frames.find((frame) => frame.action === 'full');
  assert.ok(fifth);
  assert.equal(fifth.error, true);
  const last = frames[frames.length - 1];
  assert.equal(last.size, 4);
  assert.equal(last.head, 1);
  assert.equal(last.tail, 0);
  assert.equal(last.nextWrite, 0);
  assert.deepEqual(last.logical, [2, 3, 4, 6]);
  assert.equal(last.full, true);
});

test('circular naive strategy exposes the head == tail ambiguity', () => {
  const ops = [1, 2, 3, 4, 5].map((value) => ({type: 'push', value}))
    .concat([{type: 'pop'}]);
  const frames = Q.circularTrace(5, ops, 'naive');
  const fifth = frames[frames.length - 2];
  assert.equal(fifth.ambiguous, true);
  assert.equal(fifth.size, 0);
  assert.equal(fifth.actualSize, 5);
  assert.equal(fifth.error, true);
  assert.deepEqual(fifth.logical, [1, 2, 3, 4, 5]);
  const last = frames[frames.length - 1];
  assert.equal(last.action, 'empty');
  assert.equal(last.error, true);
});

test('circular size and gap traces match their array models under seeded operations', () => {
  let state = 1234567;
  function next() {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state;
  }
  for (const strategy of ['size', 'gap']) {
    for (let trial = 0; trial < 40; trial += 1) {
      const cap = 2 + (next() % 6);
      const limit = strategy === 'size' ? cap : cap - 1;
      const model = [];
      let value = 100 + trial;
      const ops = [];
      for (let k = 0; k < 30; k += 1) {
        if (next() % 2 === 0) {
          value += 1;
          ops.push({type: 'push', value});
        } else {
          ops.push({type: 'pop'});
        }
      }
      const frames = Q.circularTrace(cap, ops, strategy);
      let rejected = 0;
      for (let k = 0; k < ops.length; k += 1) {
        const op = ops[k];
        if (op.type === 'push') {
          if (model.length === limit) rejected += 1;
          else model.push(op.value);
        } else if (model.length) {
          model.shift();
        }
        const frame = frames[k + 1];
        assert.deepEqual(frame.logical, model);
        assert.equal(frame.size, model.length);
        assert.equal(frame.rejected, rejected);
        assert.equal(frame.head, frame.head % cap);
        assert.equal(frame.tail, frame.tail % cap);
      }
    }
  }
});

function evaluate(text) {
  let i = 0;
  function expr() {
    let value = term();
    while (text[i] === '+' || text[i] === '-') {
      const op = text[i++];
      const right = term();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }
  function term() {
    let value = power();
    while (text[i] === '*' || text[i] === '/') {
      const op = text[i++];
      const right = power();
      value = op === '*' ? value * right : Math.floor(value / right);
    }
    return value;
  }
  function power() {
    const base = factor();
    if (text[i] === '^') {
      i += 1;
      return Math.pow(base, power());
    }
    return base;
  }
  function factor() {
    if (text[i] === '(') {
      i += 1;
      const value = expr();
      assert.equal(text[i], ')');
      i += 1;
      return value;
    }
    const digit = text[i++];
    assert.ok(/[0-9]/.test(digit), 'digit expected at ' + (i - 1) + ' in ' + text);
    return Number(digit);
  }
  const value = expr();
  assert.equal(i, text.length, 'unconsumed input in ' + text);
  return value;
}

function evaluateRpn(tokens) {
  const stack = [];
  for (const token of tokens) {
    if (/^[0-9]$/.test(token)) stack.push(Number(token));
    else {
      const b = stack.pop();
      const a = stack.pop();
      if (token === '+') stack.push(a + b);
      else if (token === '-') stack.push(a - b);
      else if (token === '*') stack.push(a * b);
      else if (token === '/') stack.push(Math.floor(a / b));
      else stack.push(Math.pow(a, b));
    }
  }
  assert.equal(stack.length, 1);
  return stack[0];
}

test('shunting-yard: known conversions, right-associative power and errors', () => {
  const cases = [
    ['1+2*3', ['1', '2', '3', '*', '+']],
    ['(1+2)*3', ['1', '2', '+', '3', '*']],
    ['8/2-3', ['8', '2', '/', '3', '-']],
    ['2^3^2', ['2', '3', '2', '^', '^']],
    ['1+2+3', ['1', '2', '+', '3', '+']],
    ['7-(2+3)', ['7', '2', '3', '+', '-']]
  ];
  for (const [input, expected] of cases) {
    const frames = Q.shuntingTrace(input);
    const last = frames[frames.length - 1];
    assert.equal(last.done, true);
    assert.deepEqual(last.output, expected);
    assert.equal(last.stack.length, 0);
    assert.equal(evaluateRpn(expected), evaluate(input));
  }
  for (const bad of ['(1+2', '1+2)', '1+', 'a+2', '']) {
    const frames = Q.shuntingTrace(bad);
    const last = frames[frames.length - 1];
    assert.equal(last.valid, false, bad);
  }
});

test('shunting-yard output evaluates to the infix value on seeded inputs', () => {
  let state = 987654321;
  function next() { state = (state * 1103515245 + 12345) % 2147483648; return state; }
  function generate(depth) {
    if (depth === 0 || next() % 3 === 0) return String(1 + (next() % 8));
    if (next() % 4 === 0) return '(' + generate(depth - 1) + ')';
    const op = '+-*'[next() % 3];
    return generate(depth - 1) + op + generate(depth - 1);
  }
  for (let trial = 0; trial < 120; trial += 1) {
    const text = generate(3);
    const frames = Q.shuntingTrace(text);
    const last = frames[frames.length - 1];
    assert.equal(last.done, true, text);
    assert.equal(last.valid, true, text);
    assert.equal(last.stack.length, 0, text);
    assert.equal(last.output.filter((token) => /^[0-9]$/.test(token)).length,
      text.split('').filter((ch) => /[0-9]/.test(ch)).length, text);
    assert.equal(evaluateRpn(last.output), evaluate(text), text);
    frames.forEach((frame) => {
      assert.ok(frame.stack.every((token) => '+-*/^('.indexOf(token) >= 0));
      assert.ok(frame.output.every((token) => /^[0-9+\-*/^]$/.test(token)));
    });
  }
});

test('BFS and DFS visit the seven-node tree in the documented orders', () => {
  const tree = [[1, 2], [3, 4], [5, 6], [], [], [], []];
  const bfs = Q.traversalTrace(tree, 0, 'bfs');
  const dfs = Q.traversalTrace(tree, 0, 'dfs');
  assert.deepEqual(bfs[bfs.length - 1].order, [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(dfs[dfs.length - 1].order, [0, 1, 3, 4, 2, 5, 6]);
  assert.deepEqual(bfs[1].frontier, [1, 2]);
  const afterRoot = dfs.find((frame) => frame.current === 0);
  assert.deepEqual(afterRoot.frontier, [2, 1]);
  for (const frames of [bfs, dfs]) {
    for (let i = 1; i < frames.length - 1; i += 1) {
      const frame = frames[i];
      assert.equal(frame.order.length, i);
      assert.equal(new Set(frame.order).size, frame.order.length);
      assert.ok(frame.current !== null);
    }
    const last = frames[frames.length - 1];
    assert.equal(last.done, true);
    assert.deepEqual(last.order.slice().sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6]);
  }
});

test('BFS order is by depth and DFS order respects the tree on seeded trees', () => {
  let state = 42;
  function next() { state = (state * 1103515245 + 12345) % 2147483648; return state; }
  for (let trial = 0; trial < 80; trial += 1) {
    const n = 2 + (next() % 8);
    const parent = new Array(n).fill(-1);
    const depth = new Array(n).fill(0);
    const adj = Array.from({length: n}, () => []);
    for (let i = 1; i < n; i += 1) {
      parent[i] = next() % i;
      depth[i] = depth[parent[i]] + 1;
      adj[parent[i]].push(i);
    }
    const bfs = Q.traversalTrace(adj, 0, 'bfs');
    const bOrder = bfs[bfs.length - 1].order;
    for (let i = 1; i < bOrder.length; i += 1) assert.ok(depth[bOrder[i]] >= depth[bOrder[i - 1]]);
    const dfs = Q.traversalTrace(adj, 0, 'dfs');
    const dOrder = dfs[dfs.length - 1].order;
    assert.deepEqual(dOrder.slice().sort((a, b) => a - b), Array.from({length: n}, (_, i) => i));
    const position = new Map(dOrder.map((node, i) => [node, i]));
    dOrder.forEach((node) => {
      if (parent[node] >= 0) assert.ok(position.get(parent[node]) < position.get(node), 'parent before child');
    });
  }
});

test('queue costs count the quadratic list shift and no moves for deque or ring', () => {
  assert.deepEqual(Q.queueCosts(16), {n: 16, listMoves: 120, dequeMoves: 0, ringMoves: 0, listWorstDequeue: 15});
  assert.equal(Q.queueCosts(64).listMoves, 2016);
  assert.equal(Q.queueCosts(100).listMoves, 4950);
  const series = Q.queueCostSeries(10);
  assert.equal(series.length, 10);
  assert.equal(series[9].listMoves, 45);
  for (let i = 1; i < series.length; i += 1) assert.ok(series[i].listMoves >= series[i - 1].listMoves);
});

test('two-stack budget: stack operations stay within 3m and match the transfer formula', () => {
  const ops = [
    {type: 'enqueue', value: 1}, {type: 'enqueue', value: 2}, {type: 'dequeue'},
    {type: 'enqueue', value: 3}, {type: 'dequeue'}, {type: 'dequeue'}, {type: 'dequeue'}
  ];
  const frames = Q.twoStackBudgetTrace(ops);
  const base = S.twoStackQueueTrace(ops);
  frames.forEach((frame, i) => {
    assert.equal(frame.stackOps, frame.enqueues + 2 * frame.transfers + frame.dequeued);
    assert.ok(frame.stackOps <= frame.bound);
    assert.equal(frame.bound, 3 * frame.processed);
    assert.equal(frame.transfers, base[i].transfers);
  });
  const last = frames[frames.length - 1];
  assert.equal(last.processed, 7);
  assert.equal(last.transfers, 3);
  assert.equal(last.stackOps, 12);
  assert.equal(last.bound, 21);
  const block = Q.twoStackBudgetTrace([
    {type: 'enqueue', value: 1}, {type: 'enqueue', value: 2},
    {type: 'enqueue', value: 3}, {type: 'dequeue'}, {type: 'dequeue'}, {type: 'dequeue'}
  ]);
  const lastBlock = block[block.length - 1];
  assert.equal(lastBlock.transfers, 3);
  assert.equal(lastBlock.stackOps, 3 + 6 + 3);
  assert.equal(lastBlock.bound, 18);
});
