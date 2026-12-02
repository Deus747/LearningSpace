/*!
 * Lesson logic — Python P04: lists, tuples, sets and dictionaries.
 *
 * Pure logic (Node-safe, no DOM):
 *   CONTAINERS -> {list|tuple|set|dict: {label, literal, guarantee}}
 *   runTrace(kind) -> Frame[]
 *       Executes one scripted trace per container and returns immutable
 *       snapshots. Frame = {index, code, note, cost, result, error,
 *       state, roles}.
 *       state = {kind, items, entries, vars}
 *         list/tuple/set: items is the current contents. For a set the array
 *         is sorted for display only: Python does not guarantee set order.
 *         dict: entries is an array of [key, value] pairs in insertion order.
 *       roles maps an index (or "row,col" for a dict) to a role name.
 *       result is Python source text, or null when the statement returns None.
 *       error is {type, message} when the statement raises.
 *   displayItems(state) -> any[]        set contents sorted for display.
 *   formatValue(value) -> string        Python-like source text.
 *   containerLength(state) -> number
 *
 * DOM (requires core.js, array-viz.js and a document):
 *   Mounts #collections-lab once.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const CONTAINERS = {
    list: {
      label: 'list',
      literal: '[10, 20, 30]',
      guarantee: 'ordered, indexed, duplicates allowed, mutable'
    },
    tuple: {
      label: 'tuple',
      literal: '(3, 5)',
      guarantee: 'ordered, indexed, fixed length, hashable when its items are'
    },
    set: {
      label: 'set',
      literal: '{3, 1, 2, 3}',
      guarantee: 'distinct hashable items, membership-first, iteration order unspecified'
    },
    dict: {
      label: 'dict',
      literal: '{"apple": 3, "pear": 5}',
      guarantee: 'unique hashable keys, key to value lookup, insertion order preserved'
    }
  };

  function clone(value) {
    return Lab.deepClone ? Lab.deepClone(value) : JSON.parse(JSON.stringify(value));
  }

  /** Render a value the way it would appear in Python source. */
  function formatValue(value) {
    if (value === null || value === undefined) return 'None';
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    if (typeof value === 'string') {
      return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    }
    if (Array.isArray(value)) {
      return '[' + value.map(formatValue).join(', ') + ']';
    }
    if (value && typeof value === 'object' && Array.isArray(value.tuple)) {
      return '(' + value.tuple.map(formatValue).join(', ') +
        (value.tuple.length === 1 ? ',' : '') + ')';
    }
    if (value && typeof value === 'object' && Array.isArray(value.set)) {
      return '{' + value.set.map(formatValue).join(', ') + '}';
    }
    return String(value);
  }

  function emptyState(kind) {
    return {kind: kind, items: [], entries: [], vars: {}};
  }

  function containerLength(state) {
    return state.kind === 'dict' ? state.entries.length : state.items.length;
  }

  /** Set contents are sorted for display only; this is not Python's order. */
  function displayItems(state) {
    if (state.kind === 'set') {
      return state.items.slice().sort((left, right) => left - right);
    }
    return state.items.slice();
  }

  function setIndexOf(state, value) {
    return state.items.indexOf(value);
  }

  function normalizeSet(values) {
    const unique = [];
    for (const value of values) {
      if (unique.indexOf(value) === -1) unique.push(value);
    }
    return unique.sort((left, right) => left - right);
  }

  const TRACES = {
    list: {
      steps: [
        {
          code: 'nums = [10, 20, 30]',
          op: 'listCreate',
          values: [10, 20, 30],
          cost: 'O(n) to build the literal, n = 3',
          note: 'A list literal allocates an array of three references. Indexing is positional and duplicates are allowed.'
        },
        {
          code: 'nums.append(40)',
          op: 'listAppend',
          value: 40,
          cost: 'O(1) amortised',
          note: 'append writes at the end. A full array is occasionally reallocated and copied, but the cost averaged over many appends is O(1).'
        },
        {
          code: 'nums.insert(0, 5)',
          op: 'listInsert',
          index: 0,
          value: 5,
          cost: 'O(n): four references shift right',
          note: 'Inserting at the front shifts every existing element one slot right, so the cost grows with the length.'
        },
        {
          code: 'nums[2]',
          op: 'listIndex',
          index: 2,
          cost: 'O(1)',
          note: 'The element address is base + index × slot size, so reading one position does not scan the list.'
        },
        {
          code: '20 in nums',
          op: 'listContains',
          value: 20,
          cost: 'O(n) worst case',
          note: 'Membership scans from index 0 until it finds 20 at index 2. A value that is absent scans every element.'
        },
        {
          code: 'nums.pop()',
          op: 'listPop',
          cost: 'O(1) from the end',
          note: 'pop() removes and returns the last element. pop(0) would remove the first and shift the rest, costing O(n).'
        },
        {
          code: 'nums[1:3]',
          op: 'listSlice',
          start: 1,
          stop: 3,
          cost: 'O(k) for k = 2 copied references',
          note: 'A slice builds a new list of references to the same element objects. The original list is unchanged.'
        }
      ]
    },
    tuple: {
      steps: [
        {
          code: 'point = (3, 5)',
          op: 'tupleCreate',
          values: [3, 5],
          cost: 'O(n) to build, n = 2',
          note: 'A tuple stores a fixed sequence of references. Its length and slots cannot change after construction.'
        },
        {
          code: 'point[0]',
          op: 'tupleIndex',
          index: 0,
          cost: 'O(1)',
          note: 'Tuple indexing uses the same positional addressing as a list. Immutability does not make reads slower.'
        },
        {
          code: 'x, y = point',
          op: 'tupleUnpack',
          names: ['x', 'y'],
          cost: 'O(n): one read per target',
          note: 'Unpacking binds each target name to the corresponding item. The tuple itself is unchanged.'
        },
        {
          code: 'point + (7,)',
          op: 'tupleConcat',
          values: [7],
          cost: 'O(n): a new tuple of n + m references',
          note: 'Concatenation creates a new tuple. It cannot extend point in place, because tuple slots are fixed.'
        },
        {
          code: 'point[0] = 9',
          op: 'tupleAssign',
          index: 0,
          value: 9,
          cost: 'O(1) attempt; raises TypeError',
          note: 'Item assignment is not supported. The tuple and its contents are unchanged; the statement raises TypeError.'
        },
        {
          code: 'hash(point)',
          op: 'tupleHash',
          cost: 'O(n) over the items',
          note: 'A tuple is hashable when every item is hashable. That is why a tuple of numbers can be a dictionary key but a tuple containing a list cannot.'
        }
      ]
    },
    set: {
      steps: [
        {
          code: 's = {3, 1, 2, 3}',
          op: 'setCreate',
          values: [3, 1, 2, 3],
          cost: 'O(n) expected to insert the literal items',
          note: 'The duplicate 3 collapses: a set stores each equal value once. The diagram sorts the items; Python does not promise an iteration order.'
        },
        {
          code: 's.add(4)',
          op: 'setAdd',
          value: 4,
          cost: 'O(1) expected',
          note: 'add hashes 4, probes the table and inserts it. Under adversarial collisions the worst case is O(n).'
        },
        {
          code: 's.add(2)',
          op: 'setAdd',
          value: 2,
          cost: 'O(1) expected',
          note: '2 is already present, so the set is unchanged. A set never stores a second equal value.'
        },
        {
          code: '2 in s',
          op: 'setContains',
          value: 2,
          cost: 'O(1) expected',
          note: 'Membership hashes the value and probes one bucket chain. This is the operation a set exists for.'
        },
        {
          code: 's.discard(9)',
          op: 'setDiscard',
          value: 9,
          cost: 'O(1) expected',
          note: 'discard removes 9 if present and does nothing otherwise. It never raises for a missing value.'
        },
        {
          code: 's.remove(9)',
          op: 'setRemove',
          value: 9,
          cost: 'O(1) expected; raises KeyError',
          note: 'remove requires the value to be present. 9 is absent, so the statement raises KeyError and the set is unchanged.'
        },
        {
          code: 's | {5}',
          op: 'setUnion',
          values: [5],
          cost: 'O(len(s) + 1) expected',
          note: 'Union builds a new set containing every element of both operands. The left operand s is unchanged.'
        }
      ]
    },
    dict: {
      steps: [
        {
          code: 'stock = {"apple": 3, "pear": 5}',
          op: 'dictCreate',
          entries: [['apple', 3], ['pear', 5]],
          cost: 'O(n) expected to insert the literal items',
          note: 'Each key is hashed to a slot. Insertion order is recorded separately and is part of the observable behaviour.'
        },
        {
          code: 'stock["apple"] = 4',
          op: 'dictSet',
          key: 'apple',
          value: 4,
          cost: 'O(1) expected',
          note: 'The key already exists, so its value is replaced. apple keeps its original position: an overwrite is not a new insertion.'
        },
        {
          code: 'stock["fig"] = 2',
          op: 'dictSet',
          key: 'fig',
          value: 2,
          cost: 'O(1) expected',
          note: 'fig is new, so it is appended to the insertion order after pear.'
        },
        {
          code: 'stock.get("kiwi", 0)',
          op: 'dictGet',
          key: 'kiwi',
          fallback: 0,
          cost: 'O(1) expected',
          note: 'get returns the fallback for a missing key. It does not insert kiwi, so the dictionary length stays 3.'
        },
        {
          code: '"pear" in stock',
          op: 'dictContains',
          key: 'pear',
          cost: 'O(1) expected',
          note: 'Membership tests keys, not values. pear is a key; 5 is not.'
        },
        {
          code: 'stock.pop("pear")',
          op: 'dictPop',
          key: 'pear',
          cost: 'O(1) expected',
          note: 'pop removes the pair and returns its value. Re-adding pear later would put it at the end of the insertion order.'
        },
        {
          code: 'list(stock)',
          op: 'dictKeys',
          cost: 'O(n) to copy n keys',
          note: 'Iterating a dict yields its keys in insertion order. Dict equality, by contrast, ignores insertion order.'
        }
      ]
    }
  };

  function collectRoles(indices, role) {
    const roles = {};
    for (const index of indices) roles[index] = role;
    return roles;
  }

  function findEntryIndex(state, key) {
    for (let index = 0; index < state.entries.length; index += 1) {
      if (state.entries[index][0] === key) return index;
    }
    return -1;
  }

  function applyStep(state, step) {
    const out = {result: null, error: null, roles: {}};

    switch (step.op) {
      case 'listCreate':
        state.items = step.values.slice();
        out.roles = collectRoles(state.items.map((_, index) => index), 'success');
        break;

      case 'listAppend':
        state.items.push(step.value);
        out.roles[state.items.length - 1] = 'success';
        break;

      case 'listInsert':
        state.items.splice(step.index, 0, step.value);
        out.roles[step.index] = 'success';
        break;

      case 'listIndex':
        out.result = String(state.items[step.index]);
        out.roles[step.index] = 'active';
        break;

      case 'listContains': {
        const index = state.items.indexOf(step.value);
        out.result = index === -1 ? 'False' : 'True';
        if (index !== -1) out.roles[index] = 'candidate';
        break;
      }

      case 'listPop': {
        const value = state.items.pop();
        out.result = String(value);
        break;
      }

      case 'listSlice':
        out.result = formatValue(state.items.slice(step.start, step.stop));
        break;

      case 'tupleCreate':
        state.items = step.values.slice();
        out.roles = collectRoles(state.items.map((_, index) => index), 'success');
        break;

      case 'tupleIndex':
        out.result = String(state.items[step.index]);
        out.roles[step.index] = 'active';
        break;

      case 'tupleUnpack':
        state.vars = {};
        step.names.forEach((name, index) => {
          state.vars[name] = state.items[index];
          out.roles[index] = 'success';
        });
        break;

      case 'tupleConcat':
        out.result = formatValue({tuple: state.items.concat(step.values)});
        break;

      case 'tupleAssign':
        out.error = {
          type: 'TypeError',
          message: "'tuple' object does not support item assignment"
        };
        out.roles[step.index] = 'error';
        break;

      case 'tupleHash':
        out.result = 'hashable';
        out.roles = collectRoles(state.items.map((_, index) => index), 'success');
        break;

      case 'setCreate':
        state.items = normalizeSet(step.values);
        out.roles = collectRoles(state.items.map((_, index) => index), 'success');
        break;

      case 'setAdd': {
        const before = state.items.length;
        state.items = normalizeSet(state.items.concat([step.value]));
        if (state.items.length === before) {
          out.roles[setIndexOf(state, step.value)] = 'candidate';
        } else {
          out.roles[setIndexOf(state, step.value)] = 'success';
        }
        break;
      }

      case 'setContains': {
        const index = setIndexOf(state, step.value);
        out.result = index === -1 ? 'False' : 'True';
        if (index !== -1) out.roles[index] = 'candidate';
        break;
      }

      case 'setDiscard': {
        const index = setIndexOf(state, step.value);
        if (index !== -1) state.items.splice(index, 1);
        break;
      }

      case 'setRemove': {
        const index = setIndexOf(state, step.value);
        if (index === -1) {
          out.error = {
            type: 'KeyError',
            message: String(step.value)
          };
        } else {
          state.items.splice(index, 1);
        }
        break;
      }

      case 'setUnion':
        out.result = formatValue({set: normalizeSet(state.items.concat(step.values))});
        break;

      case 'dictCreate':
        state.entries = step.entries.map(pair => pair.slice());
        out.roles = collectRoles(state.entries.map((_, index) => index + ',1'), 'success');
        break;

      case 'dictSet': {
        const index = findEntryIndex(state, step.key);
        if (index === -1) {
          state.entries.push([step.key, step.value]);
          out.roles[(state.entries.length - 1) + ',1'] = 'success';
        } else {
          state.entries[index][1] = step.value;
          out.roles[index + ',1'] = 'candidate';
        }
        break;
      }

      case 'dictGet': {
        const index = findEntryIndex(state, step.key);
        out.result = String(index === -1 ? step.fallback : state.entries[index][1]);
        break;
      }

      case 'dictContains': {
        const index = findEntryIndex(state, step.key);
        out.result = index === -1 ? 'False' : 'True';
        if (index !== -1) out.roles[index + ',0'] = 'candidate';
        break;
      }

      case 'dictPop': {
        const index = findEntryIndex(state, step.key);
        if (index === -1) {
          out.error = {type: 'KeyError', message: step.key};
        } else {
          out.result = String(state.entries[index][1]);
          state.entries.splice(index, 1);
        }
        break;
      }

      case 'dictKeys':
        out.result = formatValue(state.entries.map(pair => pair[0]));
        out.roles = collectRoles(state.entries.map((_, index) => index + ',0'), 'success');
        break;

      default:
        throw new Error('Unknown collection-trace operation: ' + step.op);
    }

    return out;
  }

  /** Execute the scripted trace for one container and return one frame per statement. */
  function runTrace(kind) {
    if (!Object.prototype.hasOwnProperty.call(TRACES, kind)) {
      throw new TypeError('runTrace expects list, tuple, set or dict');
    }
    const trace = TRACES[kind];
    const state = emptyState(kind);
    const frames = [{
      index: 0,
      code: '(before the first statement)',
      note: 'The name is not bound yet. The container does not exist until the first statement runs.',
      cost: '—',
      result: null,
      error: null,
      state: clone(state),
      roles: {}
    }];

    trace.steps.forEach((step, index) => {
      const change = applyStep(state, step);
      frames.push({
        index: index + 1,
        code: step.code,
        note: step.note,
        cost: step.cost,
        result: change.result,
        error: change.error,
        state: clone(state),
        roles: change.roles
      });
    });

    return frames;
  }

  Lab.lessons.collections = {
    CONTAINERS: CONTAINERS,
    TRACES: TRACES,
    runTrace: runTrace,
    displayItems: displayItems,
    containerLength: containerLength,
    formatValue: formatValue
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function dictCells(state) {
    return state.entries.map(pair => [formatValue(pair[0]), String(pair[1])]);
  }

  function mount(host) {
    const select = host.querySelector('#collections-kind');
    const figureHost = host.querySelector('#collections-figure');
    const explainHost = host.querySelector('#collections-explain');
    const readoutHost = host.querySelector('#collections-readouts');
    const stepsHost = host.querySelector('#collections-steps');
    const legendHost = host.querySelector('#collections-legend');
    if (!select || !figureHost || !explainHost || !readoutHost || !stepsHost || !legendHost) {
      return;
    }

    let frames = runTrace(select.value);
    let view = null;

    figureHost.append(Lab.el('figure', {class: 'lab-card'},
      Lab.el('figcaption', {class: 'lab-card-title', text: 'Container contents after this step'}),
      Lab.el('div', {class: 'lab-card-body', id: 'collections-viz'}),
      Lab.el('p', {class: 'lab-card-caption', id: 'collections-caption'})
    ));
    const vizHost = host.querySelector('#collections-viz');
    const captionEl = host.querySelector('#collections-caption');

    const lenReadout = Lab.readout({label: 'len(container)', value: '0', tone: 'default'});
    const resultReadout = Lab.readout({label: 'statement result', value: '—', tone: 'default'});
    readoutHost.append(lenReadout.root, resultReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'element being read', glyph: '●'},
      {role: 'candidate', label: 'compared or overwritten', glyph: '◐'},
      {role: 'success', label: 'inserted or found', glyph: '✓'},
      {role: 'error', label: 'statement raises', glyph: '✗'}
    ]));

    function draw(frame) {
      if (view) {
        view.destroy();
        view = null;
      }
      Lab.clear(vizHost);

      const state = frame.state;
      const kind = state.kind;
      if (kind === 'dict') {
        view = new Lab.MatrixView(vizHost, {cellWidth: 64, cellHeight: 38, gap: 6});
        view.update({
          cells: dictCells(state),
          roles: frame.roles,
          colLabels: ['key', 'value'],
          caption: 'Rows are in insertion order, top to bottom.'
        });
      } else {
        view = new Lab.ArrayView(vizHost, {showIndices: true, wrap: true, maxPerRow: 12});
        view.update({
          values: displayItems(state),
          roles: frame.roles,
          caption: kind === 'set'
            ? 'Set items are sorted for the diagram only; Python does not promise this order.'
            : 'Indices run left to right; a list can hold duplicates.'
        });
      }

      captionEl.textContent = kind + ' · ' + containerLength(state) +
        (kind === 'dict' ? ' pairs' : ' items');

      lenReadout.set(String(containerLength(state)));
      if (frame.error) {
        resultReadout.set(frame.error.type + ': ' + frame.error.message, 'error');
      } else if (frame.result === null) {
        resultReadout.set('—', 'default');
      } else {
        resultReadout.set(frame.result, 'success');
      }

      Lab.clear(explainHost);
      const body = Lab.el('div', {},
        Lab.el('p', {}, Lab.el('code', {text: frame.code})),
        Lab.el('p', {}, Lab.el('strong', {text: 'Result: '}),
          frame.error
            ? frame.error.type + ': ' + frame.error.message
            : (frame.result === null ? '—' : frame.result)),
        Lab.el('p', {}, Lab.el('strong', {text: 'Cost: '}), frame.cost),
        Lab.el('p', {text: frame.note})
      );
      explainHost.append(Lab.card({
        title: 'What this statement does',
        body: body,
        className: frame.error ? 'role-error' : 'role-default'
      }));
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => frames,
      render: draw,
      explain: frame => frame.code + ' — ' + frame.note,
      autoplayMs: 1600
    });

    select.addEventListener('change', () => {
      frames = runTrace(select.value);
      stepper.setFrames(frames);
    });

  }

  Lab.mount('collections-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
