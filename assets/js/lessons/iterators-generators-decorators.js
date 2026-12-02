/*!
 * Lesson logic — Python P08: iterators, generators and decorators.
 *
 * Pure logic (Node-safe, no DOM):
 *   GENERATORS -> {countdown, evens, running_total}
 *       {label, paramLabel, source: string[], yieldLine: number,
 *        defaultValue: number}. Source lines are 0-based for the lab.
 *   generatorTrace(kind, n) -> {kind, arg, source, frames, values}
 *       Frames: {index, action, state, line, locals, yielded, stop,
 *                values, note}
 *       state is 'new' | 'suspended' | 'done'. A frame is the state after one
 *       next(g): 'suspended' means paused at the yield, 'done' means the next
 *       call raised StopIteration. Locals are snapshots of the generator frame;
 *       `values` is everything yielded so far, in order.
 *   decoratorTrace({useWraps, arg}) -> {useWraps, arg, result, exposedName,
 *       doc, wrapped, frames, log}
 *       Frames: {index, depth, event, detail, callStack, log, result,
 *                exposedName, doc, wrapped, note}. The model is
 *       @logged def double(x): return 2 * x; `log` holds the exact print lines
 *       produced by the wrapper.
 *   decoratorSource() -> string[]  source of that decorated function.
 *   formatValue(value) -> Python-like text for locals.
 *
 * DOM (requires core.js and a document):
 *   Mounts #ig-generator-lab and #ig-decorator-lab once.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  function clone(value) {
    return Lab.deepClone ? Lab.deepClone(value) : JSON.parse(JSON.stringify(value));
  }

  function formatValue(value) {
    if (value === null || value === undefined) return 'None';
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') {
      return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    }
    if (Array.isArray(value)) return '[' + value.map(formatValue).join(', ') + ']';
    return String(value);
  }

  const MAX_N = 100;

  const GENERATORS = {
    countdown: {
      label: 'countdown(n)',
      paramLabel: 'start value n',
      defaultValue: 3,
      yieldLine: 2,
      source: [
        'def countdown(n):',
        '    while n > 0:',
        '        yield n',
        '        n -= 1'
      ]
    },
    evens: {
      label: 'evens(limit)',
      paramLabel: 'limit (exclusive)',
      defaultValue: 5,
      yieldLine: 3,
      source: [
        'def evens(limit):',
        '    for i in range(limit):',
        '        if i % 2 == 0:',
        '            yield i'
      ]
    },
    running_total: {
      label: 'running_total(values)',
      paramLabel: 'n, with values = 1…n',
      defaultValue: 4,
      yieldLine: 4,
      source: [
        'def running_total(values):',
        '    total = 0',
        '    for value in values:',
        '        total += value',
        '        yield total'
      ]
    }
  };

  function checkN(n) {
    const value = Math.trunc(Number(n));
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError('generatorTrace expects a non-negative integer, got ' + n);
    }
    if (value > MAX_N) {
      throw new RangeError('generatorTrace supports n up to ' + MAX_N + ', got ' + value);
    }
    return value;
  }

  /**
   * Model the state of one generator after each next(g). The body is not
   * re-run: each yield event records the locals that the suspended frame keeps.
   */
  function generatorTrace(kind, n) {
    const meta = GENERATORS[kind];
    if (!meta) throw new Error('Unknown generator: ' + kind);
    const arg = checkN(n);
    const initialLocals = {};
    const events = [];
    let finalLocals = {};

    if (kind === 'countdown') {
      initialLocals.n = arg;
      for (let value = arg; value > 0; value -= 1) {
        events.push({value: value, locals: {n: value}, skipped: 0});
      }
      finalLocals = {n: 0};
    } else if (kind === 'evens') {
      initialLocals.limit = arg;
      let previous = -1;
      for (let i = 0; i < arg; i += 1) {
        if (i % 2 === 0) {
          events.push({
            value: i,
            locals: {limit: arg, i: i},
            skipped: i - previous - 1
          });
          previous = i;
        }
      }
      finalLocals = arg > 0 ? {limit: arg, i: arg - 1} : {limit: arg};
    } else {
      const values = [];
      for (let value = 1; value <= arg; value += 1) values.push(value);
      initialLocals.values = values.slice();
      let total = 0;
      for (const value of values) {
        total += value;
        events.push({
          value: total,
          locals: {values: values.slice(), total: total, value: value},
          skipped: 0
        });
      }
      finalLocals = arg > 0 ? {values: values.slice(), total: total, value: arg} : {values: values.slice(), total: total};
    }

    const frames = [{
      index: 0,
      action: meta.label.replace(/\(.*$/, '(' + arg + ')') + ' → g',
      state: 'new',
      line: 0,
      locals: clone(initialLocals),
      yielded: null,
      stop: false,
      values: [],
      note:
        'Calling ' + meta.label + ' creates the generator frame and binds its arguments, ' +
        'but runs none of the body. The first next(g) starts execution at the first statement of the body.'
    }];

    events.forEach((event, position) => {
      const previous = position > 0 ? events[position - 1].value : null;
      let note;
      if (kind === 'countdown') {
        note = position === 0
          ? 'next(g) starts the body, enters the loop and suspends at yield ' + event.value +
            '. The frame keeps n = ' + event.value + '; execution pauses before n -= 1.'
          : 'next(g) resumes immediately after the previous yield, runs n -= 1 to ' +
            event.value + ', loops and suspends at yield ' + event.value +
            '. The old frame is reused, not recreated.';
      } else if (kind === 'evens') {
        note = position === 0
          ? 'next(g) starts the body, enters the loop at i = 0, passes the even test and ' +
            'suspends at yield 0. The frame retains limit and i.'
          : 'next(g) resumes at the line after the previous yield, advances the loop' +
            (event.skipped > 0 ? ' through ' + event.skipped + ' odd value(s)' : '') +
            ' and suspends at yield ' + event.value + '. i = ' + event.value +
            ' is retained in the frame.';
      } else {
        note = position === 0
          ? 'next(g) starts the body, sets total = 0, adds value = 1 and suspends at yield 1. ' +
            'The running total is stored in the frame.'
          : 'next(g) resumes after the previous yield, adds value = ' + event.locals.value +
            ' to total, and suspends at yield ' + event.value +
            '. The running total survives the suspension.';
      }
      frames.push({
        index: frames.length,
        action: 'next(g)',
        state: 'suspended',
        line: meta.yieldLine,
        locals: clone(event.locals),
        yielded: event.value,
        stop: false,
        values: events.slice(0, position + 1).map(item => item.value),
        note: note
      });
    });

    frames.push({
      index: frames.length,
      action: 'next(g)',
      state: 'done',
      line: null,
      locals: clone(finalLocals),
      yielded: null,
      stop: true,
      values: events.map(event => event.value),
      note:
        'The body has no more yields. It falls out of the loop and returns None, so ' +
        'next(g) raises StopIteration. The generator is exhausted; every later next(g) ' +
        'raises StopIteration again.'
    });

    return {
      kind: kind,
      arg: arg,
      source: meta.source.slice(),
      frames: frames,
      values: events.map(event => event.value)
    };
  }

  const DOUBLE_SOURCE = [
    'def logged(func):',
    '    @functools.wraps(func)',
    '    def wrapper(*args, **kwargs):',
    '        print("call", func.__name__, args)',
    '        result = func(*args, **kwargs)',
    '        print("return", result)',
    '        return result',
    '    return wrapper',
    '',
    '@logged',
    'def double(x):',
    '    """Return twice x."""',
    '    return 2 * x'
  ];

  function decoratorSource() {
    return DOUBLE_SOURCE.slice();
  }

  /**
   * Model `@logged def double(x)` with and without functools.wraps, then one
   * call. The wrapper's two print calls become the exact `log` entries.
   */
  function decoratorTrace(options) {
    const opts = options || {};
    const useWraps = !!opts.useWraps;
    const rawArg = opts.arg === undefined ? 21 : Number(opts.arg);
    const arg = Math.trunc(rawArg);
    if (!Number.isFinite(arg)) throw new RangeError('decoratorTrace expects a numeric argument');
    const result = 2 * arg;
    const callLine = 'call double (' + arg + ',)';
    const returnLine = 'return ' + result;

    const exposedName = useWraps ? 'double' : 'wrapper';
    const doc = useWraps ? 'Return twice x.' : null;
    const wrapped = useWraps ? 'double' : null;
    const decorateNote = useWraps
      ? 'functools.wraps copies __name__, __doc__, __module__ and __dict__ onto wrapper and ' +
        'sets __wrapped__, so double still looks like double in help() and tracebacks.'
      : 'Without functools.wraps, the returned function keeps its own __name__ "wrapper" and ' +
        'has no docstring. The closure still calls the original double, but the public metadata lies.';

    const frames = [{
      index: 0,
      depth: 0,
      event: 'decorate',
      detail: '@logged def double(x) → double = logged(double)',
      callStack: ['module'],
      log: [],
      result: null,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      note: 'The decorator runs once at definition time. ' + decorateNote
    }, {
      index: 1,
      depth: 1,
      event: 'enter wrapper',
      detail: 'double(' + arg + ') → wrapper(' + arg + ')',
      callStack: ['module', 'wrapper'],
      log: [],
      result: null,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      note: 'Calling the decorated name enters wrapper. args = (' + arg + ',); the original ' +
        'function is still held by the closure, not passed by the caller.'
    }, {
      index: 2,
      depth: 1,
      event: 'print call line',
      detail: 'print("call", func.__name__, args) → ' + callLine,
      callStack: ['module', 'wrapper'],
      log: [callLine],
      result: null,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      note: 'wrapper logs before delegating. func is the original double, so func.__name__ ' +
        'is "double" even when the wrapper itself is named "wrapper".'
    }, {
      index: 3,
      depth: 2,
      event: 'call original',
      detail: 'func(' + arg + ') → double(' + arg + '); x = ' + arg,
      callStack: ['module', 'wrapper', 'double'],
      log: [callLine],
      result: null,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      note: 'This is the only place the original body runs. It computes 2 * ' + arg + ' = ' + result + '.',
    }, {
      index: 4,
      depth: 1,
      event: 'print return line',
      detail: 'result = ' + result + '; print("return", ' + result + ') → ' + returnLine,
      callStack: ['module', 'wrapper'],
      log: [callLine, returnLine],
      result: result,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      note: 'Control has returned to wrapper. It logs the result, then passes it through unchanged.'
    }, {
      index: 5,
      depth: 0,
      event: 'return',
      detail: 'wrapper returns ' + result + '; double(' + arg + ') → ' + result,
      callStack: ['module'],
      log: [callLine, returnLine],
      result: result,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      note: 'The caller sees ' + result + '. The wrapper added two log lines and changed no ' +
        'arguments or return value; the public name is ' + exposedName + '.'
    }];

    return {
      useWraps: useWraps,
      arg: arg,
      result: result,
      exposedName: exposedName,
      doc: doc,
      wrapped: wrapped,
      frames: frames,
      log: [callLine, returnLine]
    };
  }

  Lab.lessons.iteratorsGenerators = {
    GENERATORS: GENERATORS,
    MAX_N: MAX_N,
    generatorTrace: generatorTrace,
    decoratorTrace: decoratorTrace,
    decoratorSource: decoratorSource,
    formatValue: formatValue
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const STATE_LABELS = {
    new: 'not started',
    suspended: 'suspended at yield',
    done: 'exhausted (StopIteration)'
  };

  function sourceCard(source, line) {
    const code = Lab.el('code');
    source.forEach((text, index) => {
      const current = index === line;
      code.append(Lab.el('span', {
        class: 'role-' + (current ? 'active' : 'default'),
        text: (current ? '▶ ' : '  ') + text + '\n'
      }));
    });
    return Lab.el('pre', {}, code);
  }

  function localsTable(locals) {
    const keys = Object.keys(locals);
    if (keys.length === 0) return Lab.el('p', {text: 'The frame has no locals yet.'});
    return Lab.el('div', {class: 'table-scroll'}, Lab.el('table', {},
      Lab.el('caption', {text: 'Generator frame locals'}),
      Lab.el('thead', {}, Lab.el('tr', {},
        Lab.el('th', {text: 'name'}),
        Lab.el('th', {text: 'value'})
      )),
      Lab.el('tbody', {}, keys.map(key =>
        Lab.el('tr', {},
          Lab.el('td', {}, Lab.el('code', {text: key})),
          Lab.el('td', {}, Lab.el('code', {text: formatValue(locals[key])}))
        )
      ))
    ));
  }

  function renderGenerator(host, trace, frame) {
    Lab.clear(host);
    const sourceHost = document.createElement('div');
    const stateHost = document.createElement('div');
    sourceHost.append(sourceCard(trace.source, frame.line));
    stateHost.append(localsTable(frame.locals));
    stateHost.append(Lab.el('p', {},
      'After this call: ',
      Lab.el('strong', {text: STATE_LABELS[frame.state]})
    ));
    host.append(Lab.el('div', {class: 'lab-grid'},
      Lab.card({title: 'Generator source', body: sourceHost,
        caption: 'The arrow marks the line where execution is paused or how far it ran.'}),
      Lab.card({title: 'Suspended frame', body: stateHost,
        caption: 'Locals survive between calls; the frame is not recreated on resume.'})
    ));
  }

  function renderGeneratorReadouts(host, frame) {
    Lab.clear(host);
    host.append(
      Lab.readout({
        label: 'state',
        value: STATE_LABELS[frame.state],
        tone: frame.state === 'done' ? 'inactive' : frame.state === 'new' ? 'candidate' : 'active'
      }).root,
      Lab.readout({
        label: 'next(g) yielded',
        value: frame.state === 'new' ? '—' : frame.yielded === null ? 'StopIteration' : String(frame.yielded),
        tone: frame.state === 'new' || frame.yielded === null ? 'inactive' : 'success'
      }).root,
      Lab.readout({
        label: 'values so far',
        value: frame.values.length === 0 ? '[]' : frame.values.join(', '),
        tone: 'default'
      }).root
    );
  }

  function mountGeneratorLab(host) {
    const kindSelect = host.querySelector('#ig-generator-kind');
    const nInput = host.querySelector('#ig-n');
    const nOutput = host.querySelector('#ig-n-value');
    const view = host.querySelector('#ig-generator-view');
    const readouts = host.querySelector('#ig-generator-readouts');
    const stepsHost = host.querySelector('#ig-generator-steps');
    const legendHost = host.querySelector('#ig-generator-legend');
    if (!kindSelect || !nInput || !nOutput || !view || !readouts || !stepsHost || !legendHost) return;

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current line / running frame', glyph: '▶'},
      {role: 'candidate', label: 'locals kept while suspended', glyph: '□'},
      {role: 'success', label: 'value yielded by next(g)', glyph: '↑'},
      {role: 'inactive', label: 'not started or exhausted', glyph: '·'}
    ]));

    let kind = kindSelect.value;
    if (!GENERATORS[kind]) kind = 'countdown';

    function currentN() {
      return Number(nInput.value);
    }

    function syncParam() {
      const meta = GENERATORS[kind];
      nOutput.textContent = String(currentN());
      nInput.setAttribute('aria-valuetext', String(currentN()));
      const label = host.querySelector('label[for="ig-n"]');
      if (label) label.textContent = meta.paramLabel;
    }

    let trace = generatorTrace(kind, currentN());
    const stepper = Lab.Stepper(stepsHost, {
      frames: trace.frames,
      render: frame => {
        renderGenerator(view, trace, frame);
        renderGeneratorReadouts(readouts, frame);
      },
      explain: frame => frame.note
    });

    function refresh() {
      syncParam();
      trace = generatorTrace(kind, currentN());
      stepper.setFrames(trace.frames);
    }

    kindSelect.addEventListener('change', () => {
      kind = kindSelect.value;
      if (!GENERATORS[kind]) kind = 'countdown';
      const meta = GENERATORS[kind];
      nInput.value = String(meta.defaultValue);
      refresh();
    });
    nInput.addEventListener('input', refresh);
    syncParam();
  }

  function renderDecorator(host, frame) {
    Lab.clear(host);
    const stackHost = document.createElement('div');
    const logHost = document.createElement('div');
    const metaHost = document.createElement('div');

    const stack = Lab.el('ol', {});
    const depth = frame.callStack.length;
    frame.callStack.forEach((name, index) => {
      const current = index === depth - 1;
      const role = current ? 'active' : name === 'wrapper' ? 'extra' : 'default';
      stack.append(Lab.el('li', {
        class: 'role-' + role,
        text: 'depth ' + index + ': ' + name + (current ? ' — running' : ' — waiting')
      }));
    });
    stackHost.append(Lab.el('p', {text: 'Current call stack, outermost first:'}), stack);

    if (frame.log.length === 0) {
      logHost.append(Lab.el('p', {text: 'Nothing printed yet.'}));
    } else {
      logHost.append(Lab.el('pre', {}, Lab.el('code', {text: frame.log.join('\n')})));
    }

    metaHost.append(Lab.el('div', {class: 'table-scroll'}, Lab.el('table', {},
      Lab.el('caption', {text: 'Public metadata of the decorated name'}),
      Lab.el('thead', {}, Lab.el('tr', {},
        Lab.el('th', {text: 'attribute'}),
        Lab.el('th', {text: 'value'})
      )),
      Lab.el('tbody', {},
        Lab.el('tr', {}, Lab.el('td', {}, Lab.el('code', {text: '__name__'})),
          Lab.el('td', {}, Lab.el('code', {text: frame.exposedName}))),
        Lab.el('tr', {}, Lab.el('td', {}, Lab.el('code', {text: '__doc__'})),
          Lab.el('td', {}, Lab.el('code', {text: frame.doc === null ? 'None' : formatValue(frame.doc)}))),
        Lab.el('tr', {}, Lab.el('td', {}, Lab.el('code', {text: '__wrapped__'})),
          Lab.el('td', {}, Lab.el('code', {text: frame.wrapped === null ? 'missing' : frame.wrapped})))
      )
    )));

    host.append(Lab.el('div', {class: 'lab-grid'},
      Lab.card({title: 'Call stack', body: stackHost,
        caption: 'Each nested call adds a level; the active frame is the innermost one.'}),
      Lab.card({title: 'Printed log', body: logHost,
        caption: 'The wrapper logs before and after delegating; the original function prints nothing.'}),
      Lab.card({title: 'Metadata seen by callers', body: metaHost,
        caption: 'functools.wraps preserves the original name and docstring on the wrapper.'})
    ));
  }

  function renderDecoratorReadouts(host, frame) {
    Lab.clear(host);
    host.append(
      Lab.readout({
        label: 'returned',
        value: frame.result === null ? '—' : String(frame.result),
        tone: frame.result === null ? 'default' : 'success'
      }).root,
      Lab.readout({
        label: 'double.__name__',
        value: frame.exposedName,
        tone: frame.exposedName === 'double' ? 'success' : 'error'
      }).root,
      Lab.readout({
        label: 'log lines',
        value: String(frame.log.length),
        tone: frame.log.length === 0 ? 'default' : 'candidate'
      }).root
    );
  }

  function mountDecoratorLab(host) {
    const wrapsSelect = host.querySelector('#ig-wraps');
    const argInput = host.querySelector('#ig-arg');
    const argOutput = host.querySelector('#ig-arg-value');
    const view = host.querySelector('#ig-decorator-view');
    const readouts = host.querySelector('#ig-decorator-readouts');
    const stepsHost = host.querySelector('#ig-decorator-steps');
    const legendHost = host.querySelector('#ig-decorator-legend');
    if (!wrapsSelect || !argInput || !argOutput || !view || !readouts || !stepsHost || !legendHost) return;

    legendHost.append(Lab.legend([
      {role: 'active', label: 'running frame', glyph: '▶'},
      {role: 'extra', label: 'wrapper layer added by the decorator', glyph: '＋'},
      {role: 'success', label: 'original function result', glyph: '✓'},
      {role: 'inactive', label: 'waiting frame or missing metadata', glyph: '–'}
    ]));

    function useWraps() {
      return wrapsSelect.value === 'wraps';
    }

    function arg() {
      return Number(argInput.value);
    }

    function syncParam() {
      argOutput.textContent = String(arg());
      argInput.setAttribute('aria-valuetext', String(arg()));
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => decoratorTrace({useWraps: useWraps(), arg: arg()}),
      render: frame => {
        renderDecorator(view, frame);
        renderDecoratorReadouts(readouts, frame);
      },
      explain: frame => frame.note
    });

    function refresh() {
      syncParam();
      stepper.setFrames(() => decoratorTrace({useWraps: useWraps(), arg: arg()}));
    }

    wrapsSelect.addEventListener('change', refresh);
    argInput.addEventListener('input', refresh);
    syncParam();
  }

  Lab.mount('ig-generator-lab', mountGeneratorLab);
  Lab.mount('ig-decorator-lab', mountDecoratorLab);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
