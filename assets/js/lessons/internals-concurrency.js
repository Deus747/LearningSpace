/*!
 * Lesson logic — Python P12: bytecode, the GIL, threads and processes.
 *
 * Pure logic (Node-safe, no DOM):
 *   INCREMENT_PHASES -> [{op:'LOAD'|'ADD'|'STORE', name, detail}]
 *       The three bytecode phases of one `counter += 1`. Real opcode names
 *       differ by version (LOAD_FAST, BINARY_OP, STORE_FAST); the phases do not.
 *   simulateIncrements({updates, switchEvery, lock}) -> Schedule
 *       Two threads A and B each perform `updates` increments of a shared
 *       `counter`. Each increment is LOAD counter, ADD 1, STORE counter.
 *       `switchEvery` is the number of executed bytecodes between GIL switches,
 *       so the lab can make a switch visible; a real GIL switches on a time
 *       interval but also only between bytecodes. With `lock` true, a switch is
 *       allowed only after STORE, modelling a critical section that the other
 *       thread cannot enter.
 *       Schedule = {updates, switchEvery, lock, expected, final, lost, switches,
 *                   frames}
 *       frames[0] is the start state; each later frame is the state after one
 *       bytecode:
 *         {index, owner:'A'|'B', op:'LOAD'|'ADD'|'STORE', detail,
 *          counter, local:{A,B}, done:{A,B}, lostNow, lostSoFar,
 *          switches, switchAfter, nextOwner, note}
 *       lost = expected - final. On a STORE, lostNow is the signed net loss
 *       (the value it loaded subtracted from the counter before the store):
 *       positive means the store's stale register leaves the committed count
 *       short by that many updates; negative means it raises a counter that an
 *       earlier stale store had lowered. lostSoFar is always
 *       done.A + done.B - counter.
 *   simulateIncrements validates updates in [1,6] and switchEvery in [1,12];
 *       out-of-range or non-integer values throw RangeError.
 *
 * DOM (requires core.js and a document):
 *   Mounts #p12-lab once: switch-interval and updates sliders, a lock checkbox,
 *   live readouts, a Lab.Stepper over the bytecodes and a timeline table that
 *   keeps already-run, current and not-yet-run rows distinguishable by text.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const INCREMENT_PHASES = [
    {op: 'LOAD', name: 'LOAD counter', detail: 'copy the shared counter into the thread’s private register'},
    {op: 'ADD', name: 'ADD 1', detail: 'increment the private register'},
    {op: 'STORE', name: 'STORE counter', detail: 'write the private register back to the shared counter'}
  ];

  const MAX_UPDATES = 6;
  const MAX_SWITCH = 12;

  function checkInteger(value, name, max) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || number > max) {
      throw new RangeError(name + ' must be an integer in [1, ' + max + '], got ' + value);
    }
    return number;
  }

  function otherThread(owner) {
    return owner === 'A' ? 'B' : 'A';
  }

  /** Simulate bytecode-level interleaving of two incrementing threads. */
  function simulateIncrements(options) {
    const opts = options || {};
    const updates = checkInteger(opts.updates === undefined ? 1 : opts.updates, 'updates', MAX_UPDATES);
    const switchEvery = checkInteger(
      opts.switchEvery === undefined ? 2 : opts.switchEvery,
      'switchEvery',
      MAX_SWITCH
    );
    const lock = Boolean(opts.lock);
    const expected = 2 * updates;

    let counter = 0;
    let switches = 0;
    let sinceSwitch = 0;
    let current = 'A';
    const local = {A: null, B: null};
    const base = {A: null, B: null};
    const done = {A: 0, B: 0};
    const phase = {A: 0, B: 0};
    const frames = [];

    frames.push({
      index: 0,
      owner: null,
      op: 'start',
      detail: 'Both threads are ready; thread A holds the GIL.',
      counter: 0,
      local: {A: null, B: null},
      done: {A: 0, B: 0},
      lostNow: 0,
      lostSoFar: 0,
      switches: 0,
      switchAfter: false,
      nextOwner: null,
      note: 'Each increment is LOAD, ADD, STORE. A switch may land between any two bytecodes.'
    });

    let guard = 0;
    while (done.A < updates || done.B < updates) {
      guard += 1;
      if (guard > 4 * MAX_UPDATES * 3 + 10) {
        throw new Error('scheduler failed to terminate');
      }
      if (done[current] >= updates) {
        current = otherThread(current);
        sinceSwitch = 0;
        continue;
      }

      const op = INCREMENT_PHASES[phase[current]].op;
      const owner = current;
      let detail = '';
      let note = '';
      let lostNow = 0;

      if (op === 'LOAD') {
        base[owner] = counter;
        local[owner] = counter;
        detail = owner + ' LOAD counter → ' + counter;
        note = 'Thread ' + owner + ' copied the counter into its private register.';
        phase[owner] = 1;
      } else if (op === 'ADD') {
        local[owner] += 1;
        detail = owner + ' ADD 1 → ' + local[owner];
        note = 'The shared counter is untouched; the running total lives in the register.';
        phase[owner] = 2;
      } else {
        const before = counter;
        lostNow = before - base[owner];
        counter = local[owner];
        done[owner] += 1;
        detail = owner + ' STORE counter = ' + counter;
        if (lostNow > 0) {
          note = 'Thread ' + owner + ' loaded ' + base[owner] + ' but the counter was ' + before
            + '; its stale register leaves the committed count short by ' + lostNow + ' update(s).';
        } else if (lostNow < 0) {
          note = 'Thread ' + owner + ' loaded ' + base[owner] + ', which is ahead of the lowered counter '
            + before + '; this write raises the counter by ' + (-lostNow) + '.';
        } else {
          note = 'The private register is committed to the shared counter.';
        }
        phase[owner] = 0;
      }

      sinceSwitch += 1;
      const other = otherThread(owner);
      let switchAfter = false;
      let nextOwner = null;

      if (done[owner] >= updates) {
        if (done[other] < updates) {
          switchAfter = true;
          nextOwner = other;
        }
      } else if (done[other] < updates) {
        const maySwitch = lock ? op === 'STORE' : true;
        if (maySwitch && sinceSwitch >= switchEvery) {
          switchAfter = true;
          nextOwner = other;
        }
      }

      if (switchAfter) {
        switches += 1;
        current = nextOwner;
        sinceSwitch = 0;
      }

      frames.push({
        index: frames.length,
        owner: owner,
        op: op,
        detail: detail,
        counter: counter,
        local: {A: local.A, B: local.B},
        done: {A: done.A, B: done.B},
        lostNow: lostNow,
        lostSoFar: done.A + done.B - counter,
        switches: switches,
        switchAfter: switchAfter,
        nextOwner: nextOwner,
        note: note
      });
    }

    return {
      updates: updates,
      switchEvery: switchEvery,
      lock: lock,
      expected: expected,
      final: counter,
      lost: expected - counter,
      switches: switches,
      frames: frames
    };
  }

  const runtime = {
    INCREMENT_PHASES: INCREMENT_PHASES,
    simulateIncrements: simulateIncrements
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  function frameRole(owner) {
    if (owner === 'A') return 'active';
    if (owner === 'B') return 'extra';
    return 'default';
  }

  function registerText(value) {
    return value === null || value === undefined ? '—' : String(value);
  }

  function mount(container) {
    const switchInput = container.querySelector('#p12-switch');
    const updatesInput = container.querySelector('#p12-updates');
    const lockInput = container.querySelector('#p12-lock');
    const switchOutput = container.querySelector('#p12-switch-value');
    const updatesOutput = container.querySelector('#p12-updates-value');
    const view = container.querySelector('#p12-view');
    const readoutHost = container.querySelector('#p12-readouts');
    const timelineHost = container.querySelector('#p12-timeline');
    const stepsHost = container.querySelector('#p12-steps');
    const legendHost = container.querySelector('#p12-legend');
    const status = container.querySelector('#p12-status');
    if (!switchInput || !updatesInput || !lockInput || !view || !readoutHost || !timelineHost || !stepsHost) return;

    let model = simulateIncrements({
      updates: Number(updatesInput.value),
      switchEvery: Number(switchInput.value),
      lock: lockInput.checked
    });

    const counterReadout = Lab.readout({label: 'shared counter now', value: '0', tone: 'default'});
    const lostReadout = Lab.readout({label: 'net updates lost', value: '0', tone: 'default'});
    const switchReadout = Lab.readout({label: 'GIL handoffs', value: '0', tone: 'default'});
    const finalReadout = Lab.readout({label: 'final result', value: '—', tone: 'default'});
    readoutHost.append(counterReadout.root, lostReadout.root, switchReadout.root, finalReadout.root);

    function currentScheduleNote() {
      const parts = [];
      parts.push('Two threads, ' + model.updates + ' increment(s) each; expected ' + model.expected + '.');
      parts.push(model.lock
        ? 'The lock is held around every increment, so a switch waits for STORE.'
        : 'No lock: a switch may occur between LOAD, ADD and STORE.');
      parts.push('The switch interval is ' + model.switchEvery + ' bytecode(s) in this model; a real GIL uses a time interval.');
      return parts.join(' ');
    }

    function announce() {
      if (!status) return;
      status.textContent = currentScheduleNote() + ' Step through the timeline to see the committed value.';
    }

    function renderTimeline(frame, index) {
      Lab.clear(timelineHost);
      const rows = model.frames.map(item => {
        const isCurrent = item.index === index;
        const isFuture = item.index > index;
        const ownerLabel = item.owner === null ? '—' : item.owner;
        let marker = '';
        let markerRole = 'default';
        if (isFuture) {
          marker = 'not yet run';
          markerRole = 'inactive';
        } else if (item.op === 'STORE' && item.lostNow > 0) {
          marker = 'lost ' + item.lostNow;
          markerRole = 'error';
        } else if (item.op === 'STORE' && item.lostNow < 0) {
          marker = 'recovered ' + (-item.lostNow);
          markerRole = 'candidate';
        } else if (item.op === 'STORE') {
          marker = 'committed';
          markerRole = 'success';
        } else if (isCurrent) {
          marker = 'current';
          markerRole = 'active';
        }
        if (isCurrent && item.op === 'STORE') marker += ' · current';
        const stateRole = isFuture ? 'inactive' : isCurrent ? 'active' : 'default';
        return Lab.el('tr', isCurrent ? {'aria-current': 'step'} : {},
          Lab.el('td', {class: 'role-' + stateRole, text: String(item.index + 1)}),
          Lab.el('td', {class: 'role-' + (isFuture ? 'inactive' : frameRole(item.owner)), text: ownerLabel}),
          Lab.el('td', {class: 'role-' + stateRole}, [
            Lab.el('code', {text: item.op === 'start' ? 'start' : item.op}),
            item.switchAfter && !isFuture
              ? Lab.el('span', {text: ' → GIL to ' + item.nextOwner})
              : null
          ]),
          Lab.el('td', {text: isFuture ? '—' : String(item.counter)}),
          Lab.el('td', {text: isFuture ? '—' : String(item.lostSoFar)}),
          Lab.el('td', {class: 'role-' + markerRole, text: marker})
        );
      });
      const table = Lab.el('table', {},
        Lab.el('caption', {text: 'Bytecode timeline (step ' + (index + 1) + ' of ' + model.frames.length + ')'}),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {scope: 'col', text: 'step'}),
            Lab.el('th', {scope: 'col', text: 'thread'}),
            Lab.el('th', {scope: 'col', text: 'bytecode'}),
            Lab.el('th', {scope: 'col', text: 'counter'}),
            Lab.el('th', {scope: 'col', text: 'lost'}),
            Lab.el('th', {scope: 'col', text: 'outcome'})
          )
        ),
        Lab.el('tbody', {}, rows)
      );
      timelineHost.append(Lab.el('div', {
        class: 'table-scroll',
        tabindex: '0',
        role: 'region',
        'aria-label': 'GIL bytecode interleaving timeline'
      }, table));
    }

    function renderFrame(frame, index) {
      const isLast = index === model.frames.length - 1;
      counterReadout.set(frame.counter, frame.counter > 0 ? 'active' : 'default');
      lostReadout.set(frame.lostSoFar, frame.lostSoFar > 0 ? 'error' : 'default');
      switchReadout.set(frame.switches);
      finalReadout.set(isLast ? model.final : '—', isLast ? (model.lost > 0 ? 'error' : 'success') : 'default');

      Lab.clear(view);
      const registers = 'A register: ' + registerText(frame.local.A) + ' · B register: ' + registerText(frame.local.B);
      view.append(Lab.card({
        title: frame.op === 'start' ? 'Start' : frame.owner + ' executes ' + frame.op,
        body: [
          Lab.el('p', {}, [Lab.el('strong', {text: 'Bytecode: '}), Lab.el('code', {text: frame.detail})]),
          Lab.el('p', {text: registers}),
          Lab.el('p', {text: frame.note}),
          frame.switchAfter
            ? Lab.el('p', {text: 'The GIL moves to thread ' + frame.nextOwner + ' after this bytecode.'})
            : null
        ],
        caption: isLast
          ? 'Final: ' + model.final + ' committed, expected ' + model.expected + ', lost ' + model.lost + '.'
          : 'The register column is the private value that a switch preserves.'
      }));
      renderTimeline(frame, index);
    }

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'thread A / current row', glyph: 'A'},
        {role: 'extra', label: 'thread B', glyph: 'B'},
        {role: 'success', label: 'clean STORE (committed)', glyph: '✓'},
        {role: 'error', label: 'STORE that discards a committed update', glyph: '✗'},
        {role: 'candidate', label: 'STORE that raises a lowered counter', glyph: '↺'},
        {role: 'inactive', label: 'not yet executed', glyph: '·'}
      ]));
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => model.frames,
      render: renderFrame,
      explain: frame => frame.op === 'start' ? frame.note : frame.detail + ' — ' + frame.note,
      autoplayMs: 900
    });

    function rebuild() {
      if (switchOutput) switchOutput.value = switchInput.value;
      if (updatesOutput) updatesOutput.value = updatesInput.value;
      model = simulateIncrements({
        updates: Number(updatesInput.value),
        switchEvery: Number(switchInput.value),
        lock: lockInput.checked
      });
      announce();
      stepper.setFrames(() => model.frames);
    }

    switchInput.addEventListener('input', rebuild);
    updatesInput.addEventListener('input', rebuild);
    lockInput.addEventListener('change', rebuild);

    if (switchOutput) switchOutput.value = switchInput.value;
    if (updatesOutput) updatesOutput.value = updatesInput.value;
    announce();
  }

  Lab.lessons.internalsConcurrency = runtime;

  Lab.mount('p12-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
