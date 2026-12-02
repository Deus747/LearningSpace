/*!
 * Lesson logic — Python P09: exceptions, modules and context managers.
 *
 * Pure logic (Node-safe, no DOM):
 *   HIERARCHY -> {ExceptionName: parentName | null}
 *   isSubclass(child, parent) -> boolean
 *       Walks the parent chain; unknown names are not subclasses of anything.
 *   matchException(raisedType, handlerTypes) -> {matched, checks}
 *       matched: index of the first handler that catches raisedType, or -1.
 *       checks: [{type, matches}] in the order the except clauses are tested.
 *   PROGRAMS -> {scenarioKey: plain-data program}
 *   runFlow(key) -> {key, label, call, frames, blocks, outcome}
 *       Frame = {index, phase, block, note, blocks, active, outcome}
 *       phase: 'enter' | 'try' | 'match' | 'handler' | 'else' | 'finally' | 'result'
 *       block status: 'pending' | 'running' | 'done' | 'skipped' | 'raised'
 *       active: null | {type, message, context}
 *       outcome: {kind:'value', value, label} | {kind:'raise', type, message, context}
 *       Every frame is a snapshot, so the stepper never reads mutable state.
 *
 * DOM (requires core.js and a document):
 *   Mounts #p09-lab once: block status cards, the active exception, readouts
 *   and a Lab.Stepper over the frames.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const HIERARCHY = {
    BaseException: null,
    SystemExit: 'BaseException',
    KeyboardInterrupt: 'BaseException',
    GeneratorExit: 'BaseException',
    Exception: 'BaseException',
    ArithmeticError: 'Exception',
    ZeroDivisionError: 'ArithmeticError',
    LookupError: 'Exception',
    KeyError: 'LookupError',
    IndexError: 'LookupError',
    ValueError: 'Exception',
    TypeError: 'Exception',
    OSError: 'Exception',
    RuntimeError: 'Exception',
    RecursionError: 'RuntimeError'
  };

  /** Walk the parent chain; `except parent` catches `child` when it is below it. */
  function isSubclass(child, parent) {
    let current = child;
    const seen = new Set();
    while (current) {
      if (current === parent) return true;
      if (seen.has(current)) return false;
      seen.add(current);
      current = Object.prototype.hasOwnProperty.call(HIERARCHY, current)
        ? HIERARCHY[current]
        : null;
    }
    return false;
  }

  /** Test handlers top to bottom; the first matching clause wins. */
  function matchException(raisedType, handlerTypes) {
    const types = Array.isArray(handlerTypes) ? handlerTypes : [];
    const checks = types.map(type => ({
      type: type,
      matches: isSubclass(raisedType, type)
    }));
    return {
      matched: checks.findIndex(check => check.matches),
      checks: checks
    };
  }

  /*
   * One running example: recover_port(text) below. `handler` is the except
   * clause; `tryOutcome`, `elseOutcome` and `finallyOutcome` say what each
   * block does. `result.value` is the value of the try statement when no
   * exception escapes.
   */
  const PROGRAMS = {
    clean: {
      label: 'try succeeds: else runs, then finally',
      call: 'recover_port("8080")',
      handler: {type: 'ValueError'},
      tryOutcome: {
        kind: 'ok',
        detail: 'int("8080") returns 8080; the try suite reaches its end normally.'
      },
      handlerAction: {kind: 'recover', detail: 'The handler is not needed.'},
      elseOutcome: {
        kind: 'ok',
        detail: '1 ≤ 8080 ≤ 65535, so else runs to completion and yields 8080.'
      },
      finallyOutcome: {
        kind: 'ok',
        detail: 'finally runs after else and returns without raising.'
      },
      result: {kind: 'value', value: 8080, label: '8080'}
    },
    handled: {
      label: 'ValueError caught: else is skipped',
      call: 'recover_port("80x")',
      handler: {type: 'ValueError'},
      tryOutcome: {
        kind: 'raise',
        type: 'ValueError',
        message: "invalid literal for int() with base 10: '80x'",
        detail: 'int("80x") raises ValueError before any port value is bound.'
      },
      handlerAction: {
        kind: 'recover',
        detail: 'The handler binds exc, records the failure and sets port = 0.'
      },
      elseOutcome: {kind: 'ok', detail: 'else would run only after a clean try suite.'},
      finallyOutcome: {
        kind: 'ok',
        detail: 'finally runs even though the exception was handled.'
      },
      result: {kind: 'value', value: 0, label: '0'}
    },
    unhandled: {
      label: 'no matching handler: the exception propagates',
      call: 'recover_port("80x")',
      handler: {type: 'KeyError'},
      tryOutcome: {
        kind: 'raise',
        type: 'ValueError',
        message: "invalid literal for int() with base 10: '80x'",
        detail: 'int("80x") raises ValueError.'
      },
      handlerAction: {kind: 'recover', detail: 'The handler is never selected.'},
      elseOutcome: {kind: 'ok', detail: 'else would run only after a clean try suite.'},
      finallyOutcome: {
        kind: 'ok',
        detail: 'finally runs, then the still-active ValueError resumes propagating.'
      },
      result: {kind: 'raise', type: 'ValueError', message: "invalid literal for int() with base 10: '80x'"}
    },
    else_raises: {
      label: 'a raise in else is not caught by the same except',
      call: 'recover_port("70000")',
      handler: {type: 'ValueError'},
      tryOutcome: {
        kind: 'ok',
        detail: 'int("70000") returns 70000; the try suite completes without an exception.'
      },
      handlerAction: {kind: 'recover', detail: 'The handler is never applied to the else suite.'},
      elseOutcome: {
        kind: 'raise',
        type: 'ValueError',
        message: 'port out of range: 70000',
        detail: 'The range check in else raises ValueError("port out of range: 70000").'
      },
      finallyOutcome: {
        kind: 'ok',
        detail: 'finally runs while the ValueError from else is active.'
      },
      result: {kind: 'raise', type: 'ValueError', message: 'port out of range: 70000'}
    },
    finally_replaces: {
      label: 'a raise in finally replaces the original exception',
      call: 'recover_port("80x")',
      handler: {type: 'KeyError'},
      tryOutcome: {
        kind: 'raise',
        type: 'ValueError',
        message: "invalid literal for int() with base 10: '80x'",
        detail: 'int("80x") raises ValueError.'
      },
      handlerAction: {kind: 'recover', detail: 'The handler is never selected.'},
      elseOutcome: {kind: 'ok', detail: 'else would run only after a clean try suite.'},
      finallyOutcome: {
        kind: 'raise',
        type: 'RuntimeError',
        message: 'log backend closed',
        detail: 'finally raises RuntimeError("log backend closed") while ValueError is still active.'
      },
      result: {kind: 'raise', type: 'RuntimeError', message: 'log backend closed'}
    }
  };

  function runFlow(key) {
    const program = PROGRAMS[key];
    if (!program) throw new TypeError('runFlow: unknown scenario ' + JSON.stringify(key));

    const blocks = [
      {id: 'try', label: 'try', status: 'pending', detail: 'not entered'},
      {id: 'except', label: 'except ' + program.handler.type, status: 'pending', detail: 'waits for an exception from the try suite'},
      {id: 'else', label: 'else', status: 'pending', detail: 'waits for a clean try suite'},
      {id: 'finally', label: 'finally', status: 'pending', detail: 'runs last in every case'}
    ];
    const frames = [];
    let active = null;

    function block(id) {
      return blocks.find(item => item.id === id);
    }

    function setBlock(id, status, detail) {
      const target = block(id);
      target.status = status;
      target.detail = detail;
    }

    function snapshotBlocks() {
      return blocks.map(item => ({
        id: item.id,
        label: item.label,
        status: item.status,
        detail: item.detail
      }));
    }

    function snapshotActive() {
      return active ? {type: active.type, message: active.message, context: active.context} : null;
    }

    function push(phase, blockId, note) {
      frames.push({
        index: frames.length,
        phase: phase,
        block: blockId,
        note: note,
        blocks: snapshotBlocks(),
        active: snapshotActive(),
        outcome: null
      });
    }

    function raiseAt(outcome) {
      active = {
        type: outcome.type,
        message: outcome.message,
        context: active ? active.type : null
      };
    }

    setBlock('try', 'running', 'executing ' + program.call);
    push('enter', 'try',
      'Enter the try statement. The except clause is not active yet: it only reacts to an exception raised inside the try suite.');

    if (program.tryOutcome.kind === 'raise') {
      raiseAt(program.tryOutcome);
      setBlock('try', 'raised', program.tryOutcome.detail);
      push('try', 'try', program.tryOutcome.detail);
      if (isSubclass(active.type, program.handler.type)) {
        setBlock('except', 'running',
          'matches: ' + active.type + ' is a subclass of ' + program.handler.type);
        push('match', 'except',
          program.handler.type + ' matches ' + active.type + ' because ' + active.type +
          ' is a subclass of ' + program.handler.type + '. The first matching clause is selected.');
        setBlock('except', 'done', program.handlerAction.detail);
        active = null;
        push('handler', 'except',
          program.handlerAction.detail + ' The exception is handled; execution continues after the whole try statement.');
      } else {
        setBlock('except', 'skipped',
          'no match: ' + active.type + ' is not a ' + program.handler.type);
        push('match', 'except',
          'No clause matches: ' + active.type + ' is not a subclass of ' + program.handler.type +
          '. The exception stays active and no handler body runs.');
      }
    } else {
      setBlock('try', 'done', program.tryOutcome.detail);
      setBlock('except', 'skipped', 'no exception was raised, so the handler never runs');
      push('try', 'try', program.tryOutcome.detail);
    }

    if (program.tryOutcome.kind === 'raise') {
      setBlock('else', 'skipped', 'the try suite raised, so else is skipped');
      push('else', 'else',
        'else is skipped: it runs only when the try suite completes without an exception.');
    } else if (program.elseOutcome.kind === 'raise') {
      raiseAt(program.elseOutcome);
      setBlock('else', 'raised', program.elseOutcome.detail);
      push('else', 'else', program.elseOutcome.detail);
      setBlock('except', 'skipped', 'handlers guard only the try suite, not else');
      push('match', 'except',
        'The exception came from else, so the except clauses of this try statement are not applied. It must be handled by an enclosing try, or it propagates.');
    } else {
      setBlock('else', 'done', program.elseOutcome.detail);
      push('else', 'else', program.elseOutcome.detail);
    }

    const activeBeforeFinally = active ? active.type : null;
    if (program.finallyOutcome.kind === 'raise') {
      raiseAt(program.finallyOutcome);
      setBlock('finally', 'raised', program.finallyOutcome.detail);
      push('finally', 'finally',
        program.finallyOutcome.detail +
        (active.context
          ? ' The new ' + active.type + ' carries ' + active.context + ' as __context__, because it was raised while that exception was active.'
          : ''));
    } else {
      setBlock('finally', 'done', program.finallyOutcome.detail);
      push('finally', 'finally',
        program.finallyOutcome.detail +
        (activeBeforeFinally
          ? ' The ' + activeBeforeFinally + ' is still active and resumes propagating.'
          : ' No exception is active, so control leaves the try statement normally.'));
    }

    let outcome;
    let note;
    if (active) {
      outcome = {
        kind: 'raise',
        type: active.type,
        message: active.message,
        context: active.context
      };
      note = active.type + ' propagates to the caller' +
        (active.context ? ', chained from ' + active.context : '') +
        '. Nothing in this try statement handles it.';
    } else {
      outcome = {
        kind: 'value',
        value: program.result.value,
        label: program.result.label
      };
      note = 'The try statement completes normally with ' + program.result.label + '.';
    }

    frames.push({
      index: frames.length,
      phase: 'result',
      block: 'result',
      note: note,
      blocks: snapshotBlocks(),
      active: snapshotActive(),
      outcome: outcome
    });

    return {
      key: key,
      label: program.label,
      call: program.call,
      frames: frames,
      blocks: frames[frames.length - 1].blocks,
      outcome: frames[frames.length - 1].outcome
    };
  }

  Lab.lessons.exceptionsModulesContextManagers = {
    HIERARCHY: HIERARCHY,
    PROGRAMS: PROGRAMS,
    isSubclass: isSubclass,
    matchException: matchException,
    runFlow: runFlow
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const STATUS_ROLE = {
    pending: 'default',
    running: 'active',
    done: 'success',
    skipped: 'inactive',
    raised: 'error'
  };

  const STATUS_GLYPH = {
    pending: '·',
    running: '▶',
    done: '✓',
    skipped: '–',
    raised: '✗'
  };

  const STATUS_LABEL = {
    pending: 'waiting',
    running: 'running',
    done: 'done',
    skipped: 'skipped',
    raised: 'raised'
  };

  function renderFlow(viewHost, frame) {
    Lab.clear(viewHost);

    const blocksColumn = Lab.el('div', {class: 'binding-column'},
      Lab.el('h4', {class: 'binding-heading', text: 'Statement blocks'})
    );
    for (const block of frame.blocks) {
      blocksColumn.append(Lab.el('div', {
        class: 'binding-object role-' + STATUS_ROLE[block.status]
      },
      Lab.el('div', {class: 'binding-object-head'},
        Lab.el('code', {class: 'binding-name-label', text: block.label}),
        Lab.el('span', {
          class: 'binding-tag',
          text: STATUS_GLYPH[block.status] + ' ' + STATUS_LABEL[block.status]
        })
      ),
      Lab.el('div', {class: 'binding-bound', text: block.detail})
      ));
    }

    const exceptionColumn = Lab.el('div', {class: 'binding-column'},
      Lab.el('h4', {class: 'binding-heading', text: 'Active exception'})
    );
    if (frame.active) {
      exceptionColumn.append(Lab.el('div', {class: 'binding-object role-error'},
        Lab.el('div', {class: 'binding-object-head'},
          Lab.el('code', {class: 'binding-type', text: frame.active.type}),
          Lab.el('span', {class: 'binding-tag', text: 'active'})
        ),
        Lab.el('div', {class: 'binding-value', text: frame.active.message}),
        Lab.el('div', {
          class: 'binding-bound',
          text: frame.active.context
            ? '__context__: ' + frame.active.context
            : 'no chained exception'
        })
      ));
    } else {
      exceptionColumn.append(Lab.el('p', {
        class: 'binding-empty',
        text: 'No exception is active. The except clauses are waiting.'
      }));
    }

    viewHost.append(Lab.el('div', {class: 'binding-diagram'}, blocksColumn, exceptionColumn));
  }

  function handlerReadout(frame) {
    const handler = frame.blocks.find(block => block.id === 'except');
    if (!handler || handler.status === 'pending') return {value: 'not yet', tone: 'default'};
    if (handler.status === 'running') return {value: 'matching', tone: 'active'};
    if (handler.status === 'done') return {value: 'ran', tone: 'success'};
    if (handler.status === 'raised') return {value: 'raised', tone: 'error'};
    if (frame.active) return {value: 'none matched', tone: 'inactive'};
    return {value: 'not needed', tone: 'success'};
  }

  function renderReadouts(host, frame) {
    Lab.clear(host);
    const handler = handlerReadout(frame);
    let outcomeText = 'not finished';
    let outcomeTone = 'default';
    if (frame.outcome) {
      if (frame.outcome.kind === 'value') {
        outcomeText = 'returns ' + frame.outcome.label;
        outcomeTone = 'success';
      } else {
        outcomeText = 'raises ' + frame.outcome.type;
        outcomeTone = 'error';
      }
    }
    host.append(
      Lab.readout({label: 'phase', value: frame.phase, tone: 'active'}).root,
      Lab.readout({label: 'handler', value: handler.value, tone: handler.tone}).root,
      Lab.readout({label: 'outcome', value: outcomeText, tone: outcomeTone}).root
    );
  }

  function mount(host) {
    const select = host.querySelector('#p09-scenario');
    const viewHost = host.querySelector('#p09-view');
    const readoutHost = host.querySelector('#p09-readouts');
    const stepsHost = host.querySelector('#p09-steps');
    const legendHost = host.querySelector('#p09-legend');
    if (!select || !viewHost || !readoutHost || !stepsHost || !legendHost) return;

    let flow = runFlow(select.value);

    function render(frame) {
      renderFlow(viewHost, frame);
      renderReadouts(readoutHost, frame);
    }

    legendHost.append(Lab.legend([
      {role: 'active', label: 'block running or handler matching', glyph: '▶'},
      {role: 'success', label: 'block completed', glyph: '✓'},
      {role: 'inactive', label: 'block skipped', glyph: '–'},
      {role: 'error', label: 'block raised an exception', glyph: '✗'}
    ]));

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => flow.frames,
      render: render,
      explain: frame => frame.note,
      autoplayMs: 1200
    });

    select.addEventListener('change', () => {
      flow = runFlow(select.value);
      stepper.setFrames(flow.frames);
    });
  }

  Lab.mount('p09-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
