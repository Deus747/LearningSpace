/*!
 * Lesson logic — ML 12: evaluation, leakage and a capstone.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.evaluationCapstone`:
 *   DATASET -> {scores, labels} fixed 12-row toy dataset (6 positive, 6 negative)
 *   THRESHOLD_DEFAULT = 0.5
 *   confusionAt(threshold, dataset?) -> {threshold, tp, fp, fn, tn, n,
 *       positives, negatives, predictedPositive, predictedNegative}
 *       A row is predicted positive when score >= threshold.
 *   metricsFromCounts({tp, fp, fn, tn}) -> {accuracy, precision, recall, f1,
 *       specificity, tpr, fpr, balancedAccuracy, prevalence}.
 *       A ratio with a zero denominator is null. f1 is 0 when TP = 0 but errors
 *       exist, and null when there are no rows at all.
 *   evaluate(threshold, dataset?) -> confusion counts and metrics in one object
 *   rocPoints(dataset?) -> [{threshold, tpr, fpr}] from (0, 0) to (1, 1),
 *       sorted by fpr then tpr; requires at least one row of each class
 *   rocAuc(dataset?) -> trapezoidal area under rocPoints(), in [0, 1]
 *
 * DOM (requires core.js and plots.js):
 *   Mounts #evaluation-lab once: threshold slider, score table, confusion
 *   matrix, ROC curve, readouts, legend, status and reset.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const DATASET = Object.freeze({
    scores: Object.freeze([0.95, 0.88, 0.80, 0.72, 0.61, 0.55, 0.45, 0.40, 0.32, 0.30, 0.20, 0.08]),
    labels: Object.freeze([1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0])
  });

  const THRESHOLD_DEFAULT = 0.5;

  function validateDataset(dataset) {
    const data = dataset || DATASET;
    if (!data || !Array.isArray(data.scores) || !Array.isArray(data.labels)) {
      throw new TypeError('dataset needs scores and labels arrays');
    }
    if (data.scores.length !== data.labels.length) {
      throw new RangeError('scores and labels must have equal length');
    }
    for (let i = 0; i < data.labels.length; i += 1) {
      if (data.labels[i] !== 0 && data.labels[i] !== 1) {
        throw new RangeError('labels must be 0 or 1');
      }
      const score = data.scores[i];
      if (typeof score !== 'number' || !Number.isFinite(score)) {
        throw new TypeError('scores must be finite numbers');
      }
    }
    return data;
  }

  function confusionAt(threshold, dataset) {
    const t = Number(threshold);
    if (!Number.isFinite(t)) throw new TypeError('threshold must be a finite number');
    const data = validateDataset(dataset);
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;
    for (let i = 0; i < data.labels.length; i += 1) {
      const actual = data.labels[i];
      const predicted = data.scores[i] >= t ? 1 : 0;
      if (actual === 1 && predicted === 1) tp += 1;
      else if (actual === 0 && predicted === 1) fp += 1;
      else if (actual === 1 && predicted === 0) fn += 1;
      else tn += 1;
    }
    return {
      threshold: t,
      tp: tp,
      fp: fp,
      fn: fn,
      tn: tn,
      n: tp + fp + fn + tn,
      positives: tp + fn,
      negatives: tn + fp,
      predictedPositive: tp + fp,
      predictedNegative: tn + fn
    };
  }

  function countOf(value, name) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0) {
      throw new RangeError(name + ' must be a non-negative integer');
    }
    return number;
  }

  function safeRatio(numerator, denominator) {
    return denominator === 0 ? null : numerator / denominator;
  }

  function metricsFromCounts(counts) {
    const source = counts || {};
    const tp = countOf(source.tp, 'tp');
    const fp = countOf(source.fp, 'fp');
    const fn = countOf(source.fn, 'fn');
    const tn = countOf(source.tn, 'tn');
    const n = tp + fp + fn + tn;
    const precision = safeRatio(tp, tp + fp);
    const recall = safeRatio(tp, tp + fn);
    const specificity = safeRatio(tn, tn + fp);
    const f1Denominator = 2 * tp + fp + fn;
    return {
      accuracy: n === 0 ? null : (tp + tn) / n,
      precision: precision,
      recall: recall,
      f1: f1Denominator === 0 ? null : (2 * tp) / f1Denominator,
      specificity: specificity,
      tpr: recall,
      fpr: safeRatio(fp, fp + tn),
      balancedAccuracy: recall === null || specificity === null ? null : (recall + specificity) / 2,
      prevalence: n === 0 ? null : (tp + fn) / n
    };
  }

  function evaluate(threshold, dataset) {
    const counts = confusionAt(threshold, dataset);
    const metrics = metricsFromCounts(counts);
    return {
      threshold: counts.threshold,
      tp: counts.tp,
      fp: counts.fp,
      fn: counts.fn,
      tn: counts.tn,
      n: counts.n,
      positives: counts.positives,
      negatives: counts.negatives,
      predictedPositive: counts.predictedPositive,
      predictedNegative: counts.predictedNegative,
      accuracy: metrics.accuracy,
      precision: metrics.precision,
      recall: metrics.recall,
      f1: metrics.f1,
      specificity: metrics.specificity,
      tpr: metrics.tpr,
      fpr: metrics.fpr,
      balancedAccuracy: metrics.balancedAccuracy,
      prevalence: metrics.prevalence
    };
  }

  function rocPoints(dataset) {
    const data = validateDataset(dataset);
    const rows = data.scores.map(function (score, index) {
      return {score: score, label: data.labels[index]};
    });
    const positives = rows.filter(function (row) { return row.label === 1; }).length;
    const negatives = rows.length - positives;
    if (positives === 0 || negatives === 0) {
      throw new RangeError('ROC needs at least one row of each class');
    }
    rows.sort(function (a, b) {
      return b.score - a.score || a.label - b.label;
    });
    const points = [{threshold: Infinity, tpr: 0, fpr: 0}];
    let i = 0;
    let tp = 0;
    let fp = 0;
    while (i < rows.length) {
      const score = rows[i].score;
      while (i < rows.length && rows[i].score === score) {
        if (rows[i].label === 1) tp += 1;
        else fp += 1;
        i += 1;
      }
      points.push({threshold: score, tpr: tp / positives, fpr: fp / negatives});
    }
    points.sort(function (a, b) {
      return a.fpr - b.fpr || a.tpr - b.tpr;
    });
    return points;
  }

  function rocAuc(dataset) {
    const points = rocPoints(dataset);
    let area = 0;
    for (let i = 1; i < points.length; i += 1) {
      area += (points[i].fpr - points[i - 1].fpr) *
        (points[i].tpr + points[i - 1].tpr) / 2;
    }
    return area;
  }

  Lab.lessons.evaluationCapstone = {
    DATASET: DATASET,
    THRESHOLD_DEFAULT: THRESHOLD_DEFAULT,
    confusionAt: confusionAt,
    metricsFromCounts: metricsFromCounts,
    evaluate: evaluate,
    rocPoints: rocPoints,
    rocAuc: rocAuc
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function formatMetric(value) {
    return value === null || value === undefined ? '–' : Lab.fmt(value, 3);
  }

  function mountEvaluation(host) {
    const input = host.querySelector('#evaluation-threshold');
    const output = host.querySelector('#evaluation-threshold-value');
    const scoreHost = host.querySelector('#evaluation-scores');
    const matrixHost = host.querySelector('#evaluation-matrix');
    const rocHost = host.querySelector('#evaluation-roc');
    const readoutHost = host.querySelector('#evaluation-readouts');
    const legendHost = host.querySelector('#evaluation-legend');
    const status = host.querySelector('#evaluation-status');
    const reset = host.querySelector('#evaluation-reset');
    if (!input || !output || !scoreHost || !matrixHost || !rocHost ||
        !readoutHost || !legendHost || !status || !reset) return;
    if (typeof Lab.Heatmap !== 'function' || typeof Lab.LinePlot !== 'function') return;

    const matrix = new Lab.Heatmap(matrixHost, {width: 340, height: 250});
    const rocChart = new Lab.LinePlot(rocHost, {width: 520, height: 320});
    const roc = rocPoints(DATASET);
    const auc = rocAuc(DATASET);

    const readouts = {
      accuracy: Lab.readout({label: 'Accuracy', value: '0.667'}),
      precision: Lab.readout({label: 'Precision', value: '0.667'}),
      recall: Lab.readout({label: 'Recall', value: '0.667'}),
      f1: Lab.readout({label: 'F1', value: '0.667'}),
      specificity: Lab.readout({label: 'Specificity', value: '0.667'}),
      auc: Lab.readout({label: 'ROC AUC', value: Lab.fmt(auc, 3)})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'ROC across all thresholds', glyph: '●'},
      {role: 'candidate', label: 'current threshold', glyph: '◆'},
      {role: 'inactive', label: 'chance diagonal', glyph: '┄'},
      {role: 'success', label: 'true positive (TP)', glyph: '✓'},
      {role: 'error', label: 'false positive or false negative', glyph: '✗'},
      {role: 'default', label: 'true negative (TN)', glyph: '·'}
    ]));

    function renderScores(threshold) {
      Lab.clear(scoreHost);
      const table = Lab.el('table', {
        'aria-label': 'Scores and outcomes at threshold ' + Lab.fmt(threshold, 2)
      });
      table.append(Lab.el('caption', {
        text: 'Twelve toy examples sorted by score; score ≥ ' + Lab.fmt(threshold, 2) + ' predicts 1.'
      }));
      const head = Lab.el('tr');
      for (const label of ['Score', 'Actual', 'Predicted', 'Outcome']) {
        head.append(Lab.el('th', {scope: 'col', text: label}));
      }
      table.append(Lab.el('thead', null, head));
      const body = Lab.el('tbody');
      const rows = DATASET.scores.map(function (score, index) {
        return {score: score, label: DATASET.labels[index]};
      }).sort(function (a, b) { return b.score - a.score; });
      for (const row of rows) {
        const predicted = row.score >= threshold ? 1 : 0;
        let outcome;
        let role;
        if (row.label === 1) {
          outcome = predicted === 1 ? 'TP ✓' : 'FN ✗';
          role = predicted === 1 ? 'success' : 'error';
        } else {
          outcome = predicted === 1 ? 'FP ✗' : 'TN';
          role = predicted === 1 ? 'error' : 'default';
        }
        const tr = Lab.el('tr');
        tr.append(Lab.el('td', {text: Lab.fmt(row.score, 2)}));
        tr.append(Lab.el('td', {text: String(row.label)}));
        tr.append(Lab.el('td', {text: String(predicted)}));
        tr.append(Lab.el('td', {class: 'role-' + role, text: outcome}));
        body.append(tr);
      }
      table.append(body);
      scoreHost.append(table);
    }

    function render() {
      const threshold = Lab.clamp(Number(input.value), Number(input.min), Number(input.max));
      const result = evaluate(threshold, DATASET);
      output.textContent = Lab.fmt(threshold, 2);
      input.setAttribute('aria-valuetext', 'threshold ' + Lab.fmt(threshold, 2));

      renderScores(threshold);

      matrix.update({
        values: [[result.tn, result.fp], [result.fn, result.tp]],
        rowLabels: ['actual 0', 'actual 1'],
        colLabels: ['pred 0', 'pred 1'],
        digits: 0,
        vmin: 0,
        vmax: 12,
        caption: 'Counts at t = ' + Lab.fmt(threshold, 2) + '; rows are actual labels.'
      });

      rocChart.update({
        series: [
          {name: 'chance', points: [[0, 0], [1, 1]], role: 'inactive', dashed: true},
          {name: 'ROC', points: roc.map(function (point) { return [point.fpr, point.tpr]; }), role: 'active'},
          {name: 'current threshold', points: [[result.fpr, result.tpr]], role: 'candidate', markers: true}
        ],
        xLabel: 'false positive rate',
        yLabel: 'true positive rate',
        xDomain: [0, 1],
        yDomain: [0, 1],
        legend: false,
        caption: 'AUC = ' + Lab.fmt(auc, 3) + ' across all thresholds; the marker is t = ' + Lab.fmt(threshold, 2) + '.'
      });

      readouts.accuracy.set(formatMetric(result.accuracy));
      readouts.precision.set(formatMetric(result.precision));
      readouts.recall.set(formatMetric(result.recall));
      readouts.f1.set(formatMetric(result.f1));
      readouts.specificity.set(formatMetric(result.specificity));
      readouts.auc.set(Lab.fmt(auc, 3));

      status.textContent = 'Threshold ' + Lab.fmt(threshold, 2) +
        ': TP ' + result.tp + ', FP ' + result.fp + ', FN ' + result.fn +
        ', TN ' + result.tn + '; accuracy ' + formatMetric(result.accuracy) +
        ', precision ' + formatMetric(result.precision) +
        ', recall ' + formatMetric(result.recall) +
        ', F1 ' + formatMetric(result.f1) +
        ', specificity ' + formatMetric(result.specificity) +
        ', ROC AUC ' + Lab.fmt(auc, 3) + '.';
    }

    input.addEventListener('input', render);
    reset.addEventListener('click', function () {
      input.value = String(THRESHOLD_DEFAULT);
      render();
    });
    render();
  }

  Lab.mount('evaluation-lab', mountEvaluation);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
