/*!
 * LearningSpace DSA analysis — empirical-growth models (`Lab.dsa.empirical`).
 *
 * UMD-lite and DOM-free. Counts are formulas, never timings.
 *
 *   MODELS                       count models with their leading exponent
 *   count(id, n)
 *   rangeNs(nMin, nMax)          powers of two in the inclusive range
 *   fit(points)                  least-squares log-log slope, intercept, r², residuals
 *   fitModel(id, ns)
 *   ratioSeries(id, ns)          T(2n)/T(n) and its base-2 logarithm
 *   ratioAt(id, n)
 *   biasSeries(id, nMin, nMax)   fit on a narrow range
 *   hiddenLog(nMin, nMax)        log n against a power that matches it on the range
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.dsa = Lab.dsa || {};

  const MODELS = [
    {id: 'linear', label: 'n', leading: 1, limit: 2, value: function (n) { return n; }},
    {id: 'linearithmic', label: 'n log₂ n', leading: null, limit: 2, value: function (n) { return n * Math.log2(n); }},
    {id: 'quadratic', label: 'n²', leading: 2, limit: 4, value: function (n) { return n * n; }},
    {id: 'quadraticPlus', label: 'n² + n', leading: 2, limit: 4, value: function (n) { return n * n + n; }},
    {id: 'quadraticPlus100', label: 'n² + 100n', leading: 2, limit: 4, value: function (n) { return n * n + 100 * n; }},
    {id: 'log', label: 'log₂ n', leading: 0, limit: 1, value: function (n) { return Math.log2(n); }}
  ];

  function modelFor(id) {
    const model = MODELS.filter(function (entry) { return entry.id === id; })[0];
    if (!model) throw new Error('unknown count model "' + id + '"');
    return model;
  }

  function count(id, n) {
    if (!Number.isInteger(n) || n < 1) throw new Error('n must be a positive integer');
    return modelFor(id).value(n);
  }

  function rangeNs(nMin, nMax) {
    if (!Number.isInteger(nMin) || !Number.isInteger(nMax) || nMin < 2 || nMax < nMin) {
      throw new Error('require integers 2 <= nMin <= nMax');
    }
    const values = [];
    let n = nMin;
    while (n <= nMax) {
      values.push(n);
      n *= 2;
    }
    if (values[values.length - 1] !== nMax) values.push(nMax);
    return values;
  }

  function fit(points) {
    const usable = points.filter(function (point) {
      return point.x > 0 && point.y > 0 && Number.isFinite(point.x) && Number.isFinite(point.y);
    });
    if (usable.length < 2) throw new Error('at least two positive points are required');
    const xs = usable.map(function (point) { return Math.log(point.x); });
    const ys = usable.map(function (point) { return Math.log(point.y); });
    const n = xs.length;
    const mx = xs.reduce(function (sum, value) { return sum + value; }, 0) / n;
    const my = ys.reduce(function (sum, value) { return sum + value; }, 0) / n;
    let numerator = 0;
    let denominator = 0;
    let syy = 0;
    for (let i = 0; i < n; i += 1) {
      numerator += (xs[i] - mx) * (ys[i] - my);
      denominator += (xs[i] - mx) * (xs[i] - mx);
      syy += (ys[i] - my) * (ys[i] - my);
    }
    if (!(denominator > 0)) throw new Error('x values must not all coincide');
    const slope = numerator / denominator;
    const intercept = my - slope * mx;
    const r2 = syy > 0 ? (numerator * numerator) / (denominator * syy) : 1;
    let maxAbsResidual = 0;
    const rows = usable.map(function (point) {
      const logx = Math.log(point.x);
      const logy = Math.log(point.y);
      const predicted = intercept + slope * logx;
      const residual = logy - predicted;
      maxAbsResidual = Math.max(maxAbsResidual, Math.abs(residual));
      return {x: point.x, y: point.y, logx: logx, logy: logy, predicted: predicted, residual: residual};
    });
    return {slope: slope, intercept: intercept, r2: r2, rows: rows, maxAbsResidual: maxAbsResidual};
  }

  function fitModel(id, ns) {
    return fit(ns.map(function (n) { return {x: n, y: count(id, n)}; }));
  }

  function ratioSeries(id, ns) {
    const model = modelFor(id);
    return ns.map(function (n) {
      const value = count(id, n);
      const ratio = count(id, 2 * n) / value;
      return {
        n: n, count: value, ratio: ratio,
        implied: Math.log2(ratio)
      };
    });
  }

  function ratioAt(id, n) {
    return count(id, 2 * n) / count(id, n);
  }

  function biasSeries(id, nMin, nMax) {
    const ns = rangeNs(nMin, nMax);
    const result = fitModel(id, ns);
    const model = modelFor(id);
    return {
      id: id, label: model.label, leading: model.leading, limit: model.limit,
      ns: ns, fit: result, slope: result.slope,
      bias: model.leading === null ? null : result.slope - model.leading
    };
  }

  function hiddenLog(nMin, nMax) {
    const ns = rangeNs(nMin, nMax);
    const logPoints = ns.map(function (n) { return {x: n, y: Math.log2(n)}; });
    const logFit = fit(logPoints);
    const anchor = Math.log2(nMin);
    const slope = logFit.slope;
    const powerPoints = ns.map(function (n) {
      return {x: n, y: anchor * Math.pow(n / nMin, slope)};
    });
    const powerFit = fit(powerPoints);
    const rows = ns.map(function (n, index) {
      return {
        n: n, logValue: logPoints[index].y, powerValue: powerPoints[index].y,
        ratio: powerPoints[index].y / logPoints[index].y
      };
    });
    return {
      nMin: nMin, nMax: nMax, ns: ns, rows: rows,
      logSlope: logFit.slope, powerSlope: powerFit.slope,
      endRatio: rows[rows.length - 1].ratio
    };
  }

  Lab.dsa.empirical = {
    MODELS: MODELS,
    count: count,
    rangeNs: rangeNs,
    fit: fit,
    fitModel: fitModel,
    ratioSeries: ratioSeries,
    ratioAt: ratioAt,
    biasSeries: biasSeries,
    hiddenLog: hiddenLog
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
