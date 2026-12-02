/*!
 * Lesson logic — DSA 10: stacks, queues and deques.
 *
 * Pure model (Node-safe; no DOM):
 *   parseProgram(text) -> [{op, value, source}]
 *       Comma- or newline-separated operations: push 3, pop, enqueue 4,
 *       dequeue, push_front 1, push_back 2, pop_front, pop_back. Values must
 *       be finite numbers. Throws on an unknown operation or a missing value.
 *   runProgram(mode, program) -> {mode, frames, final, totalCost}
 *       mode is 'stack' | 'queue-list' | 'queue-deque' | 'deque'.
 *       frame = {items, op, value, removed, ok, cost, total, roles, message}
 *       `items` is storage order: for a stack items[last] is the top; for a
 *       queue/deque items[0] is the front. `cost` counts element moves:
 *       push, pop, enqueue and every deque operation cost 1; a list-queue
 *       dequeue shifts the remaining items and costs items.length - 1 (zero
 *       when one item remains). Underflow is
 *       not an exception: ok=false, cost=0 and the state is unchanged.
 *
 * DOM (requires core.js and tree-viz.js):
 *   Mounts #stacks-queues-lab once: mode select, program input, QueueStackView,
 *   readouts, Lab.Stepper, legend and live status.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const MODES = ['stack', 'queue-list', 'queue-deque', 'deque'];
  const OPS = ['push', 'pop', 'enqueue', 'dequeue', 'push_front', 'push_back', 'pop_front', 'pop_back'];
  const NEEDS_VALUE = {push: true, enqueue: true, push_front: true, push_back: true};

  const MODE_OPS = {
    stack: ['push', 'pop'],
    'queue-list': ['enqueue', 'dequeue'],
    'queue-deque': ['enqueue', 'dequeue'],
    deque: ['push_front', 'push_back', 'pop_front', 'pop_back']
  };

  function parseProgram(text) {
    if (typeof text !== 'string') throw new TypeError('program must be a string');
    const tokens = text.split(/[,\n]+/).map(function (part) { return part.trim(); })
      .filter(function (part) { return part !== ''; });
    return tokens.map(function (source) {
      const parts = source.split(/\s+/);
      const op = parts[0].toLowerCase();
      if (OPS.indexOf(op) === -1) {
        throw new Error('unknown operation "' + parts[0] + '" in "' + source + '"');
      }
      if (NEEDS_VALUE[op]) {
        if (parts.length !== 2) throw new Error('"' + source + '" needs exactly one number');
        const value = Number(parts[1]);
        if (!Number.isFinite(value)) throw new Error('"' + parts[1] + '" is not a number');
        return {op: op, value: value, source: source};
      }
      if (parts.length !== 1) throw new Error('"' + source + '" does not take a value');
      return {op: op, value: null, source: source};
    });
  }

  function runProgram(mode, program) {
    if (MODES.indexOf(mode) === -1) throw new RangeError('unknown mode "' + mode + '"');
    if (!Array.isArray(program)) throw new TypeError('program must be an array of operations');
    const allowed = MODE_OPS[mode];
    const frames = [];
    let items = [];
    let total = 0;

    program.forEach(function (step) {
      if (!step || allowed.indexOf(step.op) === -1) {
        throw new Error('operation "' + (step && step.op) + '" is not valid for mode ' + mode);
      }
      const op = step.op;
      const value = step.value;
      let ok = true;
      let cost = 0;
      let removed = null;
      let message = '';

      if (op === 'push') {
        items = items.concat([value]);
        cost = 1;
        message = 'push ' + value + ': append to the end, so it becomes the top. Top = ' + value + '.';
      } else if (op === 'pop') {
        if (items.length === 0) {
          ok = false;
          message = 'pop on an empty stack: underflow, nothing changes.';
        } else {
          removed = items[items.length - 1];
          items = items.slice(0, -1);
          cost = 1;
          message = 'pop removes the top (' + removed + '). ' +
            (items.length ? 'New top = ' + items[items.length - 1] + '.' : 'The stack is now empty.');
        }
      } else if (op === 'enqueue') {
        items = items.concat([value]);
        cost = 1;
        message = 'enqueue ' + value + ': append at the back. Front = ' + items[0] + '.';
      } else if (op === 'dequeue') {
        if (items.length === 0) {
          ok = false;
          message = 'dequeue on an empty queue: underflow, nothing changes.';
        } else {
          removed = items[0];
          const shift = items.length - 1;
          items = items.slice(1);
          cost = mode === 'queue-list' ? shift : 1;
          message = 'dequeue removes the front (' + removed + '). ' +
            (mode === 'queue-list'
              ? (shift === 0
                ? 'No remaining items shift, so this call does 0 moves.'
                : 'The other ' + shift + ' item' + (shift === 1 ? '' : 's') +
                  ' shift one slot left: ' + shift + ' moves.')
              : 'The deque removes the front in 1 move regardless of size.') +
            (items.length ? ' New front = ' + items[0] + '.' : ' The queue is now empty.');
        }
      } else if (op === 'push_front' || op === 'push_back') {
        items = op === 'push_front' ? [value].concat(items) : items.concat([value]);
        cost = 1;
        message = op + ' ' + value + ': ' + (op === 'push_front' ? 'insert at the front.' : 'insert at the back.');
      } else if (op === 'pop_front' || op === 'pop_back') {
        if (items.length === 0) {
          ok = false;
          message = op + ' on an empty deque: underflow, nothing changes.';
        } else {
          if (op === 'pop_front') {
            removed = items[0];
            items = items.slice(1);
          } else {
            removed = items[items.length - 1];
            items = items.slice(0, -1);
          }
          cost = 1;
          message = op + ' removes ' + removed + ' from the ' +
            (op === 'pop_front' ? 'front' : 'back') + ' in 1 move.';
        }
      }

      total += cost;
      const roles = {};
      if (items.length > 0) {
        if (mode === 'stack') {
          roles[items.length - 1] = 'active';
        } else {
          roles[0] = 'active';
          if (items.length > 1) roles[items.length - 1] = 'candidate';
        }
      }

      frames.push({
        items: items.slice(),
        op: op,
        value: value,
        removed: removed,
        ok: ok,
        cost: cost,
        total: total,
        roles: roles,
        message: message
      });
    });

    return {mode: mode, frames: frames, final: items.slice(), totalCost: total};
  }

  Lab.lessons.stacksQueuesDeques = {
    parseProgram: parseProgram,
    runProgram: runProgram,
    modes: MODES.slice(),
    ops: OPS.slice()
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const DEFAULT_PROGRAMS = {
    stack: 'push 3, push 7, push 4, pop, push 9',
    'queue-list': 'enqueue 10, enqueue 20, enqueue 30, dequeue, dequeue',
    'queue-deque': 'enqueue 10, enqueue 20, enqueue 30, dequeue, dequeue',
    deque: 'push_back 2, push_front 1, push_back 3, pop_front, pop_back'
  };

  const MODE_SUMMARY = {
    stack: 'Stack: append and pop at the end of a list. Both cost 1 move; the last item in is the first out.',
    'queue-list': 'Queue on a Python list: enqueue appends in 1 move, but dequeue shifts every remaining item, so the cost grows with size.',
    'queue-deque': 'Queue on collections.deque: both ends cost O(1), so every operation costs 1 move.',
    deque: 'Deque: four O(1) operations at the two ends; the drawing shows front on the left and back on the right.'
  };

  function mountStacksQueues(host) {
    const modeSelect = host.querySelector('#stacks-queues-mode');
    const programInput = host.querySelector('#stacks-queues-program');
    const applyButton = host.querySelector('#stacks-queues-apply');
    const resetButton = host.querySelector('#stacks-queues-reset');
    const viewHost = host.querySelector('#stacks-queues-view');
    const readoutHost = host.querySelector('#stacks-queues-readouts');
    const legendHost = host.querySelector('#stacks-queues-legend');
    const stepsHost = host.querySelector('#stacks-queues-steps');
    const statusEl = host.querySelector('#stacks-queues-status');
    if (!modeSelect || !programInput || !viewHost || !readoutHost || !stepsHost) return;

    let view = null;
    let viewKind = null;
    let viewLabel = null;
    let state = null;

    function ensureView(kind, label) {
      if (view && viewKind === kind && viewLabel === label) return;
      if (view) view.destroy();
      view = new Lab.QueueStackView(viewHost, {kind: kind, label: label});
      viewKind = kind;
      viewLabel = label;
    }

    function setLegend(kind) {
      if (!legendHost) return;
      Lab.clear(legendHost);
      legendHost.append(Lab.legend(kind === 'stack'
        ? [
            {role: 'active', label: 'top: next pop', glyph: '▲'},
            {role: 'default', label: 'deeper stack items', glyph: '·'}
          ]
        : [
            {role: 'active', label: 'front: next dequeue', glyph: '◀'},
            {role: 'candidate', label: 'back: next enqueue', glyph: '▶'},
            {role: 'default', label: 'waiting in the middle', glyph: '·'}
          ]));
    }

    function clearReadouts() {
      Lab.clear(readoutHost);
    }

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function paint(frame) {
      if (!state || !view) return;
      const kind = state.mode === 'stack' ? 'stack' : 'queue';
      const items = frame ? frame.items : [];
      const roles = frame ? frame.roles : {};
      const endName = kind === 'stack' ? 'top' : 'front';
      const endValue = items.length === 0
        ? 'empty'
        : (kind === 'stack' ? items[items.length - 1] : items[0]);

      view.update({
        items: items,
        roles: roles,
        caption: frame
          ? frame.message + ' Size ' + items.length + '; ' + endName + ' = ' + endValue + '.'
          : 'No frame to show.'
      });

      clearReadouts();
      addReadout('size', String(items.length), items.length ? 'default' : 'inactive');
      addReadout(endName, String(endValue), items.length ? 'active' : 'inactive');
      addReadout('last cost', frame ? String(frame.cost) + ' move' + (frame.cost === 1 ? '' : 's') : '—',
        frame ? (frame.cost > 1 ? 'candidate' : (frame.cost === 1 ? 'success' : 'inactive')) : 'inactive');
      addReadout('total cost', frame ? String(frame.total) : '0', 'extra');
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function refresh() {
      const mode = modeSelect.value;
      const kind = mode === 'stack' ? 'stack' : 'queue';
      ensureView(kind, mode === 'stack'
        ? 'Stack storage (bottom to top)'
        : (mode === 'deque' ? 'Deque storage (front to back)' : 'Queue storage (front to back)'));
      setLegend(kind);

      let program;
      try {
        program = parseProgram(programInput.value);
      } catch (error) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = error.message;
        return;
      }
      if (program.length === 0) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = 'Add at least one operation, for example "push 3, pop".';
        return;
      }

      let result;
      try {
        result = runProgram(mode, program);
      } catch (error) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = error.message + ' Valid operations for this mode: ' +
          MODE_OPS[mode].join(', ') + '.';
        return;
      }

      state = {mode: mode, program: program, result: result};
      stepper.setFrames(result.frames);
      if (statusEl) {
        statusEl.textContent = MODE_SUMMARY[mode] + ' This run: ' + program.length +
          ' operation' + (program.length === 1 ? '' : 's') + ', ' + result.totalCost +
          ' element move' + (result.totalCost === 1 ? '' : 's') + ' in total.';
      }
    }

    function useMode(mode) {
      modeSelect.value = mode;
      programInput.value = DEFAULT_PROGRAMS[mode] || DEFAULT_PROGRAMS.stack;
      refresh();
    }

    modeSelect.addEventListener('change', function () {
      useMode(modeSelect.value);
    });
    if (applyButton) applyButton.addEventListener('click', refresh);
    programInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        refresh();
      }
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        useMode('stack');
      });
    }

    useMode('stack');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('stacks-queues-lab', mountStacksQueues);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
