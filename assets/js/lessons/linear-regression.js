/*!
 * Lesson logic — M02: linear regression and least squares.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.linearRegression`:
 *   mean(values)
 *   predict(intercept, slope, x) -> intercept + slope*x
 *   residuals(xs, ys, intercept, slope) -> [y_i - prediction_i]
 *   sse(xs, ys, intercept, slope) -> sum of squared residuals
 *   sst(ys) -> sum of squared deviations from the mean
 *   rSquared(xs, ys, intercept, slope) -> 1 - sse/sst (NaN when sst = 0)
 *   residualRows(xs, ys, intercept, slope) -> [{x, y, predicted, residual}]
 *   leastSquares(xs, ys) -> {intercept, slope, sse, r2}
 *       Closed form w1 = Sxy/Sxx, w0 = mean(y) - w1*mean(x). Throws when the
 *       x values have no variation.
 *
 * DOM (requires core.js and plots.js):
 *   Mounts #m02-lab once: two sliders, a LinePlot of observations plus the
 *   current and least-squares lines, a BarChart of signed residuals, readouts,
 *   legend, Snap-to-least-squares and Reset controls, and a live status.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  function finiteArray(values, name) {
    if (!Array.isArray(values)) throw new TypeError(name + ' must be an array');
    return values.map(function (value, index) {
      const number = Number(value);
      if (!Number.isFinite(number)) throw new TypeError(name + '[' + index + '] must be finite');
      return number;
    });
  }

  function pair(xs, ys) {
    const x = finiteArray(xs, 'xs');
    const y = finiteArray(ys, 'ys');
    if (x.length !== y.length) throw new RangeError('xs and ys must have the same length');
    if (x.length === 0) throw new RangeError('at least one row is required');
    return {x: x, y: y};
  }

  function mean(values) {
    const list = finiteArray(values, 'values');
    if (list.length === 0) return NaN;
    let total = 0;
    for (const value of list) total += value;
    return total / list.length;
  }

  function predict(intercept, slope, x) {
    return Number(intercept) + Number(slope) * Number(x);
  }

  function residuals(xs, ys, intercept, slope) {
    const data = pair(xs, ys);
    return data.x.map(function (x, index) {
      return data.y[index] - predict(intercept, slope, x);
    });
  }

  function sse(xs, ys, intercept, slope) {
    const errors = residuals(xs, ys, intercept, slope);
    let total = 0;
    for (const error of errors) total += error * error;
    return total;
  }

  function sst(ys) {
    const y = finiteArray(ys, 'ys');
    if (y.length === 0) return NaN;
    const mu = mean(y);
    let total = 0;
    for (const value of y) {
      const delta = value - mu;
      total += delta * delta;
    }
    return total;
  }

  function rSquared(xs, ys, intercept, slope) {
    const total = sst(ys);
    if (total === 0) return NaN;
    return 1 - sse(xs, ys, intercept, slope) / total;
  }

  function residualRows(xs, ys, intercept, slope) {
    const data = pair(xs, ys);
    return data.x.map(function (x, index) {
      const predicted = predict(intercept, slope, x);
      return {x: x, y: data.y[index], predicted: predicted, residual: data.y[index] - predicted};
    });
  }

  function leastSquares(xs, ys) {
    const data = pair(xs, ys);
    if (data.x.length < 2) throw new RangeError('leastSquares needs at least two rows');
    const mx = mean(data.x);
    const my = mean(data.y);
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < data.x.length; i += 1) {
      const dx = data.x[i] - mx;
      sxx += dx * dx;
      sxy += dx * (data.y[i] - my);
    }
    if (sxx === 0) throw new RangeError('leastSquares: the x values have no variation');
    const slope = sxy / sxx;
    const intercept = my - slope * mx;
    return {
      intercept: intercept,
      slope: slope,
      sse: sse(data.x, data.y, intercept, slope),
      r2: rSquared(data.x, data.y, intercept, slope)
    };
  }

  lessons.linearRegression = {
    mean: mean,
    predict: predict,
    residuals: residuals,
    sse: sse,
    sst: sst,
    rSquared: rSquared,
    residualRows: residualRows,
    leastSquares: leastSquares
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const XS = [0, 1, 2, 3, 4];
  const YS = [1, 3, 2, 5, 4];

  function mountRegression(host) {
    const slidersHost = host.querySelector('#m02-sliders');
    const fitHost = host.querySelector('#m02-fit');
    const residualHost = host.querySelector('#m02-residuals');
    const readoutHost = host.querySelector('#m02-readouts');
    const legendHost = host.querySelector('#m02-legend');
    const snapButton = host.querySelector('#m02-snap');
    const resetButton = host.querySelector('#m02-reset');
    const statusEl = host.querySelector('#m02-status');
    if (!slidersHost || !fitHost || !residualHost || !readoutHost || !legendHost ||
        !snapButton || !resetButton || !statusEl) return;
    if (typeof Lab.slider !== 'function' || typeof Lab.LinePlot !== 'function' ||
        typeof Lab.BarChart !== 'function' || typeof Lab.readout !== 'function') return;

    const optimum = leastSquares(XS, YS);
    const fitPlot = new Lab.LinePlot(fitHost, {width: 560, height: 320});
    const residualPlot = new Lab.BarChart(residualHost, {width: 520, height: 310});

    let intercept = 2;
    let slope = 0.5;
    let interceptControl = null;
    let slopeControl = null;

    legendHost.append(Lab.legend([
      {role: 'candidate', label: 'observations', glyph: '●'},
      {role: 'active', label: 'current line', glyph: '—'},
      {role: 'success', label: 'least-squares reference', glyph: '┅'}
    ]));

    const lineReadout = Lab.readout({label: 'Current line', value: '', tone: 'active'});
    const sseReadout = Lab.readout({label: 'SSE', value: '', tone: 'candidate'});
    const r2Readout = Lab.readout({label: 'R²', value: '', tone: 'success'});
    const meanResidualReadout = Lab.readout({label: 'Mean residual', value: '', tone: 'default'});
    const optimumReadout = Lab.readout({
      label: 'Least-squares SSE',
      value: optimum.sse.toFixed(2),
      tone: 'inactive'
    });
    readoutHost.append(lineReadout.root, sseReadout.root, r2Readout.root,
      meanResidualReadout.root, optimumReadout.root);

    function linePoints(w0, w1) {
      return [[-0.2, predict(w0, w1, -0.2)], [4.2, predict(w0, w1, 4.2)]];
    }

    function update() {
      intercept = Number(interceptControl.getValue());
      slope = Number(slopeControl.getValue());
      const errors = residuals(XS, YS, intercept, slope);
      const currentSse = sse(XS, YS, intercept, slope);
      const currentR2 = rSquared(XS, YS, intercept, slope);
      const meanError = errors.reduce(function (total, value) { return total + value; }, 0) / errors.length;

      fitPlot.update({
        series: [
          {
            name: 'observations',
            points: XS.map(function (x, index) { return [x, YS[index]]; }),
            role: 'candidate',
            dashed: true,
            markers: true
          },
          {name: 'current line', points: linePoints(intercept, slope), role: 'active', dashed: false},
          {name: 'least-squares reference', points: linePoints(optimum.intercept, optimum.slope),
            role: 'success', dashed: true}
        ],
        xDomain: [-0.25, 4.25],
        yDomain: [0, 6],
        xLabel: 'x',
        yLabel: 'y',
        caption: 'The dashed observation line joins points in x order for visibility; markers are the data.',
        legend: [
          {role: 'candidate', label: 'observations', glyph: '●'},
          {role: 'active', label: 'current line'},
          {role: 'success', label: 'least-squares reference'}
        ]
      });

      residualPlot.update({
        categories: XS.map(function (x) { return 'x=' + x; }),
        values: errors,
        tones: errors.map(function (value) { return value >= 0 ? 'active' : 'candidate'; }),
        valueDigits: 2,
        yMin: -5.5,
        yMax: 5.5,
        yTicks: 6,
        caption: 'Signed residuals y − ŷ; the zero baseline is the perfect fit for each row.',
        legend: [
          {role: 'active', label: 'positive: prediction too low'},
          {role: 'candidate', label: 'negative: prediction too high'}
        ]
      });

      lineReadout.set('ŷ = ' + intercept.toFixed(2) + ' + ' + slope.toFixed(2) + 'x');
      sseReadout.set(currentSse.toFixed(2));
      r2Readout.set(Number.isFinite(currentR2) ? currentR2.toFixed(3) : 'undefined');
      meanResidualReadout.set(meanError.toFixed(2));

      const atOptimum = Math.abs(intercept - optimum.intercept) < 1e-9 &&
        Math.abs(slope - optimum.slope) < 1e-9;
      statusEl.textContent = 'Line ŷ = ' + intercept.toFixed(2) + ' + ' + slope.toFixed(2) +
        'x · SSE ' + currentSse.toFixed(2) + ' · R² ' +
        (Number.isFinite(currentR2) ? currentR2.toFixed(3) : 'undefined') +
        '. Least-squares minimum SSE ' + optimum.sse.toFixed(2) + ' at w₀ = ' +
        optimum.intercept.toFixed(2) + ', w₁ = ' + optimum.slope.toFixed(2) +
        (atOptimum ? ' — this is the least-squares line.' : '.');
    }

    interceptControl = Lab.slider({
      id: 'm02-intercept',
      label: 'Intercept w₀',
      min: 0,
      max: 3,
      step: 0.1,
      value: 2,
      ticks: [0, 1, 2, 3],
      format: function (value) { return value.toFixed(1); },
      onInput: update
    });
    slopeControl = Lab.slider({
      id: 'm02-slope',
      label: 'Slope w₁',
      min: 0,
      max: 1.5,
      step: 0.05,
      value: 0.5,
      ticks: [0, 0.5, 1, 1.5],
      format: function (value) { return value.toFixed(2); },
      onInput: update
    });
    slidersHost.append(interceptControl.root, slopeControl.root);

    snapButton.addEventListener('click', function () {
      interceptControl.setValue(optimum.intercept.toFixed(1), {silent: true});
      slopeControl.setValue(optimum.slope.toFixed(2), {silent: true});
      update();
    });
    resetButton.addEventListener('click', function () {
      interceptControl.setValue(2, {silent: true});
      slopeControl.setValue(0.5, {silent: true});
      update();
    });

    update();
  }

  if (typeof Lab.mount === 'function') Lab.mount('m02-lab', mountRegression);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
