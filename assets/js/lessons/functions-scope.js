/*!
 * Lesson logic — Python P05: functions, arguments, scope and closures.
 *
 * Pure logic (Node-safe, no DOM):
 *   BUILTINS -> {name: displayValue} for the builtin scope.
 *   SCENARIOS -> {shadow|closure|arguments|default: {label, source}}
 *   runScenario(key) -> Frame[]
 *       Frame = {
 *         index, line, note,
 *         stack: [{label, kind, bindings, cells}],
 *         defaults: [{name, value}],
 *         lookup: Lookup | null,
 *         result: string | null
 *       }
 *       stack[0] is the module frame (kind 'module'); later entries are calls.
 *       bindings = [{name, value, scope, unbound?, shared?}] where value is
 *       Python source text. cells hold enclosing-scope variables captured by a
 *       closure. defaults shows the function object's default arguments.
 *   lookupName(frame, name, builtins?) -> Lookup
 *       Lookup = {name, scope: 'local'|'enclosing'|'global'|'builtin'|'unbound',
 *                 value, label, path: [{label, scope, found}]}
 *       Resolution order is LEGB: current locals, enclosing closure cells,
 *       module globals, builtins.
 *
 * DOM (requires core.js and a document):
 *   Mounts #functions-scope-lab once.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const BUILTINS = {
    len: '<built-in function len>',
    range: '<class range>',
    sorted: '<built-in function sorted>',
    print: '<built-in function print>'
  };

  const SCENARIOS = {
    shadow: {
      label: 'Local shadows global',
      source: 'x = "global"\ndef show():\n    x = "local"\n    return x\nshow()\nx'
    },
    closure: {
      label: 'Closure captures an enclosing variable',
      source: 'x = "global"\ndef outer():\n    x = "enclosing"\n    def inner():\n        return x\n    return inner\nf = outer()\nf()\nx'
    },
    arguments: {
      label: 'Bind positional, variadic and keyword arguments',
      source: 'def describe(a, b=2, *args, sep="-", **kw):\n    return (a, b, args, sep, kw)\ndescribe(1, 3, 4, 5, sep=":", extra=True)'
    },
    default: {
      label: 'A default list is created once',
      source: 'def add(item, bucket=[]):\n    bucket.append(item)\n    return bucket\nadd(1)\nadd(2)'
    }
  };

  function clone(value) {
    return Lab.deepClone ? Lab.deepClone(value) : JSON.parse(JSON.stringify(value));
  }

  /**
   * Resolve a name with LEGB order: current locals, enclosing closure cells,
   * module globals, builtins. Returns the path it tried, so the lab can show
   * why a name resolved where it did.
   */
  function lookupName(frame, name, builtins) {
    if (!frame || !Array.isArray(frame.stack) || frame.stack.length === 0) {
      throw new TypeError('lookupName expects a frame with a non-empty stack');
    }
    const builtinTable = builtins || BUILTINS;
    const stack = frame.stack;
    const current = stack[stack.length - 1];
    const path = [];

    if (current.kind !== 'module') {
      const local = current.bindings.find(binding => binding.name === name);
      path.push({label: current.label + ' locals', scope: 'local', found: Boolean(local)});
      if (local) {
        return {
          name: name,
          scope: 'local',
          value: local.value,
          label: current.label,
          unbound: Boolean(local.unbound),
          path: path
        };
      }
    }

    for (let index = stack.length - 1; index > 0; index -= 1) {
      const item = stack[index];
      const cell = (item.cells || []).find(candidate => candidate.name === name);
      path.push({label: item.label + ' closure', scope: 'enclosing', found: Boolean(cell)});
      if (cell) {
        return {
          name: name,
          scope: 'enclosing',
          value: cell.value,
          label: item.label,
          path: path
        };
      }
    }

    const moduleFrame = stack[0];
    const global = moduleFrame.bindings.find(binding => binding.name === name);
    path.push({label: 'module globals', scope: 'global', found: Boolean(global)});
    if (global) {
      return {
        name: name,
        scope: 'global',
        value: global.value,
        label: 'module globals',
        path: path
      };
    }

    const inBuiltins = Object.prototype.hasOwnProperty.call(builtinTable, name);
    path.push({label: 'builtins', scope: 'builtin', found: inBuiltins});
    if (inBuiltins) {
      return {
        name: name,
        scope: 'builtin',
        value: builtinTable[name],
        label: 'builtins',
        path: path
      };
    }

    return {
      name: name,
      scope: 'unbound',
      value: '<unbound>',
      label: null,
      path: path
    };
  }

  function makeBuilder() {
    const state = {
      stack: [{label: 'module globals', kind: 'module', bindings: [], cells: []}],
      defaults: []
    };
    const frames = [];

    function add(line, note, options) {
      const opts = options || {};
      const frame = {
        index: frames.length,
        line: line,
        note: note,
        stack: clone(state.stack),
        defaults: clone(state.defaults),
        lookup: null,
        result: opts.result === undefined ? null : opts.result
      };
      if (opts.query) frame.lookup = lookupName(frame, opts.query);
      frames.push(frame);
      return frame;
    }

    return {state: state, add: add, frames: frames};
  }

  function shadowFrames() {
    const builder = makeBuilder();
    const module = builder.state.stack[0];

    builder.add('(before any statement)', 'The module namespace is empty. No function frame exists yet.');

    module.bindings.push({name: 'x', value: "'global'", scope: 'global'});
    builder.add('x = "global"', 'Assignment binds the module name x to a string object.');

    module.bindings.push({name: 'show', value: '<function show>', scope: 'global'});
    builder.add('def show():', 'The def statement creates a function object and binds it to show in the module.');

    const call = {
      label: 'show()',
      kind: 'call',
      bindings: [{name: 'x', value: '<unbound local>', scope: 'local', unbound: true}],
      cells: []
    };
    builder.state.stack.push(call);
    builder.add('show()', 'Calling show pushes a new frame. The body assigns x, so the compiler marks x local for the whole function; it starts unbound.');

    call.bindings = [{name: 'x', value: "'local'", scope: 'local'}];
    builder.add('x = "local"', 'The assignment binds the local x. The module binding is a different name in a different frame, so it is untouched.');

    builder.add('return x', 'Lookup starts in the current frame and finds x there. The search never reaches the module globals.', {
      query: 'x',
      result: "'local'"
    });

    builder.state.stack.pop();
    builder.add('(return to module)', 'The call frame is discarded. Its local x disappears with the frame; the return value was "local".', {
      result: "'local'"
    });

    builder.add('x', 'At module level the current frame is the module, so lookup finds the global binding.', {
      query: 'x',
      result: "'global'"
    });

    return builder.frames;
  }

  function closureFrames() {
    const builder = makeBuilder();
    const module = builder.state.stack[0];

    builder.add('(before any statement)', 'The module namespace is empty.');

    module.bindings.push({name: 'x', value: "'global'", scope: 'global'});
    builder.add('x = "global"', 'The module binds x. This binding will be shadowed twice, first by outer and then by the closure cell.');

    module.bindings.push({name: 'outer', value: '<function outer>', scope: 'global'});
    builder.add('def outer():', 'def creates outer and binds it in the module.');

    const outer = {label: 'outer()', kind: 'call', bindings: [], cells: []};
    builder.state.stack.push(outer);
    builder.add('outer()', 'Calling outer pushes a frame with an empty local namespace.');

    outer.bindings.push({name: 'x', value: "'enclosing'", scope: 'local'});
    builder.add('x = "enclosing"', 'outer binds its own local x. This is not the module x.');

    outer.bindings.push({name: 'inner', value: '<function inner>', scope: 'local'});
    outer.cells.push({name: 'x', value: "'enclosing'", owner: 'outer'});
    builder.add('def inner():', 'The nested def creates a closure. inner captures the enclosing variable x by reference; the cell is shown on outer().');

    builder.add('return inner', 'Returning the function object keeps the closure cell alive after outer() ends.', {
      query: 'inner',
      result: '<function inner>'
    });

    builder.state.stack.pop();
    module.bindings.push({name: 'f', value: '<function inner>', scope: 'global'});
    builder.add('f = outer()', 'outer() has returned inner. f now refers to the closure; the cell travels with the function object.');

    const inner = {
      label: 'f()',
      kind: 'call',
      bindings: [],
      cells: [{name: 'x', value: "'enclosing'", owner: 'outer'}]
    };
    builder.state.stack.push(inner);
    builder.add('f()', 'Calling the closure creates a frame with no local x. The cell captured from outer is attached to this frame.');

    builder.add('return x', 'Lookup misses the local frame, then finds x in the enclosing closure cell. The module x is never consulted.', {
      query: 'x',
      result: "'enclosing'"
    });

    builder.state.stack.pop();
    builder.add('(return to module)', 'The call returned "enclosing"; the module binding x still holds "global".', {
      result: "'enclosing'"
    });

    builder.add('x', 'The module name x was never shadowed at module level, so this lookup finds the global binding.', {
      query: 'x',
      result: "'global'"
    });

    return builder.frames;
  }

  function argumentFrames() {
    const builder = makeBuilder();
    const module = builder.state.stack[0];

    builder.add('(before any statement)', 'The module namespace is empty.');

    module.bindings.push({
      name: 'describe',
      value: '<function describe(a, b=2, *args, sep="-", **kw)>',
      scope: 'global'
    });
    builder.add('def describe(a, b=2, *args, sep="-", **kw):', 'The signature fixes the order: positional, a default, variadic positional, then keyword-only parameters, then variadic keywords.');

    const call = {label: 'describe(...)', kind: 'call', bindings: [], cells: []};
    builder.state.stack.push(call);
    builder.add('describe(1, 3, 4, 5, sep=":", extra=True)', 'The call frame starts empty. Arguments are bound to parameter names in the signature order.');

    call.bindings.push({name: 'a', value: '1', scope: 'local'});
    builder.add('bind a = 1', 'The first positional argument fills a.');

    call.bindings.push({name: 'b', value: '3', scope: 'local'});
    builder.add('bind b = 3', 'The second positional argument overrides the default 2. The default is not used on this call.');

    call.bindings.push({name: 'args', value: '(4, 5)', scope: 'local'});
    builder.add('bind *args = (4, 5)', 'The remaining positional arguments are collected into a tuple named args.');

    call.bindings.push({name: 'sep', value: "':'", scope: 'local'});
    builder.add('bind sep = ":"', 'sep is after *args, so it is keyword-only. It can only be filled by name.');

    call.bindings.push({name: 'kw', value: "{'extra': True}", scope: 'local'});
    builder.add('bind **kw = {\'extra\': True}', 'Every remaining keyword goes into a dict named kw. The parameter name is kw; the caller wrote extra=True.');

    builder.add('return (a, b, args, sep, kw)', 'The return tuple exposes the complete binding: (1, 3, (4, 5), ":", {"extra": True}).', {
      result: "(1, 3, (4, 5), ':', {'extra': True})"
    });

    builder.state.stack.pop();
    builder.add('(return to module)', 'The call frame is discarded and the returned tuple is the value of the call expression.', {
      result: "(1, 3, (4, 5), ':', {'extra': True})"
    });

    return builder.frames;
  }

  function defaultFrames() {
    const builder = makeBuilder();
    const module = builder.state.stack[0];

    builder.add('(before any statement)', 'The module namespace is empty.');

    module.bindings.push({name: 'add', value: '<function add>', scope: 'global'});
    builder.state.defaults.push({name: 'bucket', value: '[]'});
    builder.add('def add(item, bucket=[]):', 'The default list is evaluated once, when def runs, and stored on the function object. Every call that omits bucket receives that same list.');

    const first = {
      label: 'add(1)',
      kind: 'call',
      bindings: [
        {name: 'item', value: '1', scope: 'local'},
        {name: 'bucket', value: '[]', scope: 'local', shared: 'default'}
      ],
      cells: []
    };
    builder.state.stack.push(first);
    builder.add('add(1)', 'The call omits bucket, so the parameter name is bound to the stored default list. The tag marks the shared object.');

    first.bindings[1].value = '[1]';
    builder.state.defaults[0].value = '[1]';
    builder.add('bucket.append(item)', 'append mutates the default list in place. The function object now stores [1], not a fresh list.');

    builder.add('return bucket', 'The call returns the default list itself, now holding one item.', {result: '[1]'});

    builder.state.stack.pop();
    builder.add('(return to module)', 'The frame is gone, but the default list survives because the function object still refers to it.', {
      result: '[1]'
    });

    const second = {
      label: 'add(2)',
      kind: 'call',
      bindings: [
        {name: 'item', value: '2', scope: 'local'},
        {name: 'bucket', value: '[1]', scope: 'local', shared: 'default'}
      ],
      cells: []
    };
    builder.state.stack.push(second);
    builder.add('add(2)', 'The second call omits bucket again, so it receives the same list, now holding [1] from the first call.');

    second.bindings[1].value = '[1, 2]';
    builder.state.defaults[0].value = '[1, 2]';
    builder.add('bucket.append(item)', 'The shared list grows to [1, 2]. This is why the default accumulates values across calls.');

    builder.add('return bucket', 'Both calls returned the same object; the second return shows both items.', {result: '[1, 2]'});

    builder.state.stack.pop();
    builder.add('(return to module)', 'The function default is left holding [1, 2]. A fresh list is the fix: use bucket=None and create a list inside the body.', {
      result: '[1, 2]'
    });

    return builder.frames;
  }

  const BUILDERS = {
    shadow: shadowFrames,
    closure: closureFrames,
    arguments: argumentFrames,
    default: defaultFrames
  };

  /** Execute one scenario and return its immutable frames. */
  function runScenario(key) {
    if (!Object.prototype.hasOwnProperty.call(BUILDERS, key)) {
      throw new TypeError('runScenario expects shadow, closure, arguments or default');
    }
    return BUILDERS[key]();
  }

  Lab.lessons.functionsScope = {
    BUILTINS: BUILTINS,
    SCENARIOS: SCENARIOS,
    runScenario: runScenario,
    lookupName: lookupName
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function bindingRow(binding, current) {
    let role = 'default';
    if (binding.unbound) role = 'error';
    else if (current && binding.scope === 'local') role = 'success';
    return Lab.el('p', {class: 'role-' + role},
      Lab.el('code', {text: binding.name + ' = ' + binding.value}),
      Lab.el('span', {
        text: ' · ' + binding.scope +
          (binding.shared === 'default' ? ' · shared default object' : '') +
          (binding.unbound ? ' · unbound' : '')
      })
    );
  }

  function mount(host) {
    const select = host.querySelector('#functions-scope-scenario');
    const viewHost = host.querySelector('#functions-scope-view');
    const readoutHost = host.querySelector('#functions-scope-readouts');
    const stepsHost = host.querySelector('#functions-scope-steps');
    const legendHost = host.querySelector('#functions-scope-legend');
    if (!select || !viewHost || !readoutHost || !stepsHost || !legendHost) return;

    let frames = runScenario(select.value);

    const scopeReadout = Lab.readout({label: 'lookup scope', value: '—', tone: 'default'});
    const valueReadout = Lab.readout({label: 'lookup value', value: '—', tone: 'default'});
    const resultReadout = Lab.readout({label: 'statement result', value: '—', tone: 'default'});
    readoutHost.append(scopeReadout.root, valueReadout.root, resultReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current frame', glyph: '●'},
      {role: 'success', label: 'local binding or found name', glyph: '✓'},
      {role: 'candidate', label: 'enclosing closure cell', glyph: '◐'},
      {role: 'inactive', label: 'scope searched, no match', glyph: '–'},
      {role: 'error', label: 'unbound name', glyph: '✗'}
    ]));

    function draw(frame) {
      Lab.clear(viewHost);

      viewHost.append(Lab.card({
        title: 'Program under trace',
        body: Lab.el('pre', {}, Lab.el('code', {text: SCENARIOS[select.value].source})),
        caption: 'The stepper follows a fixed trace; it does not execute this source text.'
      }));

      frame.stack.forEach((item, index) => {
        const current = index === frame.stack.length - 1;
        const body = Lab.el('div', {});
        if (item.bindings.length === 0) {
          body.append(Lab.el('p', {class: 'role-inactive', text: 'no local bindings yet'}));
        }
        for (const binding of item.bindings) {
          body.append(bindingRow(binding, current));
        }
        if (item.cells && item.cells.length > 0) {
          for (const cell of item.cells) {
            body.append(Lab.el('p', {class: 'role-candidate'},
              Lab.el('code', {text: 'cell ' + cell.name + ' = ' + cell.value}),
              Lab.el('span', {text: ' · captured from ' + cell.owner})
            ));
          }
        }
        viewHost.append(Lab.card({
          title: item.label + (current ? ' · current frame' : ''),
          body: body,
          className: current ? 'role-active' : 'role-default'
        }));
      });

      if (frame.defaults.length > 0) {
        const body = Lab.el('div', {});
        for (const item of frame.defaults) {
          body.append(Lab.el('p', {class: 'role-candidate'},
            Lab.el('code', {text: item.name + ' = ' + item.value}),
            Lab.el('span', {text: ' · stored on the function object, created once'})
          ));
        }
        viewHost.append(Lab.card({title: 'Function defaults', body: body}));
      }

      if (frame.lookup) {
        const path = Lab.el('ol', {});
        for (const step of frame.lookup.path) {
          path.append(Lab.el('li', {
            class: step.found ? 'role-success' : 'role-inactive',
            text: step.label + ' — ' + (step.found ? 'found' : 'not found')
          }));
        }
        viewHost.append(Lab.card({
          title: 'Lookup path for ' + frame.lookup.name,
          body: Lab.el('div', {},
            path,
            Lab.el('p', {text: 'Resolved in ' + frame.lookup.scope + '. The search stops at the first hit.'})
          )
        }));
      }

      if (frame.lookup) {
        const tone = frame.lookup.scope === 'unbound' ? 'error' : 'success';
        scopeReadout.set(frame.lookup.scope, tone);
        valueReadout.set(frame.lookup.value, tone);
      } else {
        scopeReadout.set('—', 'default');
        valueReadout.set('—', 'default');
      }

      if (frame.result === null) {
        resultReadout.set('—', 'default');
      } else {
        resultReadout.set(frame.result, 'success');
      }
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => frames,
      render: draw,
      explain: frame => frame.line + ' — ' + frame.note,
      autoplayMs: 1800
    });

    select.addEventListener('change', () => {
      frames = runScenario(select.value);
      stepper.setFrames(frames);
    });

  }

  Lab.mount('functions-scope-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
