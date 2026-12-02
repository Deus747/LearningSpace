/*!
 * Lesson logic — ML 05: regularization, bias and variance.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.regularizationBiasVariance`:
 *   polyDesign(xs, degree) -> rows [1, x, x^2, ..., x^degree]
 *   mse(actual, predicted) -> mean squared error, null for empty input
 *   ridgeFit(X, y, lambda, {intercept = true}) -> weights
 *       Minimises 0.5 * ||y - Xw||^2 + 0.5 * lambda * sum(w_j^2), skipping
 *       column 0 when `intercept` is true.
 *   ridgeObjective(X, y, w, lambda, {intercept = true}) -> objective value
 *   lassoObjective(X, y, w, lambda, {intercept = true})
 *       -> 0.5 * SSE + lambda * sum(|w_j|), skipping the intercept
 *   softThreshold(z, lambda) -> sign(z) * max(|z| - lambda, 0)
 *   ridgeSlope(xs, ys, lambda) -> sum(x*y) / (sum(x^2) + lambda)
 *   DATA -> {trainX, trainY, valX, valY, degree} fixed polynomial example
 *   LAMBDA_EXPONENTS -> [-4, -3.75, ..., 2] grid used by the lab
 *
 * DOM (requires core.js and plots.js):
 *   Mounts #regularization-lab once: log-lambda slider, train/validation error
 *   curves, coefficient bars, readouts, legend, status and reset.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const DATA = Object.freeze({
    trainX: Object.freeze([-0.9, -0.6, -0.2, 0, 0.3, 0.7, 0.95]),
    trainY: Object.freeze([3.085, 1.77, 1.42, 0.9, 1.075, 0.955, 1.69375]),
    valX: Object.freeze([-0.8, -0.4, 0.1, 0.5, 0.85]),
    valY: Object.freeze([2.42, 1.78, 0.785, 1.175, 1.30375]),
    degree: 9
  });

  const LAMBDA_EXPONENTS = Object.freeze(
    Array.from({length: 25}, (_, i) => -4 + i * 0.25)
  );

  function finiteNumber(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError(name + ' must be a finite number');
    return number;
  }

  function polyDesign(xs, degree) {
    if (!Array.isArray(xs)) throw new TypeError('xs must be an array');
    const d = Math.trunc(Number(degree));
    if (!Number.isFinite(d) || d < 0) throw new RangeError('degree must be a non-negative integer');
    return xs.map(function (x) {
      const value = finiteNumber(x, 'x');
      const row = [];
      let power = 1;
      for (let j = 0; j <= d; j += 1) {
        row.push(power);
        power *= value;
      }
      return row;
    });
  }

  function mse(actual, predicted) {
    if (!Array.isArray(actual) || !Array.isArray(predicted)) {
      throw new TypeError('mse needs two arrays');
    }
    if (actual.length !== predicted.length) {
      throw new RangeError('mse arrays must have equal length');
    }
    if (actual.length === 0) return null;
    let total = 0;
    for (let i = 0; i < actual.length; i += 1) {
      const error = finiteNumber(actual[i], 'actual') - finiteNumber(predicted[i], 'predicted');
      total += error * error;
    }
    return total / actual.length;
  }

  function penalisedColumns(size, intercept) {
    const mask = [];
    for (let j = 0; j < size; j += 1) mask.push(intercept && j === 0 ? 0 : 1);
    return mask;
  }

  function normalEquations(X, y) {
    if (!Array.isArray(X) || !Array.isArray(y)) throw new TypeError('X and y must be arrays');
    if (X.length !== y.length) throw new RangeError('X and y must have equal row counts');
    if (X.length === 0) throw new RangeError('at least one row is required');
    const width = X[0].length;
    if (!width) throw new RangeError('X must have at least one column');
    const xtx = Array.from({length: width}, () => new Array(width).fill(0));
    const xty = new Array(width).fill(0);
    for (let i = 0; i < X.length; i += 1) {
      if (X[i].length !== width) throw new RangeError('X rows must have equal width');
      const target = finiteNumber(y[i], 'y');
      for (let j = 0; j < width; j += 1) {
        const xj = finiteNumber(X[i][j], 'X');
        xty[j] += xj * target;
        for (let k = 0; k < width; k += 1) {
          xtx[j][k] += xj * finiteNumber(X[i][k], 'X');
        }
      }
    }
    return {xtx: xtx, xty: xty, width: width};
  }

  /** Gaussian elimination with partial pivoting. */
  function solveLinear(A, b) {
    const n = A.length;
    const matrix = A.map((row, i) => row.slice().concat([b[i]]));
    for (let col = 0; col < n; col += 1) {
      let pivot = col;
      for (let row = col + 1; row < n; row += 1) {
        if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row;
      }
      if (Math.abs(matrix[pivot][col]) < 1e-13) {
        throw new RangeError('singular system: increase lambda or remove a duplicate feature');
      }
      if (pivot !== col) {
        const swap = matrix[col];
        matrix[col] = matrix[pivot];
        matrix[pivot] = swap;
      }
      const divisor = matrix[col][col];
      for (let row = col + 1; row < n; row += 1) {
        const factor = matrix[row][col] / divisor;
        if (factor === 0) continue;
        for (let k = col; k <= n; k += 1) {
          matrix[row][k] -= factor * matrix[col][k];
        }
      }
    }
    const solution = new Array(n).fill(0);
    for (let row = n - 1; row >= 0; row -= 1) {
      let value = matrix[row][n];
      for (let col = row + 1; col < n; col += 1) value -= matrix[row][col] * solution[col];
      solution[row] = value / matrix[row][row];
    }
    return solution;
  }

  function ridgeFit(X, y, lambda, options) {
    const opts = options || {};
    const intercept = opts.intercept !== false;
    const penalty = finiteNumber(lambda, 'lambda');
    if (penalty < 0) throw new RangeError('lambda must be non-negative');
    const normal = normalEquations(X, y);
    const mask = penalisedColumns(normal.width, intercept);
    const A = normal.xtx.map(function (row, j) {
      return row.map(function (value, k) {
        return value + (j === k ? penalty * mask[j] : 0);
      });
    });
    return solveLinear(A, normal.xty);
  }

  function objective(X, y, w, lambda, intercept, lasso) {
    if (!Array.isArray(w)) throw new TypeError('w must be an array');
    const penaltyStrength = finiteNumber(lambda, 'lambda');
    if (penaltyStrength < 0) throw new RangeError('lambda must be non-negative');
    const normal = normalEquations(X, y);
    if (w.length !== normal.width) throw new RangeError('w has the wrong length');
    const mask = penalisedColumns(normal.width, intercept);
    let sse = 0;
    for (let i = 0; i < X.length; i += 1) {
      let prediction = 0;
      for (let j = 0; j < normal.width; j += 1) prediction += X[i][j] * w[j];
      const error = y[i] - prediction;
      sse += error * error;
    }
    let penalty = 0;
    for (let j = 0; j < normal.width; j += 1) {
      penalty += mask[j] * (lasso ? Math.abs(w[j]) : w[j] * w[j]);
    }
    return 0.5 * sse + (lasso ? penaltyStrength : 0.5 * penaltyStrength) * penalty;
  }

  function ridgeObjective(X, y, w, lambda, options) {
    return objective(X, y, w, lambda, (options || {}).intercept !== false, false);
  }

  function lassoObjective(X, y, w, lambda, options) {
    return objective(X, y, w, lambda, (options || {}).intercept !== false, true);
  }

  function softThreshold(z, lambda) {
    const value = finiteNumber(z, 'z');
    const penalty = finiteNumber(lambda, 'lambda');
    if (penalty < 0) throw new RangeError('lambda must be non-negative');
    if (value > penalty) return value - penalty;
    if (value < -penalty) return value + penalty;
    return 0;
  }

  /** Ridge slope for one feature and no intercept: sum(xy) / (sum(x^2) + lambda). */
  function ridgeSlope(xs, ys, lambda) {
    if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length !== ys.length) {
      throw new RangeError('xs and ys must be equally long arrays');
    }
    const penalty = finiteNumber(lambda, 'lambda');
    if (penalty < 0) throw new RangeError('lambda must be non-negative');
    let numerator = 0;
    let denominator = penalty;
    for (let i = 0; i < xs.length; i += 1) {
      const x = finiteNumber(xs[i], 'x');
      numerator += x * finiteNumber(ys[i], 'y');
      denominator += x * x;
    }
    if (denominator === 0) throw new RangeError('the design has no signal and no penalty');
    return numerator / denominator;
  }

  function predictRows(X, w) {
    return X.map(function (row) {
      let value = 0;
      for (let j = 0; j < row.length; j += 1) value += row[j] * w[j];
      return value;
    });
  }

  Lab.lessons.regularizationBiasVariance = {
    DATA: DATA,
    LAMBDA_EXPONENTS: LAMBDA_EXPONENTS,
    polyDesign: polyDesign,
    mse: mse,
    ridgeFit: ridgeFit,
    ridgeObjective: ridgeObjective,
    lassoObjective: lassoObjective,
    softThreshold: softThreshold,
    ridgeSlope: ridgeSlope,
    predictRows: predictRows
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function formatLambda(value) {
    if (value >= 10) return value.toFixed(1);
    if (value >= 1) return value.toFixed(2);
    if (value >= 0.01) return value.toFixed(3);
    return value.toExponential(2);
  }

  function mountRegularization(host) {
    const input = host.querySelector('#regularization-exponent');
    const output = host.querySelector('#regularization-exponent-value');
    const chartHost = host.querySelector('#regularization-error-chart');
    const weightsHost = host.querySelector('#regularization-weights');
    const readoutHost = host.querySelector('#regularization-readouts');
    const status = host.querySelector('#regularization-status');
    const reset = host.querySelector('#regularization-reset');
    if (!input || !output || !chartHost || !weightsHost || !readoutHost || !status || !reset) return;
    if (typeof Lab.LinePlot !== 'function' || typeof Lab.BarChart !== 'function') return;

    const chart = new Lab.LinePlot(chartHost, {width: 600, height: 340});
    const bars = new Lab.BarChart(weightsHost, {width: 600, height: 320});
    const readouts = {
      lambda: Lab.readout({label: 'λ', value: '0.001', tone: 'active'}),
      train: Lab.readout({label: 'train MSE', value: '–'}),
      validation: Lab.readout({label: 'validation MSE', value: '–', tone: 'extra'}),
      norm: Lab.readout({label: 'penalised ‖w‖₂', value: '–', tone: 'candidate'})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    const designTrain = polyDesign(DATA.trainX, DATA.degree);
    const designVal = polyDesign(DATA.valX, DATA.degree);
    const rows = LAMBDA_EXPONENTS.map(function (exponent) {
      const lambda = Math.pow(10, exponent);
      const w = ridgeFit(designTrain, DATA.trainY, lambda);
      return {
        exponent: exponent,
        lambda: lambda,
        train: mse(DATA.trainY, predictRows(designTrain, w)),
        validation: mse(DATA.valY, predictRows(designVal, w)),
        w: w
      };
    });
    const best = rows.reduce(function (winner, row) {
      return row.validation < winner.validation ? row : winner;
    }, rows[0]);

    function render() {
      const exponent = Number(input.value);
      const lambda = Math.pow(10, exponent);
      const current = rows.reduce(function (nearest, row) {
        return Math.abs(row.exponent - exponent) < Math.abs(nearest.exponent - exponent) ? row : nearest;
      }, rows[0]);
      const w = current.w;
      const norm = Math.sqrt(w.slice(1).reduce(function (total, value) {
        return total + value * value;
      }, 0));

      output.textContent = formatLambda(lambda);
      readouts.lambda.set(formatLambda(lambda), 'active');
      readouts.train.set(Lab.fmt(current.train, 5), 'active');
      readouts.validation.set(Lab.fmt(current.validation, 5), 'extra');
      readouts.norm.set(Lab.fmt(norm, 3), 'candidate');

      chart.update({
        series: [
          {
            name: 'training MSE',
            role: 'active',
            points: rows.map(row => [row.exponent, row.train]),
            markers: false
          },
          {
            name: 'validation MSE',
            role: 'extra',
            points: rows.map(row => [row.exponent, row.validation]),
            markers: false
          }
        ],
        xLabel: 'log₁₀ λ',
        yLabel: 'mean squared error',
        xDomain: [-4, 2],
        yDomain: [0, 0.5],
        vlines: [{x: exponent, label: 'λ = ' + formatLambda(lambda), role: 'candidate'}],
        caption: 'Training error rises with λ; validation error is the curve that selects λ.',
        legend: [
          {role: 'active', label: 'training MSE', glyph: '●'},
          {role: 'extra', label: 'validation MSE', glyph: '●'},
          {role: 'candidate', label: 'current λ', glyph: '┆'}
        ]
      });

      bars.update({
        categories: w.map(function (_, index) { return 'w' + index; }),
        values: w,
        yMin: -11,
        yMax: 11,
        valueDigits: 2,
        caption: 'Coefficients at λ = ' + formatLambda(lambda) + '; w0 is the unpenalised intercept.',
        legend: [
          {role: 'active', label: 'positive weight', glyph: '+'},
          {role: 'candidate', label: 'negative weight', glyph: '−'}
        ]
      });

      status.textContent = 'λ = ' + formatLambda(lambda) +
        ': train MSE ' + Lab.fmt(current.train, 5) +
        ', validation MSE ' + Lab.fmt(current.validation, 5) +
        '. Lowest validation MSE on this grid: λ = ' + formatLambda(best.lambda) +
        ' (' + Lab.fmt(best.validation, 5) + ').';
    }

    input.addEventListener('input', render);
    reset.addEventListener('click', function () {
      input.value = '-3';
      render();
    });
    render();
  }

  Lab.mount('regularization-lab', mountRegularization);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
