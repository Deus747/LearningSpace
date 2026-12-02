/*!
 * Lesson logic — DSA 11: monotonic stacks and queues.
 *
 * Pure model (Node-safe; no DOM):
 *   nextGreaterFrames(values) -> {result, frames}
 *       result[i] is the next strictly greater value or -1. Each frame after
 *       processing index i carries:
 *       {index, stack, result, resolved, popped, message}
 *       `stack` holds indices with strictly decreasing values, bottom first.
 *   dailyTemperaturesFrames(values) -> {result, frames}
 *       result[i] is the number of days until a strictly warmer day, or 0.
 *       Frame shape matches nextGreaterFrames.
 *   slidingMaxFrames(values, k) -> {result, frames}
 *       result holds the maximum of every length-k window. Frame:
 *       {index, deque, max, result, expired, popped, message}
 *       `deque` holds indices with decreasing values, front first; the front
 *       is the current maximum and the back is the newest index.
 *
 * All three are O(n) in time: an index enters and leaves its structure at most
 * once. Auxiliary space is O(n) for the stack and O(k) for the deque.
 *
 * DOM (requires core.js, array-viz.js and tree-viz.js):
 *   Mounts #monotonic-lab once: scenario select, values input, window slider,
 *   ArrayView, QueueStackView, readouts, Lab.Stepper, legend and live status.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  function assertValues(values) {
    if (!Array.isArray(values)) throw new TypeError('values must be an array');
    for (const value of values) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError('values must contain finite numbers');
      }
    }
  }

  function assertWindow(k, n) {
    if (!Number.isInteger(k) || k < 1) throw new RangeError('k must be a positive integer');
    if (n > 0 && k > n) throw new RangeError('k must not exceed the array length');
  }

  function blank(n) {
    return new Array(n).fill(null);
  }

  function stackMessage(index, values, popped, resolvedValue) {
    if (popped.length === 0) {
      return 'i=' + index + ' (value ' + values[index] +
        '): no smaller value on top, so nothing is resolved; push ' + index + '.';
    }
    return 'i=' + index + ' (value ' + values[index] + '): pop ' + popped.join(', ') +
      ' because their values are smaller; their answer is ' + resolvedValue +
      '; push ' + index + '.';
  }

  /* ------------------------------------------------------------------ *
   * Next greater element
   * ------------------------------------------------------------------ */

  function nextGreaterFrames(values) {
    assertValues(values);
    const n = values.length;
    const result = blank(n);
    const stack = [];
    const frames = [];

    for (let index = 0; index < n; index += 1) {
      const popped = [];
      while (stack.length > 0 && values[stack[stack.length - 1]] < values[index]) {
        const gone = stack.pop();
        result[gone] = values[index];
        popped.push(gone);
      }
      stack.push(index);
      frames.push({
        index: index,
        stack: stack.slice(),
        result: result.slice(),
        resolved: popped.slice(),
        popped: popped,
        message: stackMessage(index, values, popped, values[index])
      });
    }

    return {
      result: result.map(function (value) { return value === null ? -1 : value; }),
      frames: frames
    };
  }

  /* ------------------------------------------------------------------ *
   * Daily temperatures
   * ------------------------------------------------------------------ */

  function dailyTemperaturesFrames(values) {
    assertValues(values);
    const n = values.length;
    const result = blank(n);
    const stack = [];
    const frames = [];

    for (let index = 0; index < n; index += 1) {
      const popped = [];
      while (stack.length > 0 && values[stack[stack.length - 1]] < values[index]) {
        const gone = stack.pop();
        result[gone] = index - gone;
        popped.push(gone);
      }
      stack.push(index);
      const wait = popped.length === 0
        ? 'no waiting day is resolved'
        : popped.map(function (gone) { return 'day ' + gone + ' waits ' + (index - gone) + ' day' + (index - gone === 1 ? '' : 's'); }).join(', ');
      frames.push({
        index: index,
        stack: stack.slice(),
        result: result.slice(),
        resolved: popped.slice(),
        popped: popped,
        message: 'Day ' + index + ' (temperature ' + values[index] + '): ' + wait +
          '; push ' + index + '.'
      });
    }

    return {
      result: result.map(function (value) { return value === null ? 0 : value; }),
      frames: frames
    };
  }

  /* ------------------------------------------------------------------ *
   * Sliding-window maximum
   * ------------------------------------------------------------------ */

  function slidingMaxFrames(values, k) {
    assertValues(values);
    assertWindow(k, values.length);
    const n = values.length;
    if (n === 0) return {result: [], frames: []};

    const result = [];
    const deque = [];
    const frames = [];

    for (let index = 0; index < n; index += 1) {
      const lo = index - k + 1;
      const expired = [];
      while (deque.length > 0 && deque[0] < lo) expired.push(deque.shift());
      const popped = [];
      while (deque.length > 0 && values[deque[deque.length - 1]] <= values[index]) {
        popped.push(deque.pop());
      }
      deque.push(index);
      const full = index >= k - 1;
      const max = full ? values[deque[0]] : null;
      result.push(max);

      const actions = [];
      if (expired.length > 0) {
        actions.push('drop ' + expired.join(', ') + ' from the front (outside window [' + lo + '..' + index + '])');
      }
      if (popped.length > 0) {
        actions.push('pop ' + popped.join(', ') + ' from the back (not larger than ' + values[index] + ')');
      }
      actions.push('push ' + index);
      if (max !== null) actions.push('max = ' + max);

      frames.push({
        index: index,
        deque: deque.slice(),
        max: max,
        result: result.slice(),
        expired: expired,
        popped: popped,
        message: 'right=' + index + ': ' + actions.join('; ') + '.'
      });
    }

    return {result: result.slice(k - 1), frames: frames};
  }

  Lab.lessons.monotonicStacksQueues = {
    nextGreaterFrames: nextGreaterFrames,
    dailyTemperaturesFrames: dailyTemperaturesFrames,
    slidingMaxFrames: slidingMaxFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const DEFAULTS = {
    greater: {values: '2, 1, 2, 4, 3', k: 3},
    daily: {values: '73, 74, 75, 71, 69, 72, 76, 73', k: 3},
    window: {values: '1, 3, -1, -3, 5, 3, 6, 7', k: 3}
  };

  function parseValues(text) {
    const parts = String(text).split(/[\s,]+/).filter(function (part) { return part !== ''; });
    if (parts.length === 0) return null;
    return parts.map(function (part) {
      const value = Number(part);
      if (!Number.isFinite(value)) throw new Error('"' + part + '" is not a number');
      return value;
    });
  }

  function mountMonotonic(host) {
    const scenarioSelect = host.querySelector('#monotonic-scenario');
    const valuesInput = host.querySelector('#monotonic-values');
    const applyButton = host.querySelector('#monotonic-apply');
    const resetButton = host.querySelector('#monotonic-reset');
    const kRow = host.querySelector('#monotonic-k-row');
    const kInput = host.querySelector('#monotonic-k');
    const kValue = host.querySelector('#monotonic-k-value');
    const arrayHost = host.querySelector('#monotonic-array');
    const stackHost = host.querySelector('#monotonic-stack');
    const readoutHost = host.querySelector('#monotonic-readouts');
    const legendHost = host.querySelector('#monotonic-legend');
    const stepsHost = host.querySelector('#monotonic-steps');
    const statusEl = host.querySelector('#monotonic-status');
    if (!scenarioSelect || !valuesInput || !arrayHost || !stackHost || !readoutHost || !stepsHost) return;

    const arrayView = new Lab.ArrayView(arrayHost, {showIndices: true, wrap: true, maxPerRow: 12});
    let stackView = null;
    let stackKind = null;
    let state = null;

    function ensureStackView(kind, label) {
      if (stackView && stackKind === kind) {
        if (stackView.options && stackView.options.label !== label) {
          stackView.options.label = label;
          stackView.headingEl.textContent = label;
        }
        return;
      }
      if (stackView) stackView.destroy();
      stackView = new Lab.QueueStackView(stackHost, {kind: kind, label: label});
      stackKind = kind;
    }

    function setLegend(scenario) {
      if (!legendHost) return;
      Lab.clear(legendHost);
      legendHost.append(Lab.legend(scenario === 'window'
        ? [
            {role: 'active', label: 'right end just added', glyph: '●'},
            {role: 'candidate', label: 'inside the window and on the deque', glyph: '◐'},
            {role: 'success', label: 'deque front: position of the maximum', glyph: '✓'},
            {role: 'inactive', label: 'left of the window: expired', glyph: '–'},
            {role: 'default', label: 'not reached yet', glyph: '·'}
          ]
        : [
            {role: 'active', label: 'current index', glyph: '●'},
            {role: 'candidate', label: 'waiting on the stack', glyph: '◐'},
            {role: 'success', label: 'answer resolved by this value', glyph: '✓'},
            {role: 'default', label: 'not processed yet', glyph: '·'}
          ]));
    }

    function clearReadouts() {
      Lab.clear(readoutHost);
    }

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function outputText(result) {
      return '[' + result.map(function (value) {
        return value === null ? '–' : String(value);
      }).join(', ') + ']';
    }

    function paint(frame) {
      if (!state) return;
      const values = state.values;
      const scenario = state.scenario;
      const members = frame ? (scenario === 'window' ? frame.deque : frame.stack) : [];
      const roles = {};
      const badges = {};
      const pointers = [];

      for (let index = 0; index < values.length; index += 1) {
        roles[index] = 'default';
      }
      if (frame) {
        if (scenario === 'window') {
          const lo = frame.index - state.k + 1;
          for (let index = 0; index < values.length; index += 1) {
            if (index < lo) roles[index] = 'inactive';
          }
          members.forEach(function (index) {
            roles[index] = 'candidate';
          });
          if (members.length > 0) {
            roles[members[0]] = 'success';
            badges[members[0]] = 'max';
          }
          roles[frame.index] = 'active';
          pointers.push({index: frame.index, label: 'right', role: 'active', side: 'top'});
        } else {
          frame.result.forEach(function (value, index) {
            if (value !== null) {
              roles[index] = 'success';
              badges[index] = '✓';
            }
          });
          members.forEach(function (index) {
            roles[index] = 'candidate';
          });
          roles[frame.index] = 'active';
          pointers.push({index: frame.index, label: 'i', role: 'active', side: 'top'});
        }
      }

      arrayView.update({
        values: values.map(String),
        roles: roles,
        badges: badges,
        pointers: pointers,
        caption: frame
          ? frame.message + ' Result so far: ' + outputText(frame.result) + '.'
          : 'No frame to show.'
      });

      if (scenario === 'window') {
        ensureStackView('queue', 'Monotonic deque — indices, front = maximum');
      } else {
        ensureStackView('stack', 'Monotonic stack — indices, bottom to top');
      }

      const stackRoles = {};
      if (members.length > 0) {
        if (scenario === 'window') {
          stackRoles[0] = 'success';
          if (members.length > 1) stackRoles[members.length - 1] = 'active';
        } else {
          stackRoles[members.length - 1] = 'active';
          members.forEach(function (_index, position) {
            if (position !== members.length - 1) stackRoles[position] = 'candidate';
          });
        }
      }
      stackView.update({
        items: members.map(String),
        roles: stackRoles,
        caption: members.length === 0
          ? (scenario === 'window'
            ? 'Empty: no index is inside the window yet.'
            : 'Empty: no index is waiting for a greater value.')
          : (scenario === 'window'
            ? 'Indices with decreasing values; front ' + members[0] + ' is the maximum of the last window.'
            : 'Indices with decreasing values; the top is index ' + members[members.length - 1] + '.')
      });

      clearReadouts();
      addReadout(scenario === 'window' ? 'right' : 'current index', frame ? String(frame.index) : '—', 'active');
      addReadout(scenario === 'window' ? 'deque size' : 'stack size', String(members.length), 'candidate');
      if (scenario === 'window') {
        addReadout('window max', frame && frame.max !== null ? String(frame.max) : 'not full', frame && frame.max !== null ? 'success' : 'inactive');
      } else if (scenario === 'daily') {
        addReadout('waiting days', String(members.length), 'candidate');
      } else {
        addReadout('resolved now', frame ? String(frame.resolved.length) : '0', 'success');
      }
      addReadout('answers so far', frame ? outputText(frame.result) : '[]', 'extra');
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function syncWindowControls(n) {
      if (!kInput || !kRow) return;
      kRow.hidden = scenarioSelect.value !== 'window';
      kInput.max = String(Math.max(1, n));
      let k = Number(kInput.value);
      if (!Number.isInteger(k) || k < 1) k = 1;
      if (k > n && n > 0) k = n;
      kInput.value = String(k);
      if (kValue) kValue.textContent = String(k);
    }

    function refresh() {
      const scenario = scenarioSelect.value;
      setLegend(scenario);
      let values;
      try {
        values = parseValues(valuesInput.value);
      } catch (error) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = error.message + ' Use comma-separated numbers.';
        return;
      }
      if (values === null) {
        stepper.setFrames([]);
        if (statusEl) statusEl.textContent = 'Enter at least one number, for example 2, 1, 2, 4, 3.';
        return;
      }

      syncWindowControls(values.length);

      if (scenario === 'window') {
        const k = Number(kInput.value);
        const result = slidingMaxFrames(values, k);
        state = {scenario: scenario, values: values, k: k, result: result};
        stepper.setFrames(result.frames);
        if (statusEl) {
          statusEl.textContent = 'Sliding maximum for k = ' + k + ': every index enters and leaves the deque once, so the whole scan is O(n).';
        }
        return;
      }

      if (scenario === 'daily') {
        const result = dailyTemperaturesFrames(values);
        state = {scenario: scenario, values: values, k: 0, result: result};
        stepper.setFrames(result.frames);
        if (statusEl) {
          statusEl.textContent = 'Daily temperatures: the stack holds days still waiting for a strictly warmer day; each day is pushed and popped once.';
        }
        return;
      }

      const result = nextGreaterFrames(values);
      state = {scenario: 'greater', values: values, k: 0, result: result};
      stepper.setFrames(result.frames);
      if (statusEl) {
        statusEl.textContent = 'Next greater element: keep indices whose values still decrease; a new value pops every smaller top and becomes their answer.';
      }
    }

    function useScenario(scenario) {
      const preset = DEFAULTS[scenario] || DEFAULTS.greater;
      scenarioSelect.value = scenario;
      valuesInput.value = preset.values;
      if (kInput) kInput.value = String(preset.k);
      refresh();
    }

    scenarioSelect.addEventListener('change', function () {
      useScenario(scenarioSelect.value);
    });
    if (applyButton) applyButton.addEventListener('click', refresh);
    valuesInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        refresh();
      }
    });
    if (kInput) {
      kInput.addEventListener('input', function () {
        if (kValue) kValue.textContent = kInput.value;
        if (scenarioSelect.value === 'window') refresh();
      });
    }
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        useScenario('greater');
      });
    }

    useScenario('greater');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('monotonic-lab', mountMonotonic);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
