const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-linear-stacks.js');
const S = Lab.dsa.stacks;

test('bracket matching accepts exactly the balanced strings', () => {
  assert.equal(S.balanced('([{}])').valid, true);
  assert.equal(S.balanced('').valid, true);
  assert.equal(S.balanced('([)]').valid, false);
  assert.equal(S.balanced('([)]').position, 2);
  assert.equal(S.balanced('((').valid, false);
  assert.equal(S.balanced('((').position, 1);
  assert.equal(S.balanced(']').valid, false);
  assert.equal(S.balanced('a(b)').valid, false);
  function brute(s) {
    const stack = [];
    const pairs = {')': '(', ']': '[', '}': '{'};
    for (const ch of s) {
      if ('([{'.includes(ch)) stack.push(ch);
      else if (pairs[ch]) { if (stack.pop() !== pairs[ch]) return false; }
      else return false;
    }
    return stack.length === 0;
  }
  const alphabet = '()[]{}';
  let state = 13;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 200; trial += 1) {
    const n = next() % 9;
    let s = '';
    for (let i = 0; i < n; i += 1) s += alphabet[next() % alphabet.length];
    assert.equal(S.balanced(s).valid, brute(s), s);
  }
  const frames = S.bracketTrace('([{}])');
  assert.equal(frames[frames.length - 1].valid, true);
  assert.deepEqual(frames[frames.length - 1].stack, []);
  assert.equal(S.bracketTrace('([)]').slice(-1)[0].valid, false);
});

test('the two-stack queue matches a list oracle and moves each item at most once per transfer', () => {
  const ops = [
    {type: 'enqueue', value: 1}, {type: 'enqueue', value: 2}, {type: 'dequeue'},
    {type: 'enqueue', value: 3}, {type: 'dequeue'}, {type: 'dequeue'}, {type: 'dequeue'}
  ];
  const frames = S.twoStackQueueTrace(ops);
  let enqueued = 0, dequeued = 0, i = 1;
  ops.forEach((op) => {
    if (op.type === 'enqueue') enqueued += 1;
    else if (enqueued > dequeued) dequeued += 1;
    while (frames[i].action === 'transfer') i += 1;
    assert.equal(frames[i].inStack.length + frames[i].outStack.length, enqueued - dequeued);
    assert.equal(frames[i].dequeued, dequeued);
    i += 1;
  });
  const last = frames[frames.length - 1];
  assert.equal(last.dequeued, 3);
  assert.equal(last.transfers, 3);
  assert.deepEqual(last.inStack, []);
  assert.deepEqual(last.outStack, []);
  let transfers = 0;
  frames.forEach((f) => { assert.ok(f.transfers >= transfers); transfers = f.transfers; });
});

test('the circular buffer wraps both indices and rejects overflow', () => {
  const ops = [
    {type: 'push', value: 1}, {type: 'push', value: 2}, {type: 'push', value: 3},
    {type: 'push', value: 4}, {type: 'pop'}, {type: 'pop'},
    {type: 'push', value: 4}, {type: 'push', value: 5}
  ];
  const frames = S.circularBufferTrace(3, ops);
  const last = frames[frames.length - 1];
  assert.deepEqual(last.items, [4, 5, 3]);
  assert.equal(last.head, 2);
  assert.equal(last.size, 3);
  assert.equal(last.capacity, 3);
  assert.ok(frames.some((f) => f.action === 'full'));
  assert.equal(frames.filter((f) => f.action === 'pop').map((f) => f.value).join(','), '1,2');
  // Every push/pop pair behaves like a bounded FIFO.
  const model = [];
  const replay = S.circularBufferTrace(3, ops);
  replay.forEach((f, idx) => {
    if (idx === 0) return;
    const op = ops[idx - 1];
    if (op.type === 'push') { if (model.length < 3) model.push(op.value); }
    else if (model.length) model.shift();
    const logical = [];
    for (let k = 0; k < f.size; k += 1) logical.push(f.items[(f.head + k) % f.capacity]);
    assert.deepEqual(logical, model);
  });
});

test('stack, queue and deque traces match their list oracles', () => {
  const ops = [{type: 'push', value: 1}, {type: 'push', value: 2}, {type: 'pop'}, {type: 'push', value: 3}, {type: 'pop'}, {type: 'pop'}, {type: 'pop'}];
  const stackFrames = S.linearTrace('stack', ops);
  assert.deepEqual(stackFrames.slice(-1)[0].items, []);
  assert.deepEqual(stackFrames.filter((f) => f.action === 'pop').map((f) => f.value), [2, 3, 1]);
  const queueFrames = S.linearTrace('queue', ops);
  assert.deepEqual(queueFrames.filter((f) => f.action === 'pop').map((f) => f.value), [1, 2, 3]);
  const dequeOps = [{type: 'pushleft', value: 1}, {type: 'pushright', value: 2}, {type: 'pushleft', value: 0}, {type: 'popleft'}, {type: 'popright'}];
  const dq = S.linearTrace('deque', dequeOps);
  assert.deepEqual(dq.slice(-1)[0].items, [1]);
  assert.deepEqual(dq.filter((f) => f.action === 'popleft' || f.action === 'popright').map((f) => f.value), [0, 2]);
  assert.equal(S.linearTrace('stack', [{type: 'pop'}]).slice(-1)[0].action, 'empty');
});
