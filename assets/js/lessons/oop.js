/*!
 * Lesson logic — Python P07: classes, instances, dispatch, MRO, dunders.
 *
 * Pure logic (Node-safe, no DOM):
 *   SCENARIOS -> {dispatch, mro, dunder}
 *       Each scenario has {label, classes, steps}. A class is
 *       {bases: string[], classAttrs: {name: value}, methods: {name: spec}}.
 *       `object` is implicit and must not be declared.
 *   mroOf(classes, name) -> string[]
 *       C3 linearisation, beginning with the class itself and ending with
 *       'object'. Throws on an unknown class, a cycle, a duplicate base or an
 *       inconsistent hierarchy.
 *   resolveAttribute(classes, instances, target, attr) -> resolution
 *       resolution = {expr, path, owner, kind, bound, value, className}
 *       kind: 'instance-attribute' | 'class-attribute' | 'method' | 'function'
 *             | 'missing'. path entries are {site, label, found}; the instance
 *       dictionary is probed first, then each class of the MRO in order.
 *       `instances` is {name: {cls, dict}}.
 *   resolveSpecial(classes, className, hook) -> resolution
 *       Special methods are looked up on the type only; the path starts with
 *       type(instance) and never includes an instance dictionary.
 *   runProgram(key) -> Frame[]
 *       Frame = {index, code, note, instances, created, mutated, lookup,
 *                write, chain, mro, result}
 *       Steps: instantiate | lookup | setattr | call | dunder. Frames are
 *       immutable snapshots; SCENARIOS is never mutated.
 *   formatValue(value) -> Python-like source text.
 *
 * DOM (requires core.js and a document):
 *   Mounts #oop-lab once: scenario select + Lab.Stepper, instance table,
 *   lookup path, MRO card, chain card and readouts.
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

  /** Render a value the way it appears in Python source. */
  function formatValue(value) {
    if (value === null || value === undefined) return 'None';
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') {
      return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    }
    if (Array.isArray(value)) return '[' + value.map(formatValue).join(', ') + ']';
    if (typeof value === 'object') {
      return '{' + Object.keys(value)
        .map(key => formatValue(key) + ': ' + formatValue(value[key]))
        .join(', ') + '}';
    }
    return String(value);
  }

  const SCENARIOS = {
    dispatch: {
      label: 'Method dispatch and instance state',
      classes: {
        Account: {
          bases: [],
          classAttrs: {kind: 'basic'},
          methods: {__init__: {}, deposit: {}}
        }
      },
      steps: [
        {
          op: 'instantiate',
          name: 'a',
          cls: 'Account',
          fields: {owner: 'ada', balance: 0},
          code: 'a = Account("ada")'
        },
        {op: 'lookup', target: 'a', attr: 'kind', code: 'a.kind'},
        {
          op: 'call',
          target: 'a',
          method: 'deposit',
          args: [30],
          effect: {attr: 'balance', add: 30},
          code: 'a.deposit(30)'
        },
        {op: 'setattr', target: 'a', attr: 'kind', value: 'pro', code: 'a.kind = "pro"'},
        {op: 'lookup', target: 'a', attr: 'kind', code: 'a.kind'},
        {op: 'lookup', target: 'Account', attr: 'kind', code: 'Account.kind'}
      ]
    },
    mro: {
      label: 'Diamond inheritance and super()',
      classes: {
        A: {bases: [], classAttrs: {}, methods: {greet: {returns: 'A', callsSuper: false}}},
        B: {bases: ['A'], classAttrs: {}, methods: {greet: {returns: 'B', callsSuper: true}}},
        C: {bases: ['A'], classAttrs: {}, methods: {greet: {returns: 'C', callsSuper: true}}},
        D: {bases: ['B', 'C'], classAttrs: {}, methods: {}}
      },
      steps: [
        {op: 'instantiate', name: 'd', cls: 'D', fields: {}, code: 'd = D()'},
        {op: 'lookup', target: 'd', attr: 'greet', code: 'd.greet'},
        {op: 'call', target: 'd', method: 'greet', chain: true, code: 'd.greet()'}
      ]
    },
    dunder: {
      label: 'Dunder methods are found on the type',
      classes: {
        Point: {
          bases: [],
          classAttrs: {},
          methods: {__eq__: {}, __repr__: {}}
        }
      },
      steps: [
        {
          op: 'instantiate',
          name: 'p',
          cls: 'Point',
          fields: {x: 1, y: 2},
          code: 'p = Point(1, 2)'
        },
        {
          op: 'instantiate',
          name: 'q',
          cls: 'Point',
          fields: {x: 1, y: 2},
          code: 'q = Point(1, 2)'
        },
        {
          op: 'dunder',
          target: 'p',
          other: 'q',
          hook: '__eq__',
          fields: ['x', 'y'],
          code: 'p == q'
        },
        {
          op: 'dunder',
          target: 'p',
          hook: '__repr__',
          template: 'Point(x={x}, y={y})',
          fields: ['x', 'y'],
          code: 'repr(p)'
        }
      ]
    }
  };

  /**
   * C3 linearisation: the class, then a merge of the bases' MROs and the base
   * list. A class is a valid next candidate only when it is not in the tail of
   * any sequence still being merged.
   */
  function mroOf(classes, name) {
    const table = classes || {};

    function build(current, trail) {
      if (current === 'object') return ['object'];
      const cls = table[current];
      if (!cls) throw new Error('Unknown class: ' + current);
      if (trail.indexOf(current) !== -1) {
        throw new Error('Circular inheritance: ' + trail.concat(current).join(' -> '));
      }
      const declared = Array.isArray(cls.bases) ? cls.bases.slice() : [];
      const bases = declared.length > 0 ? declared : ['object'];
      const seen = new Set();
      for (const base of bases) {
        if (seen.has(base)) throw new Error('Duplicate base class ' + base + ' in ' + current);
        seen.add(base);
        if (base !== 'object' && !table[base]) throw new Error('Unknown base class: ' + base);
      }

      const sequences = bases.map(base => build(base, trail.concat(current)).slice());
      sequences.push(bases.slice());

      const result = [current];
      while (sequences.some(sequence => sequence.length > 0)) {
        let candidate = null;
        for (const sequence of sequences) {
          if (sequence.length === 0) continue;
          const head = sequence[0];
          const inTail = sequences.some(other => other.indexOf(head) > 0);
          if (!inTail) {
            candidate = head;
            break;
          }
        }
        if (candidate === null) {
          throw new Error('Cannot create a consistent MRO for ' + current);
        }
        result.push(candidate);
        for (const sequence of sequences) {
          if (sequence[0] === candidate) sequence.shift();
        }
      }
      return result;
    }

    return build(name, []);
  }

  function methodSpec(cls, attr) {
    if (cls && cls.methods && Object.prototype.hasOwnProperty.call(cls.methods, attr)) {
      return cls.methods[attr];
    }
    return null;
  }

  function classAttr(cls, attr) {
    if (cls && cls.classAttrs && Object.prototype.hasOwnProperty.call(cls.classAttrs, attr)) {
      return {present: true, value: cls.classAttrs[attr]};
    }
    return {present: false};
  }

  /** Probe the instance dictionary, then every class of the MRO in order. */
  function resolveAttribute(classes, instances, target, attr) {
    if (!Object.prototype.hasOwnProperty.call(instances, target)) {
      if (!classes[target]) throw new Error('Unknown name: ' + target);
      const mro = mroOf(classes, target);
      const path = [];
      for (const clsName of mro) {
        const found = classAttr(classes[clsName], attr).present;
        const fn = methodSpec(classes[clsName], attr);
        path.push({site: 'class', label: clsName, found: found || !!fn});
        if (found) {
          return {
            expr: target + '.' + attr,
            path: path,
            owner: clsName,
            kind: 'class-attribute',
            bound: false,
            value: classAttr(classes[clsName], attr).value,
            className: target
          };
        }
        if (fn) {
          return {
            expr: target + '.' + attr,
            path: path,
            owner: clsName,
            kind: 'function',
            bound: false,
            value: '<function ' + clsName + '.' + attr + '>',
            className: target
          };
        }
      }
      return {
        expr: target + '.' + attr,
        path: path,
        owner: null,
        kind: 'missing',
        bound: false,
        value: null,
        className: target
      };
    }

    const instance = instances[target];
    const mro = mroOf(classes, instance.cls);
    const path = [];
    const inInstance = Object.prototype.hasOwnProperty.call(instance.dict, attr);
    path.push({site: 'instance', label: target + '.__dict__', found: inInstance});
    if (inInstance) {
      return {
        expr: target + '.' + attr,
        path: path,
        owner: target,
        kind: 'instance-attribute',
        bound: false,
        value: instance.dict[attr],
        className: instance.cls
      };
    }
    for (const clsName of mro) {
      const found = classAttr(classes[clsName], attr).present;
      const fn = methodSpec(classes[clsName], attr);
      path.push({site: 'class', label: clsName, found: found || !!fn});
      if (found) {
        return {
          expr: target + '.' + attr,
          path: path,
          owner: clsName,
          kind: 'class-attribute',
          bound: false,
          value: classAttr(classes[clsName], attr).value,
          className: instance.cls
        };
      }
      if (fn) {
        return {
          expr: target + '.' + attr,
          path: path,
          owner: clsName,
          kind: 'method',
          bound: true,
          value: '<bound method ' + clsName + '.' + attr + ' of ' + target + '>',
          className: instance.cls
        };
      }
    }
    return {
      expr: target + '.' + attr,
      path: path,
      owner: null,
      kind: 'missing',
      bound: false,
      value: null,
      className: instance.cls
    };
  }

  /** Special methods are resolved on the type; the instance dict is skipped. */
  function resolveSpecial(classes, className, hook) {
    const mro = mroOf(classes, className);
    const path = [{site: 'type', label: 'type(instance) → ' + className, found: true}];
    for (const clsName of mro) {
      const fn = methodSpec(classes[clsName], hook);
      path.push({site: 'class', label: clsName, found: !!fn});
      if (fn) {
        return {
          expr: hook,
          path: path,
          owner: clsName,
          kind: 'dunder',
          bound: true,
          value: '<slot wrapper ' + hook + '>',
          className: className
        };
      }
    }
    return {
      expr: hook,
      path: path,
      owner: null,
      kind: 'missing',
      bound: false,
      value: null,
      className: className
    };
  }

  /** Follow super() from the first implementation through the instance's MRO. */
  function superChain(classes, className, method) {
    const mro = mroOf(classes, className);
    const found = [];
    for (const clsName of mro) {
      const spec = methodSpec(classes[clsName], method);
      if (!spec) continue;
      found.push({
        cls: clsName,
        returns: spec.returns === undefined ? '' : String(spec.returns),
        callsSuper: !!spec.callsSuper
      });
      if (!spec.callsSuper) break;
    }
    let result = '';
    for (let i = found.length - 1; i >= 0; i -= 1) result = found[i].returns + result;
    return {chain: found, result: result, mro: mro};
  }

  function emptyFrame(note) {
    return {
      index: 0,
      code: '(before any statement)',
      note: note,
      instances: {},
      created: [],
      mutated: [],
      lookup: null,
      write: null,
      chain: null,
      mro: null,
      result: null
    };
  }

  function copyInstances(instances) {
    return clone(instances);
  }

  function runProgram(key) {
    const scenario = SCENARIOS[key];
    if (!scenario) throw new Error('Unknown scenario: ' + key);
    const classes = scenario.classes;
    const instances = {};
    const frames = [
      emptyFrame(
        'No instance exists yet. A class is a namespace plus a lookup rule; ' +
        'nothing in it runs until you instantiate or call it.'
      )
    ];

    for (const step of scenario.steps) {
      const frame = {
        index: frames.length,
        code: step.code,
        note: '',
        instances: null,
        created: [],
        mutated: [],
        lookup: null,
        write: null,
        chain: null,
        mro: null,
        result: null
      };

      switch (step.op) {
        case 'instantiate': {
          if (!classes[step.cls]) throw new Error('Unknown class: ' + step.cls);
          instances[step.name] = {cls: step.cls, dict: clone(step.fields || {})};
          frame.created = [step.name];
          frame.mro = mroOf(classes, step.cls);
          frame.note =
            step.code + ' creates instance ' + step.name + ' of ' + step.cls +
            '. Its fields live in ' + step.name + '.__dict__ = ' +
            formatValue(instances[step.name].dict) + '; the methods stay on the class. ' +
            '__init__ ran only to write those fields.';
          break;
        }

        case 'lookup': {
          const resolution = resolveAttribute(classes, instances, step.target, step.attr);
          frame.lookup = resolution;
          frame.mro = resolution.className ? mroOf(classes, resolution.className) : null;
          if (resolution.kind === 'instance-attribute') {
            frame.result = formatValue(resolution.value);
            frame.note =
              step.code + ' finds ' + step.attr + ' in ' + step.target + '.__dict__ first. ' +
              'The class is not consulted, so this value shadows any class attribute.';
          } else if (resolution.kind === 'class-attribute') {
            frame.result = formatValue(resolution.value);
            frame.note =
              step.code + ' misses the instance dictionary and reads the class attribute on ' +
              resolution.owner + '. Every instance shares it until one assigns its own.';
          } else if (resolution.kind === 'method') {
            frame.result = resolution.value;
            frame.note =
              step.code + ' misses the instance dictionary and finds the function on ' +
              resolution.owner + '. Functions are descriptors: reading one through ' +
              step.target + ' binds self and returns a bound method.';
          } else if (resolution.kind === 'function') {
            frame.result = resolution.value;
            frame.note =
              step.code + ' finds the function on ' + resolution.owner +
              ', but a class access does not bind self; it is still a plain function.';
          } else {
            frame.result = null;
            frame.note =
              step.code + ' is not in the instance or its MRO. Python raises AttributeError ' +
              'unless the class defines __getattr__.';
          }
          break;
        }

        case 'setattr': {
          const instance = instances[step.target];
          if (!instance) throw new Error('Unknown instance: ' + step.target);
          const before = resolveAttribute(classes, instances, step.target, step.attr);
          const classValue = before.kind === 'class-attribute' ? formatValue(before.value) : null;
          instance.dict[step.attr] = clone(step.value);
          frame.mutated = [step.target];
          frame.mro = mroOf(classes, instance.cls);
          frame.write = {
            target: step.target,
            attr: step.attr,
            value: step.value,
            shadowed: before.kind === 'class-attribute' || before.kind === 'method',
            previousOwner: before.owner,
            previousKind: before.kind
          };
          frame.note = frame.write.shadowed
            ? step.code + ' creates an instance attribute. Lookup for ' + step.target + '.' +
              step.attr + ' now stops in ' + step.target + '.__dict__, so ' +
              step.target + '.' + step.attr + ' is ' + formatValue(step.value) +
              ' while the class attribute remains ' + classValue + '.'
            : step.code + ' stores ' + formatValue(step.value) + ' in ' +
              step.target + '.__dict__[' + formatValue(step.attr) + '].';
          break;
        }

        case 'call': {
          const instance = instances[step.target];
          if (!instance) throw new Error('Unknown instance: ' + step.target);
          const resolution = resolveAttribute(classes, instances, step.target, step.method);
          if (resolution.kind !== 'method' && resolution.kind !== 'function') {
            throw new Error('Cannot call missing method ' + step.method);
          }
          frame.lookup = resolution;
          frame.mro = mroOf(classes, instance.cls);
          if (step.chain) {
            const chain = superChain(classes, instance.cls, step.method);
            frame.chain = chain.chain;
            frame.result = chain.result;
            frame.note =
              step.code + ' first resolves ' + step.method + ' on ' + resolution.owner +
              '. Each implementation calls super(), which resumes at the next class in the ' +
              'instance MRO: ' + chain.mro.join(' → ') + '. The returns concatenate to ' +
              formatValue(chain.result) + '.';
          } else if (step.effect) {
            const attr = step.effect.attr;
            const beforeValue = instance.dict[attr];
            instance.dict[attr] = beforeValue + Number(step.effect.add);
            frame.mutated = [step.target];
            frame.result = formatValue(instance.dict[attr]);
            frame.note =
              step.code + ' resolves ' + step.method + ' on ' + resolution.owner +
              ', binds self=' + step.target + ' and calls the function. The body changes ' +
              step.target + '.__dict__[' + formatValue(attr) + '] from ' +
              formatValue(beforeValue) + ' to ' + formatValue(instance.dict[attr]) +
              ' and returns it.';
          } else {
            frame.note = step.code + ' resolves ' + step.method + ' on ' + resolution.owner + '.';
          }
          break;
        }

        case 'dunder': {
          const instance = instances[step.target];
          if (!instance) throw new Error('Unknown instance: ' + step.target);
          const resolution = resolveSpecial(classes, instance.cls, step.hook);
          frame.lookup = resolution;
          frame.mro = mroOf(classes, instance.cls);
          if (!resolution.owner) {
            frame.note = step.code + ' has no ' + step.hook + ' anywhere in the MRO.';
            break;
          }
          if (step.hook === '__eq__' && step.other) {
            const other = instances[step.other];
            const equal = (step.fields || []).every(field =>
              instance.dict[field] === other.dict[field]
            );
            frame.result = equal ? 'True' : 'False';
            frame.note =
              step.code + ' dispatches to ' + resolution.owner + '.__eq__ found on the type. ' +
              'The hook compares ' + (step.fields || []).join(', ') + ' field by field, so ' +
              'the result is ' + frame.result + '. p.__dict__ is never searched for __eq__.';
          } else if (step.hook === '__repr__') {
            const text = String(step.template || '').replace(/\{([a-zA-Z_][\w]*)\}/g, (match, field) =>
              Object.prototype.hasOwnProperty.call(instance.dict, field)
                ? String(instance.dict[field])
                : match
            );
            frame.result = text;
            frame.note =
              step.code + ' dispatches to ' + resolution.owner + '.__repr__ on the type and ' +
              'formats the instance fields, producing ' + text + '.';
          } else {
            frame.result = null;
            frame.note = step.code + ' dispatches to ' + resolution.owner + '.' + step.hook + ' on the type.';
          }
          break;
        }

        default:
          throw new Error('Unknown OOP-lab operation: ' + step.op);
      }

      frame.instances = copyInstances(instances);
      frames.push(frame);
    }

    return frames;
  }

  Lab.lessons.oop = {
    SCENARIOS: SCENARIOS,
    mroOf: mroOf,
    resolveAttribute: resolveAttribute,
    resolveSpecial: resolveSpecial,
    superChain: superChain,
    runProgram: runProgram,
    formatValue: formatValue
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const KIND_LABELS = {
    'instance-attribute': 'instance attribute',
    'class-attribute': 'class attribute',
    method: 'bound method',
    function: 'function',
    dunder: 'special method (type lookup)',
    missing: 'not found'
  };

  function table(headers, rows, caption) {
    const node = Lab.el('table', {},
      caption ? Lab.el('caption', {text: caption}) : null,
      Lab.el('thead', {}, Lab.el('tr', {}, headers.map(header => Lab.el('th', {text: header})))),
      Lab.el('tbody', {}, rows.map(row =>
        Lab.el('tr', {}, row.map(cell => Lab.el('td', {text: cell})))
      ))
    );
    return Lab.el('div', {class: 'table-scroll'}, node);
  }

  function renderInstances(host, frame) {
    Lab.clear(host);
    const names = Object.keys(frame.instances).sort();
    if (names.length === 0) {
      host.append(Lab.el('p', {text: 'No instances exist yet.'}));
      return;
    }
    for (const name of names) {
      const instance = frame.instances[name];
      const attrs = Object.keys(instance.dict).sort();
      const changed = frame.mutated.indexOf(name) !== -1;
      const created = frame.created.indexOf(name) !== -1;
      const tag = created ? 'new' : changed ? 'changed' : '';
      host.append(Lab.el('p', {class: 'lab-card-title role-' + (created ? 'success' : changed ? 'candidate' : 'default')},
        Lab.el('code', {text: name}),
        ' · ' + instance.cls,
        tag ? Lab.el('span', {text: ' — ' + tag}) : null
      ));
      host.append(attrs.length === 0
        ? Lab.el('p', {text: '__dict__ is empty.'})
        : table(
          ['attribute', 'value'],
          attrs.map(attr => [attr, formatValue(instance.dict[attr])]),
          name + '.__dict__'
        ));
    }
  }

  function renderLookup(host, frame) {
    Lab.clear(host);
    if (!frame.lookup) {
      host.append(Lab.el('p', {text: 'No attribute access yet.'}));
      return;
    }
    const lookup = frame.lookup;
    const list = Lab.el('ol', {});
    for (const entry of lookup.path) {
      const role = entry.found ? 'success' : 'inactive';
      const where = entry.site === 'instance' ? 'instance dict'
        : entry.site === 'type' ? 'type' : 'class';
      list.append(Lab.el('li', {class: 'role-' + role},
        Lab.el('code', {text: entry.label}),
        ' — ' + where + ', ' + (entry.found ? 'found' : 'no entry')
      ));
    }
    host.append(list);
    host.append(Lab.el('p', {class: 'role-active'},
      Lab.el('code', {text: lookup.expr}),
      ' → ',
      Lab.el('strong', {text: lookup.owner === null ? 'not found' : String(lookup.owner)}),
      lookup.owner === null ? '' : ' (' + (KIND_LABELS[lookup.kind] || lookup.kind) + ')',
      lookup.owner === null ? '' : ', value ' + formatValue(lookup.value)
    ));
    if (lookup.kind === 'dunder') {
      host.append(Lab.el('p', {
        text: 'The probe starts at type(instance): special methods are looked up on the class, not the instance dictionary.'
      }));
    }
  }

  function renderMro(host, frame) {
    Lab.clear(host);
    if (!frame.mro || frame.mro.length === 0) {
      host.append(Lab.el('p', {text: 'No class is active yet.'}));
      return;
    }
    const owner = frame.lookup ? frame.lookup.owner : null;
    const list = Lab.el('ol', {});
    for (const clsName of frame.mro) {
      const isOwner = clsName === owner;
      list.append(Lab.el('li', {
        class: 'role-' + (isOwner ? 'success' : 'default'),
        text: clsName + (isOwner ? ' — defines the attribute' : '')
      }));
    }
    host.append(Lab.el('p', {text: 'Search order, first to last:'}));
    host.append(list);
  }

  function renderChain(host, frame) {
    Lab.clear(host);
    if (!frame.chain) {
      host.append(Lab.el('p', {text: 'The super() chain appears when a call uses it.'}));
      return;
    }
    const rows = frame.chain.map((link, index) => [
      String(index),
      link.cls,
      link.returns,
      link.callsSuper ? 'yes' : 'no'
    ]);
    host.append(table(['#', 'class', 'returns', 'calls super()'], rows));
    host.append(Lab.el('p', {}, 'Result: ', Lab.el('strong', {text: frame.result})));
  }

  function renderWrite(host, frame) {
    Lab.clear(host);
    if (!frame.write) {
      host.append(Lab.el('p', {text: 'No instance write yet.'}));
      return;
    }
    const write = frame.write;
    host.append(Lab.el('p', {},
      Lab.el('code', {text: write.target + '.' + write.attr + ' = ' + formatValue(write.value)})
    ));
    host.append(Lab.el('p', {
      text: write.shadowed
        ? 'This creates an instance attribute and shadows the ' +
          (KIND_LABELS[write.previousKind] || write.previousKind) +
          ' on ' + write.previousOwner + '. The class value is unchanged.'
        : 'This writes a new key into the instance dictionary.'
    }));
  }

  function renderReadouts(host, frame) {
    Lab.clear(host);
    const lookup = frame.lookup;
    host.append(
      Lab.readout({
        label: 'resolved in',
        value: lookup && lookup.owner ? lookup.owner : '—',
        tone: lookup && lookup.owner ? 'success' : 'default'
      }).root,
      Lab.readout({
        label: 'kind',
        value: lookup ? (KIND_LABELS[lookup.kind] || lookup.kind) : '—',
        tone: lookup && lookup.owner ? 'active' : 'default'
      }).root,
      Lab.readout({
        label: 'result',
        value: frame.result === null || frame.result === undefined ? '—' : frame.result,
        tone: frame.result === null || frame.result === undefined ? 'default' : 'candidate'
      }).root
    );
  }

  function mountLab(host) {
    const select = host.querySelector('#oop-scenario');
    const view = host.querySelector('#oop-view');
    const readouts = host.querySelector('#oop-readouts');
    const stepsHost = host.querySelector('#oop-steps');
    const legendHost = host.querySelector('#oop-legend');
    if (!select || !view || !readouts || !stepsHost || !legendHost) return;

    legendHost.append(Lab.legend([
      {role: 'active', label: 'current lookup', glyph: '▶'},
      {role: 'success', label: 'resolved here / new instance', glyph: '✓'},
      {role: 'inactive', label: 'probed, no entry', glyph: '–'},
      {role: 'candidate', label: 'instance state changed', glyph: '✎'}
    ]));

    let key = select.value;
    if (!SCENARIOS[key]) key = 'dispatch';

    function render(frame) {
      const instancesHost = document.createElement('div');
      const lookupHost = document.createElement('div');
      const mroHost = document.createElement('div');
      const chainHost = document.createElement('div');
      const writeHost = document.createElement('div');
      renderInstances(instancesHost, frame);
      renderLookup(lookupHost, frame);
      renderMro(mroHost, frame);
      renderChain(chainHost, frame);
      renderWrite(writeHost, frame);
      renderReadouts(readouts, frame);

      Lab.clear(view);
      const grid = Lab.el('div', {class: 'lab-grid'},
        Lab.card({title: 'Instance state', body: instancesHost,
          caption: 'Only instance attributes are stored per object; methods live on the class.'}),
        Lab.card({title: 'Attribute lookup', body: lookupHost,
          caption: 'The first hit wins; the probes above the hit are misses.'}),
        Lab.card({title: 'Method resolution order', body: mroHost,
          caption: 'C3 linearisation plus the class’s own base order. super() continues down this list.'}),
        Lab.card({title: 'super() chain', body: chainHost,
          caption: 'Each implementation adds its prefix as the chain unwinds.'})
      );
      grid.append(Lab.card({title: 'Instance write', body: writeHost,
        caption: 'Writing through an instance never edits the class namespace.'}));
      view.append(grid);
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => runProgram(key),
      render: frame => render(frame),
      explain: frame => frame.note
    });

    select.addEventListener('change', () => {
      key = select.value;
      if (!SCENARIOS[key]) key = 'dispatch';
      stepper.setFrames(() => runProgram(key));
    });
  }

  Lab.mount('oop-lab', mountLab);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
