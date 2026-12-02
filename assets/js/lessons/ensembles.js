/*!
 * Lesson logic — M08: ensembles (bagging, random forests, AdaBoost).
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.ensembles`:
 *   XS, LABELS        -> the fixed 8-row, one-feature running example
 *   stumpPredict(threshold, polarity, x) -> -1 | +1
 *       polarity +1: x <= threshold is -1, x > threshold is +1; -1 flips.
 *   weightedError(threshold, polarity, xs, labels, weights) -> sum of weights
 *       over misclassified rows (weights are assumed normalised)
 *   bestStump(xs, labels, weights) -> {threshold, polarity, error, predictions}
 *       scans thresholds ascending and polarity +1 before -1; the first strict
 *       minimum wins.
 *   alphaFor(error) -> 0.5 * ln((1 - error) / error); Infinity at 0; throws
 *       RangeError outside (0, 0.5].
 *   updateWeights(weights, labels, predictions, alpha) ->
 *       {raw, weights, normaliser}; the returned weights sum to 1.
 *   ensembleScores(stumps, xs) -> sum_t alpha_t * h_t(x) for every x
 *       (each stump must carry `alpha`)
 *   voteLabel(score) -> +1 | -1 | 0 (a zero score is a tie)
 *   majorityVote(labels) -> +1 | -1 | 0 (bagging vote; a tie is 0)
 *   baggingVariance(rho, sigma2, bags) -> rho*sigma2 + (1-rho)*sigma2/bags
 *   adaboostFrames(rounds = 3) -> rounds + 1 frames. Frame 0 is the uniform
 *       start; frame t reports the stump, weighted error, alpha, weights before
 *       and after the update, signed scores, votes and ensemble error.
 *
 * DOM (requires core.js and plots.js):
 *   Mounts #m08-lab once: a stepper over the initial frame and three rounds,
 *   weight and signed-vote bar charts, an error line plot, readouts, two tables,
 *   a legend and a live status line.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const XS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
  const LABELS = Object.freeze([-1, -1, -1, 1, -1, 1, 1, 1]);
  const DATASET_SIZE = XS.length;

  function stumpPredict(threshold, polarity, x) {
    const side = x <= threshold ? -1 : 1;
    return polarity * side;
  }

  function weightedError(threshold, polarity, xs, labels, weights) {
    let error = 0;
    for (let i = 0; i < xs.length; i += 1) {
      if (stumpPredict(threshold, polarity, xs[i]) !== labels[i]) error += weights[i];
    }
    return error;
  }

  function bestStump(xs, labels, weights) {
    let best = null;
    for (let i = 0; i + 1 < xs.length; i += 1) {
      const threshold = (xs[i] + xs[i + 1]) / 2;
      for (const polarity of [1, -1]) {
        const predictions = xs.map(function (x) {
          return stumpPredict(threshold, polarity, x);
        });
        const error = weightedError(threshold, polarity, xs, labels, weights);
        if (!best || error < best.error - 1e-12) {
          best = {
            threshold: threshold,
            polarity: polarity,
            error: error,
            predictions: predictions
          };
        }
      }
    }
    return best;
  }

  function alphaFor(error) {
    const value = Number(error);
    if (!Number.isFinite(value) || value < 0 || value > 0.5) {
      throw new RangeError('alphaFor requires 0 <= error <= 0.5');
    }
    if (value === 0) return Infinity;
    return 0.5 * Math.log((1 - value) / value);
  }

  function updateWeights(weights, labels, predictions, alpha) {
    const raw = weights.map(function (weight, i) {
      return weight * Math.exp(-alpha * labels[i] * predictions[i]);
    });
    let normaliser = 0;
    for (const value of raw) normaliser += value;
    return {
      raw: raw,
      weights: raw.map(function (value) { return value / normaliser; }),
      normaliser: normaliser
    };
  }

  function ensembleScores(stumps, xs) {
    return xs.map(function (x) {
      let score = 0;
      for (const stump of stumps) {
        score += stump.alpha * stumpPredict(stump.threshold, stump.polarity, x);
      }
      return score;
    });
  }

  function voteLabel(score) {
    if (score > 0) return 1;
    if (score < 0) return -1;
    return 0;
  }

  function majorityVote(labels) {
    let total = 0;
    for (const label of labels) total += label > 0 ? 1 : (label < 0 ? -1 : 0);
    return total > 0 ? 1 : (total < 0 ? -1 : 0);
  }

  function baggingVariance(rho, sigma2, bags) {
    return rho * sigma2 + (1 - rho) * sigma2 / bags;
  }

  function fmt(value, digits) {
    if (!Number.isFinite(value)) return '–';
    return value.toFixed(digits === undefined ? 3 : digits);
  }

  function adaboostFrames(rounds) {
    const requested = Number(rounds);
    const totalRounds = Number.isFinite(requested) && requested > 0
      ? Math.min(10, Math.max(1, Math.floor(requested)))
      : 3;
    let weights = XS.map(function () { return 1 / DATASET_SIZE; });
    const stumps = [];
    const frames = [{
      round: 0,
      stump: null,
      error: null,
      alpha: null,
      weightsBefore: weights.slice(),
      weightsAfter: weights.slice(),
      normaliser: null,
      scores: null,
      votes: null,
      ensembleError: null,
      message: 'Before boosting: every row has weight 1/8 = 0.125. No stump has been fitted.'
    }];

    for (let round = 1; round <= totalRounds; round += 1) {
      const weightsBefore = weights.slice();
      const stump = bestStump(XS, LABELS, weightsBefore);
      const alpha = alphaFor(stump.error);
      const update = Number.isFinite(alpha)
        ? updateWeights(weightsBefore, LABELS, stump.predictions, alpha)
        : {raw: weightsBefore.slice(), weights: weightsBefore.slice(), normaliser: 1};
      weights = update.weights;
      stumps.push({
        threshold: stump.threshold,
        polarity: stump.polarity,
        error: stump.error,
        predictions: stump.predictions,
        alpha: alpha
      });
      const scores = ensembleScores(stumps, XS);
      const votes = scores.map(voteLabel);
      let errors = 0;
      for (let i = 0; i < votes.length; i += 1) {
        if (votes[i] !== LABELS[i]) errors += 1;
      }
      const ensembleError = errors / DATASET_SIZE;
      frames.push({
        round: round,
        stump: stump,
        error: stump.error,
        alpha: alpha,
        weightsBefore: weightsBefore,
        weightsAfter: weights.slice(),
        normaliser: update.normaliser,
        scores: scores,
        votes: votes,
        ensembleError: ensembleError,
        message: 'Round ' + round + ': weighted error ε = ' + fmt(stump.error, 4) +
          ', vote weight α = ' + fmt(alpha, 4) + '. After the weight update the largest weight is ' +
          fmt(Math.max.apply(null, weights), 3) + '; ensemble training error is ' +
          fmt(ensembleError, 3) + '.'
      });
      if (!Number.isFinite(alpha)) break;
    }
    return frames;
  }

  lessons.ensembles = {
    XS: XS,
    LABELS: LABELS,
    stumpPredict: stumpPredict,
    weightedError: weightedError,
    bestStump: bestStump,
    alphaFor: alphaFor,
    updateWeights: updateWeights,
    ensembleScores: ensembleScores,
    voteLabel: voteLabel,
    majorityVote: majorityVote,
    baggingVariance: baggingVariance,
    adaboostFrames: adaboostFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function table(host, caption, headers, rows) {
    Lab.clear(host);
    host.append(Lab.el('div', {
      class: 'table-scroll',
      tabindex: '0',
      role: 'region',
      'aria-label': caption
    }, Lab.el('table', {},
      Lab.el('caption', {text: caption}),
      Lab.el('thead', {}, Lab.el('tr', {}, headers.map(function (header) {
        return Lab.el('th', {text: header});
      }))),
      Lab.el('tbody', {}, rows)
    )));
  }

  function mountLab(host) {
    if (!host) return;
    const weightsHost = host.querySelector('#m08-weights');
    const scoresHost = host.querySelector('#m08-scores');
    const errorHost = host.querySelector('#m08-error');
    const readoutHost = host.querySelector('#m08-readouts');
    const summaryHost = host.querySelector('#m08-summary');
    const detailHost = host.querySelector('#m08-detail');
    const legendHost = host.querySelector('#m08-legend');
    const stepsHost = host.querySelector('#m08-steps');
    const statusEl = host.querySelector('#m08-status');
    if (!weightsHost || !scoresHost || !errorHost || !readoutHost || !summaryHost ||
        !detailHost || !legendHost || !stepsHost || !statusEl) return;
    if (typeof Lab.Stepper !== 'function' || typeof Lab.BarChart !== 'function' ||
        typeof Lab.LinePlot !== 'function' || typeof Lab.readout !== 'function') return;

    const frames = adaboostFrames(3);
    const weightsChart = new Lab.BarChart(weightsHost, {width: 560, height: 250});
    const scoresChart = new Lab.BarChart(scoresHost, {width: 560, height: 250});
    const errorChart = new Lab.LinePlot(errorHost, {width: 720, height: 260});

    const roundReadout = Lab.readout({label: 'Round', value: '0'});
    const errorReadout = Lab.readout({label: 'Weighted error ε', value: '–'});
    const alphaReadout = Lab.readout({label: 'Vote weight α', value: '–'});
    const ensembleReadout = Lab.readout({label: 'Ensemble train error', value: '–'});
    readoutHost.append(roundReadout.root, errorReadout.root,
      alphaReadout.root, ensembleReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'positive ensemble score', glyph: '+'},
      {role: 'candidate', label: 'negative score / stump-error line', glyph: '−'},
      {role: 'error', label: 'misclassified by this stump', glyph: '✗'},
      {role: 'success', label: 'ensemble-error line', glyph: '✓'}
    ]));

    const categories = XS.map(function (x) { return 'x=' + x; });

    function renderWeights(frame) {
      const tones = frame.stump
        ? frame.stump.predictions.map(function (prediction, i) {
          return prediction === LABELS[i] ? 'default' : 'error';
        })
        : XS.map(function () { return 'default'; });
      weightsChart.update({
        categories: categories,
        values: frame.weightsAfter,
        tones: tones,
        valueDigits: 4,
        yMin: 0,
        yMax: 0.55,
        caption: frame.round === 0
          ? 'Initial uniform sample weights, one column per row.'
          : 'Sample weights after round ' + frame.round +
            '; rows misclassified by this stump are tagged error.'
      });
    }

    function renderScores(frame) {
      const values = frame.scores || XS.map(function () { return 0; });
      scoresChart.update({
        categories: categories,
        values: values,
        tones: values.map(function (value) {
          return value > 0 ? 'active' : (value < 0 ? 'candidate' : 'default');
        }),
        valueDigits: 2,
        yMin: -1.8,
        yMax: 1.8,
        caption: frame.round === 0
          ? 'No ensemble yet: every signed score is zero.'
          : 'Signed ensemble vote after round ' + frame.round +
            '; positive is above the zero line.'
      });
    }

    function renderError(frame) {
      const stumpPoints = [];
      const ensemblePoints = [];
      for (let round = 1; round <= frame.round; round += 1) {
        const f = frames[round];
        stumpPoints.push([round, f.error]);
        ensemblePoints.push([round, f.ensembleError]);
      }
      const series = [];
      if (stumpPoints.length) {
        series.push({
          name: 'stump weighted error',
          points: stumpPoints,
          role: 'candidate',
          dashed: true,
          markers: true
        });
        series.push({
          name: 'ensemble training error',
          points: ensemblePoints,
          role: 'success',
          markers: true
        });
      }
      errorChart.update({
        series: series,
        xDomain: [0.7, 3.3],
        yDomain: [0, 0.3],
        xLabel: 'boosting round',
        yLabel: 'error',
        caption: frame.round === 0
          ? 'No rounds completed yet.'
          : 'Weighted stump error and ensemble training error through round ' + frame.round + '.'
      });
    }

    function renderSummary(hostEl, frame) {
      const rows = [];
      for (let round = 1; round <= 3; round += 1) {
        const f = frames[round];
        const shown = f && round <= frame.round;
        rows.push(Lab.el('tr', {},
          Lab.el('td', {text: String(round)}),
          Lab.el('td', {text: shown ? fmt(f.error, 4) : '–'}),
          Lab.el('td', {text: shown ? fmt(f.alpha, 4) : '–'}),
          Lab.el('td', {text: shown ? fmt(f.ensembleError, 3) : '–'})
        ));
      }
      table(hostEl, 'Round summary', ['round', 'ε', 'α', 'train error'], rows);
    }

    function renderDetail(hostEl, frame) {
      const rows = XS.map(function (x, i) {
        const before = frame.weightsBefore[i];
        if (frame.round === 0) {
          return Lab.el('tr', {},
            Lab.el('td', {text: String(x)}),
            Lab.el('td', {text: LABELS[i] > 0 ? '+1' : '−1'}),
            Lab.el('td', {text: fmt(before, 4)}),
            Lab.el('td', {text: '–'}), Lab.el('td', {text: '–'}),
            Lab.el('td', {text: '–'}), Lab.el('td', {text: '–'})
          );
        }
        const prediction = frame.stump.predictions[i];
        const contribution = frame.alpha * prediction;
        const correct = prediction === LABELS[i] ? 'yes' : 'no';
        return Lab.el('tr', {},
          Lab.el('td', {text: String(x)}),
          Lab.el('td', {text: LABELS[i] > 0 ? '+1' : '−1'}),
          Lab.el('td', {text: fmt(before, 4)}),
          Lab.el('td', {text: prediction > 0 ? '+1' : '−1'}),
          Lab.el('td', {text: correct}),
          Lab.el('td', {text: fmt(contribution, 3)}),
          Lab.el('td', {text: fmt(frame.scores[i], 3)})
        );
      });
      table(hostEl, 'Rows in round ' + frame.round,
        ['x', 'y', 'w before', 'h_t', 'correct?', 'α·h_t', 'score'], rows);
    }

    function renderFrame(frame) {
      renderWeights(frame);
      renderScores(frame);
      renderError(frame);
      renderSummary(summaryHost, frame);
      renderDetail(detailHost, frame);
      roundReadout.set(String(frame.round), 'default');
      errorReadout.set(frame.error === null ? '–' : fmt(frame.error, 4),
        frame.error === null ? 'default' : 'candidate');
      alphaReadout.set(frame.alpha === null ? '–' : fmt(frame.alpha, 4),
        frame.alpha === null ? 'default' : 'active');
      ensembleReadout.set(frame.ensembleError === null ? '–' : fmt(frame.ensembleError, 3),
        frame.ensembleError === 0 ? 'success' : 'default');
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: frames,
      render: renderFrame,
      explain: function (frame) { return frame.message; },
      autoplayMs: 1700
    });
    statusEl.textContent = '8 rows · 3 boosting rounds · stump ties go to the smallest threshold, then polarity +1.';
    return stepper;
  }

  if (typeof Lab.mount === 'function') Lab.mount('m08-lab', mountLab);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
