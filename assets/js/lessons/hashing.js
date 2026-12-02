/*!
 * Lesson logic — DSA 03: hashing, hash maps and hash sets.
 *
 * Pure logic (Node-safe, no DOM):
 *   hashIndex(key, size) -> number
 *       Non-negative key mod size. Throws on a non-integer key or size < 1.
 *   emptyTable(size) -> Array<null>
 *   loadFactor(table) -> number
 *       Occupied slots / table length, 0 for an empty array.
 *   probeLookup(table, key) -> {found, index, probes, frames}
 *       Linear probing. Stops at the first empty slot; probes at most m slots.
 *   insertKey(table, key) -> {table, inserted, index, probes, reason, frames}
 *       Pure: returns a new table. Reasons: 'inserted', 'duplicate', 'full'.
 *   ACTIONS -> {action: human-readable decision label}.
 *   buildFrames(table, operation, key) -> lookup or insert result.
 *
 *   Frame = {table, index, value, key, probes, action, message}. `table` is a
 *   snapshot, so the stepper can replay a probe without the live table.
 *
 * DOM (requires core.js and array-viz.js):
 *   Mounts #hashing-lab once: size/key/operation controls, Lab.ArrayView table,
 *   Lab.Stepper probe trace, probe log, readouts, status and legend.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const ACTIONS = {
    collision: 'occupied by another key — continue',
    match: 'key found',
    empty: 'empty slot — key absent',
    inserted: 'inserted here',
    duplicate: 'key already present',
    full: 'table full — no free slot',
    absent: 'all slots probed — key absent'
  };

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  function readTable(table) {
    if (!Array.isArray(table) || table.length === 0) {
      throw new TypeError('table must be a non-empty array');
    }
    return table;
  }

  function hashIndex(key, size) {
    const slots = Number(size);
    if (!Number.isInteger(slots) || slots < 1) {
      throw new RangeError('table size must be a positive integer');
    }
    const value = Number(key);
    if (!Number.isInteger(value)) {
      throw new TypeError('key must be an integer');
    }
    return ((value % slots) + slots) % slots;
  }

  function emptyTable(size) {
    const slots = Number(size);
    if (!Number.isInteger(slots) || slots < 1) {
      throw new RangeError('table size must be a positive integer');
    }
    return new Array(slots).fill(null);
  }

  function loadFactor(table) {
    if (!Array.isArray(table)) throw new TypeError('table must be an array');
    if (table.length === 0) return 0;
    let occupied = 0;
    for (const value of table) if (value !== null) occupied += 1;
    return occupied / table.length;
  }

  function frameOf(table, index, value, key, probes, action, message) {
    return {
      table: table.slice(),
      index: index,
      value: value,
      key: key,
      probes: probes,
      action: action,
      message: message
    };
  }

  function probeLookup(table, key) {
    const source = readTable(table);
    const size = source.length;
    const start = hashIndex(key, size);
    const frames = [];

    for (let step = 0; step < size; step += 1) {
      const index = (start + step) % size;
      const value = source[index];
      const probes = step + 1;
      if (value === null) {
        frames.push(frameOf(source, index, value, key, probes, 'empty',
          'Probe ' + probes + ': slot ' + index + ' is empty. Key ' + key +
          ' is absent, so the scan stops.'));
        return {found: false, index: null, probes: probes, frames: frames};
      }
      if (value === key) {
        frames.push(frameOf(source, index, value, key, probes, 'match',
          'Probe ' + probes + ': slot ' + index + ' holds ' + key + '. Found.'));
        return {found: true, index: index, probes: probes, frames: frames};
      }
      const next = (index + 1) % size;
      frames.push(frameOf(source, index, value, key, probes, 'collision',
        'Probe ' + probes + ': slot ' + index + ' holds ' + value +
        ', not ' + key + '. Continue at slot ' + next + '.'));
    }

    frames.push(frameOf(source, null, null, key, size, 'absent',
      'All ' + size + ' slots were probed without an empty slot. Key ' + key +
      ' is absent and the table is full.'));
    return {found: false, index: null, probes: size, frames: frames};
  }

  function insertKey(table, key) {
    const source = readTable(table);
    const size = source.length;
    const start = hashIndex(key, size);
    const working = source.slice();
    const frames = [];

    for (let step = 0; step < size; step += 1) {
      const index = (start + step) % size;
      const value = working[index];
      const probes = step + 1;
      if (value === key) {
        frames.push(frameOf(working, index, value, key, probes, 'duplicate',
          'Probe ' + probes + ': slot ' + index + ' already holds ' + key +
          '. Nothing is inserted.'));
        return {
          table: working, inserted: false, index: index, probes: probes,
          reason: 'duplicate', frames: frames
        };
      }
      if (value === null) {
        working[index] = key;
        frames.push(frameOf(working, index, key, key, probes, 'inserted',
          'Probe ' + probes + ': slot ' + index + ' is empty. Insert ' + key + ' here.'));
        return {
          table: working, inserted: true, index: index, probes: probes,
          reason: 'inserted', frames: frames
        };
      }
      const next = (index + 1) % size;
      frames.push(frameOf(working, index, value, key, probes, 'collision',
        'Probe ' + probes + ': slot ' + index + ' holds ' + value +
        ', not ' + key + '. Continue at slot ' + next + '.'));
    }

    frames.push(frameOf(working, null, null, key, size, 'full',
      'All ' + size + ' slots are occupied. Key ' + key +
      ' cannot be inserted until the table grows or an entry is removed.'));
    return {
      table: working, inserted: false, index: null, probes: size,
      reason: 'full', frames: frames
    };
  }

  function buildFrames(table, operation, key) {
    if (operation === 'lookup') return probeLookup(table, key);
    if (operation === 'insert') return insertKey(table, key);
    throw new RangeError('Unknown operation: ' + operation);
  }

  Lab.lessons.hashing = {
    ACTIONS: ACTIONS,
    hashIndex: hashIndex,
    emptyTable: emptyTable,
    loadFactor: loadFactor,
    probeLookup: probeLookup,
    insertKey: insertKey,
    buildFrames: buildFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const EXAMPLE_KEYS = [10, 22, 31, 4, 15, 28];

  function mountHashing(host) {
    const sizeSelect = host.querySelector('#hashing-size');
    const keyInput = host.querySelector('#hashing-key');
    const operationSelect = host.querySelector('#hashing-operation');
    const traceButton = host.querySelector('#hashing-trace');
    const exampleButton = host.querySelector('#hashing-example');
    const clearButton = host.querySelector('#hashing-clear');
    const viewHost = host.querySelector('#hashing-view');
    const stepsHost = host.querySelector('#hashing-steps');
    const logHost = host.querySelector('#hashing-log');
    const readoutHost = host.querySelector('#hashing-readouts');
    const statusEl = host.querySelector('#hashing-status');
    const legendHost = host.querySelector('#hashing-legend');
    if (!sizeSelect || !keyInput || !operationSelect || !traceButton || !viewHost ||
        !stepsHost || !logHost || !readoutHost || !statusEl || !legendHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true, wrap: true, maxPerRow: 11});
    let table = emptyTable(7);
    for (const key of EXAMPLE_KEYS) table = insertKey(table, key).table;
    let frames = [];
    let activeKey = 17;

    legendHost.append(Lab.legend([
      {role: 'active', label: 'slot being probed', glyph: '→'},
      {role: 'candidate', label: 'earlier probe / duplicate', glyph: '?'},
      {role: 'success', label: 'found or inserted', glyph: '✓'},
      {role: 'error', label: 'stop: empty slot or full table', glyph: '✗'},
      {role: 'inactive', label: 'empty slot', glyph: '·'}
    ]));

    function actionGlyph(action) {
      if (action === 'match' || action === 'inserted') return '✓';
      if (action === 'collision') return '?';
      if (action === 'empty') return '✗';
      if (action === 'duplicate') return '=';
      if (action === 'full' || action === 'absent') return '✗';
      return '·';
    }

    function actionRole(action) {
      if (action === 'match' || action === 'inserted') return 'success';
      if (action === 'collision') return 'active';
      if (action === 'duplicate') return 'candidate';
      if (action === 'empty' || action === 'full' || action === 'absent') return 'error';
      return 'default';
    }

    function renderLog(upto) {
      const visible = frames.slice(0, upto + 1);
      const body = visible.map(function (frame, position) {
        const holds = frame.action === 'full' || frame.action === 'absent'
          ? '–'
          : frame.value === null ? 'empty' : String(frame.value);
        return Lab.el('tr', {},
          Lab.el('td', {'data-label': 'probe', text: String(position + 1)}),
          Lab.el('td', {'data-label': 'slot', text: frame.index === null ? '–' : String(frame.index)}),
          Lab.el('td', {'data-label': 'holds', text: holds}),
          Lab.el('td', {'data-label': 'decision', text: ACTIONS[frame.action] || frame.action})
        );
      });
      Lab.clear(logHost);
      logHost.append(Lab.el('table', {},
        Lab.el('caption', {text: 'Probe log for key ' + activeKey}),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 'probe'}),
            Lab.el('th', {text: 'slot'}),
            Lab.el('th', {text: 'holds'}),
            Lab.el('th', {text: 'decision'})
          )
        ),
        Lab.el('tbody', {}, body)
      ));
    }

    function renderReadouts(frame) {
      const size = table.length;
      Lab.clear(readoutHost);
      readoutHost.append(
        Lab.readout({
          label: 'h(' + activeKey + ') = ' + activeKey + ' mod ' + size,
          value: String(hashIndex(activeKey, size)),
          tone: 'active'
        }).root,
        Lab.readout({
          label: 'probes so far',
          value: String(frame ? frame.probes : 0),
          tone: frame && frame.action === 'collision' ? 'candidate' : 'default'
        }).root,
        Lab.readout({
          label: 'load factor α = n / m',
          value: loadFactor(frame ? frame.table : table).toFixed(3),
          tone: 'default'
        }).root,
        Lab.readout({
          label: 'current decision',
          value: frame ? (ACTIONS[frame.action] || frame.action) : 'not started',
          tone: frame ? actionRole(frame.action) : 'default'
        }).root
      );
    }

    function paint(frame, index, total) {
      if (!frame) {
        view.update({values: [], caption: 'No frames available.'});
        renderLog(-1);
        renderReadouts(null);
        return;
      }
      const roles = {};
      const badges = {};
      const seen = {};
      for (let slot = 0; slot < frame.table.length; slot += 1) {
        if (frame.table[slot] === null) roles[slot] = 'inactive';
      }
      for (const earlier of frames.slice(0, index + 1)) {
        if (earlier.index !== null) seen[earlier.index] = true;
      }
      for (const slot of Object.keys(seen)) {
        if (roles[slot] !== 'inactive') roles[slot] = 'candidate';
      }
      if (frame.index !== null) {
        roles[frame.index] = actionRole(frame.action);
        badges[frame.index] = actionGlyph(frame.action);
      }
      view.update({
        values: frame.table.map(function (value) {
          return value === null ? '·' : value;
        }),
        roles: roles,
        badges: badges,
        pointers: frame.index === null ? [] : [{
          index: frame.index,
          label: 'probe ' + frame.probes,
          role: actionRole(frame.action),
          side: 'top'
        }],
        caption: frame.message
      });
      renderLog(index);
      renderReadouts(frame);
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint,
      explain: function (frame) {
        return frame ? frame.message : 'No frames available.';
      },
      autoplayMs: 1200
    });

    function trace() {
      const size = Number(sizeSelect.value);
      if (table.length !== size) table = emptyTable(size);
      const rawKey = String(keyInput.value).trim();
      if (rawKey === '') {
        statusEl.textContent = 'Enter a whole-number key.';
        return;
      }
      const key = Number(rawKey);
      if (!Number.isInteger(key)) {
        statusEl.textContent = 'Enter a whole-number key.';
        return;
      }
      activeKey = key;
      const operation = operationSelect.value;
      let result;
      try {
        result = buildFrames(table, operation, key);
      } catch (error) {
        statusEl.textContent = error.message;
        return;
      }
      if (operation === 'insert' && result.inserted) table = result.table;
      frames = result.frames;
      stepper.setFrames(frames);
      if (operation === 'insert') {
        statusEl.textContent = result.reason === 'inserted'
          ? 'Inserted ' + key + ' at slot ' + result.index + ' after ' + result.probes +
            ' probe' + (result.probes === 1 ? '' : 's') + '. The table now holds ' +
            table.filter(value => value !== null).length + ' of ' + table.length + ' slots.'
          : result.reason === 'duplicate'
            ? 'Key ' + key + ' is already present; the table is unchanged.'
            : 'The table is full; ' + key + ' was not inserted.';
      } else {
        statusEl.textContent = result.found
          ? 'Found ' + key + ' at slot ' + result.index + ' after ' + result.probes +
            ' probe' + (result.probes === 1 ? '' : 's') + '.'
          : 'Key ' + key + ' is absent after ' + result.probes +
            ' probe' + (result.probes === 1 ? '' : 's') +
            (result.frames[result.frames.length - 1].action === 'empty'
              ? '; the scan stopped at an empty slot.'
              : '; the table is full.');
      }
    }

    if (exampleButton) {
      exampleButton.addEventListener('click', function () {
        sizeSelect.value = '7';
        table = emptyTable(7);
        for (const key of EXAMPLE_KEYS) table = insertKey(table, key).table;
        keyInput.value = '17';
        operationSelect.value = 'lookup';
        trace();
      });
    }
    if (clearButton) {
      clearButton.addEventListener('click', function () {
        table = emptyTable(Number(sizeSelect.value));
        trace();
      });
    }
    traceButton.addEventListener('click', trace);
    keyInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        trace();
      }
    });
    sizeSelect.addEventListener('change', function () {
      table = emptyTable(Number(sizeSelect.value));
      trace();
    });

    trace();
  }

  Lab.mount('hashing-lab', mountHashing);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
