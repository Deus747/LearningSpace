/*!
 * Lesson logic — Python P11: collections, itertools, functools, heapq, bisect.
 *
 * Pure logic (Node-safe, no DOM):
 *   TOOLS -> {key: {label, short, provides, cost}}
 *       The ten tools offered by the lab. `short` is the readout text.
 *   SCENARIOS -> {key: {label, need, best, bestReason, bestCost, code,
 *                       accepted?, nearMiss?}}
 *       `accepted` maps a tool key to the reason it is workable but not the
 *       direct choice; `nearMiss` maps a tool key to the reason it fails.
 *   judgeTool(scenarioKey, toolKey) -> {ok, status, reason}
 *       status is 'best' | 'workable' | 'mismatch'. Unknown keys throw
 *       RangeError. The judgement is about the one-call API and the stated
 *       cost, not about whether a hand-written loop could imitate it.
 *   traceScenario(key) -> {key, label, need, best, bestLabel, code, bestCost,
 *                          frames, result}
 *       frames[0] is the initial state; each later frame is
 *       {index, op, state, cost, note} after one library call. `state` is an
 *       exact Python-style rendering, so the trace can be followed by hand.
 *
 * DOM (requires core.js and a document):
 *   Mounts #p11-lab once: scenario and tool selects, a verdict with a live
 *   status, the scenario card, a trace table and a Lab.Stepper over the
 *   frames. The trace always demonstrates the best tool for the scenario.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const TOOLS = {
    counter: {
      label: 'collections.Counter',
      short: 'Counter',
      provides: 'value frequencies and a top-k ranking',
      cost: 'O(n) build, O(m log k) for most_common(k)'
    },
    deque: {
      label: 'collections.deque',
      short: 'deque',
      provides: 'O(1) appends and pops at both ends, with optional maxlen eviction',
      cost: 'O(1) per end operation, O(k) space'
    },
    defaultdict: {
      label: 'collections.defaultdict',
      short: 'defaultdict',
      provides: 'an automatic default for a missing key',
      cost: 'O(1) expected lookup, O(n) space'
    },
    namedtuple: {
      label: 'collections.namedtuple',
      short: 'namedtuple',
      provides: 'a fixed-shape immutable record with named fields',
      cost: 'O(1) field access, O(k) space'
    },
    islice: {
      label: 'itertools.islice',
      short: 'islice',
      provides: 'a lazy prefix or slice of an iterator',
      cost: 'O(k) next calls, O(1) extra space'
    },
    lru_cache: {
      label: 'functools.lru_cache',
      short: 'lru_cache',
      provides: 'memoisation of a callable keyed by its arguments',
      cost: 'O(1) expected lookup, O(c) space for c cached calls'
    },
    heapq: {
      label: 'heapq',
      short: 'heapq',
      provides: 'a min-heap with O(log n) push and pop',
      cost: 'O(log n) per push/pop, O(k) space for nsmallest'
    },
    bisect: {
      label: 'bisect',
      short: 'bisect',
      provides: 'an O(log n) insertion index in a sorted sequence',
      cost: 'O(log n) search, O(n) shift when inserting into a list'
    },
    list: {
      label: 'list',
      short: 'list',
      provides: 'an indexed sequence with O(1) append and O(n) front operations',
      cost: 'O(1) append, O(n) pop(0) and insert(0)'
    },
    dict: {
      label: 'dict',
      short: 'dict',
      provides: 'keyed lookup and insertion with expected O(1) access',
      cost: 'O(1) expected per lookup'
    }
  };

  const SCENARIOS = {
    count: {
      label: 'Count the words',
      need: 'a frequency table and the top k values in one pass',
      best: 'counter',
      bestReason: 'Counter(words) counts every value in one O(n) pass; most_common(2) returns the ranking without a second pass.',
      bestCost: 'O(n) time, O(m) space for m distinct words',
      code: "Counter(words).most_common(2)",
      accepted: {
        dict: 'A dict can store the same counts, but you must write the get-or-add loop for the counting step yourself; the result is identical and the expected cost is the same.',
        defaultdict: 'defaultdict(int) plus a loop counts correctly and is shorter than dict, but Counter adds most_common and arithmetic for free.'
      }
    },
    fifo: {
      label: 'Keep the last three events',
      need: 'O(1) eviction of the oldest item when a fixed capacity is exceeded',
      best: 'deque',
      bestReason: 'deque(maxlen=3) appends on the right in O(1) and silently evicts the oldest item when full; no index shifting.',
      bestCost: 'O(1) per append, O(k) space',
      code: 'history = deque(maxlen=3); history.append(event)',
      nearMiss: {
        list: 'A list appends at the end in O(1), but pop(0) shifts every remaining element, so eviction is O(n). deque gives O(1) at both ends.'
      }
    },
    group: {
      label: 'Group words by first letter',
      need: 'automatic creation of a list for a missing key',
      best: 'defaultdict',
      bestReason: "defaultdict(list) creates the empty list on first access, so groups[word[0]].append(word) needs no membership test.",
      bestCost: 'O(n) time, O(n) space',
      code: "groups = defaultdict(list); groups[word[0]].append(word)",
      accepted: {
        dict: 'dict.setdefault(letter, []).append(word) produces the same groups; defaultdict removes the repeated setdefault call.'
      }
    },
    record: {
      label: 'Store a fixed-shape point',
      need: 'named fields, tuple unpacking and immutability in one value',
      best: 'namedtuple',
      bestReason: "Point = namedtuple('Point', 'x y') gives p.x, tuple unpacking and an immutable value that is hashable when its fields are, with O(1) field access.",
      bestCost: 'O(1) field access, O(k) space',
      code: "Point = namedtuple('Point', 'x y'); p = Point(1, 2)",
      nearMiss: {
        dict: 'A dict can store the same fields, but it has no attribute access, no tuple unpacking and no immutability; namedtuple keeps all three.'
      }
    },
    prefix: {
      label: 'Take the first four squares',
      need: 'a lazy prefix of an iterator that may be infinite',
      best: 'islice',
      bestReason: 'islice(count(), 4) pulls exactly four values and stops; it never tries to consume the infinite source.',
      bestCost: 'O(k) time, O(1) extra space',
      code: 'list(islice(count(), 4))',
      nearMiss: {
        list: 'Building a list from count() never terminates; islice stops after k items and never materialises the rest.'
      }
    },
    memo: {
      label: 'Remember an expensive call',
      need: 'automatic caching of a pure function’s results across calls',
      best: 'lru_cache',
      bestReason: '@lru_cache(maxsize=None) stores results keyed by the arguments and returns the cached object on a repeated call.',
      bestCost: 'O(1) expected per cached call, O(c) space',
      code: '@lru_cache(maxsize=None)\ndef slow(n): ...',
      nearMiss: {
        dict: 'A dict can memoise only if you build the key, check it and insert yourself; lru_cache does that around every call.'
      }
    },
    smallest: {
      label: 'Pop the smallest score first',
      need: 'the minimum on demand while values arrive',
      best: 'heapq',
      bestReason: 'heappush keeps the smallest value at index 0; heappop returns it in O(log n) and restores the heap invariant.',
      bestCost: 'O(log n) per push or pop, O(n) space',
      code: 'heappush(h, score); heappop(h)',
      nearMiss: {
        list: 'Scanning a list for the minimum is O(n) per extraction; a heap gives O(log n) push and pop.'
      }
    },
    insert: {
      label: 'Insert into a sorted list',
      need: 'the insertion index in a sorted list in O(log n) comparisons',
      best: 'bisect',
      bestReason: 'bisect_left(values, x) finds the first index where x can be inserted with O(log n) comparisons; insort_left also shifts the list.',
      bestCost: 'O(log n) search; O(n) shift for the insertion itself',
      code: 'i = bisect_left(values, x)',
      nearMiss: {
        list: 'A linear scan is O(n); bisect finds the index in O(log n) comparisons on sorted data. The insert itself still shifts O(n) elements.'
      }
    }
  };

  function checkKey(table, key, name) {
    if (!Object.prototype.hasOwnProperty.call(table, key)) {
      throw new RangeError('unknown ' + name + ' "' + key + '"');
    }
    return table[key];
  }

  /** Judge a tool choice against the one-call operation the scenario needs. */
  function judgeTool(scenarioKey, toolKey) {
    const scenario = checkKey(SCENARIOS, scenarioKey, 'scenario');
    const tool = checkKey(TOOLS, toolKey, 'tool');
    if (toolKey === scenario.best) {
      return {ok: true, status: 'best', reason: scenario.bestReason};
    }
    if (scenario.accepted && scenario.accepted[toolKey]) {
      return {ok: true, status: 'workable', reason: scenario.accepted[toolKey]};
    }
    const reason = scenario.nearMiss && scenario.nearMiss[toolKey]
      ? scenario.nearMiss[toolKey]
      : tool.label + ' provides ' + tool.provides + ', but this task needs ' + scenario.need + '.';
    return {ok: false, status: 'mismatch', reason: reason};
  }

  function quotePython(value) {
    return "'" + String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  }

  function formatList(values) {
    return '[' + values.map(quotePython).join(', ') + ']';
  }

  function formatNumbers(values) {
    return '[' + values.join(', ') + ']';
  }

  function formatCounter(entries) {
    if (entries.length === 0) return 'Counter()';
    return 'Counter({' + entries.map(pair => quotePython(pair[0]) + ': ' + pair[1]).join(', ') + '})';
  }

  function formatGroups(entries) {
    const body = entries.map(pair => quotePython(pair[0]) + ': ' + formatList(pair[1])).join(', ');
    return "defaultdict(<class 'list'>, {" + body + '})';
  }

  function makeFrame(op, state, cost, note) {
    return {op: op, state: state, cost: cost, note: note};
  }

  function finish(key, frames, result) {
    const scenario = SCENARIOS[key];
    return {
      key: key,
      label: scenario.label,
      need: scenario.need,
      best: scenario.best,
      bestLabel: TOOLS[scenario.best].label,
      code: scenario.code,
      bestCost: scenario.bestCost,
      frames: frames.map((frame, index) => Object.assign({index: index}, frame)),
      result: result
    };
  }

  function countTrace() {
    const words = ['b', 'a', 'b', 'c', 'a', 'b'];
    const entries = [];
    const frames = [makeFrame(
      'words = ' + formatList(words),
      'Counter()',
      '—',
      'Counter() starts empty; insertion order is the order in which a key first appears.'
    )];
    for (const word of words) {
      const found = entries.find(pair => pair[0] === word);
      if (found) found[1] += 1;
      else entries.push([word, 1]);
      frames.push(makeFrame(
        'counts[' + quotePython(word) + '] += 1',
        formatCounter(entries),
        'O(1) expected',
        found ? 'The key already exists, so its count rises.' : 'A new key is inserted with count 1.'
      ));
    }
    const ranked = entries.slice().sort((a, b) => b[1] - a[1]).slice(0, 2);
    const result = '[' + ranked.map(pair => '(' + quotePython(pair[0]) + ', ' + pair[1] + ')').join(', ') + ']';
    frames.push(makeFrame(
      'counts.most_common(2)',
      result,
      'O(m log k)',
      'The ranking keeps insertion order for equal counts; b and a are the two largest.'
    ));
    return finish('count', frames, result);
  }

  function fifoTrace() {
    const events = ['a', 'b', 'c', 'd'];
    const maxlen = 3;
    const queue = [];
    const state = () => 'deque(' + formatList(queue) + ', maxlen=3)';
    const frames = [makeFrame(
      'history = deque(maxlen=3)',
      'deque([], maxlen=3)',
      '—',
      'maxlen is fixed at construction; appending to a full deque evicts from the opposite end.'
    )];
    for (const event of events) {
      queue.push(event);
      const evicted = queue.length > maxlen ? queue.shift() : null;
      frames.push(makeFrame(
        'history.append(' + quotePython(event) + ')',
        state(),
        'O(1)',
        evicted === null
          ? 'There is room, so the deque simply grows.'
          : quotePython(evicted) + ' is evicted from the left in O(1); no element shifts.'
      ));
    }
    return finish('fifo', frames, state());
  }

  function groupTrace() {
    const words = ['ant', 'bee', 'ape', 'bat'];
    const entries = [];
    const frames = [makeFrame(
      'groups = defaultdict(list)',
      formatGroups(entries),
      '—',
      'The factory is list; a missing key will be filled with a fresh list.'
    )];
    for (const word of words) {
      const letter = word[0];
      const found = entries.find(pair => pair[0] === letter);
      if (found) found[1].push(word);
      else entries.push([letter, [word]]);
      frames.push(makeFrame(
        'groups[' + quotePython(letter) + '].append(' + quotePython(word) + ')',
        formatGroups(entries),
        'O(1) expected',
        found
          ? 'The key already exists, so append reuses its list.'
          : 'The missing key is created with an empty list before append is called.'
      ));
    }
    return finish('group', frames, formatGroups(entries));
  }

  function recordTrace() {
    const frames = [
      makeFrame(
        "Point = namedtuple('Point', 'x y')",
        "fields = ('x', 'y')",
        'O(1)',
        'The class is a tuple subclass: named fields map onto tuple positions, and instances stay immutable.'
      ),
      makeFrame(
        'p = Point(1, 2)',
        'Point(x=1, y=2)',
        'O(1)',
        'Positional construction is checked against the two fields.'
      ),
      makeFrame(
        'p.x',
        '1',
        'O(1)',
        'Attribute lookup is a descriptor over the tuple position, not a dict lookup.'
      ),
      makeFrame(
        'q = p._replace(x=5)',
        'Point(x=5, y=2)',
        'O(k)',
        'A new tuple is built; p is unchanged because tuples are immutable.'
      ),
      makeFrame(
        'x, y = p',
        'x = 1, y = 2',
        'O(k)',
        'Ordinary tuple unpacking works because a namedtuple is a tuple.'
      )
    ];
    return finish('record', frames, 'Point(x=5, y=2)');
  }

  function prefixTrace() {
    const k = 4;
    const frames = [makeFrame(
      'it = islice(count(), 4)',
      'taken = []',
      '—',
      'islice stores the source and the remaining count; count() itself is not advanced.'
    )];
    const taken = [];
    for (let index = 0; index < k; index += 1) {
      taken.push(index);
      frames.push(makeFrame(
        'next(it)',
        'taken = ' + formatNumbers(taken),
        'O(1)',
        'The source yields ' + index + ' and is consumed by exactly one step.'
      ));
    }
    frames.push(makeFrame(
      'next(it)',
      'StopIteration; taken = [0, 1, 2, 3]',
      'O(1)',
      'Four values have been taken; this call stops without touching the infinite source again.'
    ));
    return finish('prefix', frames, '[0, 1, 2, 3]');
  }

  function memoTrace() {
    const frames = [makeFrame(
      '@lru_cache(maxsize=None) on slow(n)',
      'cache = {}; hits = 0; misses = 0',
      '—',
      'maxsize=None means unbounded; the default 128 would evict the least recently used entry.'
    )];
    const cache = [];
    const info = {hits: 0, misses: 0};
    const state = () => '{' + cache.map(pair => '(' + pair[0] + ',): ' + pair[1]).join(', ') + '}';
    for (const value of [3, 4, 3]) {
      const found = cache.find(pair => pair[0] === value);
      if (found) info.hits += 1;
      else {
        info.misses += 1;
        cache.push([value, value * value]);
      }
      frames.push(makeFrame(
        'slow(' + value + ')',
        'cache = ' + state() + '; hits=' + info.hits + ', misses=' + info.misses,
        found ? 'O(1) hit' : 'O(1) lookup, then the body',
        found ? 'The key (3,) is present, so the cached 9 is returned and the body does not run.' : 'The key is absent, so the body runs once and the result is stored under (' + value + ',).'
      ));
    }
    frames.push(makeFrame(
      'slow.cache_info()',
      'CacheInfo(hits=1, misses=2, maxsize=None, currsize=2)',
      'O(1)',
      'Two distinct calls were computed; the third call was a hit.'
    ));
    return finish('memo', frames, 'CacheInfo(hits=1, misses=2, maxsize=None, currsize=2)');
  }

  function heapTrace() {
    const heap = [];
    const frames = [makeFrame(
      'h = []',
      '[]',
      '—',
      'An empty list is already a valid heap.'
    )];
    for (const value of [5, 1, 3]) {
      heap.push(value);
      let child = heap.length - 1;
      while (child > 0) {
        const parent = Math.floor((child - 1) / 2);
        if (heap[parent] <= heap[child]) break;
        const temporary = heap[parent];
        heap[parent] = heap[child];
        heap[child] = temporary;
        child = parent;
      }
      frames.push(makeFrame(
        'heappush(h, ' + value + ')',
        formatNumbers(heap),
        'O(log n)',
        'The new value sifts up until its parent is no larger. Only the root is ordered against every child.'
      ));
    }
    const popped = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let parent = 0;
      for (;;) {
        const left = 2 * parent + 1;
        const right = left + 1;
        let smallest = parent;
        if (left < heap.length && heap[left] < heap[smallest]) smallest = left;
        if (right < heap.length && heap[right] < heap[smallest]) smallest = right;
        if (smallest === parent) break;
        const temporary = heap[parent];
        heap[parent] = heap[smallest];
        heap[smallest] = temporary;
        parent = smallest;
      }
    }
    frames.push(makeFrame(
      'heappop(h)',
      'returned ' + popped + '; h = ' + formatNumbers(heap),
      'O(log n)',
      'The root is the minimum; the last leaf moves to the root and sifts down.'
    ));
    return finish('smallest', frames, 'returned ' + popped + '; h = ' + formatNumbers(heap));
  }

  function bisectTrace() {
    const values = [10, 20, 20, 30];
    const state = () => formatNumbers(values);
    const frames = [makeFrame(
      'values = ' + state(),
      state(),
      '—',
      'The values are sorted and contain a duplicate 20.'
    ), makeFrame(
      'bisect_left(values, 20)',
      '1',
      'O(log n)',
      'Index 1 is the first slot before the equal values.'
    ), makeFrame(
      'bisect_right(values, 20)',
      '3',
      'O(log n)',
      'Index 3 is the first slot after the equal values; right minus left counts the duplicates.'
    ), makeFrame(
      'bisect_left(values, 25)',
      '3',
      'O(log n)',
      '25 belongs between the last 20 and 30.'
    ), makeFrame(
      'insort_left(values, 25)',
      '[10, 20, 20, 25, 30]',
      'O(n)',
      'The index is found in O(log n), then every element to its right shifts once.'
    )];
    return finish('insert', frames, '[10, 20, 20, 25, 30]');
  }

  const TRACE_BUILDERS = {
    count: countTrace,
    fifo: fifoTrace,
    group: groupTrace,
    record: recordTrace,
    prefix: prefixTrace,
    memo: memoTrace,
    smallest: heapTrace,
    insert: bisectTrace
  };

  /** Build the exact frame trace for one scenario. */
  function traceScenario(key) {
    checkKey(SCENARIOS, key, 'scenario');
    return TRACE_BUILDERS[key]();
  }

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  function roleForStatus(status) {
    if (status === 'best') return 'success';
    if (status === 'workable') return 'candidate';
    return 'error';
  }

  function mount(container) {
    const scenarioSelect = container.querySelector('#p11-scenario');
    const toolSelect = container.querySelector('#p11-tool');
    const view = container.querySelector('#p11-view');
    const traceHost = container.querySelector('#p11-trace');
    const stepsHost = container.querySelector('#p11-steps');
    const legendHost = container.querySelector('#p11-legend');
    const status = container.querySelector('#p11-status');
    const readoutHost = container.querySelector('#p11-readouts');
    if (!scenarioSelect || !toolSelect || !view || !traceHost || !stepsHost || !readoutHost) return;

    let trace = traceScenario(scenarioSelect.value);

    const choiceReadout = Lab.readout({label: 'your tool', value: TOOLS[toolSelect.value].short, tone: 'default'});
    const verdictReadout = Lab.readout({label: 'verdict', value: '—', tone: 'default'});
    const costReadout = Lab.readout({label: 'best-tool cost', value: trace.bestCost, tone: 'default'});
    readoutHost.append(choiceReadout.root, verdictReadout.root, costReadout.root);

    function updateVerdict() {
      const result = judgeTool(trace.key, toolSelect.value);
      const role = roleForStatus(result.status);
      const tool = TOOLS[toolSelect.value];
      choiceReadout.set(tool.short, role);
      verdictReadout.set(result.status, role);
      costReadout.set(trace.bestCost);
      if (status) status.textContent = result.reason + ' ' + tool.label + ' costs ' + tool.cost + '.';
    }

    function renderSummary() {
      Lab.clear(view);
      view.append(Lab.card({
        title: trace.label,
        body: [
          Lab.el('p', {text: 'Task: ' + trace.need + '.'}),
          Lab.el('p', {}, [
            Lab.el('strong', {text: 'One-call API: '}),
            Lab.el('code', {text: trace.code})
          ]),
          Lab.el('p', {}, [
            Lab.el('strong', {text: 'Best tool: '}),
            trace.bestLabel
          ])
        ],
        caption: 'The trace below always demonstrates the best tool, even when your own choice differs.'
      }));
    }

    function renderFrame(frame, index, total) {
      Lab.clear(traceHost);
      const rows = trace.frames.slice(0, index + 1).map(item => {
        const current = item.index === index;
        return Lab.el('tr', current ? {'aria-current': 'step'} : {},
          Lab.el('td', {}, [
            Lab.el('span', {text: String(item.index + 1)}),
            current ? Lab.el('span', {text: ' ▶ current'}) : null
          ]),
          Lab.el('td', {}, [Lab.el('code', {text: item.op})]),
          Lab.el('td', {}, [Lab.el('code', {text: item.state})]),
          Lab.el('td', {text: item.cost})
        );
      });
      const table = Lab.el('table', {},
        Lab.el('caption', {text: 'Trace so far: step ' + (index + 1) + ' of ' + total}),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {scope: 'col', text: 'step'}),
            Lab.el('th', {scope: 'col', text: 'call'}),
            Lab.el('th', {scope: 'col', text: 'state after the call'}),
            Lab.el('th', {scope: 'col', text: 'cost'})
          )
        ),
        Lab.el('tbody', {}, rows)
      );
      const scroll = Lab.el('div', {
        class: 'table-scroll',
        tabindex: '0',
        role: 'region',
        'aria-label': 'Standard-library trace table'
      }, table);
      traceHost.append(scroll);

      const currentFrame = trace.frames[index];
      renderSummary();
      view.append(Lab.card({
        title: 'Step ' + (index + 1) + ' of ' + total + ' — ' + frame.op,
        body: [
          Lab.el('p', {}, [Lab.el('strong', {text: 'State: '}), Lab.el('code', {text: frame.state})]),
          Lab.el('p', {text: 'Cost: ' + frame.cost + '.'}),
          Lab.el('p', {text: currentFrame ? currentFrame.note : ''})
        ]
      }));
    }

    updateVerdict();

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'success', label: 'best fit for the task', glyph: '✓'},
        {role: 'candidate', label: 'workable but indirect', glyph: '~'},
        {role: 'error', label: 'mismatch with the stated cost', glyph: '✗'},
        {role: 'active', label: 'current trace step', glyph: '▶'}
      ]));
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => trace.frames,
      render: renderFrame,
      explain: frame => frame.op + ' — ' + frame.note,
      autoplayMs: 1300
    });

    scenarioSelect.addEventListener('change', () => {
      trace = traceScenario(scenarioSelect.value);
      updateVerdict();
      stepper.setFrames(() => trace.frames);
    });
    toolSelect.addEventListener('change', updateVerdict);
  }

  Lab.lessons.standardLibrary = {
    TOOLS: TOOLS,
    SCENARIOS: SCENARIOS,
    judgeTool: judgeTool,
    traceScenario: traceScenario
  };

  Lab.mount('p11-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
