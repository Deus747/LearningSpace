const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/standard-library.js');
const {TOOLS, SCENARIOS, judgeTool, traceScenario} = Lab.lessons.standardLibrary;

test('every scenario names a best tool from the tool table', () => {
  assert.equal(Object.keys(TOOLS).length, 10);
  assert.deepEqual(Object.keys(SCENARIOS).sort(), [
    'count', 'fifo', 'group', 'insert', 'memo', 'prefix', 'record', 'smallest'
  ]);
  for (const scenario of Object.values(SCENARIOS)) {
    assert.ok(TOOLS[scenario.best], scenario.best + ' must exist in TOOLS');
    assert.equal(scenario.bestCost.length > 0, true);
  }
});

test('the judge separates best, workable and mismatched tools', () => {
  for (const [key, scenario] of Object.entries(SCENARIOS)) {
    assert.equal(judgeTool(key, scenario.best).status, 'best');
  }
  assert.equal(judgeTool('count', 'dict').status, 'workable');
  assert.equal(judgeTool('count', 'defaultdict').status, 'workable');
  assert.equal(judgeTool('group', 'dict').status, 'workable');

  const fifoList = judgeTool('fifo', 'list');
  assert.equal(fifoList.ok, false);
  assert.equal(fifoList.status, 'mismatch');
  assert.match(fifoList.reason, /pop\(0\)/);

  const countBisect = judgeTool('count', 'bisect');
  assert.equal(countBisect.status, 'mismatch');
  assert.match(countBisect.reason, /insertion index/);

  assert.throws(() => judgeTool('missing', 'counter'), RangeError);
  assert.throws(() => judgeTool('count', 'missing'), RangeError);
});

test('the Counter trace counts each word and ranks the top two', () => {
  const trace = traceScenario('count');
  assert.equal(trace.frames.length, 8);
  assert.equal(trace.bestLabel, 'collections.Counter');
  assert.equal(trace.frames[0].state, 'Counter()');
  assert.equal(trace.frames[3].state, "Counter({'b': 2, 'a': 1})");
  assert.equal(trace.frames[6].state, "Counter({'b': 3, 'a': 2, 'c': 1})");
  assert.equal(trace.frames[7].state, "[('b', 3), ('a', 2)]");
  assert.equal(trace.result, "[('b', 3), ('a', 2)]");
});

test('deque(maxlen=3) evicts the oldest event in one step', () => {
  const trace = traceScenario('fifo');
  assert.deepEqual(
    trace.frames.map(frame => frame.state),
    [
      'deque([], maxlen=3)',
      "deque(['a'], maxlen=3)",
      "deque(['a', 'b'], maxlen=3)",
      "deque(['a', 'b', 'c'], maxlen=3)",
      "deque(['b', 'c', 'd'], maxlen=3)"
    ]
  );
  assert.match(trace.frames[4].note, /'a' is evicted from the left in O\(1\)/);
  assert.equal(trace.frames[4].cost, 'O(1)');
});

test('defaultdict creates a missing key exactly once', () => {
  const trace = traceScenario('group');
  assert.equal(trace.frames.length, 5);
  assert.equal(trace.frames[0].state, "defaultdict(<class 'list'>, {})");
  assert.equal(
    trace.frames[3].state,
    "defaultdict(<class 'list'>, {'a': ['ant', 'ape'], 'b': ['bee']})"
  );
  assert.match(trace.frames[1].note, /missing key is created/);
  assert.match(trace.frames[3].note, /key already exists/);
  assert.equal(
    trace.result,
    "defaultdict(<class 'list'>, {'a': ['ant', 'ape'], 'b': ['bee', 'bat']})"
  );
});

test('a namedtuple supports field access, replacement and unpacking', () => {
  const trace = traceScenario('record');
  assert.equal(trace.frames[1].state, 'Point(x=1, y=2)');
  assert.equal(trace.frames[2].state, '1');
  assert.equal(trace.frames[3].state, 'Point(x=5, y=2)');
  assert.match(trace.frames[3].note, /p is unchanged/);
  assert.equal(trace.frames[4].state, 'x = 1, y = 2');
  assert.equal(trace.result, 'Point(x=5, y=2)');
});

test('islice consumes exactly four values and then stops', () => {
  const trace = traceScenario('prefix');
  assert.equal(trace.frames.length, 6);
  assert.equal(trace.frames[1].state, 'taken = [0]');
  assert.equal(trace.frames[4].state, 'taken = [0, 1, 2, 3]');
  assert.equal(trace.frames[5].state, 'StopIteration; taken = [0, 1, 2, 3]');
  assert.equal(trace.result, '[0, 1, 2, 3]');
});

test('lru_cache reports one hit and two misses for calls 3, 4, 3', () => {
  const trace = traceScenario('memo');
  assert.equal(trace.frames[1].state, 'cache = {(3,): 9}; hits=0, misses=1');
  assert.equal(trace.frames[2].state, 'cache = {(3,): 9, (4,): 16}; hits=0, misses=2');
  assert.equal(trace.frames[3].state, 'cache = {(3,): 9, (4,): 16}; hits=1, misses=2');
  assert.equal(trace.frames[4].state, 'CacheInfo(hits=1, misses=2, maxsize=None, currsize=2)');
  assert.match(trace.frames[3].note, /cached 9 is returned/);
  assert.equal(trace.result, 'CacheInfo(hits=1, misses=2, maxsize=None, currsize=2)');
});

test('heapq keeps only the root ordered and pops the minimum', () => {
  const trace = traceScenario('smallest');
  assert.deepEqual(
    trace.frames.map(frame => frame.state),
    ['[]', '[5]', '[1, 5]', '[1, 5, 3]', 'returned 1; h = [3, 5]']
  );
  assert.equal(trace.frames[3].cost, 'O(log n)');
  assert.match(trace.frames[3].note, /Only the root is ordered/);
});

test('bisect distinguishes the two insertion points around duplicates', () => {
  const trace = traceScenario('insert');
  assert.equal(trace.frames[1].state, '1');
  assert.equal(trace.frames[2].state, '3');
  assert.equal(trace.frames[3].state, '3');
  assert.equal(trace.frames[4].state, '[10, 20, 20, 25, 30]');
  assert.equal(trace.frames[4].cost, 'O(n)');
  assert.match(trace.frames[4].note, /shifts once/);
});

test('each call rebuilds independent frames and unknown scenarios fail', () => {
  const first = traceScenario('count');
  const second = traceScenario('count');
  assert.notEqual(first.frames, second.frames);
  assert.notEqual(first.frames[1], second.frames[1]);
  assert.deepEqual(first.frames, second.frames);
  assert.throws(() => traceScenario('missing'), RangeError);
});
