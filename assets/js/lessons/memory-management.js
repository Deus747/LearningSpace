/*!
 * Lesson logic — Python P10: memory management, copying and garbage collection.
 *
 * Pure logic (Node-safe, no DOM):
 *   SCENARIOS -> {key: {label, steps}}
 *       Each step is {op, code, ...}; ops: create, alias, container,
 *       appendRef, shallowCopy, mutateAppend, weakref, del, gc.
 *   runGraph(key) -> {key, label, frames}
 *       Frame = {index, code, note, names, weakRefs, objects,
 *                aliveCount, refTotal, freedNow, created, mutated, reachable}
 *       objects[i] = {id, type, values, slots, refs, weak, freed, freedBy, unreachable}
 *       refs counts strong references only: one per bound name plus one per
 *       slot of a live object. Weak references are listed separately and never
 *       counted. `unreachable` marks a live object with no path from a name
 *       (a cycle waiting for the collector).
 *   computeRefs(objects, names) -> {id: count}  exposed for tests and teaching.
 *
 * DOM (requires core.js and a document):
 *   Mounts #p10-lab once: name/weak-reference rows, object cards with their
 *   reference counts, readouts and a Lab.Stepper over the frames.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const SCENARIOS = {
    alias: {
      label: 'Two names, then delete both',
      steps: [
        {op: 'create', name: 'x', type: 'list', values: [1, 2], code: 'x = [1, 2]'},
        {op: 'alias', name: 'y', from: 'x', code: 'y = x'},
        {op: 'del', name: 'x', code: 'del x'},
        {op: 'del', name: 'y', code: 'del y'}
      ]
    },
    container: {
      label: 'A list holds two references',
      steps: [
        {op: 'create', name: 'x', type: 'list', values: [1, 2], code: 'x = [1, 2]'},
        {op: 'container', name: 'box', slots: ['x', 'x'], code: 'box = [x, x]'},
        {op: 'del', name: 'x', code: 'del x'},
        {op: 'del', name: 'box', code: 'del box'}
      ]
    },
    cycle: {
      label: 'A reference cycle freed only by the collector',
      steps: [
        {op: 'create', name: 'a', type: 'list', values: [], code: 'a = []'},
        {op: 'appendRef', target: 'a', from: 'a', code: 'a.append(a)'},
        {op: 'del', name: 'a', code: 'del a'},
        {op: 'gc', code: 'gc.collect()'}
      ]
    },
    weakref: {
      label: 'A weak reference observes but does not keep alive',
      steps: [
        {op: 'create', name: 'node', type: 'Node', values: [], code: 'node = Node()'},
        {op: 'weakref', name: 'ref', from: 'node', code: 'ref = weakref.ref(node)'},
        {op: 'del', name: 'node', code: 'del node'}
      ]
    },
    shallow: {
      label: 'A shallow copy shares the inner list',
      steps: [
        {op: 'create', name: 'inner', type: 'list', values: [1, 2], code: 'inner = [1, 2]'},
        {op: 'container', name: 'a', slots: ['inner'], code: 'a = [inner]'},
        {op: 'shallowCopy', name: 'b', from: 'a', code: 'b = a[:]'},
        {op: 'mutateAppend', target: 'inner', value: 3, code: 'inner.append(3)'},
        {op: 'del', name: 'a', code: 'del a'}
      ]
    }
  };

  function formatValue(value) {
    if (typeof value === 'string') return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    if (value === null || value === undefined) return 'None';
    return String(value);
  }

  function computeRefs(objects, names) {
    const refs = {};
    for (const object of objects) refs[object.id] = 0;
    for (const name of Object.keys(names)) {
      const id = names[name];
      if (Object.prototype.hasOwnProperty.call(refs, id)) refs[id] += 1;
    }
    for (const object of objects) {
      if (object.freed) continue;
      for (const target of object.slots) {
        if (Object.prototype.hasOwnProperty.call(refs, target)) refs[target] += 1;
      }
    }
    return refs;
  }

  /** Objects reachable from a name by following strong references. */
  function reachableIds(objects, names) {
    const byId = new Map(objects.map(object => [object.id, object]));
    const seen = new Set();
    const stack = Object.keys(names).map(name => names[name]);
    while (stack.length > 0) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      const object = byId.get(id);
      if (!object || object.freed) continue;
      seen.add(id);
      for (const target of object.slots) stack.push(target);
    }
    return seen;
  }

  /** Deallocate every live object whose strong reference count is zero; repeat for cascades. */
  function settle(state) {
    const freed = [];
    let changed = true;
    while (changed) {
      changed = false;
      const refs = computeRefs(state.objects, state.names);
      for (const object of state.objects) {
        if (!object.freed && refs[object.id] === 0) {
          object.freed = true;
          object.freedBy = 'refcount';
          object.slots = [];
          freed.push(object.id);
          changed = true;
        }
      }
    }
    return freed;
  }

  function snapshot(state, index, code, note, change) {
    const refs = computeRefs(state.objects, state.names);
    const weakCounts = {};
    for (const ref of state.weakRefs) {
      weakCounts[ref.target] = (weakCounts[ref.target] || 0) + 1;
    }
    const reachable = reachableIds(state.objects, state.names);
    const byId = new Map(state.objects.map(object => [object.id, object]));

    const names = {};
    for (const name of Object.keys(state.names).sort()) names[name] = state.names[name];

    const objects = state.objects.map(object => ({
      id: object.id,
      type: object.type,
      values: object.values.slice(),
      slots: object.slots.slice(),
      refs: object.freed ? 0 : (refs[object.id] || 0),
      weak: weakCounts[object.id] || 0,
      freed: object.freed,
      freedBy: object.freedBy,
      unreachable: !object.freed && !reachable.has(object.id)
    }));

    return {
      index: index,
      code: code,
      note: note,
      names: names,
      weakRefs: state.weakRefs.map(ref => ({
        name: ref.name,
        target: ref.target,
        alive: !byId.get(ref.target).freed
      })),
      objects: objects,
      aliveCount: objects.filter(object => !object.freed).length,
      refTotal: objects.reduce((sum, object) => sum + object.refs, 0),
      freedNow: change.freed.slice(),
      created: change.created.slice(),
      mutated: change.mutated.slice(),
      reachable: Array.from(reachable).sort((left, right) => left - right)
    };
  }

  function applyStep(state, step) {
    const change = {note: '', freed: [], created: [], mutated: [], touched: []};

    function create(type, values) {
      const object = {
        id: state.nextId,
        type: type,
        values: (values || []).slice(),
        slots: [],
        freed: false,
        freedBy: null
      };
      state.nextId += 1;
      state.objects.push(object);
      change.created.push(object.id);
      return object;
    }

    function namedId(name) {
      if (!Object.prototype.hasOwnProperty.call(state.names, name)) {
        throw new Error('runGraph: ' + JSON.stringify(step.code) + ' uses unbound name ' + name);
      }
      return state.names[name];
    }

    function objectById(id) {
      return state.objects.find(object => object.id === id);
    }

    switch (step.op) {
      case 'create': {
        const object = create(step.type || 'list', step.values);
        state.names[step.name] = object.id;
        change.note = step.code + ' creates #' + object.id + ' and binds ' + step.name +
          ' to it. Its reference count is 1.';
        break;
      }

      case 'alias': {
        const id = namedId(step.from);
        state.names[step.name] = id;
        change.note = step.name + ' = ' + step.from + ' adds a second name for #' + id +
          '. No object is created: the count rises by one, and both names see every mutation.';
        break;
      }

      case 'container': {
        const object = create('list', []);
        object.slots = step.slots.map(name => namedId(name));
        state.names[step.name] = object.id;
        change.note = step.name + ' = [' + step.slots.join(', ') + '] creates #' + object.id +
          ' and stores one strong reference per slot. The referenced objects each gain one reference.';
        break;
      }

      case 'appendRef': {
        const target = objectById(namedId(step.target));
        const sourceId = namedId(step.from);
        target.slots.push(sourceId);
        change.mutated.push(target.id);
        change.note = step.code + ' stores a reference to #' + sourceId + ' inside #' + target.id + '.' +
          (target.id === sourceId
            ? ' The list now refers to itself, so its own slot adds 1 to its reference count.'
            : ' That object gains one reference.');
        break;
      }

      case 'shallowCopy': {
        const source = objectById(namedId(step.from));
        const copy = create(source.type, source.values);
        copy.slots = source.slots.slice();
        state.names[step.name] = copy.id;
        change.note = step.name + ' = ' + step.from + '[:] creates a new outer list #' + copy.id +
          ' and copies the slot references. The inner objects gain one reference each; no inner object is copied.';
        break;
      }

      case 'mutateAppend': {
        const target = objectById(namedId(step.target));
        target.values.push(step.value);
        change.mutated.push(target.id);
        change.note = step.target + '.append(' + formatValue(step.value) + ') mutates #' + target.id +
          ' in place to [' + target.values.map(formatValue).join(', ') + ']. Every name and every slot that reaches this list sees the change; no reference count changes.';
        break;
      }

      case 'weakref': {
        const targetId = namedId(step.from);
        state.weakRefs.push({name: step.name, target: targetId});
        change.note = step.name + ' = weakref.ref(' + step.from + ') stores a weak reference to #' +
          targetId + '. It can observe the object but adds nothing to its reference count, so it cannot keep it alive.';
        break;
      }

      case 'del': {
        const id = namedId(step.name);
        delete state.names[step.name];
        change.touched.push(id);
        change.note = 'del ' + step.name + ' removes that name and one strong reference to #' + id + '.';
        break;
      }

      case 'gc': {
        const reachable = reachableIds(state.objects, state.names);
        const unreachable = state.objects.filter(object => !object.freed && !reachable.has(object.id));
        for (const object of unreachable) {
          object.freed = true;
          object.freedBy = 'gc';
          object.slots = [];
        }
        change.freed = unreachable.map(object => object.id);
        change.note = 'gc.collect() walks the tracked containers reachable from the names. ' +
          (unreachable.length > 0
            ? 'The ' + unreachable.length + ' unreachable object(s) are garbage, so it frees ' +
              unreachable.map(object => '#' + object.id).join(', ') + '.'
            : 'Every tracked container is reachable, so nothing is freed.');
        break;
      }

      default:
        throw new Error('runGraph: unknown operation ' + JSON.stringify(step.op));
    }

    return change;
  }

  function runGraph(key) {
    const scenario = SCENARIOS[key];
    if (!scenario) throw new TypeError('runGraph: unknown scenario ' + JSON.stringify(key));

    const state = {names: {}, weakRefs: [], objects: [], nextId: 1};
    const frames = [snapshot(state, 0, '(before any statement)',
      'No names and no objects: nothing has a reference count yet.',
      {note: '', freed: [], created: [], mutated: [], touched: []})];

    for (const step of scenario.steps) {
      const change = applyStep(state, step);
      const settled = settle(state);
      const freedNow = change.freed.concat(settled);
      let note = change.note;

      if (freedNow.length > 0 && step.op !== 'gc') {
        note += ' Refcount reached zero for ' + freedNow.map(id => '#' + id).join(' and ') +
          ', so CPython deallocates ' + (freedNow.length === 1 ? 'it' : 'them') +
          ' immediately and releases the slots ' + (freedNow.length === 1 ? 'it holds' : 'they hold') + '.';
      } else if (step.op === 'del') {
        const target = change.touched[0];
        const refs = computeRefs(state.objects, state.names);
        if (refs[target] > 0) {
          note += ' #' + target + ' still has ' + refs[target] + ' strong reference' +
            (refs[target] === 1 ? '' : 's') + ', so it stays alive.';
        }
      }

      frames.push(snapshot(state, frames.length, step.code, note, {
        note: note,
        freed: freedNow,
        created: change.created,
        mutated: change.mutated,
        touched: change.touched
      }));
    }

    return {key: key, label: scenario.label, frames: frames};
  }

  Lab.lessons.memoryManagement = {
    SCENARIOS: SCENARIOS,
    computeRefs: computeRefs,
    reachableIds: reachableIds,
    runGraph: runGraph,
    formatValue: formatValue
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function formatValues(values) {
    return '[' + values.map(formatValue).join(', ') + ']';
  }

  function renderNames(column, frame) {
    const names = Object.keys(frame.names);
    for (const name of names) {
      column.append(Lab.el('div', {class: 'binding-name'},
        Lab.el('code', {class: 'binding-name-label', text: name}),
        Lab.el('span', {class: 'binding-arrow', 'aria-hidden': 'true', text: '→'}),
        Lab.el('span', {class: 'binding-ref', text: '#' + frame.names[name]}),
        Lab.el('span', {class: 'binding-tag', text: 'strong'})
      ));
    }
    for (const ref of frame.weakRefs) {
      column.append(Lab.el('div', {class: 'binding-name role-extra'},
        Lab.el('code', {class: 'binding-name-label', text: ref.name}),
        Lab.el('span', {class: 'binding-arrow', 'aria-hidden': 'true', text: '⇢'}),
        Lab.el('span', {class: 'binding-ref', text: '#' + ref.target}),
        Lab.el('span', {class: 'binding-tag', text: ref.alive ? 'weak' : 'weak, dead'})
      ));
    }
    if (names.length === 0 && frame.weakRefs.length === 0) {
      column.append(Lab.el('p', {class: 'binding-empty', text: 'No names are bound.'}));
    }
  }

  function objectTag(frame, object) {
    if (object.freed) return {role: 'inactive', tag: 'freed'};
    if (object.unreachable) return {role: 'error', tag: 'unreachable cycle'};
    if (frame.created.indexOf(object.id) !== -1) return {role: 'success', tag: 'new'};
    if (frame.mutated.indexOf(object.id) !== -1) return {role: 'candidate', tag: 'mutated'};
    return {role: 'default', tag: ''};
  }

  function renderObjects(column, frame) {
    for (const object of frame.objects) {
      const style = objectTag(frame, object);
      const valueLine = object.values.length > 0
        ? formatValues(object.values)
        : (object.type === 'Node' ? 'Node instance' : '[]');
      const slotsLine = object.slots.length > 0
        ? 'slots → ' + object.slots.map(id => '#' + id).join(', ')
        : 'no slots';
      column.append(Lab.el('div', {class: 'binding-object role-' + style.role},
        Lab.el('div', {class: 'binding-object-head'},
          Lab.el('code', {class: 'binding-objid', text: '#' + object.id}),
          Lab.el('span', {class: 'binding-type', text: object.type}),
          Lab.el('span', {class: 'binding-mutability', text: 'refs ' + object.refs}),
          object.weak > 0
            ? Lab.el('span', {class: 'binding-mutability', text: 'weak ' + object.weak})
            : null,
          style.tag ? Lab.el('span', {class: 'binding-tag', text: style.tag}) : null
        ),
        Lab.el('div', {class: 'binding-value', text: valueLine}),
        Lab.el('div', {class: 'binding-bound', text: slotsLine})
      ));
    }
    if (frame.objects.length === 0) {
      column.append(Lab.el('p', {class: 'binding-empty', text: 'No objects exist.'}));
    }
  }

  function renderGraph(host, frame) {
    Lab.clear(host);
    const namesColumn = Lab.el('div', {class: 'binding-column'},
      Lab.el('h4', {class: 'binding-heading', text: 'Names'})
    );
    renderNames(namesColumn, frame);
    const objectsColumn = Lab.el('div', {class: 'binding-column'},
      Lab.el('h4', {class: 'binding-heading', text: 'Objects'})
    );
    renderObjects(objectsColumn, frame);
    host.append(Lab.el('div', {class: 'binding-diagram'}, namesColumn, objectsColumn));
  }

  function renderReadouts(host, frame) {
    Lab.clear(host);
    const freed = frame.freedNow.length > 0
      ? frame.freedNow.map(id => '#' + id).join(', ')
      : 'none';
    host.append(
      Lab.readout({label: 'objects alive', value: frame.aliveCount, tone: 'default'}).root,
      Lab.readout({label: 'strong references', value: frame.refTotal, tone: 'default'}).root,
      Lab.readout({
        label: 'freed by this step',
        value: freed,
        tone: frame.freedNow.length > 0 ? 'candidate' : 'default'
      }).root,
      Lab.readout({
        label: 'weak references',
        value: frame.weakRefs.length,
        tone: frame.weakRefs.length > 0 ? 'extra' : 'default'
      }).root
    );
  }

  function mount(host) {
    const select = host.querySelector('#p10-scenario');
    const viewHost = host.querySelector('#p10-view');
    const readoutHost = host.querySelector('#p10-readouts');
    const stepsHost = host.querySelector('#p10-steps');
    const legendHost = host.querySelector('#p10-legend');
    if (!select || !viewHost || !readoutHost || !stepsHost || !legendHost) return;

    let graph = runGraph(select.value);

    function render(frame) {
      renderGraph(viewHost, frame);
      renderReadouts(readoutHost, frame);
    }

    legendHost.append(Lab.legend([
      {role: 'success', label: 'new object', glyph: '+'},
      {role: 'candidate', label: 'mutated in place', glyph: '~'},
      {role: 'error', label: 'unreachable cycle, not yet collected', glyph: '!'},
      {role: 'inactive', label: 'freed object', glyph: '∅'},
      {role: 'extra', label: 'weak reference', glyph: '⇢'}
    ]));

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => graph.frames,
      render: render,
      explain: frame => frame.code === '(before any statement)'
        ? frame.note
        : frame.code + ' — ' + frame.note,
      autoplayMs: 1400
    });

    select.addEventListener('change', () => {
      graph = runGraph(select.value);
      stepper.setFrames(graph.frames);
    });
  }

  Lab.mount('p10-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
