/*!
 * Lesson logic — Python P02: operators, conditionals and loops.
 *
 * Pure logic (Node-safe, no DOM):
 *   PROGRAMS -> {key: {label, target, vars, source, body}}
 *       A tiny statement language for the lab programs. `body` is a list of
 *       nodes: assign, aug, if, for (over range), while, break, continue.
 *   traceProgram(key) -> Frame[]
 *       Frame = {index, line, kind, env, changed, note}
 *       kind: 'start' | 'statement' | 'test' | 'iterate' | 'exhausted'
 *             | 'else' | 'break' | 'continue' | 'end'
 *       `env` is a snapshot of every bound variable after the event.
 *   finalEnv(key) -> object: bindings after the final frame.
 *   checkPrediction(key, guess) -> {matches, expected, target}
 *   rangeValues([start, stop, step]) -> number[] with Python range semantics.
 *   floorDiv(a, b), pythonMod(a, b) -> Python's floor division and remainder.
 *   formatValue(value) -> Python-like text.
 *
 * DOM (requires core.js and a document):
 *   Mounts #py-loops-lab once: program select, prediction check, source
 *   listing, Lab.Stepper trace, variable readouts and legend.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  function formatValue(value) {
    if (value === undefined) return '—';
    if (value === null) return 'None';
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    if (typeof value === 'string') return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    return String(value);
  }

  function floorDiv(a, b) {
    if (b === 0) throw new RangeError('integer division or modulo by zero');
    return Math.floor(a / b);
  }

  function pythonMod(a, b) {
    if (b === 0) throw new RangeError('integer division or modulo by zero');
    return a - floorDiv(a, b) * b;
  }

  function rangeValues(spec) {
    if (!Array.isArray(spec) || spec.length !== 3) {
      throw new TypeError('rangeValues expects [start, stop, step]');
    }
    const start = Number(spec[0]);
    const stop = Number(spec[1]);
    const step = Number(spec[2]);
    if (![start, stop, step].every(Number.isInteger)) {
      throw new TypeError('range arguments must be integers');
    }
    if (step === 0) throw new RangeError('range() arg 3 must not be zero');
    const out = [];
    if (step > 0) {
      for (let value = start; value < stop; value += step) out.push(value);
    } else {
      for (let value = start; value > stop; value += step) out.push(value);
    }
    if (out.length > 1000) throw new RangeError('range is too large for the lab trace');
    return out;
  }

  /** Render an expression the way it appears in the Python source. */
  function describe(expr) {
    if (!expr) return '';
    switch (expr.k) {
      case 'num':
        return String(expr.v);
      case 'var':
        return expr.name;
      case 'bin':
        return describe(expr.left) + ' ' + expr.op + ' ' + describe(expr.right);
      case 'cmp':
        return describe(expr.left) + ' ' + expr.op + ' ' + describe(expr.right);
      default:
        return '?';
    }
  }

  function evaluate(expr, env) {
    switch (expr.k) {
      case 'num':
        return expr.v;
      case 'var':
        if (!Object.prototype.hasOwnProperty.call(env, expr.name)) {
          throw new ReferenceError('name ' + expr.name + ' is not defined');
        }
        return env[expr.name];
      case 'bin': {
        const left = evaluate(expr.left, env);
        const right = evaluate(expr.right, env);
        switch (expr.op) {
          case '+': return left + right;
          case '-': return left - right;
          case '*': return left * right;
          case '/': return left / right;
          case '//': return floorDiv(left, right);
          case '%': return pythonMod(left, right);
          case '**': return Math.pow(left, right);
          default: throw new TypeError('unknown binary operator ' + expr.op);
        }
      }
      case 'cmp': {
        const left = evaluate(expr.left, env);
        const right = evaluate(expr.right, env);
        switch (expr.op) {
          case '<': return left < right;
          case '<=': return left <= right;
          case '>': return left > right;
          case '>=': return left >= right;
          case '==': return left === right;
          case '!=': return left !== right;
          default: throw new TypeError('unknown comparison ' + expr.op);
        }
      }
      default:
        throw new TypeError('unknown expression node ' + expr.k);
    }
  }

  function num(v) { return {k: 'num', v: v}; }
  function ref(name) { return {k: 'var', name: name}; }
  function bin(op, left, right) { return {k: 'bin', op: op, left: left, right: right}; }
  function cmp(op, left, right) { return {k: 'cmp', op: op, left: left, right: right}; }

  const PROGRAMS = {
    sum_range: {
      label: 'for and range: sum 1 through 5',
      target: 'total',
      vars: ['i', 'total'],
      source: [
        'total = 0',
        'for i in range(1, 6):',
        '    total += i'
      ],
      body: [
        {k: 'assign', line: 0, name: 'total', expr: num(0)},
        {
          k: 'for', line: 1, name: 'i', range: [1, 6, 1],
          body: [{k: 'aug', line: 2, name: 'total', op: '+', expr: ref('i')}]
        }
      ]
    },
    skip_odds: {
      label: 'continue: add only the odd numbers below 7',
      target: 'total',
      vars: ['i', 'total'],
      source: [
        'total = 0',
        'for i in range(7):',
        '    if i % 2 == 0:',
        '        continue',
        '    total += i'
      ],
      body: [
        {k: 'assign', line: 0, name: 'total', expr: num(0)},
        {
          k: 'for', line: 1, name: 'i', range: [0, 7, 1],
          body: [{
            k: 'if', line: 2, test: cmp('==', bin('%', ref('i'), num(2)), num(0)),
            body: [{k: 'continue', line: 3}]
          }, {k: 'aug', line: 4, name: 'total', op: '+', expr: ref('i')}]
        }
      ]
    },
    break_else: {
      label: 'for-else: the break skips the else block',
      target: 'total',
      vars: ['i', 'total'],
      source: [
        'total = 0',
        'for i in range(2, 9):',
        '    if i % 7 == 0:',
        '        total = i',
        '        break',
        'else:',
        '    total = -1'
      ],
      body: [
        {k: 'assign', line: 0, name: 'total', expr: num(0)},
        {
          k: 'for', line: 1, name: 'i', range: [2, 9, 1],
          body: [{
            k: 'if', line: 2, test: cmp('==', bin('%', ref('i'), num(7)), num(0)),
            body: [
              {k: 'assign', line: 3, name: 'total', expr: ref('i')},
              {k: 'break', line: 4}
            ]
          }],
          elseLine: 5,
          orelse: [{k: 'assign', line: 6, name: 'total', expr: num(-1)}]
        }
      ]
    },
    no_break_else: {
      label: 'for-else: no break, so the else block runs',
      target: 'total',
      vars: ['i', 'total'],
      source: [
        'total = 0',
        'for i in range(2, 7):',
        '    if i % 7 == 0:',
        '        total = i',
        '        break',
        'else:',
        '    total = -1'
      ],
      body: [
        {k: 'assign', line: 0, name: 'total', expr: num(0)},
        {
          k: 'for', line: 1, name: 'i', range: [2, 7, 1],
          body: [{
            k: 'if', line: 2, test: cmp('==', bin('%', ref('i'), num(7)), num(0)),
            body: [
              {k: 'assign', line: 3, name: 'total', expr: ref('i')},
              {k: 'break', line: 4}
            ]
          }],
          elseLine: 5,
          orelse: [{k: 'assign', line: 6, name: 'total', expr: num(-1)}]
        }
      ]
    },
    while_digits: {
      label: 'while and floor division: count digits',
      target: 'digits',
      vars: ['n', 'digits'],
      source: [
        'n = 1729',
        'digits = 0',
        'while n > 0:',
        '    n //= 10',
        '    digits += 1'
      ],
      body: [
        {k: 'assign', line: 0, name: 'n', expr: num(1729)},
        {k: 'assign', line: 1, name: 'digits', expr: num(0)},
        {
          k: 'while', line: 2, test: cmp('>', ref('n'), num(0)),
          body: [
            {k: 'aug', line: 3, name: 'n', op: '//', expr: num(10)},
            {k: 'aug', line: 4, name: 'digits', op: '+', expr: num(1)}
          ]
        }
      ]
    },
    countdown: {
      label: 'range with a negative step: 5, 3, 1',
      target: 'total',
      vars: ['i', 'total'],
      source: [
        'total = 0',
        'for i in range(5, 0, -2):',
        '    total += i'
      ],
      body: [
        {k: 'assign', line: 0, name: 'total', expr: num(0)},
        {
          k: 'for', line: 1, name: 'i', range: [5, 0, -2],
          body: [{k: 'aug', line: 2, name: 'total', op: '+', expr: ref('i')}]
        }
      ]
    }
  };

  function traceProgram(key) {
    const program = PROGRAMS[key];
    if (!program) throw new TypeError('Unknown program: ' + key);

    const frames = [];
    const env = {};
    const vars = program.vars.slice();
    let guard = 0;

    function push(line, kind, note) {
      const previous = frames.length ? frames[frames.length - 1].env : {};
      const changed = vars.filter(function (name) {
        return env[name] !== previous[name];
      });
      frames.push({
        index: frames.length,
        line: line,
        kind: kind,
        env: Object.assign({}, env),
        changed: changed,
        note: note
      });
    }

    function execBlock(statements) {
      for (const statement of statements || []) {
        const signal = exec(statement);
        if (signal) return signal;
      }
      return null;
    }

    function exec(statement) {
      if (++guard > 400) throw new RangeError('trace exceeded 400 executed statements');
      switch (statement.k) {
        case 'assign': {
          const value = evaluate(statement.expr, env);
          env[statement.name] = value;
          push(statement.line, 'statement',
            statement.name + ' = ' + describe(statement.expr) + ' → ' + formatValue(value));
          return null;
        }
        case 'aug': {
          const right = evaluate(statement.expr, env);
          const before = env[statement.name];
          let after;
          switch (statement.op) {
            case '+': after = before + right; break;
            case '-': after = before - right; break;
            case '*': after = before * right; break;
            case '//': after = floorDiv(before, right); break;
            case '%': after = pythonMod(before, right); break;
            default: throw new TypeError('unknown augmented operator ' + statement.op);
          }
          env[statement.name] = after;
          push(statement.line, 'statement',
            statement.name + ' ' + statement.op + '= ' + describe(statement.expr) +
            ' → ' + formatValue(after));
          return null;
        }
        case 'if': {
          const test = evaluate(statement.test, env);
          push(statement.line, 'test',
            describe(statement.test) + ' is ' + (test ? 'True' : 'False') +
            ' → ' + (test ? 'run the if body.' : (statement.orelse ? 'run the else branch.' : 'skip the body.')));
          return execBlock(test ? statement.body : statement.orelse);
        }
        case 'for': {
          const values = rangeValues(statement.range);
          let broke = false;
          if (values.length === 0) {
            push(statement.line, 'exhausted', 'The range is empty, so the body never runs.');
          }
          for (const value of values) {
            env[statement.name] = value;
            push(statement.line, 'iterate',
              statement.name + ' = ' + formatValue(value) + ' → run the body.');
            const signal = execBlock(statement.body);
            if (signal === 'break') { broke = true; break; }
          }
          if (!broke) {
            if (values.length > 0) {
              push(statement.line, 'exhausted', 'The range is exhausted; the loop ends normally.');
            }
            if (statement.orelse) {
              push(statement.elseLine, 'else', 'No break ran, so the else block runs.');
              execBlock(statement.orelse);
            }
          }
          return null;
        }
        case 'while': {
          let broke = false;
          for (;;) {
            if (++guard > 400) throw new RangeError('trace exceeded 400 executed statements');
            const test = evaluate(statement.test, env);
            push(statement.line, 'test',
              describe(statement.test) + ' is ' + (test ? 'True' : 'False') +
              ' → ' + (test ? 'run another iteration.' : 'the loop ends.'));
            if (!test) break;
            const signal = execBlock(statement.body);
            if (signal === 'break') { broke = true; break; }
          }
          if (!broke && statement.orelse) {
            push(statement.elseLine, 'else', 'The condition became False without a break, so the else block runs.');
            execBlock(statement.orelse);
          }
          return null;
        }
        case 'break':
          push(statement.line, 'break', 'break exits the nearest loop; its else block is skipped.');
          return 'break';
        case 'continue':
          push(statement.line, 'continue', 'continue skips the rest of this iteration.');
          return 'continue';
        default:
          throw new TypeError('unknown statement node ' + statement.k);
      }
    }

    push(-1, 'start', 'Before the first statement: no name is bound yet.');
    execBlock(program.body);
    push(-1, 'end', 'Program finished. ' + vars.map(function (name) {
      return name + ' = ' + formatValue(env[name]);
    }).join(', ') + '.');
    return frames;
  }

  function finalEnv(key) {
    const frames = traceProgram(key);
    return Object.assign({}, frames[frames.length - 1].env);
  }

  function checkPrediction(key, guess) {
    const program = PROGRAMS[key];
    if (!program) throw new TypeError('Unknown program: ' + key);
    const expected = finalEnv(key)[program.target];
    const numeric = Number(guess);
    return {
      matches: Number.isFinite(numeric) && numeric === expected,
      expected: expected,
      target: program.target
    };
  }

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  function mountLoops() {
    if (typeof document === 'undefined') return;
    const root = document.getElementById('py-loops-lab');
    if (!root) return;

    const select = root.querySelector('#py-loops-program');
    const targetLabel = root.querySelector('#py-loops-target');
    const guessInput = root.querySelector('#py-loops-guess');
    const checkButton = root.querySelector('#py-loops-check');
    const predictionStatus = root.querySelector('#py-loops-prediction-status');
    const sourceHost = root.querySelector('#py-loops-source');
    const readoutHost = root.querySelector('#py-loops-vars');
    const stepperHost = root.querySelector('#py-loops-steps');
    const legendHost = root.querySelector('#py-loops-legend');
    if (!select || !sourceHost || !readoutHost || !stepperHost) return;

    let key = select.value;
    if (!PROGRAMS[key]) {
      key = Object.keys(PROGRAMS)[0];
      select.value = key;
    }

    function program() { return PROGRAMS[key]; }

    function renderSource(frame) {
      Lab.clear(sourceHost);
      const width = String(program().source.length).length;
      const children = [];
      program().source.forEach(function (line, index) {
        const marker = index === frame.line ? '▶' : ' ';
        const suffix = index === frame.line ? '   ← current' : '';
        const text = marker + String(index + 1).padStart(width, ' ') + '  ' + line + suffix;
        children.push(Lab.el('span', {
          class: index === frame.line ? 'role-active' : '',
          'aria-current': index === frame.line ? 'step' : undefined,
          text: text
        }), '\n');
      });
      const pre = Lab.el('pre', {}, children);
      sourceHost.append(Lab.card({
        title: 'Program',
        body: pre,
        caption: '▶ marks the line the current frame came from. Each step shows the state after that line ran.'
      }));
    }

    function renderVars(frame) {
      Lab.clear(readoutHost);
      for (const name of program().vars) {
        const changed = frame.changed.indexOf(name) !== -1;
        const value = Object.prototype.hasOwnProperty.call(frame.env, name)
          ? formatValue(frame.env[name])
          : '—';
        const readout = Lab.readout({
          label: changed ? name + ' ✓' : name,
          value: value,
          tone: changed ? 'success' : 'default'
        });
        readoutHost.append(readout.root);
      }
    }

    function render(frame) {
      renderSource(frame);
      renderVars(frame);
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: function () { return traceProgram(key); },
      render: render,
      explain: function (frame) { return frame.note; }
    });

    if (legendHost) {
      Lab.clear(legendHost);
      legendHost.append(Lab.legend([
        {role: 'active', label: 'line the frame came from', glyph: '▶'},
        {role: 'success', label: 'variable changed by that line', glyph: '✓'}
      ]));
    }

    function updateTarget() {
      if (targetLabel) targetLabel.textContent = program().target;
      if (guessInput) guessInput.value = '';
      if (predictionStatus) predictionStatus.textContent = '';
    }

    select.addEventListener('change', function () {
      key = select.value;
      if (!PROGRAMS[key]) key = Object.keys(PROGRAMS)[0];
      updateTarget();
      stepper.setFrames(function () { return traceProgram(key); });
    });

    if (checkButton && guessInput && predictionStatus) {
      checkButton.addEventListener('click', function () {
        const raw = guessInput.value.trim();
        if (!/^-?\d+$/.test(raw)) {
          predictionStatus.textContent = 'Enter a whole number before checking the prediction.';
          return;
        }
        const result = checkPrediction(key, Number(raw));
        if (result.matches) {
          predictionStatus.textContent = 'Correct: ' + result.target + ' ends at ' +
            formatValue(result.expected) + '. Step through the frames to see where it changes.';
        } else {
          predictionStatus.textContent = 'Not quite: ' + result.target + ' ends at ' +
            formatValue(result.expected) + '. Use the stepper to find the line where your prediction diverged.';
        }
      });
    }

    updateTarget();
  }

  Lab.lessons.operatorsConditionalsLoops = {
    PROGRAMS: PROGRAMS,
    traceProgram: traceProgram,
    finalEnv: finalEnv,
    checkPrediction: checkPrediction,
    rangeValues: rangeValues,
    floorDiv: floorDiv,
    pythonMod: pythonMod,
    formatValue: formatValue
  };

  if (typeof Lab.mount === 'function') {
    Lab.mount('py-loops-lab', mountLoops);
  } else if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountLoops);
    } else {
      mountLoops();
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
