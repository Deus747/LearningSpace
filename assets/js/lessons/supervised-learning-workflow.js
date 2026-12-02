/*!
 * Lesson logic — M01: the supervised learning workflow.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.supervisedLearningWorkflow`:
 *   RECORDS               -> 12 frozen {id, x, y} rows used by the lesson
 *   SPLIT_ORDER           -> fixed interleaved permutation of the 12 indices
 *   SPLIT_SIZES           -> {train: 6, val: 3, test: 3}
 *   CANDIDATE_THRESHOLDS  -> [5, 7, 9]
 *   mean(values) / populationSd(values)
 *   splitDataset(records?, {mode:'interleaved'|'ordered', duplicate?:boolean,
 *                           sizes?, order?}) -> {mode, duplicate, train, val, test}
 *       A duplicate copies the last training row into test as {id:13,
 *       sourceId:<id>}; it never mutates the input.
 *   majorityLabel(records) -> 0|1  (ties resolve to 0)
 *   accuracy(records, label) -> fraction whose y equals label
 *   accuracyAtThreshold(records, threshold) -> fraction with (x >= t) === y
 *   selectThreshold(train, val, candidates) -> {threshold, trainAccuracy,
 *       valAccuracy}; highest validation accuracy, then highest training
 *       accuracy, then the smallest threshold.
 *   auditLeakage(split, scalerScope) -> [{code, message}]
 *       scalerScope 'all' flags preprocessing leakage; a test row with sourceId
 *       flags duplicate leakage.
 *   buildFrames({mode, duplicate, scalerScope}) -> six immutable stepper frames
 *       {kind, message, split, scalerTrain, scalerAll, baseline, selection,
 *        testAccuracy, leakage}
 *
 * DOM (requires core.js):
 *   Mounts #m01-lab once: two selects/checkboxes, six-step stepper, dataset
 *   table with split tags, readouts, legend and live status.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const RECORDS = Object.freeze([
    {id: 1, x: 1, y: 0},
    {id: 2, x: 2, y: 0},
    {id: 3, x: 3, y: 0},
    {id: 4, x: 4, y: 1},
    {id: 5, x: 5, y: 0},
    {id: 6, x: 6, y: 1},
    {id: 7, x: 7, y: 0},
    {id: 8, x: 8, y: 1},
    {id: 9, x: 9, y: 1},
    {id: 10, x: 10, y: 0},
    {id: 11, x: 11, y: 1},
    {id: 12, x: 12, y: 1}
  ].map(Object.freeze));

  const SPLIT_ORDER = Object.freeze([0, 3, 4, 6, 7, 10, 1, 5, 8, 2, 9, 11]);
  const SPLIT_SIZES = Object.freeze({train: 6, val: 3, test: 3});
  const CANDIDATE_THRESHOLDS = Object.freeze([5, 7, 9]);

  function mean(values) {
    if (!Array.isArray(values) || values.length === 0) return NaN;
    let total = 0;
    for (const value of values) total += Number(value);
    return total / values.length;
  }

  function populationSd(values) {
    if (!Array.isArray(values) || values.length === 0) return NaN;
    const mu = mean(values);
    let total = 0;
    for (const value of values) {
      const delta = Number(value) - mu;
      total += delta * delta;
    }
    return Math.sqrt(total / values.length);
  }

  function splitDataset(records, options) {
    const rows = Array.isArray(records) ? records : RECORDS;
    const opts = options || {};
    const mode = opts.mode === 'ordered' ? 'ordered' : 'interleaved';
    const order = Array.isArray(opts.order)
      ? opts.order.slice()
      : (mode === 'ordered' ? rows.map(function (_, i) { return i; }) : SPLIT_ORDER.slice());
    const sizes = opts.sizes || SPLIT_SIZES;
    const trainN = Number(sizes.train);
    const valN = Number(sizes.val);
    if (!(trainN >= 1) || !(valN >= 0) || trainN + valN > order.length) {
      throw new RangeError('splitDataset: sizes must fit the row order');
    }
    const pick = function (index) {
      const row = rows[index];
      if (!row) throw new RangeError('splitDataset: order index out of range');
      return row;
    };
    const train = order.slice(0, trainN).map(pick);
    const val = order.slice(trainN, trainN + valN).map(pick);
    const test = order.slice(trainN + valN).map(pick);
    if (opts.duplicate === true) {
      const source = train[train.length - 1];
      test.push({id: 13, x: source.x, y: source.y, sourceId: source.id});
    }
    return {mode: mode, duplicate: opts.duplicate === true, train: train, val: val, test: test};
  }

  function majorityLabel(records) {
    const rows = Array.isArray(records) ? records : [];
    let ones = 0;
    for (const row of rows) if (Number(row.y) === 1) ones += 1;
    return ones > rows.length - ones ? 1 : 0;
  }

  function accuracy(records, label) {
    const rows = Array.isArray(records) ? records : [];
    if (rows.length === 0) return NaN;
    let correct = 0;
    for (const row of rows) if (Number(row.y) === Number(label)) correct += 1;
    return correct / rows.length;
  }

  function accuracyAtThreshold(records, threshold) {
    const rows = Array.isArray(records) ? records : [];
    if (rows.length === 0) return NaN;
    let correct = 0;
    for (const row of rows) {
      const prediction = Number(row.x) >= Number(threshold) ? 1 : 0;
      if (prediction === Number(row.y)) correct += 1;
    }
    return correct / rows.length;
  }

  function selectThreshold(train, val, candidates) {
    const list = Array.isArray(candidates) ? candidates : CANDIDATE_THRESHOLDS;
    let best = null;
    for (const threshold of list) {
      const candidate = {
        threshold: Number(threshold),
        trainAccuracy: accuracyAtThreshold(train, threshold),
        valAccuracy: accuracyAtThreshold(val, threshold)
      };
      if (!best ||
          candidate.valAccuracy > best.valAccuracy + 1e-12 ||
          (Math.abs(candidate.valAccuracy - best.valAccuracy) <= 1e-12 &&
           candidate.trainAccuracy > best.trainAccuracy + 1e-12) ||
          (Math.abs(candidate.valAccuracy - best.valAccuracy) <= 1e-12 &&
           Math.abs(candidate.trainAccuracy - best.trainAccuracy) <= 1e-12 &&
           candidate.threshold < best.threshold)) {
        best = candidate;
      }
    }
    return best;
  }

  function auditLeakage(split, scalerScope) {
    const issues = [];
    if (scalerScope === 'all') {
      issues.push({
        code: 'preprocessing',
        message: 'The scaler was fitted on all rows, so validation and test features influenced training.'
      });
    }
    const trainIds = {};
    for (const row of split.train) trainIds[row.id] = true;
    for (const row of split.test) {
      if (row.sourceId !== undefined && trainIds[row.sourceId]) {
        issues.push({
          code: 'duplicate',
          message: 'Test row ' + row.id + ' copies training row ' + row.sourceId + ', so the test set is not independent.'
        });
      }
    }
    return issues;
  }

  function formatPercent(value) {
    return (100 * Number(value)).toFixed(1) + '%';
  }

  function formatFixed(value, digits) {
    const text = Number(value).toFixed(digits === undefined ? 3 : digits);
    return text === '-0.000' || text === '-0.00' || text === '-0.0' ? text.slice(1) : text;
  }

  function buildFrames(options) {
    const opts = options || {};
    const split = splitDataset(RECORDS, {
      mode: opts.mode === 'ordered' ? 'ordered' : 'interleaved',
      duplicate: opts.duplicate === true
    });
    const scalerScope = opts.scalerScope === 'all' ? 'all' : 'train';
    const scalerTrain = {
      mean: mean(split.train.map(function (row) { return row.x; })),
      sd: populationSd(split.train.map(function (row) { return row.x; }))
    };
    const scalerAll = {
      mean: mean(RECORDS.map(function (row) { return row.x; })),
      sd: populationSd(RECORDS.map(function (row) { return row.x; }))
    };
    const baseline = majorityLabel(split.train);
    const selection = selectThreshold(split.train, split.val, CANDIDATE_THRESHOLDS);
    const honestRows = split.test.filter(function (row) { return row.sourceId === undefined; });
    const testAccuracy = accuracyAtThreshold(split.test, selection.threshold);
    const honestAccuracy = accuracyAtThreshold(honestRows, selection.threshold);
    const leakage = auditLeakage(split, scalerScope);
    const trainMean = scalerTrain.mean;
    const allMean = scalerAll.mean;

    const splitMessage = 'Train ' + split.train.length + ' / validation ' + split.val.length +
      ' / test ' + split.test.length + '. Training mean x = ' + formatFixed(trainMean, 3) +
      '; all-row mean = ' + formatFixed(allMean, 3) + '.';
    const orderNote = split.mode === 'ordered'
      ? ' The ordered split puts rows 1–6 in training and the last three rows in test, so the split is biased by row order.'
      : '';

    const preprocessLeak = scalerScope === 'all';
    const preprocessMessage = preprocessLeak
      ? 'Leaky scaler: all 12 rows give mean ' + formatFixed(scalerAll.mean, 3) + ' and SD ' +
        formatFixed(scalerAll.sd, 3) + '; the training-only values are ' + formatFixed(scalerTrain.mean, 3) +
        ' and ' + formatFixed(scalerTrain.sd, 3) + '. Test features moved the transformation.'
      : 'Clean scaler: fitted on training rows only, mean ' + formatFixed(scalerTrain.mean, 3) +
        ' and SD ' + formatFixed(scalerTrain.sd, 3) + '. The same transformation is applied to validation and test.';

    const baselineMessage = 'Training majority label is ' + baseline + '. Accuracy: train ' +
      formatPercent(accuracy(split.train, baseline)) + ', validation ' +
      formatPercent(accuracy(split.val, baseline)) + ', test ' +
      formatPercent(accuracy(split.test, baseline)) + '.';

    const selectionMessage = 'Validation selects threshold x ≥ ' + selection.threshold + ': ' +
      formatPercent(selection.valAccuracy) + ' on validation, versus ' +
      CANDIDATE_THRESHOLDS.filter(function (t) { return t !== selection.threshold; })
        .map(function (t) { return formatPercent(accuracyAtThreshold(split.val, t)) + ' at x ≥ ' + t; })
        .join(' and ') + '. Test remains untouched.';

    let testMessage = 'The selected threshold x ≥ ' + selection.threshold + ' scores ' +
      formatPercent(testAccuracy) + ' on test.';
    if (split.duplicate) {
      testMessage += ' The copied row lifts the score from ' + formatPercent(honestAccuracy) +
        ' to ' + formatPercent(testAccuracy) + ' without new evidence.';
    }
    if (preprocessLeak) {
      testMessage += ' The scaler also saw test features, so the test estimate is not clean.';
    }

    return [
      {
        kind: 'data',
        message: 'Twelve labelled rows: one feature x and one binary label y. All rows are available before the split.'
      },
      {kind: 'split', message: splitMessage + orderNote},
      {kind: 'preprocess', message: preprocessMessage},
      {kind: 'baseline', message: baselineMessage},
      {kind: 'select', message: selectionMessage},
      {kind: 'test', message: testMessage}
    ].map(function (frame) {
      return Object.assign(frame, {
        split: split,
        scalerTrain: scalerTrain,
        scalerAll: scalerAll,
        scalerScope: scalerScope,
        baseline: baseline,
        selection: selection,
        testAccuracy: testAccuracy,
        honestAccuracy: honestAccuracy,
        leakage: leakage
      });
    });
  }

  lessons.supervisedLearningWorkflow = {
    RECORDS: RECORDS,
    SPLIT_ORDER: SPLIT_ORDER,
    SPLIT_SIZES: SPLIT_SIZES,
    CANDIDATE_THRESHOLDS: CANDIDATE_THRESHOLDS,
    mean: mean,
    populationSd: populationSd,
    splitDataset: splitDataset,
    majorityLabel: majorityLabel,
    accuracy: accuracy,
    accuracyAtThreshold: accuracyAtThreshold,
    selectThreshold: selectThreshold,
    auditLeakage: auditLeakage,
    buildFrames: buildFrames,
    formatPercent: formatPercent
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountWorkflow(host) {
    const modeSelect = host.querySelector('#m01-split-mode');
    const duplicateInput = host.querySelector('#m01-duplicate');
    const scalerInput = host.querySelector('#m01-scaler-all');
    const readoutHost = host.querySelector('#m01-readouts');
    const viewHost = host.querySelector('#m01-view');
    const legendHost = host.querySelector('#m01-legend');
    const stepsHost = host.querySelector('#m01-steps');
    const statusEl = host.querySelector('#m01-status');
    const resetButton = host.querySelector('#m01-reset');
    if (!modeSelect || !duplicateInput || !scalerInput || !readoutHost ||
        !viewHost || !legendHost || !stepsHost || !statusEl || !resetButton) return;

    legendHost.append(Lab.legend([
      {role: 'active', label: 'training row: fit here', glyph: 'T'},
      {role: 'candidate', label: 'validation row: choose here', glyph: 'V'},
      {role: 'success', label: 'test row: report once', glyph: 'S'},
      {role: 'error', label: 'copied or leaky row', glyph: '!'}
    ]));

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function tag(text, role) {
      return Lab.el('span', {class: 'role-' + role, text: text});
    }

    function splitTag(row, split) {
      if (row.sourceId !== undefined) return tag('test (copy)', 'error');
      if (split.train.indexOf(row) >= 0) return tag('train', 'active');
      if (split.val.indexOf(row) >= 0) return tag('validation', 'candidate');
      return tag('test', 'success');
    }

    function table(headers, rows, caption) {
      const node = Lab.el('table', {class: 'revision-table'});
      if (caption) node.append(Lab.el('caption', {text: caption}));
      const head = Lab.el('tr');
      for (const heading of headers) head.append(Lab.el('th', {text: heading, scope: 'col'}));
      node.append(head);
      for (const cells of rows) {
        const tr = Lab.el('tr');
        for (const cell of cells) {
          if (cell && typeof cell === 'object' && cell.nodeType) tr.append(Lab.el('td', {}, cell));
          else tr.append(Lab.el('td', {text: String(cell)}));
        }
        node.append(tr);
      }
      return node;
    }

    function renderTable(frame) {
      const split = frame.split;
      const rows = (frame.kind === 'data' ? RECORDS.slice() : split.train.concat(split.val, split.test))
        .slice()
        .sort(function (a, b) { return a.id - b.id; });
      const body = rows.map(function (row) {
        return [row.id, row.x, row.y, frame.kind === 'data' ? '—' : splitTag(row, split)];
      });
      const caption = frame.kind === 'data'
        ? 'All twelve rows before the split'
        : 'Rows with their split assignment; each source row appears once';
      viewHost.append(table(['id', 'x hours', 'y pass', 'split'], body, caption));
    }

    function renderDetail(frame) {
      const split = frame.split;
      if (frame.kind === 'preprocess') {
        viewHost.append(table(
          ['Scaler source', 'mean x', 'SD x', 'status'],
          [
            ['Training rows only', formatFixed(frame.scalerTrain.mean, 3), formatFixed(frame.scalerTrain.sd, 3), 'clean'],
            ['All twelve rows', formatFixed(frame.scalerAll.mean, 3), formatFixed(frame.scalerAll.sd, 3),
              frame.scalerScope === 'all' ? 'leakage' : 'not used']
          ],
          'The scaler is a fitted object; only the training row statistics may set it'
        ));
      } else if (frame.kind === 'baseline') {
        viewHost.append(table(
          ['Split', 'Rows', 'Baseline accuracy'],
          [
            ['train', split.train.length, formatPercent(accuracy(split.train, frame.baseline))],
            ['validation', split.val.length, formatPercent(accuracy(split.val, frame.baseline))],
            ['test', split.test.length, formatPercent(accuracy(split.test, frame.baseline))]
          ],
          'Majority label selected on training rows: ' + frame.baseline
        ));
      } else if (frame.kind === 'select') {
        viewHost.append(table(
          ['Threshold', 'Train accuracy', 'Validation accuracy', 'Chosen'],
          CANDIDATE_THRESHOLDS.map(function (threshold) {
            return [
              'x ≥ ' + threshold,
              formatPercent(accuracyAtThreshold(split.train, threshold)),
              formatPercent(accuracyAtThreshold(split.val, threshold)),
              threshold === frame.selection.threshold ? 'yes' : 'no'
            ];
          }),
          'Validation chooses the candidate; the test column is absent on purpose'
        ));
      } else if (frame.kind === 'test') {
        const threshold = frame.selection.threshold;
        const rows = split.test.map(function (row) {
          const prediction = row.x >= threshold ? 1 : 0;
          const correct = prediction === row.y;
          return [row.id, row.x, row.y, prediction, correct ? '✓ correct' : '✗ wrong'];
        });
        viewHost.append(table(
          ['id', 'x hours', 'y pass', 'prediction', 'result'],
          rows,
          'Final test report for x ≥ ' + threshold +
            (split.duplicate ? '; the copy is included' : '')
        ));
      } else if (frame.kind === 'split') {
        viewHost.append(table(
          ['Split', 'Rows', 'Passes', 'Failures', 'Mean x'],
          [split.train, split.val, split.test].map(function (rows, index) {
            const name = ['train', 'validation', 'test'][index];
            let passes = 0;
            for (const row of rows) if (row.y === 1) passes += 1;
            return [name, rows.length, passes, rows.length - passes,
              formatFixed(mean(rows.map(function (row) { return row.x; })), 3)];
          }),
          'Class balance and feature range differ by split; report the baseline per split'
        ));
      } else {
        const all = frame.kind === 'data' ? RECORDS.slice() : split.train.concat(split.val, split.test);
        const positives = all.filter(function (row) { return row.y === 1; }).length;
        viewHost.append(table(
          ['Target', 'Rows', 'Positive rows', 'Negative rows'],
          [['all rows', all.length, positives, all.length - positives]],
          'One feature and one binary label'
        ));
      }
    }

    function renderReadouts(frame) {
      const split = frame.split;
      if (frame.kind === 'data') {
        addReadout('Rows', String(split.train.length + split.val.length + split.test.length), 'default');
        addReadout('Feature', 'x hours', 'active');
        addReadout('Label', '0 or 1', 'candidate');
        return;
      }
      addReadout('Train rows', String(split.train.length), 'active');
      addReadout('Validation rows', String(split.val.length), 'candidate');
      addReadout('Test rows', String(split.test.length), 'success');
      if (frame.kind === 'preprocess') {
        addReadout('Train scaler mean', formatFixed(frame.scalerTrain.mean, 3), 'active');
        addReadout('All-row scaler mean', formatFixed(frame.scalerAll.mean, 3),
          frame.scalerScope === 'all' ? 'error' : 'default');
        addReadout('Leakage', frame.leakage.length ? 'yes' : 'no',
          frame.leakage.length ? 'error' : 'success');
      } else if (frame.kind === 'baseline') {
        addReadout('Baseline label', String(frame.baseline), 'candidate');
        addReadout('Validation acc.', formatPercent(accuracy(split.val, frame.baseline)), 'candidate');
        addReadout('Test acc.', formatPercent(accuracy(split.test, frame.baseline)), 'inactive');
      } else if (frame.kind === 'select') {
        addReadout('Selected threshold', 'x ≥ ' + frame.selection.threshold, 'success');
        addReadout('Validation acc.', formatPercent(frame.selection.valAccuracy), 'candidate');
        addReadout('Train acc.', formatPercent(frame.selection.trainAccuracy), 'active');
      } else if (frame.kind === 'test') {
        addReadout('Test acc.', formatPercent(frame.testAccuracy), 'success');
        addReadout('Correct rows', Math.round(frame.testAccuracy * split.test.length) + ' / ' + split.test.length, 'success');
        addReadout('Leakage flags', String(frame.leakage.length),
          frame.leakage.length ? 'error' : 'success');
      } else if (frame.kind === 'split') {
        addReadout('Train mean x', formatFixed(mean(split.train.map(function (row) { return row.x; })), 3), 'active');
        addReadout('All-row mean x', formatFixed(mean(RECORDS.map(function (row) { return row.x; })), 3), 'default');
        addReadout('Train SD x', formatFixed(populationSd(split.train.map(function (row) { return row.x; })), 3), 'active');
      }
    }

    function config() {
      return {
        mode: modeSelect.value,
        duplicate: duplicateInput.checked,
        scalerScope: scalerInput.checked ? 'all' : 'train'
      };
    }

    function describeConfig() {
      return (modeSelect.value === 'ordered' ? 'Ordered split' : 'Interleaved split') +
        ' · ' + (duplicateInput.checked ? 'test contains a copied training row' : 'no duplicate') +
        ' · ' + (scalerInput.checked ? 'scaler fitted on all rows' : 'scaler fitted on training rows only');
    }

    function renderFrame(frame, index) {
      Lab.clear(viewHost);
      Lab.clear(readoutHost);
      if (!frame) {
        viewHost.append(Lab.el('p', {class: 'lab-empty', text: 'No frames available.'}));
        return;
      }
      renderReadouts(frame);
      renderTable(frame);
      renderDetail(frame);
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: buildFrames(config()),
      render: renderFrame,
      explain: function (frame) { return frame ? frame.message : 'No frames available.'; },
      autoplayMs: 1400
    });

    function update() {
      const frames = buildFrames(config());
      const current = Math.min(stepper.index, frames.length - 1);
      stepper.setFrames(frames);
      stepper.goTo(current);
      statusEl.textContent = describeConfig() + '.';
    }

    modeSelect.addEventListener('change', update);
    duplicateInput.addEventListener('change', update);
    scalerInput.addEventListener('change', update);
    resetButton.addEventListener('click', function () {
      modeSelect.value = 'interleaved';
      duplicateInput.checked = false;
      scalerInput.checked = false;
      update();
    });
    statusEl.textContent = describeConfig() + '.';
  }

  if (typeof Lab.mount === 'function') Lab.mount('m01-lab', mountWorkflow);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
