/*!
 * LearningSpace — L02 Bellman Equations and Value Iteration.
 *
 * Pure logic (Node-testable) on `Lab.lessons.bellmanEquations`:
 *   solveLinear(A, b)                       Gaussian elimination with partial pivoting
 *   matVec(A, x)                            matrix-vector product
 *   maxAbs(x) / maxAbsDiff(a, b)            sup-norm helpers for arrays
 *   objectMaxDiff(a, b)                     sup-norm helper for state -> value maps
 *   matrixPolicyValues(P, r, gamma)         exact solution of v = r + gamma P v
 *   linearIterationFrames(P, r, gamma, v0)  synchronous iterates v_{k+1} = r + gamma P v_k
 *   matrixResidual(P, r, gamma, v)          r + gamma P v - v
 *   chainMatrix(p, q)                       row-stochastic 3-state chain matrix
 *   chainSpec(params)                       {P, r, gamma, p, q, rewards}
 *   chainSolution(params)                   exact chain values
 *   chainFrames(params, v0, opts)           chain iterates as immutable frames
 *   stoppingBound(delta, gamma)             gamma * delta / (1 - gamma)
 *   contractionBound(gamma, v0, vstar, k)   gamma^k * ||v0 - vstar||_inf
 *   contractionSeries(frames, vstar, gamma) [{k, error, bound, ratio}]
 *   startingVector(gw, mode)                {'r,c': 0 | 1 | -1}, terminals fixed at 0
 *   valueIterationFrom(gw, v0, opts)        synchronous VI frames from a custom V0
 *   backupSummary(gw, key, V, aggregator)   Q values and per-action transition terms
 *   evaluatePolicyValues(gw, policy, opts)  converged values of a fixed policy
 *   gridPreset(name)                        plain gridworld specs for the lab
 *   DEFAULT_CHAIN, PRESET_DEFAULTS
 *
 * Conventions: gamma in [0, 1]; finite MDPs; terminal states have V = 0 and
 * no outgoing transitions. The gridworld engine owns the transition model; this
 * module only adds matrix algebra, custom-start value iteration and reporting.
 * Load after core.js in the browser; DOM code runs only when document exists.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const SINGULAR_TOL = 1e-12;
  const ACTIONS = ['up', 'right', 'down', 'left'];

  const DEFAULT_CHAIN = {
    p: 0.8,
    q: 0.5,
    gamma: 0.9,
    rewards: [0, 1, 2]
  };

  const PRESET_DEFAULTS = {
    sb41: {gamma: 1, slip: 0, stepReward: -1, mode: 'evaluate'},
    maze3: {gamma: 0.9, slip: 0, stepReward: -1, mode: 'vi'},
    maze5: {gamma: 0.9, slip: 0, stepReward: -1, mode: 'vi'},
    corridor: {gamma: 0.95, slip: 0.2, stepReward: -1, mode: 'vi'}
  };

  function assertGamma(gamma) {
    const g = Number(gamma);
    if (!Number.isFinite(g) || g < 0 || g > 1) {
      throw new RangeError('gamma must be a finite number in [0, 1]');
    }
    return g;
  }

  function finiteNumber(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError(name + ' must contain finite numbers');
    return number;
  }

  function assertSquareMatrix(A) {
    if (!Array.isArray(A) || A.length === 0) {
      throw new TypeError('A must be a non-empty square matrix');
    }
    const n = A.length;
    const out = A.map(function (row) {
      if (!Array.isArray(row) || row.length !== n) {
        throw new TypeError('A must be square: every row needs ' + n + ' entries');
      }
      return row.map(function (value) {
        return finiteNumber(value, 'A');
      });
    });
    return {n: n, matrix: out};
  }

  function assertVector(b, n, name) {
    if (!Array.isArray(b) || b.length !== n) {
      throw new TypeError(name + ' must be an array of length ' + n);
    }
    return b.map(function (value) {
      return finiteNumber(value, name);
    });
  }

  /** Solve A x = b by Gaussian elimination with partial pivoting. */
  function solveLinear(A, b) {
    const checked = assertSquareMatrix(A);
    const n = checked.n;
    const M = checked.matrix.map(function (row) { return row.slice(); });
    const rhs = assertVector(b, n, 'b');

    for (let col = 0; col < n; col += 1) {
      let pivot = col;
      for (let row = col + 1; row < n; row += 1) {
        if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
      }
      if (Math.abs(M[pivot][col]) < SINGULAR_TOL) {
        throw new RangeError('matrix is singular or nearly singular');
      }
      if (pivot !== col) {
        const tmpRow = M[pivot];
        M[pivot] = M[col];
        M[col] = tmpRow;
        const tmpB = rhs[pivot];
        rhs[pivot] = rhs[col];
        rhs[col] = tmpB;
      }
      const diag = M[col][col];
      for (let row = col + 1; row < n; row += 1) {
        const factor = M[row][col] / diag;
        if (factor === 0) continue;
        for (let j = col; j < n; j += 1) M[row][j] -= factor * M[col][j];
        rhs[row] -= factor * rhs[col];
      }
    }

    const x = new Array(n).fill(0);
    for (let row = n - 1; row >= 0; row -= 1) {
      let sum = rhs[row];
      for (let j = row + 1; j < n; j += 1) sum -= M[row][j] * x[j];
      x[row] = sum / M[row][row];
    }
    return x;
  }

  function matVec(A, x) {
    const checked = assertSquareMatrix(A);
    const n = checked.n;
    const vector = assertVector(x, n, 'x');
    const out = new Array(n);
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      for (let j = 0; j < n; j += 1) sum += checked.matrix[i][j] * vector[j];
      out[i] = sum;
    }
    return out;
  }

  function maxAbs(values) {
    if (!Array.isArray(values)) throw new TypeError('maxAbs expects an array');
    let best = 0;
    for (const value of values) {
      const number = Number(value);
      if (!Number.isFinite(number)) throw new TypeError('maxAbs expects finite numbers');
      best = Math.max(best, Math.abs(number));
    }
    return best;
  }

  function maxAbsDiff(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) throw new TypeError('maxAbsDiff expects arrays');
    if (a.length !== b.length) throw new RangeError('maxAbsDiff expects equal lengths');
    let best = 0;
    for (let i = 0; i < a.length; i += 1) {
      const x = finiteNumber(a[i], 'a');
      const y = finiteNumber(b[i], 'b');
      best = Math.max(best, Math.abs(x - y));
    }
    return best;
  }

  function objectMaxDiff(a, b) {
    if (!a || typeof a !== 'object' || !b || typeof b !== 'object') {
      throw new TypeError('objectMaxDiff expects two objects');
    }
    const keys = {};
    Object.keys(a).forEach(function (key) { keys[key] = true; });
    Object.keys(b).forEach(function (key) { keys[key] = true; });
    let best = 0;
    Object.keys(keys).forEach(function (key) {
      const x = Number(a[key]);
      const y = Number(b[key]);
      const left = Number.isFinite(x) ? x : 0;
      const right = Number.isFinite(y) ? y : 0;
      best = Math.max(best, Math.abs(left - right));
    });
    return best;
  }

  /** Solve (I - gamma P) v = r exactly. */
  function matrixPolicyValues(P, r, gamma) {
    const g = assertGamma(gamma);
    const checked = assertSquareMatrix(P);
    const n = checked.n;
    const rhs = assertVector(r, n, 'r');
    const A = new Array(n);
    for (let i = 0; i < n; i += 1) {
      const row = new Array(n);
      for (let j = 0; j < n; j += 1) {
        row[j] = (i === j ? 1 : 0) - g * checked.matrix[i][j];
      }
      A[i] = row;
    }
    return solveLinear(A, rhs);
  }

  /** Synchronous power iteration v_{k+1} = r + gamma P v_k, recorded as frames. */
  function linearIterationFrames(P, r, gamma, v0, opts) {
    const g = assertGamma(gamma);
    const checked = assertSquareMatrix(P);
    const n = checked.n;
    const rhs = assertVector(r, n, 'r');
    const start = v0 === undefined || v0 === null
      ? new Array(n).fill(0)
      : assertVector(v0, n, 'v0');
    const options = opts || {};
    const maxIter = Number.isFinite(Number(options.maxIter))
      ? Math.max(0, Math.floor(Number(options.maxIter)))
      : 100;
    const theta = Number.isFinite(Number(options.theta))
      ? Math.max(0, Number(options.theta))
      : 1e-10;
    let exact = null;
    try {
      exact = matrixPolicyValues(checked.matrix, rhs, g);
    } catch (err) {
      exact = null;
    }

    let V = start.slice();
    const frames = [{
      iteration: 0,
      v: V.slice(),
      delta: 0,
      error: exact ? maxAbsDiff(V, exact) : null
    }];

    for (let it = 1; it <= maxIter; it += 1) {
      const next = new Array(n);
      let delta = 0;
      for (let i = 0; i < n; i += 1) {
        let sum = rhs[i];
        for (let j = 0; j < n; j += 1) sum += g * checked.matrix[i][j] * V[j];
        next[i] = sum;
        delta = Math.max(delta, Math.abs(sum - V[i]));
      }
      V = next;
      frames.push({
        iteration: it,
        v: V.slice(),
        delta: delta,
        error: exact ? maxAbsDiff(V, exact) : null
      });
      if (delta < theta) break;
    }
    return frames;
  }

  function matrixResidual(P, r, gamma, v) {
    const g = assertGamma(gamma);
    const checked = assertSquareMatrix(P);
    const n = checked.n;
    const rhs = assertVector(r, n, 'r');
    const vector = assertVector(v, n, 'v');
    const moved = matVec(checked.matrix, vector);
    const out = new Array(n);
    for (let i = 0; i < n; i += 1) out[i] = rhs[i] + g * moved[i] - vector[i];
    return out;
  }

  function assertProbability(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 1) {
      throw new RangeError(name + ' must be a probability in [0, 1]');
    }
    return number;
  }

  /** Row-stochastic 3-state chain: S0 -> S1 with p, S0 -> S2 with 1-p,
   *  S1 -> S0 with q, S1 -> S2 with 1-q, S2 -> S0 with probability 1. */
  function chainMatrix(p, q) {
    const pp = assertProbability(p, 'p');
    const qq = assertProbability(q, 'q');
    return [
      [0, pp, 1 - pp],
      [qq, 0, 1 - qq],
      [1, 0, 0]
    ];
  }

  function chainSpec(params) {
    const source = params || DEFAULT_CHAIN;
    const p = source.p === undefined ? DEFAULT_CHAIN.p : source.p;
    const q = source.q === undefined ? DEFAULT_CHAIN.q : source.q;
    const gamma = source.gamma === undefined ? DEFAULT_CHAIN.gamma : source.gamma;
    const rewards = Array.isArray(source.rewards) ? source.rewards : DEFAULT_CHAIN.rewards;
    if (rewards.length !== 3) throw new RangeError('rewards must contain exactly three numbers');
    const P = chainMatrix(p, q);
    const r = rewards.map(function (value) { return finiteNumber(value, 'rewards'); });
    return {
      p: assertProbability(p, 'p'),
      q: assertProbability(q, 'q'),
      gamma: assertGamma(gamma),
      rewards: r.slice(),
      P: P,
      r: r
    };
  }

  function chainSolution(params) {
    const spec = chainSpec(params);
    return matrixPolicyValues(spec.P, spec.r, spec.gamma);
  }

  function chainFrames(params, v0, opts) {
    const spec = chainSpec(params);
    return linearIterationFrames(spec.P, spec.r, spec.gamma, v0, opts);
  }

  /** gamma * delta / (1 - gamma); gamma = 1 makes the bound unusable. */
  function stoppingBound(delta, gamma) {
    const d = Math.abs(finiteNumber(delta, 'delta'));
    const g = assertGamma(gamma);
    if (g >= 1) return Infinity;
    return (g * d) / (1 - g);
  }

  function contractionBound(gamma, v0, vstar, k) {
    const g = assertGamma(gamma);
    const steps = Number(k);
    if (!Number.isFinite(steps) || steps < 0 || Math.floor(steps) !== steps) {
      throw new RangeError('k must be a non-negative integer');
    }
    return Math.pow(g, steps) * objectMaxDiff(v0, vstar);
  }

  /** Compare every recorded iterate with the fixed point and the gamma^k bound. */
  function contractionSeries(frames, vstar, gamma) {
    if (!Array.isArray(frames) || frames.length === 0) {
      throw new TypeError('contractionSeries needs at least one frame');
    }
    const g = assertGamma(gamma);
    const initialError = objectMaxDiff(frames[0].V, vstar);
    return frames.map(function (frame) {
      const error = objectMaxDiff(frame.V, vstar);
      const bound = Math.pow(g, frame.iteration) * initialError;
      return {
        k: frame.iteration,
        error: error,
        bound: bound,
        ratio: bound > 0 ? error / bound : (error === 0 ? 1 : Infinity)
      };
    });
  }

  function zeroQ(actions) {
    const out = {};
    (actions || ACTIONS).forEach(function (action) { out[action] = 0; });
    return out;
  }

  function startingVector(gw, mode) {
    if (!gw || typeof gw.states !== 'function' || typeof gw.isTerminal !== 'function') {
      throw new TypeError('startingVector needs a gridworld');
    }
    const value = mode === 'one' ? 1 : (mode === 'minusOne' ? -1 : 0);
    const V = {};
    gw.states().forEach(function (key) {
      V[key] = gw.isTerminal(key) ? 0 : value;
    });
    return V;
  }

  /** Synchronous value iteration from an arbitrary V0. */
  function valueIterationFrom(gw, v0, opts) {
    if (!gw || typeof gw.states !== 'function' || typeof gw.bellmanBackup !== 'function') {
      throw new TypeError('valueIterationFrom needs a gridworld with bellmanBackup');
    }
    const gamma = assertGamma(gw.gamma);
    const options = opts || {};
    const maxIter = Number.isFinite(Number(options.maxIter))
      ? Math.max(0, Math.floor(Number(options.maxIter)))
      : 100;
    const theta = Number.isFinite(Number(options.theta))
      ? Math.max(0, Number(options.theta))
      : 1e-10;
    const includeQ = options.includeQ === true;
    const actions = Array.isArray(gw.actions) && gw.actions.length ? gw.actions : ACTIONS;
    const states = gw.states();

    let V = {};
    states.forEach(function (key) {
      const raw = v0 && Object.prototype.hasOwnProperty.call(v0, key) ? Number(v0[key]) : 0;
      V[key] = gw.isTerminal(key) ? 0 : (Number.isFinite(raw) ? raw : 0);
    });

    const frames = [{
      iteration: 0,
      delta: 0,
      V: Object.assign({}, V)
    }];
    if (includeQ) {
      const q0 = {};
      states.forEach(function (key) { q0[key] = zeroQ(actions); });
      frames[0].Q = q0;
    }

    for (let it = 1; it <= maxIter; it += 1) {
      const nextV = {};
      const Q = includeQ ? {} : null;
      let delta = 0;
      states.forEach(function (key) {
        if (gw.isTerminal(key)) {
          nextV[key] = 0;
          if (includeQ) Q[key] = zeroQ(actions);
          return;
        }
        const backup = gw.bellmanBackup(key, V, 'max');
        nextV[key] = backup.best;
        if (includeQ) Q[key] = backup.q;
        delta = Math.max(delta, Math.abs(backup.best - V[key]));
      });
      const previous = V;
      V = nextV;
      const frame = {
        iteration: it,
        delta: delta,
        V: Object.assign({}, V),
        Vprev: previous
      };
      if (includeQ) frame.Q = Q;
      frames.push(frame);
      if (delta < theta) break;
    }
    return frames;
  }

  /** Per-action Q values plus the transition terms that produced them. */
  function backupSummary(gw, key, V, aggregator) {
    if (!gw || typeof gw.bellmanBackup !== 'function' || typeof gw.isTerminal !== 'function') {
      throw new TypeError('backupSummary needs a gridworld with bellmanBackup');
    }
    const aggregate = aggregator === 'mean' ? 'mean' : 'max';
    const state = String(key);
    if (gw.isTerminal(state)) {
      return {
        terminal: true,
        key: state,
        aggregator: aggregate,
        q: null,
        aggregate: 0,
        bestAction: null,
        argmax: [],
        rows: []
      };
    }
    const backup = gw.bellmanBackup(state, V, aggregate);
    const actions = Array.isArray(gw.actions) && gw.actions.length ? gw.actions : ACTIONS;
    const rows = actions.map(function (action) {
      const terms = (backup.termsByAction[action] || []).map(function (term) {
        return {
          action: term.action,
          prob: term.prob,
          next: term.next,
          reward: term.reward,
          vNext: term.vNext,
          contribution: term.contribution
        };
      });
      return {action: action, q: backup.q[action], terms: terms};
    });
    return {
      terminal: false,
      key: state,
      aggregator: aggregate,
      q: Object.assign({}, backup.q),
      aggregate: backup.best,
      bestAction: backup.bestAction,
      argmax: backup.argmax.slice(),
      rows: rows
    };
  }

  function evaluatePolicyValues(gw, policy, opts) {
    if (!gw || typeof gw.evaluatePolicyFrames !== 'function') {
      throw new TypeError('evaluatePolicyValues needs a gridworld');
    }
    const options = opts || {};
    const frames = gw.evaluatePolicyFrames(policy || {}, {
      theta: options.theta === undefined ? 1e-12 : options.theta,
      maxIter: options.maxIter === undefined ? 5000 : options.maxIter
    });
    return frames[frames.length - 1].V;
  }

  /** Plain environment descriptions used by the main lab. */
  function gridPreset(name) {
    if (name === 'maze3') {
      return {
        rows: 3, cols: 3,
        walls: [[1, 1]],
        terminals: {'2,2': 10},
        terminalKinds: {'2,2': 'goal'},
        stepReward: -1, gamma: 0.9, slip: 0,
        start: [0, 0]
      };
    }
    if (name === 'maze5') {
      return {
        rows: 5, cols: 5,
        walls: [[1, 1], [1, 2], [3, 1], [3, 3]],
        terminals: {'0,4': 10, '4,0': -10},
        terminalKinds: {'0,4': 'goal', '4,0': 'pit'},
        stepReward: -1, gamma: 0.9, slip: 0,
        start: [4, 4]
      };
    }
    if (name === 'corridor') {
      return {
        rows: 1, cols: 6,
        walls: [],
        terminals: {'0,5': 5},
        terminalKinds: {'0,5': 'goal'},
        stepReward: -1, gamma: 0.95, slip: 0.2,
        start: [0, 0]
      };
    }
    return {
      rows: 4, cols: 4,
      walls: [],
      terminals: {'0,0': -1, '3,3': -1},
      terminalKinds: {'0,0': 'goal', '3,3': 'goal'},
      stepReward: -1, gamma: 1, slip: 0,
      start: [1, 1]
    };
  }

  lessons.bellmanEquations = {
    DEFAULT_CHAIN: DEFAULT_CHAIN,
    PRESET_DEFAULTS: PRESET_DEFAULTS,
    solveLinear: solveLinear,
    matVec: matVec,
    maxAbs: maxAbs,
    maxAbsDiff: maxAbsDiff,
    objectMaxDiff: objectMaxDiff,
    matrixPolicyValues: matrixPolicyValues,
    linearIterationFrames: linearIterationFrames,
    matrixResidual: matrixResidual,
    chainMatrix: chainMatrix,
    chainSpec: chainSpec,
    chainSolution: chainSolution,
    chainFrames: chainFrames,
    stoppingBound: stoppingBound,
    contractionBound: contractionBound,
    contractionSeries: contractionSeries,
    startingVector: startingVector,
    valueIterationFrom: valueIterationFrom,
    backupSummary: backupSummary,
    evaluatePolicyValues: evaluatePolicyValues,
    gridPreset: gridPreset
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
  if (typeof document === 'undefined') return;

  /* ==================================================================== */
  /* DOM wiring                                                           */
  /* ==================================================================== */

  const fixed = function (value, digits) {
    return typeof Lab.fmt === 'function' ? Lab.fmt(value, digits) : Number(value).toFixed(digits);
  };

  function setMathText(element, tex, plain) {
    if (!element) return;
    const mathJax = typeof window !== 'undefined' ? window.MathJax : null;
    if (mathJax && typeof mathJax.typesetPromise === 'function') {
      element.textContent = '\\(' + tex + '\\)';
      try {
        const promise = mathJax.typesetPromise([element]);
        if (promise && typeof promise.catch === 'function') promise.catch(function () {});
      } catch (err) {
        element.textContent = plain;
      }
    } else {
      element.textContent = plain;
    }
  }

  function actionLabel(action) {
    const glyphs = {up: '↑', right: '→', down: '↓', left: '←'};
    return (glyphs[action] || '') + ' ' + action;
  }

  function cellLabel(key) {
    return '(' + String(key) + ')';
  }

  function table(headers, rows) {
    const head = Lab.el('tr', {}, headers.map(function (header) {
      return Lab.el('th', {scope: 'col', text: header});
    }));
    const body = rows.map(function (cells) {
      return Lab.el('tr', {}, cells.map(function (content) {
        if (content && typeof content === 'object' && content.nodeType === 1) {
          return Lab.el('td', {}, content);
        }
        return Lab.el('td', {text: content === undefined || content === null ? '' : String(content)});
      }));
    });
    return Lab.el('table', {}, Lab.el('thead', {}, head), Lab.el('tbody', {}, body));
  }

  /* ------------------------------------------------------------ main lab */
  Lab.mount('#vi-lab', function (lab) {
    const presetSelect = lab.querySelector('#vi-preset');
    const modeSelect = lab.querySelector('#vi-mode');
    const greedyInput = lab.querySelector('#vi-greedy');
    const sliderHost = lab.querySelector('#vi-sliders');
    const gridHost = lab.querySelector('#vi-grid-host');
    const readoutHost = lab.querySelector('#vi-readouts');
    const plotHost = lab.querySelector('#vi-plot-host');
    const stepperHost = lab.querySelector('#vi-stepper');
    const resetAll = lab.querySelector('#vi-reset-all');
    if (!presetSelect || !modeSelect || !greedyInput || !sliderHost || !gridHost ||
        !readoutHost || !plotHost || !stepperHost || !resetAll) return;
    if (typeof Lab.makeGridworld !== 'function' || typeof Lab.GridView !== 'function' ||
        typeof Lab.LinePlot !== 'function' || typeof Lab.slider !== 'function' ||
        typeof Lab.Stepper !== 'function') return;

    const state = {
      preset: 'sb41',
      mode: 'evaluate',
      gamma: 1,
      slip: 0,
      stepReward: -1,
      greedy: greedyInput.checked
    };
    let current = null;

    const gammaSlider = Lab.slider({
      id: 'vi-gamma',
      label: 'Discount factor γ',
      min: 0.5,
      max: 1,
      step: 0.01,
      value: 1,
      ticks: [0.5, 0.75, 1],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { state.gamma = value; rebuild(); }
    });
    const slipSlider = Lab.slider({
      id: 'vi-slip',
      label: 'Slippage (perpendicular moves)',
      min: 0,
      max: 0.4,
      step: 0.05,
      value: 0,
      ticks: [0, 0.2, 0.4],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { state.slip = value; rebuild(); }
    });
    const stepSlider = Lab.slider({
      id: 'vi-step',
      label: 'Step reward',
      min: -2,
      max: 1,
      step: 0.05,
      value: -1,
      ticks: [-2, -1, 0, 1],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { state.stepReward = value; rebuild(); }
    });
    sliderHost.append(gammaSlider.root, slipSlider.root, stepSlider.root);

    const iterationReadout = Lab.readout({label: 'Sweep k', value: '0', tone: 'active'});
    const deltaReadout = Lab.readout({label: 'Change Δₖ', value: '–', tone: 'candidate'});
    readoutHost.append(iterationReadout.root, deltaReadout.root);

    const gridView = new Lab.GridView(gridHost, {
      legend: [
        {role: 'success', label: 'goal terminal / positive value', glyph: '✓'},
        {role: 'error', label: 'pit terminal / negative value', glyph: '✗'},
        {role: 'inactive', label: 'wall', glyph: '╱'},
        {role: 'default', label: 'greedy action arrows', glyph: '↑→↓←'}
      ]
    });
    const plot = new Lab.LinePlot(plotHost, {width: 560, height: 310});

    function presetDefaults(name) {
      return PRESET_DEFAULTS[name] || PRESET_DEFAULTS.sb41;
    }

    function buildGridworld() {
      const spec = gridPreset(state.preset);
      spec.gamma = state.gamma;
      spec.slip = state.slip;
      spec.stepReward = state.stepReward;
      return {spec: spec, gw: Lab.makeGridworld(spec)};
    }

    function buildFrames(gw) {
      const options = {theta: 1e-6, maxIter: 400};
      if (state.mode === 'evaluate') return gw.evaluatePolicyFrames({}, options);
      return gw.valueIterationFrames(options);
    }

    function updatePlot(frame) {
      if (!current) return;
      const frames = current.frames;
      const points = [];
      frames.forEach(function (item) {
        if (item.iteration > 0) {
          points.push([item.iteration, Math.log10(Math.max(item.delta, 1e-12))]);
        }
      });
      const maxK = frames.length > 1 ? frames[frames.length - 1].iteration : 1;
      const vlines = frame.iteration > 0
        ? [{x: frame.iteration, label: 'k=' + frame.iteration, role: 'candidate'}]
        : [];
      plot.update({
        series: [{name: 'log₁₀ Δₖ', points: points, role: 'active', markers: true}],
        hlines: [{y: Math.log10(1e-6), label: 'θ = 10⁻⁶', role: 'candidate'}],
        vlines: vlines,
        xLabel: 'sweep k',
        yLabel: 'log₁₀ Δₖ',
        xDomain: [0, Math.max(1, maxK)]
      });
    }

    function draw(frame, index, total) {
      if (!current) return;
      const gw = current.gw;
      const policy = state.greedy && frame.iteration > 0 ? gw.greedyPolicy(frame.V) : {};
      gridView.update({
        rows: gw.rows,
        cols: gw.cols,
        walls: current.spec.walls || [],
        terminals: gw.terminals,
        terminalKinds: current.spec.terminalKinds,
        values: frame.V,
        policy: policy,
        valueFormat: 2,
        heat: true
      });
      iterationReadout.set(String(frame.iteration), 'active');
      const converged = frame.iteration > 0 && frame.delta < 1e-6;
      deltaReadout.set(fixed(frame.delta, 5), converged ? 'success' : 'candidate');
      updatePlot(frame);
    }

    function explain(frame, index, total) {
      const label = state.mode === 'evaluate' ? 'Policy evaluation' : 'Value iteration';
      if (frame.iteration === 0) {
        return label + ': initial values V₀ = 0. Press “Run iteration” to perform one synchronous sweep.';
      }
      let text = label + ', sweep ' + frame.iteration + ': Δ = ' + fixed(frame.delta, 6) + '. ';
      if (frame.delta < 1e-6) {
        text += 'Converged: Δ < θ = 10⁻⁶.';
      } else if (index === total - 1) {
        text += 'Stopped at the ' + (total - 1) + '-sweep cap; Δ is still above θ.';
      } else {
        text += 'Every state is updated from the previous sweep, then all updates are applied together.';
      }
      return text;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: function () { return current ? current.frames : []; },
      render: draw,
      explain: explain,
      autoplayMs: 700,
      labels: {next: 'Run iteration', prev: 'Previous sweep', reset: 'Reset sweep'}
    });

    function rebuild() {
      const built = buildGridworld();
      const frames = buildFrames(built.gw);
      current = {spec: built.spec, gw: built.gw, frames: frames};
      stepper.setFrames(function () { return current ? current.frames : []; });
    }

    function syncFromPreset() {
      const defaults = presetDefaults(state.preset);
      state.gamma = defaults.gamma;
      state.slip = defaults.slip;
      state.stepReward = defaults.stepReward;
      state.mode = defaults.mode;
      gammaSlider.setValue(defaults.gamma, {silent: true});
      slipSlider.setValue(defaults.slip, {silent: true});
      stepSlider.setValue(defaults.stepReward, {silent: true});
      modeSelect.value = defaults.mode;
      rebuild();
    }

    presetSelect.addEventListener('change', function () {
      state.preset = presetSelect.value;
      syncFromPreset();
    });
    modeSelect.addEventListener('change', function () {
      state.mode = modeSelect.value;
      rebuild();
    });
    greedyInput.addEventListener('change', function () {
      state.greedy = greedyInput.checked;
      if (current) draw(current.frames[stepper.index], stepper.index, stepper.total);
    });
    resetAll.addEventListener('click', function () {
      state.preset = 'sb41';
      state.greedy = true;
      presetSelect.value = 'sb41';
      greedyInput.checked = true;
      syncFromPreset();
    });

    syncFromPreset();
  });

  /* ---------------------------------------------------------- backup lab */
  Lab.mount('#backup-lab', function (lab) {
    const gridHost = lab.querySelector('#backup-grid-host');
    const panel = lab.querySelector('#backup-panel');
    const stepperHost = lab.querySelector('#backup-stepper');
    const opSelect = lab.querySelector('#backup-op');
    const selectionStatus = lab.querySelector('#backup-selection-status');
    if (!gridHost || !panel || !stepperHost || !opSelect || !selectionStatus) return;
    if (typeof Lab.makeGridworld !== 'function' || typeof Lab.GridView !== 'function' ||
        typeof Lab.Stepper !== 'function') return;

    const spec = gridPreset('maze3');
    const gw = Lab.makeGridworld(spec);
    const frames = gw.valueIterationFrames({theta: 1e-6, maxIter: 50});
    let selected = '0,0';
    let aggregator = 'max';
    let currentFrame = frames[0];
    let currentIndex = 0;
    let currentTotal = frames.length;

    const gridView = new Lab.GridView(gridHost, {
      onCellClick: function (row, column, key) {
        selected = key;
        draw(currentFrame, currentIndex, currentTotal);
      },
      legend: [
        {role: 'success', label: 'goal terminal (+10 on entry)', glyph: '✓'},
        {role: 'inactive', label: 'wall', glyph: '╱'},
        {role: 'candidate', label: 'selected state', glyph: '◆'},
        {role: 'default', label: 'greedy action arrows', glyph: '↑→↓←'}
      ]
    });

    function draw(frame, index, total) {
      currentFrame = frame;
      currentIndex = index;
      currentTotal = total;
      const roles = {};
      roles[selected] = 'candidate';
      gridView.update({
        rows: gw.rows,
        cols: gw.cols,
        walls: spec.walls || [],
        terminals: gw.terminals,
        terminalKinds: spec.terminalKinds,
        values: frame.V,
        policy: frame.iteration > 0 ? gw.greedyPolicy(frame.V) : {},
        roles: roles,
        selected: selected,
        valueFormat: 2
      });
      drawPanel(frame);
    }

    function drawPanel(frame) {
      Lab.clear(panel);
      const summary = backupSummary(gw, selected, frame.V, aggregator);
      const isTerminal = summary.terminal;
      const previous = isTerminal ? 0 : Number(frame.V[selected]);
      const digits = 3;

      panel.append(Lab.el('h3', {text: 'Backup at state ' + cellLabel(selected)}));
      panel.append(Lab.el('p', {
        class: 'lab-readout-label',
        text: 'Sweep ' + frame.iteration + ' of ' + (currentTotal - 1) +
          ' · operator: ' + (aggregator === 'max' ? 'max (optimality)' : 'mean (uniform policy)')
      }));

      if (isTerminal) {
        const terminalReadout = Lab.readout({label: 'Terminal value V(s)', value: '0.000', tone: 'success'});
        panel.append(terminalReadout.root);
        panel.append(Lab.el('p', {
          class: 'lab-status',
          text: 'This state is terminal. By convention V(s) = 0 and the state has no outgoing backup; the terminal reward is paid when the agent enters it.'
        }));
        selectionStatus.textContent = 'Selected terminal state ' + cellLabel(selected) + ': V = 0.';
        return;
      }

      const readout = Lab.readout({
        label: 'Backup result V' + (frame.iteration + 1) + '(s)',
        value: fixed(summary.aggregate, digits),
        tone: aggregator === 'max' ? 'success' : 'active'
      });
      panel.append(readout.root);

      const equation = Lab.el('p', {class: 'lab-equation'});
      panel.append(equation);
      const qValues = gw.actions.map(function (action) { return summary.q[action]; });
      const listTex = qValues.map(function (value) { return fixed(value, digits); }).join(',\\;');
      const listPlain = qValues.map(function (value) { return fixed(value, digits); }).join(', ');
      const operator = aggregator === 'max' ? '\\max_a' : '\\frac{1}{4}\\sum_a';
      const tex = 'V_{' + (frame.iteration + 1) + '}(s) = ' + operator + ' Q_{' + frame.iteration +
        '}(s,a) = ' + operator + '\\{' + listTex + '\\} = ' + fixed(summary.aggregate, digits);
      const plain = 'V' + (frame.iteration + 1) + '(s) = ' +
        (aggregator === 'max' ? 'max over actions' : 'mean over actions') + ' of [' + listPlain +
        '] = ' + fixed(summary.aggregate, digits);
      setMathText(equation, tex, plain);

      panel.append(Lab.el('h4', {text: 'Action values'}));
      const qRows = summary.rows.map(function (row) {
        const best = row.action === summary.bestAction && aggregator === 'max';
        return [
          actionLabel(row.action) + (best ? '  ★ best' : ''),
          fixed(row.q, digits)
        ];
      });
      panel.append(table(['Action', 'Q' + frame.iteration + '(s,a)'], qRows));

      panel.append(Lab.el('h4', {text: 'Transition terms'}));
      const termRows = [];
      summary.rows.forEach(function (row) {
        if (!row.terms.length) {
          termRows.push([actionLabel(row.action), 'terminal', '—', '—', '—', '—']);
          return;
        }
        row.terms.forEach(function (term, termIndex) {
          termRows.push([
            termIndex === 0 ? actionLabel(row.action) : '',
            cellLabel(term.next),
            fixed(term.prob, 2),
            fixed(term.reward, digits),
            fixed(term.vNext, digits),
            fixed(term.contribution, digits)
          ]);
        });
      });
      panel.append(table(
        ['Action', 'Next s′', 'p(s′,r | s,a)', 'r', 'V' + frame.iteration + '(s′)', 'p·(r + γV)'],
        termRows
      ));

      const best = summary.bestAction;
      const parts = [];
      if (best) {
        const bestRow = summary.rows.filter(function (row) { return row.action === best; })[0];
        bestRow.terms.forEach(function (term) {
          parts.push(fixed(term.prob, 2) + '\\left(' + fixed(term.reward, digits) +
            ' + ' + fixed(gw.gamma, 2) + '\\times ' + fixed(term.vNext, digits) + '\\right)');
        });
        const xtex = 'Q_{' + frame.iteration + '}(s,\\text{' + best + '}) = ' +
          parts.join(' + ') + ' = ' + fixed(bestRow.q, digits);
        const xplain = 'Q(' + best + ') = ' + parts.join(' + ')
          .replace(/\\left|\\right/g, '')
          .replace(/\\times/g, ' × ') + ' = ' + fixed(bestRow.q, digits);
        const substituted = Lab.el('p', {class: 'lab-equation'});
        panel.append(substituted);
        setMathText(substituted, xtex, xplain);
      }

      const resultText = 'V' + frame.iteration + '(s) = ' + fixed(previous, digits) +
        '; the backup gives ' + fixed(summary.aggregate, digits) +
        ', a change of ' + fixed(summary.aggregate - previous, digits) + '.';
      panel.append(Lab.el('p', {
        class: 'lab-status',
        text: resultText
      }));
      selectionStatus.textContent = 'Selected state ' + cellLabel(selected) + ' at sweep ' +
        frame.iteration + ': V = ' + fixed(previous, digits) + ', backup = ' +
        fixed(summary.aggregate, digits) + '.';
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: function () { return frames; },
      render: draw,
      explain: function (frame, index, total) {
        if (frame.iteration === 0) {
          return 'Sweep 0: all values are zero. Pick a cell, then inspect how its action values are built from the transition terms.';
        }
        const converged = frame.delta < 1e-6;
        return 'Sweep ' + frame.iteration + ' of ' + (total - 1) + ': Δ = ' + fixed(frame.delta, 6) +
          (converged ? ' (converged).' : '. Click any non-terminal cell to see the exact backup that produced its new value.');
      },
      autoplayMs: 900,
      labels: {next: 'Next sweep', prev: 'Previous sweep', reset: 'Reset to sweep 0'}
    });

    opSelect.addEventListener('change', function () {
      aggregator = opSelect.value === 'mean' ? 'mean' : 'max';
      draw(currentFrame, currentIndex, currentTotal);
    });

    // The Stepper constructor already rendered sweep 0 through draw().
    void stepper;
  });

  /* ---------------------------------------------------------- matrix lab */
  Lab.mount('#matrix-lab', function (lab) {
    const controlsHost = lab.querySelector('#matrix-controls');
    const diagramHost = lab.querySelector('#matrix-diagram-host');
    const barHost = lab.querySelector('#matrix-bar-host');
    const plotHost = lab.querySelector('#matrix-plot-host');
    const readoutHost = lab.querySelector('#matrix-readouts');
    const stepperHost = lab.querySelector('#matrix-stepper');
    const status = lab.querySelector('#matrix-status');
    const reset = lab.querySelector('#matrix-reset');
    if (!controlsHost || !diagramHost || !barHost || !plotHost || !readoutHost ||
        !stepperHost || !status || !reset) return;
    if (typeof Lab.StateDiagram !== 'function' || typeof Lab.BarChart !== 'function' ||
        typeof Lab.LinePlot !== 'function' || typeof Lab.slider !== 'function' ||
        typeof Lab.Stepper !== 'function') return;

    const params = {p: 0.8, q: 0.5, gamma: 0.9, rewards: [0, 1, 2]};
    let current = null;

    const pSlider = Lab.slider({
      id: 'matrix-p', label: 'p = Pr(S₁ | S₀)', min: 0.05, max: 0.95, step: 0.05,
      value: params.p, ticks: [0.05, 0.5, 0.95],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { params.p = value; rebuild(); }
    });
    const qSlider = Lab.slider({
      id: 'matrix-q', label: 'q = Pr(S₀ | S₁)', min: 0.05, max: 0.95, step: 0.05,
      value: params.q, ticks: [0.05, 0.5, 0.95],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { params.q = value; rebuild(); }
    });
    const gammaSlider = Lab.slider({
      id: 'matrix-gamma', label: 'Discount factor γ', min: 0.5, max: 0.99, step: 0.01,
      value: params.gamma, ticks: [0.5, 0.75, 0.99],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { params.gamma = value; rebuild(); }
    });
    const rewardSliders = [0, 1, 2].map(function (index) {
      return Lab.slider({
        id: 'matrix-r' + index,
        label: 'Reward r(S' + ['₀', '₁', '₂'][index] + ')',
        min: -2, max: 2, step: 0.5,
        value: params.rewards[index],
        ticks: [-2, 0, 2],
        format: function (value) { return fixed(value, 1); },
        onInput: function (value) { params.rewards[index] = value; rebuild(); }
      });
    });
    controlsHost.append(pSlider.root, qSlider.root, gammaSlider.root,
      rewardSliders[0].root, rewardSliders[1].root, rewardSliders[2].root);

    const diagram = new Lab.StateDiagram(diagramHost, {
      legend: [
        {role: 'active', label: 'ordinary state', glyph: 'S'},
        {role: 'extra', label: 'return state S₂', glyph: '↩'},
        {role: 'candidate', label: 'complementary branch', glyph: '1−p'},
        {role: 'success', label: 'certain transition', glyph: '1'}
      ]
    });
    const bar = new Lab.BarChart(barHost, {width: 520, height: 330});
    const plot = new Lab.LinePlot(plotHost, {width: 520, height: 330});

    const exactReadouts = [0, 1, 2].map(function (index) {
      return Lab.readout({
        label: 'Exact v(S' + ['₀', '₁', '₂'][index] + ')',
        value: '0.000',
        tone: 'success'
      });
    });
    const residualReadout = Lab.readout({label: 'Bellman residual', value: '0.000', tone: 'candidate'});
    readoutHost.append(exactReadouts[0].root, exactReadouts[1].root,
      exactReadouts[2].root, residualReadout.root);

    function updateDiagram() {
      if (!current) return;
      const spec = current.spec;
      diagram.update({
        nodes: [
          {id: 's0', label: 'S_0', x: 100, y: 90, role: 'active'},
          {id: 's1', label: 'S_1', x: 320, y: 90, role: 'active'},
          {id: 's2', label: 'S_2', x: 210, y: 245, role: 'extra'}
        ],
        edges: [
          {from: 's0', to: 's1', label: 'p = ' + fixed(spec.p, 2), role: 'active'},
          {from: 's0', to: 's2', label: '1−p = ' + fixed(1 - spec.p, 2), role: 'candidate'},
          {from: 's1', to: 's0', label: 'q = ' + fixed(spec.q, 2), role: 'active'},
          {from: 's1', to: 's2', label: '1−q = ' + fixed(1 - spec.q, 2), role: 'candidate'},
          {from: 's2', to: 's0', label: '1.00', role: 'success'}
        ]
      });
    }

    function draw(frame, index, total) {
      if (!current) return;
      const spec = current.spec;
      updateDiagram();
      bar.update({
        categories: ['S₀', 'S₁', 'S₂'],
        values: frame.v,
        annotations: current.exact.map(function (value, i) {
          return {index: i, text: 'v = ' + fixed(value, 3), role: 'candidate'};
        }),
        valueDigits: 3,
        yTicks: 5,
        legend: [
          {role: 'active', label: 'positive bar value', glyph: '+'},
          {role: 'candidate', label: 'negative bar value', glyph: '−'}
        ]
      });

      const error0 = Math.max(current.frames[0].error || 0, 1e-16);
      const errorPoints = current.frames.map(function (item) {
        return [item.iteration, Math.log10(Math.max(item.error === null ? 0 : item.error, 1e-16))];
      });
      const boundPoints = current.frames.map(function (item) {
        const bound = Math.pow(spec.gamma, item.iteration) * error0;
        return [item.iteration, Math.log10(Math.max(bound, 1e-16))];
      });
      const maxK = current.frames.length > 1 ? current.frames[current.frames.length - 1].iteration : 1;
      plot.update({
        series: [
          {name: 'log₁₀ ‖vₖ − v‖∞', points: errorPoints, role: 'active', markers: true},
          {name: 'log₁₀ γᵏ‖v₀ − v‖∞', points: boundPoints, role: 'candidate', dashed: true}
        ],
        vlines: frame.iteration > 0
          ? [{x: frame.iteration, label: 'k=' + frame.iteration, role: 'candidate'}]
          : [],
        xLabel: 'sweep k',
        yLabel: 'log₁₀ error',
        xDomain: [0, Math.max(1, maxK)]
      });

      for (let i = 0; i < 3; i += 1) {
        exactReadouts[i].set(fixed(current.exact[i], 3), 'success');
      }
      const residual = maxAbs(matrixResidual(spec.P, spec.r, spec.gamma, frame.v));
      residualReadout.set(fixed(residual, 6), residual < 1e-8 ? 'success' : 'candidate');
      status.textContent = 'Exact solution v = (' + current.exact.map(function (value) {
        return fixed(value, 3);
      }).join(', ') + '). At sweep ' + frame.iteration + ': vₖ = (' + frame.v.map(function (value) {
        return fixed(value, 3);
      }).join(', ') + '), error = ' + fixed(frame.error === null ? 0 : frame.error, 6) +
        ', residual = ' + fixed(residual, 6) + '.';
    }

    function explain(frame, index, total) {
      if (frame.iteration === 0) {
        return 'Sweep 0: v₀ = (0, 0, 0). Each next frame applies vₖ₊₁ = r + γPvₖ synchronously.';
      }
      const last = index === total - 1;
      let text = 'Sweep ' + frame.iteration + ': ‖vₖ − v‖∞ = ' +
        fixed(frame.error === null ? 0 : frame.error, 6) + ', Δ = ' + fixed(frame.delta, 6) + '.';
      if (frame.error !== null && frame.error < 1e-8) text += ' Converged to the exact solution.';
      else if (last) text += ' Frame cap reached; the exact solution is still shown by the linear solve.';
      return text;
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: function () { return current ? current.frames : []; },
      render: draw,
      explain: explain,
      autoplayMs: 450,
      labels: {next: 'Next iterate', prev: 'Previous iterate', reset: 'Reset to v₀'}
    });

    function rebuild() {
      const spec = chainSpec(params);
      const exact = matrixPolicyValues(spec.P, spec.r, spec.gamma);
      const frames = linearIterationFrames(spec.P, spec.r, spec.gamma, [0, 0, 0],
        {maxIter: 120, theta: 1e-9});
      current = {spec: spec, exact: exact, frames: frames};
      stepper.setFrames(function () { return current ? current.frames : []; });
    }

    reset.addEventListener('click', function () {
      params.p = 0.8;
      params.q = 0.5;
      params.gamma = 0.9;
      params.rewards = [0, 1, 2];
      pSlider.setValue(params.p, {silent: true});
      qSlider.setValue(params.q, {silent: true});
      gammaSlider.setValue(params.gamma, {silent: true});
      rewardSliders[0].setValue(0, {silent: true});
      rewardSliders[1].setValue(1, {silent: true});
      rewardSliders[2].setValue(2, {silent: true});
      rebuild();
    });

    rebuild();
  });

  /* ----------------------------------------------------- contraction lab */
  Lab.mount('#contraction-lab', function (lab) {
    const controlsHost = lab.querySelector('#contraction-controls');
    const readoutHost = lab.querySelector('#contraction-readouts');
    const plotHost = lab.querySelector('#contraction-plot-host');
    const status = lab.querySelector('#contraction-status');
    const reset = lab.querySelector('#contraction-reset');
    if (!controlsHost || !readoutHost || !plotHost || !status || !reset) return;
    if (typeof Lab.makeGridworld !== 'function' || typeof Lab.LinePlot !== 'function' ||
        typeof Lab.slider !== 'function') return;

    const settings = {gamma: 0.9, start: 'zero'};
    let current = null;

    const gammaSlider = Lab.slider({
      id: 'contraction-gamma',
      label: 'Discount factor γ',
      min: 0.5,
      max: 0.95,
      step: 0.01,
      value: settings.gamma,
      ticks: [0.5, 0.7, 0.95],
      format: function (value) { return fixed(value, 2); },
      onInput: function (value) { settings.gamma = value; rebuild(); }
    });
    const startSelect = Lab.el('select', {id: 'contraction-start'},
      Lab.el('option', {value: 'zero', text: 'V₀ = 0 on every state', selected: true}),
      Lab.el('option', {value: 'one', text: 'V₀ = +1 on every state'}),
      Lab.el('option', {value: 'minusOne', text: 'V₀ = −1 on every state'})
    );
    startSelect.value = 'zero';
    const startOutput = Lab.el('output', {class: 'lab-slider-value', for: 'contraction-start', text: '0'});
    const startRow = Lab.el('div', {class: 'lab-slider'},
      Lab.el('div', {class: 'lab-slider-head'},
        Lab.el('label', {class: 'lab-slider-label', for: 'contraction-start', text: 'Starting vector V₀'}),
        startOutput
      ),
      startSelect
    );
    startSelect.addEventListener('change', function () {
      settings.start = startSelect.value;
      startOutput.textContent = settings.start === 'one' ? '+1' : (settings.start === 'minusOne' ? '−1' : '0');
      rebuild();
    });
    controlsHost.append(gammaSlider.root, startRow);

    const gammaReadout = Lab.readout({label: 'Contraction factor γ', value: '0.90', tone: 'active'});
    const initialReadout = Lab.readout({label: 'Initial error ‖V₀ − V*‖∞', value: '10.000', tone: 'candidate'});
    const ratioReadout = Lab.readout({label: 'Max error / bound', value: '1.000', tone: 'success'});
    readoutHost.append(gammaReadout.root, initialReadout.root, ratioReadout.root);
    const plot = new Lab.LinePlot(plotHost, {width: 680, height: 340});

    function rebuild() {
      const spec = gridPreset('maze3');
      spec.gamma = settings.gamma;
      const gw = Lab.makeGridworld(spec);
      const referenceFrames = valueIterationFrom(gw, startingVector(gw, 'zero'),
        {maxIter: 400, theta: 1e-14});
      const vstar = referenceFrames[referenceFrames.length - 1].V;
      const frames = valueIterationFrom(gw, startingVector(gw, settings.start),
        {maxIter: 80, theta: 1e-12});
      const series = contractionSeries(frames, vstar, settings.gamma);
      current = {gw: gw, vstar: vstar, frames: frames, series: series};
      draw();
    }

    function draw() {
      if (!current) return;
      const series = current.series;
      const gamma = settings.gamma;
      const errorPoints = series.map(function (item) {
        return [item.k, Math.log10(Math.max(item.error, 1e-16))];
      });
      const boundPoints = series.map(function (item) {
        return [item.k, Math.log10(Math.max(item.bound, 1e-16))];
      });
      const maxK = series.length > 1 ? series[series.length - 1].k : 1;
      const initialError = series.length ? series[0].bound : 0;
      let maxRatio = 0;
      let holds = true;
      series.forEach(function (item) {
        if (item.bound > 1e-12) {
          maxRatio = Math.max(maxRatio, item.ratio);
          if (item.error > item.bound + 1e-9) holds = false;
        }
      });
      plot.update({
        series: [
          {name: 'log₁₀ ‖Vₖ − V*‖∞', points: errorPoints, role: 'active', markers: true},
          {name: 'log₁₀ γᵏ‖V₀ − V*‖∞', points: boundPoints, role: 'candidate', dashed: true}
        ],
        xLabel: 'sweep k',
        yLabel: 'log₁₀ error',
        xDomain: [0, Math.max(1, maxK)],
        yDomain: [-16, Math.max(2, Math.ceil(Math.log10(Math.max(initialError, 1e-6))) + 0.5)]
      });
      gammaReadout.set(fixed(gamma, 2), 'active');
      initialReadout.set(fixed(initialError, 4), 'candidate');
      ratioReadout.set(fixed(maxRatio, 3), holds ? 'success' : 'error');
      status.textContent = holds
        ? 'The bound holds at every plotted sweep. γ = ' + fixed(gamma, 2) +
          ', initial error = ' + fixed(initialError, 4) + ', maximum observed error/bound ratio = ' +
          fixed(maxRatio, 3) + '.'
        : 'The numerical check failed at some sweep; this can happen when V* is only approximate. γ = ' +
          fixed(gamma, 2) + '.';
    }

    reset.addEventListener('click', function () {
      settings.gamma = 0.9;
      settings.start = 'zero';
      gammaSlider.setValue(0.9, {silent: true});
      startSelect.value = 'zero';
      startOutput.textContent = '0';
      rebuild();
    });

    rebuild();
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
