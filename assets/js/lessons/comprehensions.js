/*!
 * Lesson logic — Python P06: comprehensions, map, filter and reduce.
 *
 * Pure logic (Node-safe, no DOM):
 *   PIPELINES -> {squares|doubles: {label, code, generator, test, apply}}
 *   sourceValues(n) -> [0, 1, ..., n-1]
 *   eagerFrames(n, key) -> Frame[]
 *       One frame per source item, plus a start and a completion frame.
 *   lazyFrames(n, key, limit = 3) -> Frame[]
 *       One frame per next() call that yields, plus start and a final frame.
 *       limit = Infinity consumes the generator to exhaustion.
 *   runPipeline(n, key, mode) -> Frame[]
 *       mode: 'eager' | 'lazy' | 'lazy-all'
 *   eagerResult(n, key) -> number[]
 *   lazyResult(n, key, limit) -> {values, read, untouched, exhausted, stopped}
 *   Frame = {
 *       index, mode, step, read, output, sourceIndex, done, exhausted,
 *       stopped, total, note
 *     }
 *     step: 'start' | 'read' | 'yield' | 'done' | 'exhausted' | 'stopped'
 *     read counts source items consumed, not just outputs produced.
 *
 * DOM (requires core.js, array-viz.js and a document):
 *   Mounts #comprehensions-lab once.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Pure logic
   * ------------------------------------------------------------------ */

  const PIPELINES = {
    squares: {
      label: 'Square multiples of three',
      code: '[x * x for x in range(n) if x % 3 == 0]',
      generator: '(x * x for x in range(n) if x % 3 == 0)',
      test: value => value % 3 === 0,
      apply: value => value * value
    },
    doubles: {
      label: 'Double odd numbers',
      code: '[2 * x for x in range(n) if x % 2 == 1]',
      generator: '(2 * x for x in range(n) if x % 2 == 1)',
      test: value => value % 2 === 1,
      apply: value => 2 * value
    }
  };

  function pipelineFor(key) {
    if (!Object.prototype.hasOwnProperty.call(PIPELINES, key)) {
      throw new TypeError('unknown pipeline: ' + key);
    }
    return PIPELINES[key];
  }

  function checkN(n) {
    if (!Number.isInteger(n) || n < 0) {
      throw new TypeError('n must be a non-negative integer');
    }
  }

  function checkLimit(limit) {
    if (limit === Infinity) return;
    if (!Number.isInteger(limit) || limit < 1) {
      throw new TypeError('limit must be a positive integer or Infinity');
    }
  }

  function sourceValues(n) {
    checkN(n);
    const values = [];
    for (let index = 0; index < n; index += 1) values.push(index);
    return values;
  }

  /** Trace a list comprehension: every source item is read and possibly kept. */
  function eagerFrames(n, key) {
    checkN(n);
    const pipeline = pipelineFor(key);
    const output = [];
    const frames = [{
      index: 0,
      mode: 'eager',
      step: 'start',
      read: 0,
      output: [],
      sourceIndex: null,
      done: false,
      exhausted: false,
      stopped: false,
      total: n,
      limit: null,
      note: 'The comprehension is about to run. No source item has been read and the result list is empty.'
    }];

    for (let value = 0; value < n; value += 1) {
      const passes = pipeline.test(value);
      if (passes) output.push(pipeline.apply(value));
      frames.push({
        index: frames.length,
        mode: 'eager',
        step: 'read',
        read: value + 1,
        output: output.slice(),
        sourceIndex: value,
        done: false,
        exhausted: false,
        stopped: false,
        total: n,
        limit: null,
        note: passes
          ? 'Read x = ' + value + '. It passes the filter, so ' + pipeline.apply(value) + ' is appended; the comprehension continues.'
          : 'Read x = ' + value + '. It fails the filter, so nothing is appended; the comprehension continues.'
      });
    }

    frames.push({
      index: frames.length,
      mode: 'eager',
      step: 'done',
      read: n,
      output: output.slice(),
      sourceIndex: null,
      done: true,
      exhausted: false,
      stopped: false,
      total: n,
      limit: null,
      note: 'The comprehension is finished: it read ' + n + ' source item' +
        (n === 1 ? '' : 's') + ' and the list holds ' + output.length + ' result' +
        (output.length === 1 ? '' : 's') + '.'
    });

    return frames;
  }

  /** Trace a generator expression pulled by a consumer up to `limit` values. */
  function lazyFrames(n, key, limit) {
    checkN(n);
    const pipeline = pipelineFor(key);
    const requested = limit === undefined ? 3 : limit;
    checkLimit(requested);
    const output = [];
    let read = 0;
    const frames = [{
      index: 0,
      mode: 'lazy',
      step: 'start',
      read: 0,
      output: [],
      sourceIndex: null,
      done: false,
      exhausted: false,
      stopped: false,
      total: n,
      limit: requested === Infinity ? null : requested,
      note: 'The generator object exists, but no item has been read and no filter or body has run. Work starts at the first next().'
    }];

    let exhausted = false;
    while (output.length < requested) {
      const pulled = [];
      let found = null;
      while (read < n) {
        const value = read;
        read += 1;
        pulled.push(value);
        if (pipeline.test(value)) {
          found = value;
          break;
        }
      }

      if (found === null) {
        exhausted = true;
        frames.push({
          index: frames.length,
          mode: 'lazy',
          step: 'exhausted',
          read: read,
          output: output.slice(),
          sourceIndex: null,
          done: true,
          exhausted: true,
          stopped: false,
          total: n,
          limit: requested === Infinity ? null : requested,
          note: 'StopIteration: the source is exhausted after ' + n + ' item' +
            (n === 1 ? '' : 's') + '. The generator produced ' + output.length + ' value' +
            (output.length === 1 ? '' : 's') + ' in total.'
        });
        break;
      }

      output.push(pipeline.apply(found));
      frames.push({
        index: frames.length,
        mode: 'lazy',
        step: 'yield',
        read: read,
        output: output.slice(),
        sourceIndex: found,
        done: false,
        exhausted: false,
        stopped: false,
        total: n,
        limit: requested === Infinity ? null : requested,
        note: 'next(gen) read ' + pulled.length + ' source item' + (pulled.length === 1 ? '' : 's') +
          ' (' + pulled.join(', ') + '); x = ' + found + ' passes the filter, so it returned ' +
          pipeline.apply(found) + '.'
      });
    }

    if (!exhausted && requested !== Infinity && output.length >= requested) {
      frames.push({
        index: frames.length,
        mode: 'lazy',
        step: 'stopped',
        read: read,
        output: output.slice(),
        sourceIndex: null,
        done: true,
        exhausted: false,
        stopped: true,
        total: n,
        limit: requested,
        note: 'The consumer stopped after ' + requested + ' result' +
          (requested === 1 ? '' : 's') + '. ' +
          (n - read > 0
            ? 'The generator is suspended: ' + (n - read) + ' source item' +
              (n - read === 1 ? '' : 's') + ' were never read.'
            : 'Every source item was read, but the consumer never called next() again to observe StopIteration.')
      });
    }

    return frames;
  }

  function runPipeline(n, key, mode) {
    if (mode === 'eager') return eagerFrames(n, key);
    if (mode === 'lazy') return lazyFrames(n, key, 3);
    if (mode === 'lazy-all') return lazyFrames(n, key, Infinity);
    throw new TypeError('mode must be eager, lazy or lazy-all');
  }

  function eagerResult(n, key) {
    const frames = eagerFrames(n, key);
    return frames[frames.length - 1].output.slice();
  }

  function lazyResult(n, key, limit) {
    const frames = lazyFrames(n, key, limit);
    const last = frames[frames.length - 1];
    return {
      values: last.output.slice(),
      read: last.read,
      untouched: n - last.read,
      exhausted: last.exhausted,
      stopped: last.stopped
    };
  }

  Lab.lessons.comprehensions = {
    PIPELINES: PIPELINES,
    sourceValues: sourceValues,
    eagerFrames: eagerFrames,
    lazyFrames: lazyFrames,
    runPipeline: runPipeline,
    eagerResult: eagerResult,
    lazyResult: lazyResult
  };

  /* ------------------------------------------------------------------ *
   * DOM components
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function consumedRoles(frame) {
    const roles = {};
    for (let index = 0; index < frame.read; index += 1) roles[index] = 'inactive';
    if (frame.read > 0) roles[frame.read - 1] = 'active';
    return roles;
  }

  function producedRoles(frame) {
    const roles = {};
    for (let index = 0; index < frame.output.length; index += 1) roles[index] = 'success';
    return roles;
  }

  function mount(host) {
    const modeSelect = host.querySelector('#comprehensions-mode');
    const pipelineSelect = host.querySelector('#comprehensions-pipeline');
    const lengthInput = host.querySelector('#comprehensions-n');
    const lengthOutput = host.querySelector('#comprehensions-n-value');
    const sourceHost = host.querySelector('#comprehensions-source');
    const outputHost = host.querySelector('#comprehensions-output');
    const readoutHost = host.querySelector('#comprehensions-readouts');
    const stepsHost = host.querySelector('#comprehensions-steps');
    const legendHost = host.querySelector('#comprehensions-legend');
    if (!modeSelect || !pipelineSelect || !lengthInput || !lengthOutput ||
        !sourceHost || !outputHost || !readoutHost || !stepsHost || !legendHost) {
      return;
    }

    sourceHost.append(Lab.card({
      title: 'Source: range(n)',
      body: Lab.el('div', {id: 'comprehensions-source-view'})
    }));
    outputHost.append(Lab.card({
      title: 'Result produced so far',
      body: Lab.el('div', {id: 'comprehensions-output-view'})
    }));

    const sourceView = new Lab.ArrayView(host.querySelector('#comprehensions-source-view'), {
      showIndices: true,
      wrap: true,
      maxPerRow: 8
    });
    const outputView = new Lab.ArrayView(host.querySelector('#comprehensions-output-view'), {
      showIndices: true,
      wrap: true,
      maxPerRow: 8
    });

    const readReadout = Lab.readout({label: 'source items read', value: '0', tone: 'default'});
    const producedReadout = Lab.readout({label: 'results produced', value: '0', tone: 'success'});
    const untouchedReadout = Lab.readout({label: 'source items untouched', value: '0', tone: 'candidate'});
    readoutHost.append(readReadout.root, producedReadout.root, untouchedReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'source item just read', glyph: '●'},
      {role: 'inactive', label: 'source item already consumed', glyph: '–'},
      {role: 'success', label: 'value produced', glyph: '✓'},
      {role: 'default', label: 'source item not read yet', glyph: '○'}
    ]));

    function currentN() {
      return Number(lengthInput.value);
    }

    let frames = runPipeline(currentN(), pipelineSelect.value, modeSelect.value);

    function draw(frame) {
      const n = currentN();
      sourceView.update({
        values: sourceValues(n),
        roles: consumedRoles(frame),
        caption: 'Read ' + frame.read + ' of ' + n + ' source items. The active cell is the item just read; consumed cells are dimmed.'
      });
      outputView.update({
        values: frame.output,
        roles: producedRoles(frame),
        caption: frame.mode === 'eager'
          ? 'The eager comprehension holds every result it has built so far.'
          : 'Only the values pulled by next() exist. The rest of the pipeline has not run.'
      });
      readReadout.set(String(frame.read));
      producedReadout.set(String(frame.output.length));
      untouchedReadout.set(String(n - frame.read));
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: () => frames,
      render: draw,
      explain: frame => {
        const mode = frame.mode === 'eager' ? 'eager' : 'lazy';
        return mode + ' · ' + frame.note;
      },
      autoplayMs: 1200
    });

    function reload() {
      lengthOutput.textContent = String(currentN());
      frames = runPipeline(currentN(), pipelineSelect.value, modeSelect.value);
      stepper.setFrames(frames);
    }

    modeSelect.addEventListener('change', reload);
    pipelineSelect.addEventListener('change', reload);
    lengthInput.addEventListener('input', reload);
  }

  Lab.mount('comprehensions-lab', mount);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
