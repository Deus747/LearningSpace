/*!
 * Lesson logic — Python P03: strings and string manipulation.
 *
 * Pure logic (Node-safe, no DOM):
 *   characters(text) -> string[]          code points, not UTF-16 code units.
 *   normalizeSlice(n, parts) -> {start, stop, step}
 *       parts = {start?, stop?, step?}; null/undefined means "use the default".
 *       Mirrors Python's slice normalisation for a sequence of length n.
 *   sliceIndices(n, parts) -> number[]    indices in visiting order.
 *   sliceString(text, parts) -> string    the actual Python slice result.
 *   joinStrings(parts, separator = '') -> string
 *       Python's separator.join(parts); rejects non-string members.
 *   concatTrace(parts) -> {joined, steps, copiedChars, joinedChars}
 *       Models repeated result += part: each step copies the whole new string.
 *       `copiedChars` is the total characters written; `joinedChars` is the
 *       length of the final string, which is what one join writes.
 *
 * DOM (requires core.js, array-viz.js and a document):
 *   Mounts #py-strings-lab once: text field, start/stop/step inputs, preset
 *   selector, Lab.ArrayView character strip, readouts, status and legend.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  function characters(text) {
    return Array.from(String(text));
  }

  function clampPositive(index, n) {
    const value = index < 0 ? n + index : index;
    return Math.min(Math.max(value, 0), n);
  }

  function clampNegative(index, n) {
    const value = index < 0 ? n + index : index;
    return Math.min(Math.max(value, -1), n - 1);
  }

  function readBound(value, name) {
    if (value === undefined || value === null) return null;
    const number = Number(value);
    if (!Number.isInteger(number)) {
      throw new TypeError('slice ' + name + ' must be an integer');
    }
    return number;
  }

  function normalizeSlice(n, parts) {
    const length = Number(n);
    if (!Number.isInteger(length) || length < 0) {
      throw new RangeError('length must be a non-negative integer');
    }
    const p = parts || {};
    const step = p.step === undefined || p.step === null ? 1 : readBound(p.step, 'step');
    if (step === 0) throw new RangeError('slice step cannot be zero');
    const start = readBound(p.start, 'start');
    const stop = readBound(p.stop, 'stop');

    if (step > 0) {
      return {
        start: start === null ? 0 : clampPositive(start, length),
        stop: stop === null ? length : clampPositive(stop, length),
        step: step
      };
    }
    return {
      start: start === null ? length - 1 : clampNegative(start, length),
      stop: stop === null ? -1 : clampNegative(stop, length),
      step: step
    };
  }

  function sliceIndices(n, parts) {
    const slice = normalizeSlice(n, parts);
    const out = [];
    if (slice.step > 0) {
      for (let index = slice.start; index < slice.stop; index += slice.step) out.push(index);
    } else {
      for (let index = slice.start; index > slice.stop; index += slice.step) out.push(index);
    }
    return out;
  }

  function sliceString(text, parts) {
    const chars = characters(text);
    return sliceIndices(chars.length, parts).map(function (index) {
      return chars[index];
    }).join('');
  }

  function joinStrings(parts, separator) {
    const sep = separator === undefined || separator === null ? '' : separator;
    if (typeof sep !== 'string') throw new TypeError('separator must be a string');
    if (!Array.isArray(parts)) throw new TypeError('parts must be an array');
    for (const part of parts) {
      if (typeof part !== 'string') throw new TypeError('join() argument must be str');
    }
    return parts.join(sep);
  }

  function concatTrace(parts) {
    if (!Array.isArray(parts)) throw new TypeError('parts must be an array');
    let current = '';
    let length = 0;
    let copiedChars = 0;
    const steps = [];
    for (const part of parts) {
      if (typeof part !== 'string') throw new TypeError('concatenation needs strings');
      current += part;
      length += characters(part).length;
      copiedChars += length;
      steps.push({after: current, length: length, copied: length});
    }
    return {
      joined: current,
      steps: steps,
      copiedChars: copiedChars,
      joinedChars: length
    };
  }

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  function readIndex(input) {
    const raw = String(input.value).trim();
    if (raw === '') return null;
    const value = Number(raw);
    if (!Number.isInteger(value)) {
      throw new TypeError('Enter a whole number, or leave the box blank for the default.');
    }
    return value;
  }

  function expressionText(start, stop, step) {
    const startText = start === null ? '' : String(start);
    const stopText = stop === null ? '' : String(stop);
    const stepText = step === null || step === 1 ? '' : ':' + step;
    return 's[' + startText + ':' + stopText + stepText + ']';
  }

  function mountStrings() {
    if (typeof document === 'undefined') return;
    const root = document.getElementById('py-strings-lab');
    if (!root) return;

    const textInput = root.querySelector('#py-strings-text');
    const startInput = root.querySelector('#py-strings-start');
    const stopInput = root.querySelector('#py-strings-stop');
    const stepInput = root.querySelector('#py-strings-step');
    const presetSelect = root.querySelector('#py-strings-preset');
    const resetButton = root.querySelector('#py-strings-reset');
    const viewHost = root.querySelector('#py-strings-view');
    const readoutHost = root.querySelector('#py-strings-readouts');
    const statusEl = root.querySelector('#py-strings-status');
    const legendHost = root.querySelector('#py-strings-legend');
    if (!textInput || !startInput || !stopInput || !stepInput || !viewHost || !readoutHost) return;

    const view = new Lab.ArrayView(viewHost, {showIndices: true, wrap: true, maxPerRow: 12});
    const stepperHost = root.querySelector('#py-strings-steps');
    let current = null;

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'current index', glyph: '▶'},
        {role: 'success', label: 'already visited (or selected)', glyph: '✓'},
        {role: 'candidate', label: 'still to visit', glyph: '?'},
        {role: 'inactive', label: 'not selected', glyph: '·'}
      ]));
    }

    function setReadout(label, value, tone) {
      const readout = Lab.readout({label: label, value: value, tone: tone || 'default'});
      readoutHost.append(readout.root);
    }

    function sliceFrames(snapshot) {
      return snapshot.indices.map(function (index, order) {
        return {
          index: index,
          order: order,
          total: snapshot.indices.length,
          char: snapshot.chars[index]
        };
      });
    }

    function paint(frame) {
      if (!current) return;
      const order = frame ? frame.order : -1;
      const visited = order < 0 ? current.indices.length : order;
      const roles = {};
      const badges = {};
      for (let index = 0; index < current.chars.length; index += 1) roles[index] = 'inactive';
      current.indices.forEach(function (index, position) {
        roles[index] = position < visited ? 'success' : position === order ? 'active' : 'candidate';
        badges[index] = String(position + 1);
      });
      const pointers = order >= 0
        ? [{index: current.indices[order], label: 'current', role: 'active', side: 'top'}]
        : [];
      view.update({
        values: current.display,
        roles: roles,
        badges: badges,
        pointers: pointers,
        caption: order >= 0
          ? current.expr + ': visit ' + (order + 1) + ' of ' + current.indices.length +
            ', index ' + current.indices[order] + ' holds ' + JSON.stringify(current.chars[current.indices[order]]) + '.'
          : current.expr + ' selects ' + current.indices.length + ' character(s).'
      });
    }

    const stepper = stepperHost ? Lab.Stepper(stepperHost, {
      frames: [],
      render: paint,
      explain: function (frame) {
        if (!frame) return 'No selected indices to step through.';
        return 'Visit ' + (frame.order + 1) + ' of ' + frame.total + ': index ' +
          frame.index + ' holds ' + JSON.stringify(frame.char) + '.';
      }
    }) : null;

    function update() {
      const text = textInput.value;
      const chars = characters(text);
      const display = chars.map(function (char) { return char === ' ' ? '␠' : char; });
      let start = null;
      let stop = null;
      let step = null;

      Lab.clear(readoutHost);
      try {
        start = readIndex(startInput);
        stop = readIndex(stopInput);
        step = readIndex(stepInput);
        if (step === 0) throw new RangeError('slice step cannot be zero');

        const normalized = normalizeSlice(chars.length, {start: start, stop: stop, step: step});
        const indices = sliceIndices(chars.length, {start: start, stop: stop, step: step});
        const result = indices.map(function (index) { return chars[index]; }).join('');
        const expr = expressionText(start, stop, step);

        current = {
          chars: chars,
          display: display,
          indices: indices,
          expr: expr
        };
        if (stepper) {
          stepper.setFrames(sliceFrames(current));
          if (current.indices.length === 0) paint(null);
        } else {
          paint(null);
        }

        setReadout('slice result', JSON.stringify(result), indices.length ? 'success' : 'inactive');
        setReadout('characters selected', String(indices.length), indices.length ? 'success' : 'inactive');
        setReadout('normalised start', String(normalized.start));
        setReadout('normalised stop', String(normalized.stop));
        setReadout('step', String(normalized.step));

        if (statusEl) {
          const shown = indices.length > 14
            ? indices.slice(0, 14).join(', ') + ', …'
            : indices.join(', ');
          const direction = normalized.step > 0 ? 'moves right' : 'moves left';
          statusEl.textContent = expr + ' selects [' + shown + '] and returns ' +
            JSON.stringify(result) + '. Step ' + normalized.step + ' ' + direction +
            '; the normalised stop is ' + normalized.stop + '.';
        }
      } catch (error) {
        const message = error.message === 'slice step cannot be zero'
          ? 'step 0 is invalid: Python raises ValueError (slice step cannot be zero).'
          : error.message;
        current = null;
        if (stepper) stepper.setFrames([]);
        view.update({
          values: display,
          roles: {},
          caption: 'No valid slice: ' + message
        });
        setReadout('slice result', '—', 'error');
        setReadout('characters selected', '—', 'error');
        setReadout('normalised start', '—');
        setReadout('normalised stop', '—');
        setReadout('step', '—');
        if (statusEl) statusEl.textContent = message;
      }
    }

    function reset() {
      textInput.value = 'PYTHON';
      startInput.value = '';
      stopInput.value = '';
      stepInput.value = '';
      if (presetSelect) presetSelect.value = '';
      update();
    }

    if (presetSelect) {
      presetSelect.addEventListener('change', function () {
        const raw = presetSelect.value;
        if (!raw) return;
        const parts = raw.split(':');
        startInput.value = parts[0] || '';
        stopInput.value = parts.length > 1 ? parts[1] : '';
        stepInput.value = parts.length > 2 ? parts[2] : '';
        update();
      });
    }

    for (const input of [textInput, startInput, stopInput, stepInput]) {
      input.addEventListener('input', function () {
        if (presetSelect) presetSelect.value = '';
        update();
      });
    }
    if (resetButton) resetButton.addEventListener('click', reset);

    update();
  }

  Lab.lessons.strings = {
    characters: characters,
    normalizeSlice: normalizeSlice,
    sliceIndices: sliceIndices,
    sliceString: sliceString,
    joinStrings: joinStrings,
    concatTrace: concatTrace
  };

  if (typeof Lab.mount === 'function') {
    Lab.mount('py-strings-lab', mountStrings);
  } else if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountStrings);
    } else {
      mountStrings();
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
