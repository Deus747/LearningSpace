/*!
 * Lesson logic — ML 04: logistic regression and classification.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.logisticRegression`:
 *   sigmoid(z) -> 1 / (1 + exp(-z)), stable for large |z|
 *   logit(p)   -> ln(p / (1 - p)), 0 < p < 1
 *   logLoss(labels, probabilities) -> mean binary cross-entropy (Infinity for
 *       a confidently wrong 0/1 probability, 0 for a confidently correct one)
 *   boundary(threshold, weight, intercept) -> feature value where p = threshold
 *   predictPoint(x, weight, intercept, threshold) -> 0 | 1
 *   confusion(dataset, threshold, weight, intercept) ->
 *       {tp, fp, fn, tn, n, accuracy, precision, recall, errorRate}
 *       precision/recall are null when their denominator is zero.
 *   DATASET -> {xs, labels} fixed 12-student example used by the lesson and lab.
 *
 * DOM (requires core.js and plots.js):
 *   Mounts #logistic-lab once: threshold slider, probability curve, confusion
 *   heatmap, readouts, legend, status and reset.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const DATASET = Object.freeze({
    xs: Object.freeze([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6]),
    labels: Object.freeze([0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1])
  });

  const WEIGHT = 1.5;
  const INTERCEPT = -4.5;

  /** Numerically stable logistic sigmoid. */
  function sigmoid(z) {
    const value = Number(z);
    if (!Number.isFinite(value)) return NaN;
    if (value >= 0) return 1 / (1 + Math.exp(-value));
    const e = Math.exp(value);
    return e / (1 + e);
  }

  /** Inverse of the sigmoid: log-odds for a probability strictly between 0 and 1. */
  function logit(p) {
    const value = Number(p);
    if (!(value > 0 && value < 1)) {
      throw new RangeError('logit requires 0 < p < 1');
    }
    return Math.log(value / (1 - value));
  }

  function pointLoss(label, probability) {
    const y = Number(label);
    const p = Number(probability);
    if (y !== 0 && y !== 1) throw new RangeError('labels must be 0 or 1');
    if (!(p >= 0 && p <= 1)) throw new RangeError('probabilities must lie in [0, 1]');
    if (p === 0 || p === 1) {
      const correct = (y === 1 && p === 1) || (y === 0 && p === 0);
      return correct ? 0 : Infinity;
    }
    return -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }

  /** Mean negative log-likelihood of the observed labels. */
  function logLoss(labels, probabilities) {
    if (!Array.isArray(labels) || !Array.isArray(probabilities)) {
      throw new TypeError('logLoss needs label and probability arrays');
    }
    if (labels.length !== probabilities.length) {
      throw new RangeError('labels and probabilities must have equal length');
    }
    if (labels.length === 0) return null;
    let total = 0;
    for (let i = 0; i < labels.length; i += 1) {
      total += pointLoss(labels[i], probabilities[i]);
    }
    return total / labels.length;
  }

  /** Feature value where the model probability equals the chosen threshold. */
  function boundary(threshold, weight, intercept) {
    const t = Number(threshold);
    const w = Number(weight);
    const b = Number(intercept);
    if (!(t > 0 && t < 1)) throw new RangeError('threshold must lie strictly between 0 and 1');
    if (!Number.isFinite(w) || w === 0) throw new RangeError('weight must be a nonzero finite number');
    if (!Number.isFinite(b)) throw new RangeError('intercept must be finite');
    return (logit(t) - b) / w;
  }

  function predictPoint(x, weight, intercept, threshold) {
    const z = Number(weight) * Number(x) + Number(intercept);
    return sigmoid(z) >= Number(threshold) ? 1 : 0;
  }

  /** Confusion counts and metrics for the fixed one-feature model. */
  function confusion(dataset, threshold, weight, intercept) {
    const data = dataset || DATASET;
    const xs = data.xs;
    const labels = data.labels;
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;
    for (let i = 0; i < xs.length; i += 1) {
      const prediction = predictPoint(xs[i], weight, intercept, threshold);
      const actual = labels[i];
      if (actual === 1 && prediction === 1) tp += 1;
      else if (actual === 0 && prediction === 1) fp += 1;
      else if (actual === 1 && prediction === 0) fn += 1;
      else tn += 1;
    }
    const n = tp + fp + fn + tn;
    return {
      tp: tp,
      fp: fp,
      fn: fn,
      tn: tn,
      n: n,
      accuracy: n ? (tp + tn) / n : null,
      precision: tp + fp ? tp / (tp + fp) : null,
      recall: tp + fn ? tp / (tp + fn) : null,
      errorRate: n ? (fp + fn) / n : null
    };
  }

  Lab.lessons.logisticRegression = {
    DATASET: DATASET,
    WEIGHT: WEIGHT,
    INTERCEPT: INTERCEPT,
    sigmoid: sigmoid,
    logit: logit,
    logLoss: logLoss,
    boundary: boundary,
    predictPoint: predictPoint,
    confusion: confusion
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountLogistic(host) {
    const input = host.querySelector('#logistic-threshold');
    const output = host.querySelector('#logistic-threshold-value');
    const curveHost = host.querySelector('#logistic-curve');
    const matrixHost = host.querySelector('#logistic-matrix');
    const readoutHost = host.querySelector('#logistic-readouts');
    const legendHost = host.querySelector('#logistic-legend');
    const status = host.querySelector('#logistic-status');
    const reset = host.querySelector('#logistic-reset');
    if (!input || !output || !curveHost || !matrixHost || !readoutHost ||
        !legendHost || !status || !reset) return;
    if (typeof Lab.LinePlot !== 'function' || typeof Lab.Heatmap !== 'function') return;

    const curve = new Lab.LinePlot(curveHost, {width: 560, height: 320});
    const matrix = new Lab.Heatmap(matrixHost, {width: 360, height: 260});
    const readouts = {
      boundary: Lab.readout({label: 'Decision boundary x', value: '3.000', tone: 'success'}),
      accuracy: Lab.readout({label: 'Accuracy', value: '0.750'}),
      precision: Lab.readout({label: 'Precision', value: '0.714'}),
      recall: Lab.readout({label: 'Recall', value: '0.833'})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'P(pass) from the fixed model', glyph: '●'},
      {role: 'candidate', label: 'chosen threshold', glyph: '┄'},
      {role: 'success', label: 'decision boundary', glyph: '┆'}
    ]));

    function render() {
      const threshold = Lab.clamp(Number(input.value), 0.05, 0.95);
      const cut = boundary(threshold, WEIGHT, INTERCEPT);
      const counts = confusion(DATASET, threshold, WEIGHT, INTERCEPT);

      output.textContent = Lab.fmt(threshold, 2);

      const curvePoints = [];
      for (let i = 0; i <= 120; i += 1) {
        const x = 0.5 + (6 - 0.5) * (i / 120);
        curvePoints.push([x, sigmoid(WEIGHT * x + INTERCEPT)]);
      }
      curve.update({
        series: [{name: 'P(pass)', points: curvePoints, role: 'active'}],
        xLabel: 'hours studied x',
        yLabel: 'predicted probability',
        xDomain: [0.5, 6],
        yDomain: [0, 1],
        hlines: [{y: threshold, label: 'threshold ' + Lab.fmt(threshold, 2), role: 'candidate'}],
        vlines: [{x: cut, label: 'x = ' + Lab.fmt(cut, 3), role: 'success'}],
        caption: 'The curve is fixed; only the threshold and the boundary move.',
        legend: [
          {role: 'active', label: 'P(pass)', glyph: '●'},
          {role: 'candidate', label: 'threshold', glyph: '┄'},
          {role: 'success', label: 'boundary', glyph: '┆'}
        ]
      });

      matrix.update({
        values: [[counts.tn, counts.fp], [counts.fn, counts.tp]],
        rowLabels: ['actual 0', 'actual 1'],
        colLabels: ['pred 0', 'pred 1'],
        digits: 0,
        vmin: 0,
        caption: 'Counts at threshold ' + Lab.fmt(threshold, 2) + '. Rows are actual labels.'
      });

      readouts.boundary.set(Lab.fmt(cut, 3), 'success');
      readouts.accuracy.set(Lab.fmt(counts.accuracy, 3), 'active');
      readouts.precision.set(counts.precision === null ? '–' : Lab.fmt(counts.precision, 3), 'extra');
      readouts.recall.set(counts.recall === null ? '–' : Lab.fmt(counts.recall, 3), 'candidate');

      status.textContent = 'Threshold ' + Lab.fmt(threshold, 2) +
        ': boundary x = ' + Lab.fmt(cut, 3) +
        '; TP ' + counts.tp + ', FP ' + counts.fp +
        ', FN ' + counts.fn + ', TN ' + counts.tn +
        '; accuracy ' + Lab.fmt(counts.accuracy, 3) + '.';
    }

    input.addEventListener('input', render);
    reset.addEventListener('click', function () {
      input.value = '0.5';
      render();
    });
    render();
  }

  Lab.mount('logistic-lab', mountLogistic);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
