/*!
 * Lesson logic — M03: gradient descent and optimization.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.gradientDescent`:
 *   OPTIMUM = 3
 *   lossQuadratic(w) -> (w-3)^2
 *   gradientQuadratic(w) -> 2(w-3)
 *   stepQuadratic(w, eta) -> w - eta*gradientQuadratic(w)
 *   traceQuadratic(w0, eta, steps) -> [{t, w, loss, gradient}] of length steps+1
 *   regime(eta) -> 'monotone' | 'one-step' | 'oscillating' | 'sustained' |
 *                  'diverging' for J(w) = (w-3)^2
 *   regimeLabel(eta) -> human-readable phrase
 *   buildFrames(w0, eta, steps) -> immutable stepper frames with t, w, loss,
 *       gradient, nextW, regime and message
 *
 * DOM (requires core.js and plots.js):
 *   Mounts #m03-lab once: learning-rate and start-point sliders, four preset
 *   buttons, a LossCurve with the current iterate ring and tangent, readouts,
 *   a trace table, legend and live status. Twelve steps are available.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const OPTIMUM = 3;

  function finite(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError(name + ' must be finite');
    return number;
  }

  function lossQuadratic(w) {
    const delta = finite(w, 'w') - OPTIMUM;
    return delta * delta;
  }

  function gradientQuadratic(w) {
    return 2 * (finite(w, 'w') - OPTIMUM);
  }

  function stepQuadratic(w, eta) {
    const step = finite(eta, 'eta');
    if (step <= 0) throw new RangeError('eta must be positive');
    return finite(w, 'w') - step * gradientQuadratic(w);
  }

  function traceQuadratic(w0, eta, steps) {
    const rate = finite(eta, 'eta');
    if (rate <= 0) throw new RangeError('eta must be positive');
    const count = Number(steps);
    if (!Number.isInteger(count) || count < 0) throw new RangeError('steps must be a non-negative integer');
    let w = finite(w0, 'w0');
    const history = [];
    for (let t = 0; t <= count; t += 1) {
      history.push({t: t, w: w, loss: lossQuadratic(w), gradient: gradientQuadratic(w)});
      w = w - rate * gradientQuadratic(w);
    }
    return history;
  }

  function regime(eta) {
    const rate = finite(eta, 'eta');
    if (rate <= 0) throw new RangeError('eta must be positive');
    const tolerance = 1e-12;
    if (rate < 0.5 - tolerance) return 'monotone';
    if (Math.abs(rate - 0.5) <= tolerance) return 'one-step';
    if (rate < 1 - tolerance) return 'oscillating';
    if (Math.abs(rate - 1) <= tolerance) return 'sustained';
    return 'diverging';
  }

  function regimeLabel(eta) {
    const kind = regime(eta);
    if (kind === 'monotone') return 'monotone convergence';
    if (kind === 'one-step') return 'one-step convergence';
    if (kind === 'oscillating') return 'oscillatory convergence';
    if (kind === 'sustained') return 'sustained oscillation';
    return 'divergence';
  }

  function formatNumber(value, digits) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '–';
    const abs = Math.abs(number);
    if (abs >= 10000) return number.toExponential(2);
    const text = number.toFixed(digits === undefined ? 3 : digits);
    return /^-0(?:\.0+)?$/.test(text) ? text.slice(1) : text;
  }

  function buildFrames(w0, eta, steps) {
    const trace = traceQuadratic(w0, eta, steps);
    const kind = regime(eta);
    return trace.map(function (state, index) {
      const nextW = state.w - eta * state.gradient;
      const suffix = index === trace.length - 1 ? ' End of the trace.' : '';
      return {
        t: state.t,
        w: state.w,
        loss: state.loss,
        gradient: state.gradient,
        nextW: nextW,
        regime: kind,
        regimeText: regimeLabel(eta),
        message: 't = ' + state.t + ': w = ' + formatNumber(state.w) +
          ', loss = ' + formatNumber(state.loss) + ', gradient = ' + formatNumber(state.gradient) +
          '. Next w = ' + formatNumber(nextW) + '.' + suffix
      };
    });
  }

  lessons.gradientDescent = {
    OPTIMUM: OPTIMUM,
    lossQuadratic: lossQuadratic,
    gradientQuadratic: gradientQuadratic,
    stepQuadratic: stepQuadratic,
    traceQuadratic: traceQuadratic,
    regime: regime,
    regimeLabel: regimeLabel,
    buildFrames: buildFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountDescent(host) {
    const slidersHost = host.querySelector('#m03-sliders');
    const curveHost = host.querySelector('#m03-curve');
    const readoutHost = host.querySelector('#m03-readouts');
    const tableHost = host.querySelector('#m03-table');
    const legendHost = host.querySelector('#m03-legend');
    const stepsHost = host.querySelector('#m03-steps');
    const statusEl = host.querySelector('#m03-status');
    const resetButton = host.querySelector('#m03-reset');
    const presets = host.querySelectorAll('button[data-eta]');
    if (!slidersHost || !curveHost || !readoutHost || !tableHost || !legendHost ||
        !stepsHost || !statusEl || !resetButton) return;
    if (typeof Lab.slider !== 'function' || typeof Lab.LossCurve !== 'function' ||
        typeof Lab.readout !== 'function') return;

    const curve = new Lab.LossCurve(curveHost, {width: 600, height: 340});
    const wReadout = Lab.readout({label: 'Current w', value: '', tone: 'active'});
    const lossReadout = Lab.readout({label: 'Loss J(w)', value: '', tone: 'candidate'});
    const gradientReadout = Lab.readout({label: 'Gradient', value: '', tone: 'extra'});
    const distanceReadout = Lab.readout({label: '|w − 3|', value: '', tone: 'default'});
    const regimeReadout = Lab.readout({label: 'Regime', value: '', tone: 'inactive'});
    readoutHost.append(wReadout.root, lossReadout.root, gradientReadout.root,
      distanceReadout.root, regimeReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'loss curve J(w)'},
      {role: 'candidate', label: 'iterates'},
      {role: 'extra', label: 'tangent at current w'}
    ]));

    let etaControl = null;
    let startControl = null;
    let stepper = null;

    function renderFrame(frame, index) {
      if (!frame) return;
      const frames = stepper ? stepperFrames : [];
      const visible = frames.slice(0, index + 1).filter(function (item) {
        return item.loss <= 50;
      });
      const activeIndex = frame.loss <= 50 ? visible.length - 1 : -1;
      curve.update({
        f: lossQuadratic,
        df: gradientQuadratic,
        xDomain: [-5, 9],
        yDomain: [0, 50],
        iterates: visible.map(function (item) {
          return {x: item.w, y: item.loss};
        }),
        activeIndex: activeIndex,
        tangent: true,
        xLabel: 'parameter w',
        yLabel: 'loss J(w)',
        caption: 'The vertical axis is clipped at 50. If the current iterate is above the clip, its readout still shows the true value.',
        legend: [
          {role: 'active', label: 'loss J(w)'},
          {role: 'candidate', label: 'iterates'},
          {role: 'extra', label: 'tangent at current w'}
        ]
      });

      wReadout.set(formatNumber(frame.w));
      lossReadout.set(formatNumber(frame.loss));
      gradientReadout.set(formatNumber(frame.gradient));
      distanceReadout.set(formatNumber(Math.abs(frame.w - 3)));
      regimeReadout.set(frame.regimeText);

      const rows = frames.slice(0, index + 1).map(function (item, rowIndex) {
        return [
          String(item.t),
          formatNumber(item.w),
          formatNumber(item.loss),
          formatNumber(item.gradient),
          rowIndex === index ? '← current' : ''
        ];
      });
      renderTable(rows);
    }

    function renderTable(rows) {
      Lab.clear(tableHost);
      const table = Lab.el('table', {class: 'revision-table'});
      const head = Lab.el('tr');
      ['t', 'w', 'J(w)', "J'(w)", ''].forEach(function (heading) {
        head.append(Lab.el('th', {scope: 'col', text: heading}));
      });
      table.append(head);
      for (const cells of rows) {
        const tr = Lab.el('tr');
        for (const cell of cells) tr.append(Lab.el('td', {text: String(cell)}));
        table.append(tr);
      }
      tableHost.append(table);
    }

    let stepperFrames = [];

    function update() {
      const eta = etaControl.getValue();
      const w0 = startControl.getValue();
      stepperFrames = buildFrames(w0, eta, 12);
      stepper.setFrames(stepperFrames);
      statusEl.textContent = 'η = ' + eta.toFixed(2) + ' · ' + regimeLabel(eta) +
        ' · w₀ = ' + w0.toFixed(1) + ' · 12 steps available.';
    }

    etaControl = Lab.slider({
      id: 'm03-eta',
      label: 'Learning rate η',
      min: 0.05,
      max: 1.2,
      step: 0.05,
      value: 0.25,
      ticks: [0.05, 0.5, 1, 1.2],
      format: function (value) { return value.toFixed(2); },
      onInput: update
    });
    startControl = Lab.slider({
      id: 'm03-start',
      label: 'Start w₀',
      min: -4,
      max: 4,
      step: 0.5,
      value: -1,
      ticks: [-4, -1, 3, 4],
      format: function (value) { return value.toFixed(1); },
      onInput: update
    });
    slidersHost.append(etaControl.root, startControl.root);

    stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: renderFrame,
      explain: function (frame) { return frame ? frame.message : 'No frames available.'; },
      autoplayMs: 900
    });

    presets.forEach(function (button) {
      button.addEventListener('click', function () {
        etaControl.setValue(Number(button.getAttribute('data-eta')), {silent: true});
        update();
      });
    });
    resetButton.addEventListener('click', function () {
      etaControl.setValue(0.25, {silent: true});
      startControl.setValue(-1, {silent: true});
      update();
    });

    update();
  }

  if (typeof Lab.mount === 'function') Lab.mount('m03-lab', mountDescent);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
