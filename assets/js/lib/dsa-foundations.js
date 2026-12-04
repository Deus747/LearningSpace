/*!
 * LearningSpace DSA foundations — `Lab.dsa.foundations` namespace.
 *
 * UMD-lite and DOM-free: every function loads in Node. No dependency on other
 * lab libraries; diagram modules declare `core`, the visual toolkit they use,
 * and this file in `requires`.
 *
 * Reference model
 *   REFERENCE_PROGRAMS            preset statement sequences
 *   referenceTrace(id)            -> {id, title, frames}
 *   Frame = {step, statement, note, names:[{name,id}], objects:[{id,type,label,
 *            mutable,refs}], pairs:[{left,right,is,equal}], aliases:[[name]]}
 *
 * Scope resolution
 *   SCOPE_SNIPPETS                preset nested-function snippets
 *   scopeModel(id)                -> {id,title,code,scopes,lookupOrder,names}
 *   lookupFrames(id,name)         -> frames, one scope check per frame
 *
 * Call stack
 *   callTrace(kind,n)             kind 'sum' | 'factorial'; frames of push/pop
 *
 * Built-in collection costs (element-move model, not wall-clock)
 *   collectionCost(kind, workload, n) -> {writes, copies, moves, reallocations, maxSingle}
 *       kind 'list' | 'deque'; workload 'append' | 'queue' | 'insert-front'
 *   collectionSeries(kind, workload, nMax) -> [{n, moves}]
 *   resizeTimeline(n)             capacity changes for n appends under doubling
 *
 * Iteration
 *   iteratorFrames(values)        frames for iter(), next(), StopIteration
 *   generatorFrames(n)            frames of running_sum(n), a resumable generator
 *
 * Protocols
 *   PROTOCOL_CLASSES              class specifications (method subsets)
 *   PROTOCOL_EXPRESSIONS          expression ids
 *   dispatchTrace(classId, exprId)-> {steps, method, fallback, result, error, text}
 *
 * Scaling
 *   SCALING_IMPLEMENTATIONS       {id,label,count(n)}
 *   scalingSeries(id, ns)         -> [{x:n,y:count}]
 *   logLogFit(points)             -> {slope,intercept,r2}
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  /* =====================================================================
   * 1. Reference graph simulator
   * ===================================================================== */

  let SERIAL = 0;

  function newObject(type, extra) {
    SERIAL += 1;
    const object = {id: SERIAL, type: type, refs: []};
    if (extra) Object.assign(object, extra);
    return object;
  }

  function literalInt(value) { return {type: 'int', value: value}; }
  function literalStr(value) { return {type: 'str', value: value}; }

  function listLiteral() {
    return {type: 'list', items: Array.prototype.slice.call(arguments)};
  }

  function tupleLiteral() {
    return {type: 'tuple', items: Array.prototype.slice.call(arguments)};
  }

  function reference(name) { return {type: 'ref', name: name}; }

  const REFERENCE_PROGRAMS = [
    {
      id: 'alias',
      title: 'Aliasing through assignment',
      steps: [
        {op: 'assign', name: 'a', expr: listLiteral(literalInt(1), literalInt(2)), text: 'a = [1, 2]'},
        {op: 'assign', name: 'b', expr: reference('a'), text: 'b = a'},
        {op: 'append', name: 'a', expr: literalInt(3), text: 'a.append(3)'},
        {op: 'setitem', name: 'a', index: 0, expr: literalInt(9), text: 'b[0] = 9'}
      ],
      pairs: [['a', 'b']]
    },
    {
      id: 'rebind',
      title: 'Rebinding breaks an alias',
      steps: [
        {op: 'assign', name: 'a', expr: listLiteral(literalInt(1), literalInt(2)), text: 'a = [1, 2]'},
        {op: 'assign', name: 'b', expr: reference('a'), text: 'b = a'},
        {op: 'assign', name: 'a', expr: listLiteral(literalInt(3)), text: 'a = [3]  # rebinding, not mutation'},
        {op: 'append', name: 'b', expr: literalInt(4), text: 'b.append(4)'}
      ],
      pairs: [['a', 'b']]
    },
    {
      id: 'shallow',
      title: 'Shallow copy shares nested objects',
      steps: [
        {op: 'assign', name: 'a', expr: listLiteral(listLiteral(literalInt(1)), listLiteral(literalInt(2))), text: 'a = [[1], [2]]'},
        {op: 'assign', name: 'b', expr: {type: 'shallow', source: 'a'}, text: 'b = copy.copy(a)'},
        {op: 'appendIndex', name: 'b', index: 0, expr: literalInt(9), text: 'b[0].append(9)'},
        {op: 'append', name: 'b', expr: listLiteral(literalInt(3)), text: 'b.append([3])'}
      ],
      pairs: [['a', 'b'], ['a[0]', 'b[0]']]
    },
    {
      id: 'deep',
      title: 'Deep copy duplicates every reachable container',
      steps: [
        {op: 'assign', name: 'a', expr: listLiteral(listLiteral(literalInt(1)), listLiteral(literalInt(2))), text: 'a = [[1], [2]]'},
        {op: 'assign', name: 'b', expr: {type: 'deep', source: 'a'}, text: 'b = copy.deepcopy(a)'},
        {op: 'appendIndex', name: 'b', index: 0, expr: literalInt(9), text: 'b[0].append(9)'},
        {op: 'append', name: 'b', expr: listLiteral(literalInt(3)), text: 'b.append([3])'}
      ],
      pairs: [['a', 'b'], ['a[0]', 'b[0]']]
    },
    {
      id: 'tuple',
      title: 'A tuple cannot change, but its contents can',
      steps: [
        {op: 'assign', name: 'a', expr: listLiteral(literalInt(1)), text: 'a = [1]'},
        {op: 'assign', name: 't', expr: tupleLiteral(reference('a')), text: 't = (a,)'},
        {op: 'append', name: 'a', expr: literalInt(2), text: 'a.append(2)'},
        {op: 'assign', name: 'u', expr: reference('t'), text: 'u = t  # a second name for the tuple'}
      ],
      pairs: [['a', 't'], ['t', 'u']]
    }
  ];

  /** Structural effect of one step on {names, heap}; heap is a Map id -> object. */
  function makeState() {
    return {names: new Map(), heap: new Map()};
  }

  function allocInt(state, value) {
    const object = newObject('int', {value: value, mutable: false});
    state.heap.set(object.id, object);
    return object.id;
  }

  function allocStr(state, value) {
    const object = newObject('str', {value: value, mutable: false});
    state.heap.set(object.id, object);
    return object.id;
  }

  function allocSequence(state, type, items) {
    const object = newObject(type, {items: [], mutable: type === 'list'});
    state.heap.set(object.id, object);
    object.items = items.map(function (id) { return {id: id}; });
    object.refs = object.items.map(function (item) { return item.id; });
    return object.id;
  }

  function evaluate(state, expr) {
    if (!expr) throw new Error('missing expression');
    if (expr.type === 'int') return allocInt(state, expr.value);
    if (expr.type === 'str') return allocStr(state, expr.value);
    if (expr.type === 'ref') {
      if (!state.names.has(expr.name)) throw new Error('unbound name ' + expr.name);
      return state.names.get(expr.name);
    }
    if (expr.type === 'list') {
      return allocSequence(state, 'list', expr.items.map(function (item) { return evaluate(state, item); }));
    }
    if (expr.type === 'tuple') {
      return allocSequence(state, 'tuple', expr.items.map(function (item) { return evaluate(state, item); }));
    }
    if (expr.type === 'shallow' || expr.type === 'slice') {
      const source = state.heap.get(state.names.get(expr.source));
      if (!source || (source.type !== 'list' && source.type !== 'tuple')) throw new Error('not a sequence: ' + expr.source);
      return allocSequence(state, source.type, source.refs.slice());
    }
    if (expr.type === 'deep') {
      return deepCopy(state, state.names.get(expr.source), new Map(), new Set());
    }
    throw new Error('unknown expression ' + expr.type);
  }

  function deepCopy(state, id, memo, active) {
    if (memo.has(id)) return memo.get(id);
    const object = state.heap.get(id);
    if (!object) throw new Error('missing object ' + id);
    if (object.type === 'int' || object.type === 'str') return id;
    if (active.has(id)) {
      // A cycle would need a pre-allocated shell; the presets are acyclic.
      throw new Error('deepcopy of a cyclic container is not modelled');
    }
    active.add(id);
    const children = object.refs.map(function (child) { return deepCopy(state, child, memo, active); });
    active.delete(id);
    const copy = allocSequence(state, object.type, children);
    memo.set(id, copy);
    return copy;
  }

  function applyStep(state, step) {
    if (step.op === 'assign') {
      state.names.set(step.name, evaluate(state, step.expr));
      return;
    }
    if (step.op === 'append') {
      const target = state.heap.get(state.names.get(step.name));
      if (!target || target.type !== 'list') throw new Error('append target is not a list');
      target.refs.push(evaluate(state, step.expr));
      return;
    }
    if (step.op === 'appendIndex') {
      const target = state.heap.get(state.names.get(step.name));
      if (!target || target.type !== 'list') throw new Error('append target is not a list');
      const child = state.heap.get(target.refs[step.index]);
      if (!child || child.type !== 'list') throw new Error('nested append target is not a list');
      child.refs.push(evaluate(state, step.expr));
      return;
    }
    if (step.op === 'setitem') {
      const target = state.heap.get(state.names.get(step.name));
      if (!target || target.type !== 'list') throw new Error('setitem target is not a list');
      target.refs[step.index] = evaluate(state, step.expr);
      return;
    }
    throw new Error('unknown step ' + step.op);
  }

  function objectText(state, id, seen) {
    const object = state.heap.get(id);
    if (!object) return '?';
    if (object.type === 'int') return String(object.value);
    if (object.type === 'str') return JSON.stringify(object.value);
    const guard = seen || new Set();
    if (guard.has(id)) return '# ' + id + ' …';
    guard.add(id);
    const body = object.refs.map(function (child) { return objectText(state, child, guard); }).join(', ');
    guard.delete(id);
    return (object.type === 'tuple' ? '(' : '[') + body + (object.type === 'tuple' ? ',)' : ']');
  }

  function sameObject(state, a, b) {
    if (a === undefined || b === undefined) return false;
    return a === b;
  }

  function equalObjects(state, a, b, memo) {
    if (a === b) return true;
    const left = state.heap.get(a);
    const right = state.heap.get(b);
    if (!left || !right) return false;
    if (left.type !== right.type) return false;
    if (left.type === 'int' || left.type === 'str') return left.value === right.value;
    const key = a + ':' + b;
    const seen = memo || new Set();
    if (seen.has(key)) return true;
    seen.add(key);
    if (left.refs.length !== right.refs.length) return false;
    for (let i = 0; i < left.refs.length; i += 1) {
      if (!equalObjects(state, left.refs[i], right.refs[i], seen)) return false;
    }
    return true;
  }

  function snapshot(state, step, statement, note, pairs) {
    const names = [];
    state.names.forEach(function (id, name) { names.push({name: name, id: id}); });
    const objects = [];
    state.heap.forEach(function (object) {
      objects.push({
        id: object.id,
        type: object.type,
        mutable: object.mutable,
        refs: object.refs.slice(),
        text: objectText(state, object.id)
      });
    });
    const checks = (pairs || []).map(function (pair) {
      const left = pair[0];
      const right = pair[1];
      const leftId = resolvePath(state, left);
      const rightId = resolvePath(state, right);
      return {
        left: left, right: right,
        is: sameObject(state, leftId, rightId),
        equal: equalObjects(state, leftId, rightId)
      };
    });
    const groups = new Map();
    names.forEach(function (entry) {
      if (!groups.has(entry.id)) groups.set(entry.id, []);
      groups.get(entry.id).push(entry.name);
    });
    const aliases = [];
    groups.forEach(function (group) { if (group.length > 1) aliases.push(group); });
    return {step: step, statement: statement, note: note, names: names, objects: objects, pairs: checks, aliases: aliases};
  }

  function resolvePath(state, path) {
    if (state.names.has(path)) return state.names.get(path);
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\[(\d+)\]$/.exec(path);
    if (!match) return undefined;
    const base = state.names.get(match[1]);
    const object = state.heap.get(base);
    return object && object.refs ? object.refs[Number(match[2])] : undefined;
  }

  function referenceTrace(id) {
    const program = REFERENCE_PROGRAMS.filter(function (entry) { return entry.id === id; })[0];
    if (!program) throw new Error('unknown reference program ' + id);
    SERIAL = 0;
    const state = makeState();
    const frames = [snapshot(state, 0, 'initial state', 'No names are bound.', program.pairs)];
    program.steps.forEach(function (step, index) {
      const before = state.names.size;
      applyStep(state, step);
      let note;
      if (step.op === 'assign') {
        note = 'Name ' + step.name + ' now points at object #' + state.names.get(step.name) + '.';
        if (before === state.names.size) note += ' Rebinding changes the name, not the old object.';
      } else if (step.op === 'append') {
        note = 'The list object is mutated in place; every name bound to it sees the change.';
      } else if (step.op === 'appendIndex') {
        note = 'A nested list reached through ' + step.name + ' is mutated in place.';
      } else if (step.op === 'setitem') {
        note = 'The object bound to ' + step.name + ' is mutated at index ' + step.index + '.';
      }
      frames.push(snapshot(state, index + 1, step.text, note, program.pairs));
    });
    return {id: program.id, title: program.title, frames: frames};
  }

  /* =====================================================================
   * 2. Scope resolution
   * ===================================================================== */

  const BUILTINS = [
    {name: 'len', value: '<built-in function len>', kind: 'builtin'},
    {name: 'print', value: '<built-in function print>', kind: 'builtin'},
    {name: 'range', value: '<class range>', kind: 'builtin'}
  ];

  const SCOPE_SNIPPETS = [
    {
      id: 'closure',
      title: 'Closure reads the enclosing scope',
      code: ['x = "module"', '', 'def outer():', '    x = "enclosing"', '    def inner():', '        return x', '    return inner'],
      lookupOrder: ['inner', 'outer', 'module', 'builtins'],
      scopes: [
        {id: 'builtins', label: 'builtins', kind: 'builtin', bindings: BUILTINS},
        {id: 'module', label: 'module', kind: 'global', bindings: [{name: 'x', value: '"module"', kind: 'global'}]},
        {id: 'outer', label: 'outer()', kind: 'enclosing', bindings: [{name: 'x', value: '"enclosing"', kind: 'local'}]},
        {id: 'inner', label: 'inner()', kind: 'local', bindings: []}
      ],
      names: ['x', 'len', 'inner']
    },
    {
      id: 'local',
      title: 'Local binding shadows the module',
      code: ['x = "module"', '', 'def f():', '    x = "local"', '    return x'],
      lookupOrder: ['f', 'module', 'builtins'],
      scopes: [
        {id: 'builtins', label: 'builtins', kind: 'builtin', bindings: BUILTINS},
        {id: 'module', label: 'module', kind: 'global', bindings: [{name: 'x', value: '"module"', kind: 'global'}]},
        {id: 'f', label: 'f()', kind: 'local', bindings: [{name: 'x', value: '"local"', kind: 'local'}]}
      ],
      names: ['x', 'len']
    },
    {
      id: 'global',
      title: 'A global declaration skips the local scope',
      code: ['x = "module"', '', 'def f():', '    global x', '    x = "changed"'],
      lookupOrder: ['f', 'module', 'builtins'],
      scopes: [
        {id: 'builtins', label: 'builtins', kind: 'builtin', bindings: BUILTINS},
        {id: 'module', label: 'module', kind: 'global', bindings: [{name: 'x', value: '"module"', kind: 'global'}]},
        {id: 'f', label: 'f()  (global x)', kind: 'local', bindings: []}
      ],
      names: ['x', 'len']
    },
    {
      id: 'comprehension',
      title: 'A comprehension has its own scope',
      code: ['xs = [1, 2, 3]', 'squares = [x * x for x in xs]', 'after = x  # NameError'],
      lookupOrder: ['comprehension', 'module', 'builtins'],
      scopes: [
        {id: 'builtins', label: 'builtins', kind: 'builtin', bindings: BUILTINS},
        {id: 'module', label: 'module', kind: 'global', bindings: [{name: 'xs', value: '[1, 2, 3]', kind: 'global'}]},
        {id: 'comprehension', label: 'comprehension', kind: 'local', bindings: [{name: 'x', value: '1, then 2, then 3', kind: 'local'}]}
      ],
      names: ['x', 'xs', 'len']
    },
    {
      id: 'late-binding',
      title: 'The loop variable is one shared cell',
      code: ['funcs = []', 'for i in range(3):', '    funcs.append(lambda: i)', 'value = funcs[0]()  # 2, not 0'],
      lookupOrder: ['lambda', 'module', 'builtins'],
      scopes: [
        {id: 'builtins', label: 'builtins', kind: 'builtin', bindings: BUILTINS},
        {id: 'module', label: 'module', kind: 'global', bindings: [{name: 'funcs', value: 'three closures', kind: 'global'}]},
        {id: 'lambda', label: 'lambda body', kind: 'closure', bindings: [{name: 'i', value: '2 (shared cell)', kind: 'cell', cell: true}]}
      ],
      names: ['i', 'funcs', 'len']
    },
    {
      id: 'default-binding',
      title: 'A default argument binds a value at definition time',
      code: ['funcs = []', 'for i in range(3):', '    funcs.append(lambda i=i: i)', 'value = funcs[0]()  # 0'],
      lookupOrder: ['lambda', 'module', 'builtins'],
      scopes: [
        {id: 'builtins', label: 'builtins', kind: 'builtin', bindings: BUILTINS},
        {id: 'module', label: 'module', kind: 'global', bindings: [{name: 'funcs', value: 'three closures', kind: 'global'}]},
        {id: 'lambda', label: 'lambda body', kind: 'closure', bindings: [{name: 'i', value: 'own default: 0, 1 or 2', kind: 'default'}]}
      ],
      names: ['i', 'funcs', 'len']
    }
  ];

  function scopeModel(id) {
    const model = SCOPE_SNIPPETS.filter(function (entry) { return entry.id === id; })[0];
    if (!model) throw new Error('unknown scope snippet ' + id);
    return JSON.parse(JSON.stringify(model));
  }

  function lookupFrames(id, name) {
    const model = scopeModel(id);
    const byId = new Map();
    model.scopes.forEach(function (scope) { byId.set(scope.id, scope); });
    const frames = [];
    let resolved = false;
    model.lookupOrder.forEach(function (scopeId) {
      if (resolved) return;
      const scope = byId.get(scopeId);
      const binding = scope.bindings.filter(function (entry) { return entry.name === name; })[0];
      frames.push({
        scopeId: scopeId,
        label: scope.label,
        kind: scope.kind,
        present: Boolean(binding),
        binding: binding || null,
        resolved: Boolean(binding),
        message: binding
          ? 'Found ' + name + ' in ' + scope.label + ' (' + binding.kind + '): ' + binding.value + '.'
          : 'Not found in ' + scope.label + '; continue outwards.'
      });
      if (binding) resolved = true;
    });
    if (!resolved) {
      frames.push({
        scopeId: null,
        label: 'no scope',
        kind: 'error',
        present: false,
        binding: null,
        resolved: false,
        message: 'Name ' + name + ' is not bound in any scope; evaluating it raises NameError.'
      });
    }
    return {model: model, frames: frames};
  }

  /* =====================================================================
   * 3. Call stack
   * ===================================================================== */

  function callTrace(kind, n) {
    if (kind !== 'sum' && kind !== 'factorial') throw new Error('unknown recursion kind ' + kind);
    if (!Number.isInteger(n) || n < 0) throw new Error('n must be a non-negative integer');
    const frames = [];
    const stack = [];
    let calls = 0;
    let maxDepth = 0;

    function snapshot(event, message, extra) {
      const copy = stack.map(function (frame) {
        return {label: frame.label, args: frame.args, locals: Object.assign({}, frame.locals), returns: frame.returns};
      });
      frames.push(Object.assign({
        event: event,
        message: message,
        stack: copy,
        depth: copy.length,
        calls: calls,
        maxDepth: maxDepth
      }, extra || {}));
      if (copy.length > maxDepth) maxDepth = copy.length;
    }

    function rec(k) {
      calls += 1;
      const frame = {label: (kind === 'sum' ? 'sum_to' : 'factorial') + '(' + k + ')', args: {n: k}, locals: {n: k}, returns: undefined};
      stack.push(frame);
      if (stack.length > maxDepth) maxDepth = stack.length;
      snapshot('enter', 'Call ' + frame.label + ' pushes a frame; depth ' + stack.length + '.');
      let value;
      if (kind === 'sum') {
        if (k === 0) {
          value = 0;
          frame.returns = value;
          frame.locals.result = value;
          snapshot('base', 'n = 0: the base case returns 0 without another call.', {returned: value});
        } else {
          const below = rec(k - 1);
          value = k + below;
          frame.returns = value;
          frame.locals.result = value;
          snapshot('combine', 'sum_to(' + k + ') resumes after sum_to(' + (k - 1) + ') = ' + below + '; returns ' + k + ' + ' + below + ' = ' + value + '.', {returned: value});
        }
      } else if (k <= 1) {
        value = 1;
        frame.returns = value;
        frame.locals.result = value;
        snapshot('base', 'n = ' + k + ': the base case returns 1 without another call.', {returned: value});
      } else {
        const below = rec(k - 1);
        value = k * below;
        frame.returns = value;
        frame.locals.result = value;
        snapshot('combine', 'factorial(' + k + ') resumes after factorial(' + (k - 1) + ') = ' + below + '; returns ' + k + ' × ' + below + ' = ' + value + '.', {returned: value});
      }
      stack.pop();
      snapshot('return', 'Return ' + value + ' from ' + frame.label + '; the frame is popped, depth ' + stack.length + '.', {returned: value});
      return value;
    }

    const result = rec(n);
    return {kind: kind, n: n, frames: frames, result: result, calls: calls, maxDepth: maxDepth};
  }

  /* =====================================================================
   * 4. Collection costs (element-move model)
   * ===================================================================== */

  function appendModel(n) {
    const timeline = [];
    let capacity = 0;
    let size = 0;
    let copies = 0;
    let maxSingle = 0;
    for (let k = 1; k <= n; k += 1) {
      let copied = 0;
      if (size === capacity) {
        capacity = capacity === 0 ? 1 : capacity * 2;
        copied = size;
        copies += copied;
        timeline.push({append: k, capacity: capacity, size: size, copied: copied});
      }
      size += 1;
      maxSingle = Math.max(maxSingle, 1 + copied);
    }
    return {capacity: capacity, size: size, copies: copies, reallocations: timeline.length, timeline: timeline, maxSingle: maxSingle};
  }

  function collectionCost(kind, workload, n) {
    if (!Number.isInteger(n) || n < 0) throw new Error('n must be a non-negative integer');
    if (kind !== 'list' && kind !== 'deque') throw new Error('unknown collection ' + kind);
    if (workload !== 'append' && workload !== 'queue' && workload !== 'insert-front') throw new Error('unknown workload ' + workload);
    if (kind === 'deque') {
      const writes = workload === 'append' ? n : 2 * n;
      return {writes: writes, copies: 0, moves: writes, reallocations: 0, maxSingle: 1};
    }
    const append = appendModel(n);
    if (workload === 'append') {
      return {writes: n + append.copies, copies: append.copies, moves: n + append.copies, reallocations: append.reallocations, maxSingle: append.maxSingle, timeline: append.timeline};
    }
    if (workload === 'queue') {
      const shifts = n * (n - 1) / 2;
      const moves = n + append.copies + shifts;
      return {writes: n + shifts, copies: append.copies, moves: moves, reallocations: append.reallocations, maxSingle: Math.max(append.maxSingle, n), timeline: append.timeline};
    }
    const front = n * (n - 1) / 2;
    return {writes: n + front, copies: append.copies, moves: n + append.copies + front, reallocations: append.reallocations, maxSingle: Math.max(append.maxSingle, n), timeline: append.timeline};
  }

  function collectionSeries(kind, workload, nMax) {
    const limit = Math.max(1, Math.min(4096, Math.floor(nMax)));
    const points = [];
    let n = 1;
    while (n <= limit) {
      points.push({n: n, y: collectionCost(kind, workload, n).moves});
      n *= 2;
    }
    if (points[points.length - 1].n !== limit) points.push({n: limit, y: collectionCost(kind, workload, limit).moves});
    return points;
  }

  function resizeTimeline(n) {
    return appendModel(n).timeline;
  }

  /* =====================================================================
   * 5. Iteration frames
   * ===================================================================== */

  function iteratorFrames(values) {
    const items = values.slice();
    const frames = [{
      call: 0, state: 'fresh', index: 0, remaining: items.length,
      value: null, done: false, exception: null,
      message: 'it = iter(' + JSON.stringify(items) + ') creates an iterator positioned before the first element.'
    }];
    for (let i = 0; i < items.length; i += 1) {
      frames.push({
        call: i + 1, state: 'running', index: i + 1, remaining: items.length - i - 1,
        value: items[i], done: false, exception: null,
        message: 'next(it) returns ' + JSON.stringify(items[i]) + ' and advances the state; ' + (items.length - i - 1) + ' element(s) remain.'
      });
    }
    frames.push({
      call: items.length + 1, state: 'exhausted', index: items.length, remaining: 0,
      value: null, done: true, exception: 'StopIteration',
      message: 'The iterator is exhausted; every later next(it) raises StopIteration.'
    });
    return {values: items, frames: frames};
  }

  function generatorFrames(n) {
    if (!Number.isInteger(n) || n < 0 || n > 12) throw new Error('n must be an integer in 0..12');
    const frames = [{
      phase: 'created', line: 1, locals: {}, yielded: null, done: false,
      message: 'Calling running_sum(' + n + ') creates the generator; the body has not started.'
    }];
    let total = 0;
    for (let i = 1; i <= n; i += 1) {
      total += i;
      frames.push({
        phase: 'running', line: 4, locals: {i: i, total: total}, yielded: null, done: false,
        message: 'Resume: the frame runs to the yield with i = ' + i + ', total = ' + total + '.'
      });
      frames.push({
        phase: 'suspended', line: 5, locals: {i: i, total: total}, yielded: total, done: false,
        message: 'yield ' + total + ' suspends the frame; i = ' + i + ' and total = ' + total + ' survive.'
      });
    }
    frames.push({
      phase: 'done', line: 6, locals: n === 0 ? {total: 0} : {i: n, total: total}, yielded: null, done: true,
      message: 'The loop ends; the generator returns and raises StopIteration.'
    });
    return {n: n, frames: frames, values: frames.filter(function (f) { return f.phase === 'suspended'; }).map(function (f) { return f.yielded; })};
  }

  /* =====================================================================
   * 6. Protocol dispatch
   * ===================================================================== */

  const PROTOCOL_CLASSES = [
    {
      id: 'sized', label: 'Sized: __len__ only',
      methods: {__len__: 8}
    },
    {
      id: 'sequence', label: 'Sequence: __getitem__ and __len__',
      methods: {__getitem__: 'item', __len__: 3}
    },
    {
      id: 'iterable', label: 'Iterable: __iter__, __len__',
      methods: {__iter__: 'iterator', __len__: 3}
    },
    {
      id: 'container', label: 'Container: __contains__, __len__',
      methods: {__contains__: true, __len__: 3}
    },
    {
      id: 'value', label: 'Value: __eq__ only',
      methods: {__eq__: true}
    },
    {
      id: 'hashable', label: 'Hashable value: __eq__ and __hash__',
      methods: {__eq__: true, __hash__: 42}
    },
    {
      id: 'truthy', label: 'Truthy: __bool__ False, __len__ 3',
      methods: {__bool__: false, __len__: 3}
    },
    {
      id: 'empty', label: 'Empty: __len__ 0',
      methods: {__len__: 0}
    },
    {
      id: 'ordered', label: 'Ordered: __lt__ and __eq__',
      methods: {__lt__: true, __eq__: true}
    },
    {
      id: 'reflected', label: 'Reflected order: __gt__ and __eq__',
      methods: {__gt__: true, __eq__: true}
    },
    {
      id: 'plain', label: 'Plain: no special methods',
      methods: {}
    }
  ];

  const PROTOCOL_EXPRESSIONS = [
    {id: 'len', label: 'len(x)'},
    {id: 'getitem', label: 'x[0]'},
    {id: 'setitem', label: 'x[0] = 1'},
    {id: 'contains', label: '0 in x'},
    {id: 'for', label: 'for v in x'},
    {id: 'eq', label: 'x == y'},
    {id: 'lt', label: 'x < y'},
    {id: 'hash', label: 'hash(x)'},
    {id: 'bool', label: 'bool(x)'},
    {id: 'repr', label: 'repr(x)'}
  ];

  function dispatchTrace(classId, exprId) {
    const cls = PROTOCOL_CLASSES.filter(function (entry) { return entry.id === classId; })[0];
    const expression = PROTOCOL_EXPRESSIONS.filter(function (entry) { return entry.id === exprId; })[0];
    if (!cls || !expression) throw new Error('unknown protocol case');
    const has = function (method) { return Object.prototype.hasOwnProperty.call(cls.methods, method); };
    const steps = [];
    function step(check, found, note) { steps.push({check: check, found: found, note: note}); }
    let method = null;
    let fallback = null;
    let result = '';
    let error = false;
    let text = '';

    if (exprId === 'len') {
      if (has('__len__')) { method = '__len__'; step('type(x).__len__', true, 'Found __len__; len(x) calls it and requires a non-negative int.'); result = String(cls.methods.__len__); }
      else { error = true; step('type(x).__len__', false, 'No __len__ and no fallback: len(x) raises TypeError.'); result = 'TypeError'; }
    } else if (exprId === 'getitem') {
      if (has('__getitem__')) { method = '__getitem__'; step('type(x).__getitem__', true, 'Found __getitem__; x[0] calls it with index 0.'); result = 'element 0'; }
      else { error = true; step('type(x).__getitem__', false, 'No __getitem__: subscription raises TypeError.'); result = 'TypeError'; }
    } else if (exprId === 'setitem') {
      if (has('__setitem__')) { method = '__setitem__'; step('type(x).__setitem__', true, 'Found __setitem__; assignment calls it with (0, 1).'); result = 'stored'; }
      else { error = true; step('type(x).__setitem__', false, 'No __setitem__: item assignment raises TypeError.'); result = 'TypeError'; }
    } else if (exprId === 'contains') {
      if (has('__contains__')) { method = '__contains__'; step('type(x).__contains__', true, 'Found __contains__; membership calls it first.'); result = String(Boolean(cls.methods.__contains__)); }
      else if (has('__iter__')) { method = '__iter__'; fallback = '__contains__'; step('type(x).__contains__', false, 'No __contains__; membership falls back to iteration.'); step('type(x).__iter__', true, 'Found __iter__; each item is compared with ==.'); result = 'scanned by iteration'; }
      else if (has('__getitem__')) { method = '__getitem__'; fallback = '__contains__'; step('type(x).__contains__', false, 'No __contains__; membership falls back to iteration.'); step('type(x).__iter__', false, 'No __iter__; Python uses the sequence protocol.'); step('type(x).__getitem__', true, 'Found __getitem__; items 0, 1, ... are fetched until IndexError.'); result = 'scanned by __getitem__'; }
      else { error = true; step('type(x).__contains__', false, 'No __contains__, __iter__ or __getitem__: membership raises TypeError.'); result = 'TypeError'; }
    } else if (exprId === 'for') {
      if (has('__iter__')) { method = '__iter__'; step('type(x).__iter__', true, 'Found __iter__; for calls iter(x) and then next() until StopIteration.'); result = 'iterates'; }
      else if (has('__getitem__')) { method = '__getitem__'; fallback = '__iter__'; step('type(x).__iter__', false, 'No __iter__; for uses the sequence protocol.'); step('type(x).__getitem__', true, 'Found __getitem__; indices 0, 1, ... are read until IndexError.'); result = 'iterates by index'; }
      else { error = true; step('type(x).__iter__', false, 'No __iter__ or __getitem__: for raises TypeError.'); result = 'TypeError'; }
    } else if (exprId === 'eq') {
      if (has('__eq__')) { method = '__eq__'; step('type(x).__eq__', true, 'Found __eq__; x == y calls it. Returning NotImplemented would try y.__eq__(x).'); result = 'value equality'; }
      else { method = 'object.__eq__'; step('type(x).__eq__', false, 'No __eq__; object.__eq__ compares identity.'); result = 'identity comparison'; }
    } else if (exprId === 'lt') {
      if (has('__lt__')) { method = '__lt__'; step('type(x).__lt__', true, 'Found __lt__; x < y calls it.'); result = 'ordering'; }
      else if (has('__gt__')) { method = '__gt__'; fallback = '__lt__'; step('type(x).__lt__', false, 'No __lt__; the reflected method y.__gt__(x) is tried.'); step('type(y).__gt__', true, 'Found __gt__ on the other operand.'); result = 'reflected ordering'; }
      else { error = true; step('type(x).__lt__', false, 'No __lt__ or reflected __gt__: comparison raises TypeError.'); result = 'TypeError'; }
    } else if (exprId === 'hash') {
      if (has('__hash__')) { method = '__hash__'; step('type(x).__hash__', true, 'Found __hash__; hash(x) calls it.'); result = String(cls.methods.__hash__); }
      else if (has('__eq__')) { method = null; step('type(x).__hash__', false, 'No __hash__.'); step('type(x).__eq__', true, 'The class defines __eq__, so Python sets __hash__ = None: the instance is unhashable.'); result = 'TypeError: unhashable'; error = true; }
      else { method = 'object.__hash__'; step('type(x).__hash__', false, 'No __hash__ and no __eq__; object.__hash__ uses identity.'); result = 'identity hash'; }
    } else if (exprId === 'bool') {
      if (has('__bool__')) { method = '__bool__'; step('type(x).__bool__', true, 'Found __bool__; bool(x) calls it first and requires a bool.'); result = String(Boolean(cls.methods.__bool__)); }
      else if (has('__len__')) { method = '__len__'; fallback = '__bool__'; step('type(x).__bool__', false, 'No __bool__; bool(x) falls back to len(x).'); step('type(x).__len__', true, 'Found __len__; zero means False, anything else True.'); result = String(cls.methods.__len__ !== 0); }
      else { method = null; step('type(x).__bool__', false, 'No __bool__ or __len__; every instance is truthy.'); result = 'True'; }
    } else if (exprId === 'repr') {
      if (has('__repr__')) { method = '__repr__'; step('type(x).__repr__', true, 'Found __repr__; repr(x) calls it.'); result = 'custom repr'; }
      else { method = 'object.__repr__'; step('type(x).__repr__', false, 'No __repr__; object.__repr__ gives the address-based default.'); result = 'default repr'; }
    }

    if (exprId === 'eq') text = cls.label + ' under x == y: ' + result + '.';
    else if (exprId === 'lt') text = cls.label + ' under x < y: ' + result + '.';
    else if (exprId === 'hash') text = cls.label + ' under hash(x): ' + result + '.';
    else if (exprId === 'bool') text = cls.label + ' under bool(x): ' + result + '.';
    else if (exprId === 'repr') text = cls.label + ' under repr(x): ' + result + '.';
    else text = cls.label + ' under ' + expression.label + ': ' + result + '.';

    return {
      className: cls.label,
      classId: classId,
      expression: expression.label,
      exprId: exprId,
      steps: steps,
      method: method,
      fallback: fallback,
      result: result,
      error: error,
      text: text
    };
  }

  /* =====================================================================
   * 7. Log-log fitting and scaling series
   * ===================================================================== */

  function logLogFit(points) {
    const usable = points.filter(function (p) { return p.x > 0 && p.y > 0 && Number.isFinite(p.x) && Number.isFinite(p.y); });
    if (usable.length < 2) throw new Error('at least two positive points are required');
    const xs = usable.map(function (p) { return Math.log(p.x); });
    const ys = usable.map(function (p) { return Math.log(p.y); });
    const n = xs.length;
    const mx = xs.reduce(function (s, v) { return s + v; }, 0) / n;
    const my = ys.reduce(function (s, v) { return s + v; }, 0) / n;
    let num = 0;
    let den = 0;
    let syy = 0;
    for (let i = 0; i < n; i += 1) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) * (xs[i] - mx);
      syy += (ys[i] - my) * (ys[i] - my);
    }
    if (!(den > 0)) throw new Error('x values must not all coincide');
    const slope = num / den;
    const intercept = my - slope * mx;
    const r2 = syy > 0 ? (num * num) / (den * syy) : 1;
    return {slope: slope, intercept: intercept, r2: r2};
  }

  const SCALING_IMPLEMENTATIONS = [
    {id: 'linear', label: 'one comparison per element', count: function (n) { return n; }},
    {id: 'quadratic', label: 'all unordered pairs', count: function (n) { return n * (n - 1) / 2; }},
    {id: 'binary', label: 'binary search comparisons', count: function (n) { return Math.ceil(Math.log2(n + 1)); }},
    {id: 'constant', label: 'one hash probe', count: function () { return 1; }}
  ];

  function scalingSeries(id, ns) {
    const impl = SCALING_IMPLEMENTATIONS.filter(function (entry) { return entry.id === id; })[0];
    if (!impl) throw new Error('unknown scaling implementation ' + id);
    return ns.map(function (n) { return {x: n, y: impl.count(n)}; });
  }

  const foundations = {
    REFERENCE_PROGRAMS: REFERENCE_PROGRAMS,
    referenceTrace: referenceTrace,
    SCOPE_SNIPPETS: SCOPE_SNIPPETS,
    scopeModel: scopeModel,
    lookupFrames: lookupFrames,
    callTrace: callTrace,
    collectionCost: collectionCost,
    collectionSeries: collectionSeries,
    resizeTimeline: resizeTimeline,
    iteratorFrames: iteratorFrames,
    generatorFrames: generatorFrames,
    PROTOCOL_CLASSES: PROTOCOL_CLASSES,
    PROTOCOL_EXPRESSIONS: PROTOCOL_EXPRESSIONS,
    dispatchTrace: dispatchTrace,
    SCALING_IMPLEMENTATIONS: SCALING_IMPLEMENTATIONS,
    scalingSeries: scalingSeries,
    logLogFit: logLogFit
  };

  Lab.dsa.foundations = foundations;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
