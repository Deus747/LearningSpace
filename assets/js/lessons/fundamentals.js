/*!
 * Lesson logic — Python L01: names, objects, mutability and copying.
 *
 * Pure logic (Node-safe, no DOM):
 *   SCENARIOS -> {key: {label, steps}}
 *       Reference-machine programs for the binding lab.
 *   runSteps(steps) -> Frame[]
 *       Frame = {index, code, note, state, changedNames, createdIds, mutatedIds}
 *       state = {env: {name: objectId}, objects: [{id, type, value, mutable}]}
 *       Assignment binds a name to an object, never copies it.
 *   aliasGroups(state) -> [{id, names}]  names grouped by shared object identity.
 *   copyOutcome(mode) -> snapshot for the copy lab.
 *       mode: 'alias' | 'shallow' | 'deep'; returns {a, b, outerShared,
 *       sharedRowIds, aLength, aFirst}. Rows carry their object id so the lab
 *       can show which inner lists are shared.
 *   formatValue(value, type?) -> Python-like source text.
 *
 * DOM (requires core.js and a document):
 *   Mounts #py-bindings-lab and #py-copy-lab once.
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

  /** Render a value the way it would appear in Python source. */
  function formatValue(value, type) {
    if (type === 'bool') return value ? 'True' : 'False';
    if (value === null || value === undefined) return 'None';
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    if (typeof value === 'string') {
      return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    }
    if (Array.isArray(value)) {
      return '[' + value.map(item => formatValue(item)).join(', ') + ']';
    }
    return String(value);
  }

  function isMutableType(type) {
    return type === 'list' || type === 'dict' || type === 'set' || type === 'bytearray';
  }

  function findObject(state, id) {
    for (const object of state.objects) {
      if (object.id === id) return object;
    }
    return null;
  }

  function cloneState(state) {
    return {
      env: Object.assign({}, state.env),
      objects: state.objects.map(object => ({
        id: object.id,
        type: object.type,
        value: clone(object.value),
        mutable: object.mutable
      }))
    };
  }

  const SCENARIOS = {
    alias: {
      label: 'Aliasing and rebinding',
      steps: [
        {code: 'a = [1, 2]', op: 'bind', name: 'a', type: 'list', value: [1, 2]},
        {code: 'b = a', op: 'alias', name: 'b', from: 'a'},
        {code: 'b.append(3)', op: 'append', target: 'b', value: 3},
        {code: 'c = a[:]', op: 'sliceCopy', name: 'c', from: 'a'},
        {code: 'c.append(4)', op: 'append', target: 'c', value: 4},
        {code: 'a = [9]', op: 'bind', name: 'a', type: 'list', value: [9]}
      ]
    },
    augment: {
      label: 'In-place += versus a new list',
      steps: [
        {code: 'a = [1, 2]', op: 'bind', name: 'a', type: 'list', value: [1, 2]},
        {code: 'b = a', op: 'alias', name: 'b', from: 'a'},
        {code: 'b += [3]', op: 'extend', target: 'b', values: [3]},
        {code: 'c = a + [4]', op: 'concat', name: 'c', from: 'a', values: [4]}
      ]
    },
    ints: {
      label: 'Immutable ints: += rebinds',
      steps: [
        {code: 'x = 10', op: 'bind', name: 'x', type: 'int', value: 10},
        {code: 'y = x', op: 'alias', name: 'y', from: 'x'},
        {code: 'x += 1', op: 'augmentInt', target: 'x', delta: 1}
      ]
    }
  };

  function applyStep(state, step, counter) {
    const result = {
      note: '',
      changedNames: [],
      createdIds: [],
      mutatedIds: []
    };

    function bind(name, type, value, note) {
      const id = counter.value;
      counter.value += 1;
      state.objects.push({id: id, type: type, value: clone(value), mutable: isMutableType(type)});
      state.env[name] = id;
      result.changedNames.push(name);
      result.createdIds.push(id);
      result.note = note(id);
      return id;
    }

    function boundId(name) {
      if (!(name in state.env)) {
        throw new Error('Step ' + JSON.stringify(step.code) + ' uses unbound name ' + name);
      }
      return state.env[name];
    }

    function mutableObject(name) {
      const id = boundId(name);
      const object = findObject(state, id);
      if (!object || object.type !== 'list') {
        throw new Error('Step ' + JSON.stringify(step.code) + ' needs a list bound to ' + name);
      }
      return object;
    }

    switch (step.op) {
      case 'bind':
        bind(step.name, step.type || 'object', step.value, id =>
          step.name + ' = ' + formatValue(step.value, step.type) + ' binds the name ' +
          step.name + ' to a new ' + (step.type || 'object') + ' object #' + id +
          '. No name referred to it before.'
        );
        break;

      case 'alias': {
        const id = boundId(step.from);
        state.env[step.name] = id;
        result.changedNames.push(step.name);
        result.note = step.name + ' = ' + step.from + ' binds ' + step.name + ' to object #' + id +
          '. No new object is created: ' + step.name + ' and ' + step.from + ' are aliases.';
        break;
      }

      case 'append': {
        const object = mutableObject(step.target);
        object.value.push(clone(step.value));
        result.mutatedIds.push(object.id);
        result.note = step.target + '.append(' + formatValue(step.value) + ') mutates list object #' +
          object.id + ' in place. Its value is now ' + formatValue(object.value) +
          ', and every name bound to #' + object.id + ' sees that change.';
        break;
      }

      case 'extend': {
        const object = mutableObject(step.target);
        object.value.push(...clone(step.values));
        result.mutatedIds.push(object.id);
        result.note = step.target + ' += ' + formatValue(step.values) + ' mutates object #' +
          object.id + ' in place, because list.__iadd__ extends and returns the same list. ' +
          'All aliases see ' + formatValue(object.value) + '.';
        break;
      }

      case 'concat': {
        const source = mutableObject(step.from);
        const values = source.value.concat(clone(step.values));
        bind(step.name, 'list', values, id =>
          step.name + ' = ' + step.from + ' + ' + formatValue(step.values) +
          ' calls list.__add__, which creates a new list #' + id + ' = ' + formatValue(values) +
          ' and rebinds ' + step.name + '. Object #' + source.id + ' is unchanged.'
        );
        break;
      }

      case 'sliceCopy': {
        const source = mutableObject(step.from);
        bind(step.name, source.type, source.value.slice(), id =>
          step.name + ' = ' + step.from + '[:] creates a new outer list #' + id +
          '. The slice copies the references, so the element objects are shared with #' +
          source.id + '.'
        );
        break;
      }

      case 'augmentInt': {
        const id = boundId(step.target);
        const object = findObject(state, id);
        if (!object || object.type !== 'int') {
          throw new Error('Step ' + JSON.stringify(step.code) + ' needs an int bound to ' + step.target);
        }
        const value = object.value + Number(step.delta);
        bind(step.target, 'int', value, newId =>
          step.target + ' += ' + step.delta + ' cannot mutate an int. It computes ' +
          object.value + ' + ' + step.delta + ' = ' + value + ' and rebinds ' + step.target +
          ' to the new object #' + newId + '. The old object #' + id + ' still holds ' +
          object.value + '.'
        );
        break;
      }

      default:
        throw new Error('Unknown binding-lab operation: ' + step.op);
    }

    return result;
  }

  /** Execute a reference-machine program and return one immutable frame per step. */
  function runSteps(steps) {
    if (!Array.isArray(steps)) throw new TypeError('runSteps expects an array of steps');
    const state = {env: {}, objects: []};
    const counter = {value: 1};
    const frames = [{
      index: 0,
      code: '(before any statement)',
      note: 'No names are bound and no objects exist yet. Every later line adds a binding, an alias or a mutation.',
      state: cloneState(state),
      changedNames: [],
      createdIds: [],
      mutatedIds: []
    }];
    steps.forEach((step, index) => {
      const change = applyStep(state, step, counter);
      frames.push({
        index: index + 1,
        code: step.code,
        note: change.note,
        state: cloneState(state),
        changedNames: change.changedNames,
        createdIds: change.createdIds,
        mutatedIds: change.mutatedIds
      });
    });
    return frames;
  }

  /** Group bound names by the identity of the object they refer to. */
  function aliasGroups(state) {
    const groups = new Map();
    const names = Object.keys(state.env).sort();
    for (const name of names) {
      const id = state.env[name];
      if (!groups.has(id)) groups.set(id, {id: id, names: []});
      groups.get(id).names.push(name);
    }
    return Array.from(groups.values()).sort((left, right) => left.id - right.id);
  }

  const COPY_MODE_LABELS = {
    alias: 'a',
    shallow: 'a[:]',
    deep: 'copy.deepcopy(a)'
  };

  /**
   * Simulate `a = [[1, 2], [3, 4]]`, copy it into b by the chosen rule, then
   * run `b[0][0] = 99` and `b.append([5, 6])`. Object ids expose sharing:
   * inner rows are #1 and #2, the outer list is #3, later ids are copies.
   */
  function copyOutcome(mode) {
    if (!Object.prototype.hasOwnProperty.call(COPY_MODE_LABELS, mode)) {
      throw new TypeError('copyOutcome expects alias, shallow or deep');
    }
    const store = {
      1: {kind: 'list', values: [1, 2]},
      2: {kind: 'list', values: [3, 4]},
      3: {kind: 'list', ids: [1, 2]}
    };
    let nextId = 4;
    let bOuter = 3;

    if (mode === 'shallow') {
      bOuter = nextId;
      nextId += 1;
      store[bOuter] = {kind: 'list', ids: store[3].ids.slice()};
    } else if (mode === 'deep') {
      const copies = store[3].ids.map(id => {
        const copyId = nextId;
        nextId += 1;
        store[copyId] = {kind: 'list', values: store[id].values.slice()};
        return copyId;
      });
      bOuter = nextId;
      nextId += 1;
      store[bOuter] = {kind: 'list', ids: copies};
    }

    const firstId = store[bOuter].ids[0];
    store[firstId].values[0] = 99;

    const appendedId = nextId;
    nextId += 1;
    store[appendedId] = {kind: 'list', values: [5, 6]};
    store[bOuter].ids.push(appendedId);

    function view(outerId) {
      return {
        outer: outerId,
        rows: store[outerId].ids.map(id => ({id: id, values: store[id].values.slice()}))
      };
    }

    const sharedRowIds = store[3].ids.filter(id => store[bOuter].ids.indexOf(id) !== -1);

    return {
      mode: mode,
      label: COPY_MODE_LABELS[mode],
      a: view(3),
      b: view(bOuter),
      outerShared: bOuter === 3,
      sharedRowIds: sharedRowIds,
      aLength: store[3].ids.length,
      aFirst: store[1].values[0]
    };
  }

  Lab.lessons.fundamentals = {
    SCENARIOS: SCENARIOS,
    COPY_MODE_LABELS: COPY_MODE_LABELS,
    runSteps: runSteps,
    aliasGroups: aliasGroups,
    copyOutcome: copyOutcome,
    formatValue: formatValue
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function objectNames(state, id) {
    return Object.keys(state.env)
      .filter(name => state.env[name] === id)
      .sort();
  }

  function renderBindings(host, frame) {
    Lab.clear(host);
    const state = frame.state;
    const names = Object.keys(state.env).sort();
    const referenced = new Set(names.map(name => state.env[name]));
    const diagram = Lab.el('div', {class: 'binding-diagram'});

    const namesColumn = Lab.el('div', {class: 'binding-column'},
      Lab.el('h4', {class: 'binding-heading', text: 'Names'})
    );
    if (names.length === 0) {
      namesColumn.append(Lab.el('p', {class: 'binding-empty', text: 'No names bound yet.'}));
    }
    for (const name of names) {
      const id = state.env[name];
      const changed = frame.changedNames.indexOf(name) !== -1;
      namesColumn.append(Lab.el('div', {
        class: 'binding-name role-' + (changed ? 'active' : 'default')
      },
      Lab.el('code', {class: 'binding-name-label', text: name}),
      Lab.el('span', {class: 'binding-arrow', 'aria-hidden': 'true', text: '→'}),
      Lab.el('span', {class: 'binding-ref', text: '#' + id}),
      Lab.el('span', {class: 'binding-tag', text: changed ? 'bound' : ''})
      ));
    }

    const objectsColumn = Lab.el('div', {class: 'binding-column'},
      Lab.el('h4', {class: 'binding-heading', text: 'Objects'})
    );
    if (state.objects.length === 0) {
      objectsColumn.append(Lab.el('p', {class: 'binding-empty', text: 'No objects exist yet.'}));
    }
    for (const object of state.objects) {
      const created = frame.createdIds.indexOf(object.id) !== -1;
      const mutated = frame.mutatedIds.indexOf(object.id) !== -1;
      const unreferenced = !referenced.has(object.id);
      let role = 'default';
      let tag = '';
      if (created) {
        role = 'success';
        tag = 'new';
      } else if (mutated) {
        role = 'candidate';
        tag = 'mutated';
      } else if (unreferenced) {
        role = 'inactive';
        tag = 'unreferenced';
      }
      const boundTo = objectNames(state, object.id);
      objectsColumn.append(Lab.el('div', {class: 'binding-object role-' + role},
        Lab.el('div', {class: 'binding-object-head'},
          Lab.el('code', {class: 'binding-objid', text: '#' + object.id}),
          Lab.el('span', {class: 'binding-type', text: object.type}),
          Lab.el('span', {class: 'binding-mutability', text: object.mutable ? 'mutable' : 'immutable'}),
          tag ? Lab.el('span', {class: 'binding-tag', text: tag}) : null
        ),
        Lab.el('div', {class: 'binding-value', text: formatValue(object.value, object.type)}),
        Lab.el('div', {class: 'binding-bound'},
          boundTo.length === 0
            ? 'no name refers to this object'
            : 'bound to ' + boundTo.join(', ')
        )
      ));
    }

    diagram.append(namesColumn, objectsColumn);
    host.append(diagram);

    const shared = aliasGroups(state).filter(group => group.names.length > 1);
    if (shared.length > 0) {
      host.append(Lab.el('p', {class: 'binding-alias'},
        shared.map(group =>
          group.names.join(' and ') + ' are two names for object #' + group.id + '.'
        ).join(' ') + ' Mutating that object through either name is visible through both.'
      ));
    }
  }

  function renderIdentity(host, state) {
    Lab.clear(host);
    const names = Object.keys(state.env).sort();
    if (names.length < 2) {
      host.append(
        Lab.readout({label: 'names bound', value: names.length, tone: 'default'}).root,
        Lab.readout({label: 'objects alive', value: state.objects.length, tone: 'default'}).root
      );
      return;
    }
    const left = names[0];
    const right = names[1];
    const leftId = state.env[left];
    const rightId = state.env[right];
    const leftObject = findObject(state, leftId);
    const rightObject = findObject(state, rightId);
    const same = leftId === rightId;
    const equal = JSON.stringify(leftObject.value) === JSON.stringify(rightObject.value);
    host.append(
      Lab.readout({
        label: left + ' is ' + right,
        value: same ? 'True' : 'False',
        tone: same ? 'success' : 'default'
      }).root,
      Lab.readout({
        label: left + ' == ' + right,
        value: equal ? 'True' : 'False',
        tone: equal ? 'success' : 'default'
      }).root,
      Lab.readout({label: 'objects alive', value: state.objects.length, tone: 'default'}).root
    );
  }

  function mountBindings(host) {
    const preset = host.querySelector('#py-bindings-preset');
    const viewHost = host.querySelector('#py-bindings-view');
    const readoutHost = host.querySelector('#py-bindings-readouts');
    const stepsHost = host.querySelector('#py-bindings-steps');
    const legendHost = host.querySelector('#py-bindings-legend');
    if (!preset || !viewHost || !readoutHost || !stepsHost || !legendHost) return;

    let frames = runSteps(SCENARIOS[preset.value].steps);

    function render(frame) {
      renderBindings(viewHost, frame);
      renderIdentity(readoutHost, frame.state);
    }

    legendHost.append(Lab.legend([
      {role: 'active', label: 'name just (re)bound', glyph: '→'},
      {role: 'candidate', label: 'object mutated in place', glyph: '~'},
      {role: 'success', label: 'new object created', glyph: '+'},
      {role: 'inactive', label: 'no name refers to it', glyph: '∅'}
    ]));

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => frames,
      render: render,
      explain: frame => frame.code + ' — ' + frame.note,
      autoplayMs: 1300
    });

    preset.addEventListener('change', () => {
      const scenario = SCENARIOS[preset.value];
      if (!scenario) return;
      frames = runSteps(scenario.steps);
      stepper.setFrames(frames);
    });
  }

  function copyCard(label, view, outcome, side) {
    const changed = side === 'a'
      ? (outcome.aFirst !== 1 || outcome.aLength !== 2)
      : (outcome.outerShared || outcome.sharedRowIds.length > 0);
    const role = side === 'a'
      ? (changed ? 'error' : 'success')
      : (outcome.outerShared ? 'error' : (outcome.sharedRowIds.length > 0 ? 'candidate' : 'success'));
    const tag = side === 'a'
      ? (changed ? 'changed through b' : 'unchanged')
      : (outcome.outerShared ? 'same outer list as a' : 'new outer list');

    const rows = Lab.el('div', {class: 'copy-rows'});
    for (const row of view.rows) {
      const shared = outcome.sharedRowIds.indexOf(row.id) !== -1;
      rows.append(Lab.el('div', {class: 'copy-row role-' + (shared ? 'candidate' : 'success')},
        Lab.el('span', {class: 'copy-row-id', text: '#' + row.id}),
        Lab.el('span', {class: 'copy-row-values', text: formatValue(row.values)}),
        Lab.el('span', {class: 'copy-tag', text: shared ? 'shared row' : 'independent'})
      ));
    }

    return Lab.el('div', {class: 'copy-object role-' + role},
      Lab.el('div', {class: 'copy-object-head'},
        Lab.el('code', {class: 'copy-name', text: label}),
        Lab.el('span', {class: 'copy-outer-id', text: 'outer #' + view.outer}),
        Lab.el('span', {class: 'copy-tag', text: tag})
      ),
      rows,
      Lab.el('p', {class: 'copy-caption', text: 'After b[0][0] = 99 and b.append([5, 6])'}),
      Lab.el('p', {
        class: 'copy-source',
        text: side === 'a' ? 'a = [[1, 2], [3, 4]]' : 'b = ' + outcome.label
      })
    );
  }

  function mountCopy(host) {
    const modeSelect = host.querySelector('#py-copy-mode');
    const viewHost = host.querySelector('#py-copy-view');
    const readoutHost = host.querySelector('#py-copy-readouts');
    const legendHost = host.querySelector('#py-copy-legend');
    if (!modeSelect || !viewHost || !readoutHost || !legendHost) return;

    legendHost.append(Lab.legend([
      {role: 'success', label: 'isolated from a', glyph: '✓'},
      {role: 'candidate', label: 'inner list shared with a', glyph: '='},
      {role: 'error', label: 'a changed through b', glyph: '✗'}
    ]));

    function render() {
      const outcome = copyOutcome(modeSelect.value);
      Lab.clear(viewHost);
      const compare = Lab.el('div', {class: 'copy-compare'},
        copyCard('a', outcome.a, outcome, 'a'),
        copyCard('b', outcome.b, outcome, 'b')
      );
      viewHost.append(compare);

      Lab.clear(readoutHost);
      const innerShared = outcome.b.rows[0].id === outcome.a.rows[0].id;
      readoutHost.append(
        Lab.readout({
          label: 'a[0][0]',
          value: outcome.aFirst,
          tone: outcome.aFirst === 99 ? 'error' : 'success'
        }).root,
        Lab.readout({
          label: 'len(a)',
          value: outcome.aLength,
          tone: outcome.aLength === 3 ? 'error' : 'success'
        }).root,
        Lab.readout({
          label: 'b[0] is a[0]',
          value: innerShared ? 'True' : 'False',
          tone: innerShared ? 'error' : 'success'
        }).root
      );
    }

    modeSelect.addEventListener('change', render);
    render();
  }

  Lab.mount('py-bindings-lab', mountBindings);
  Lab.mount('py-copy-lab', mountCopy);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
