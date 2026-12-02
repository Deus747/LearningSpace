/*!
 * Lesson logic — M09: support vector machines.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.svm`:
 *   POINTS -> four fixed {id, label, y, x, dy} rows; x is the projected score
 *   C_VALUES -> [0.5, 1, 2, 5, 10, 20, 50, 100] (slider stops, ascending)
 *   DEFAULT_C_INDEX -> 1
 *   signedMargin(point, {b, h}) -> y * (x - b) / h
 *   hingeLoss(points, model) -> sum max(0, 1 - signedMargin)
 *   objective(points, model, C) -> 0.5 / h^2 + C * hingeLoss
 *   marginWidth(model) -> 2h
 *   predict(model, x) -> +1 or -1
 *   supportVectors(points, model, tol?) -> points with signed margin <= 1
 *   fitSoftMargin(points, C, {step=0.05, maxH=3}) ->
 *       {C, b, h, hinge, objective, support}
 *       Grid search over h; for each h every breakpoint b = x +/- h is scored.
 *       Ties keep the first in ascending h and b order (deterministic).
 *
 * DOM (requires core.js):
 *   Mounts #m09-lab once. The C slider redraws the number line, margin band,
 *   support-vector rings, readouts and the per-point hinge table.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const POINTS = Object.freeze([
    Object.freeze({id: 'P1', label: '+1', y: 1, x: 2.0, dy: 0.45}),
    Object.freeze({id: 'P2', label: '+1', y: 1, x: 1.2, dy: -0.45}),
    Object.freeze({id: 'N1', label: '\u22121', y: -1, x: 0.0, dy: 0.45}),
    Object.freeze({id: 'N2', label: '\u22121', y: -1, x: 0.8, dy: -0.45})
  ]);
  const C_VALUES = Object.freeze([0.5, 1, 2, 5, 10, 20, 50, 100]);
  const DEFAULT_C_INDEX = 1;
  const EPS = 1e-12;

  function signedMargin(point, model) {
    return point.y * (point.x - model.b) / model.h;
  }

  function hingeLoss(points, model) {
    let total = 0;
    for (const point of points) total += Math.max(0, 1 - signedMargin(point, model));
    return total;
  }

  function objective(points, model, C) {
    return 0.5 / (model.h * model.h) + C * hingeLoss(points, model);
  }

  function marginWidth(model) {
    return 2 * model.h;
  }

  function predict(model, x) {
    return (x - model.b) / model.h >= 0 ? 1 : -1;
  }

  function supportVectors(points, model, tol) {
    const limit = tol === undefined ? 1e-9 : Number(tol);
    return points.filter(point => signedMargin(point, model) <= 1 + limit);
  }

  function fitSoftMargin(points, C, options) {
    const opts = options || {};
    const step = Number(opts.step) > 0 ? Number(opts.step) : 0.05;
    const maxH = Number(opts.maxH) > 0 ? Number(opts.maxH) : 3;
    if (!(Number(C) > 0)) throw new RangeError('C must be positive');
    const count = Math.round(maxH / step);
    let best = null;
    for (let i = 1; i <= count; i += 1) {
      const h = Number((i * step).toFixed(12));
      const breaks = [];
      for (const point of points) {
        breaks.push(point.x - h, point.x + h);
      }
      breaks.sort(function (a, b) { return a - b; });
      for (let j = 0; j < breaks.length; j += 1) {
        if (j > 0 && Math.abs(breaks[j] - breaks[j - 1]) <= EPS) continue;
        const b = breaks[j];
        const hinge = hingeLoss(points, {b: b, h: h});
        const value = 0.5 / (h * h) + Number(C) * hinge;
        if (best === null || value < best.objective - EPS) {
          best = {b: b, h: h, hinge: hinge, objective: value};
        }
      }
    }
    best.C = Number(C);
    best.support = supportVectors(points, best);
    return best;
  }

  function pointRows(points, model) {
    return points.map(function (point) {
      const margin = signedMargin(point, model);
      return {
        id: point.id,
        label: point.label,
        x: point.x,
        y: point.y,
        margin: margin,
        hinge: Math.max(0, 1 - margin),
        support: margin <= 1 + 1e-9
      };
    });
  }

  Lab.lessons.svm = {
    POINTS: POINTS,
    C_VALUES: C_VALUES,
    DEFAULT_C_INDEX: DEFAULT_C_INDEX,
    signedMargin: signedMargin,
    hingeLoss: hingeLoss,
    objective: objective,
    marginWidth: marginWidth,
    predict: predict,
    supportVectors: supportVectors,
    fitSoftMargin: fitSoftMargin,
    pointRows: pointRows
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountSvm(host) {
    const input = host.querySelector('#m09-c');
    const output = host.querySelector('#m09-c-value');
    const view = host.querySelector('#m09-view');
    const readoutHost = host.querySelector('#m09-readouts');
    const tableHost = host.querySelector('#m09-table');
    const legendHost = host.querySelector('#m09-legend');
    const status = host.querySelector('#m09-status');
    const reset = host.querySelector('#m09-reset');
    if (!input || !output || !view || !readoutHost || !tableHost || !legendHost ||
        !status || !reset) return;
    if (typeof Lab.svg !== 'function' || typeof Lab.readout !== 'function' ||
        typeof Lab.legend !== 'function') return;

    const readouts = {
      boundary: Lab.readout({label: 'boundary b', value: '1.00', tone: 'inactive'}),
      margin: Lab.readout({label: 'margin 2h', value: '2.00', tone: 'active'}),
      hinge: Lab.readout({label: 'hinge sum', value: '1.60', tone: 'candidate'}),
      objective: Lab.readout({label: 'objective J', value: '2.10', tone: 'success'})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'class +1 point', glyph: '+'},
      {role: 'extra', label: 'class \u22121 point', glyph: '\u2212'},
      {role: 'candidate', label: 'support vector (signed margin \u2264 1)', glyph: '\u25cc'},
      {role: 'inactive', label: 'decision boundary x = b', glyph: '|'},
      {role: 'active', label: 'margin band', glyph: '\u2588'}
    ]));

    function drawChart(fit) {
      Lab.clear(view);
      const width = 680;
      const height = 300;
      const pad = {left: 54, right: 26, top: 34, bottom: 52};
      const xMin = -0.3;
      const xMax = 2.3;
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;
      const xScale = x => pad.left + (x - xMin) / (xMax - xMin) * plotW;
      const yMid = pad.top + plotH / 2;
      const lane = plotH * 0.28;
      const bandLo = Math.max(xMin, fit.b - fit.h);
      const bandHi = Math.min(xMax, fit.b + fit.h);
      const svg = Lab.svg('svg', {
        viewBox: '0 0 ' + width + ' ' + height,
        style: 'width:100%;height:auto',
        role: 'img',
        'aria-labelledby': 'm09-chart-title m09-chart-desc'
      });
      svg.append(Lab.svg('title', {id: 'm09-chart-title', text: 'Margin diagram for the soft-margin SVM'}));
      svg.append(Lab.svg('desc', {
        id: 'm09-chart-desc',
        text: 'Points of class plus one and minus one on a number line, with the decision boundary at b and a shaded margin band of half-width h.'
      }));

      if (bandHi > bandLo) {
        svg.append(Lab.svg('rect', {
          class: 'role-active',
          x: xScale(bandLo),
          y: pad.top,
          width: xScale(bandHi) - xScale(bandLo),
          height: plotH,
          fill: 'currentColor',
          opacity: '0.10'
        }));
        svg.append(Lab.svg('line', {
          class: 'role-inactive',
          x1: xScale(bandLo),
          y1: pad.top,
          x2: xScale(bandLo),
          y2: pad.top + plotH,
          stroke: 'currentColor',
          'stroke-width': 1,
          'stroke-dasharray': '3 4',
          opacity: '0.7'
        }));
        svg.append(Lab.svg('line', {
          class: 'role-inactive',
          x1: xScale(bandHi),
          y1: pad.top,
          x2: xScale(bandHi),
          y2: pad.top + plotH,
          stroke: 'currentColor',
          'stroke-width': 1,
          'stroke-dasharray': '3 4',
          opacity: '0.7'
        }));
      }

      for (let tick = 0; tick <= 2.0001; tick += 0.5) {
        svg.append(Lab.svg('line', {
          x1: xScale(tick), y1: pad.top + plotH, x2: xScale(tick), y2: pad.top + plotH + 5,
          stroke: 'currentColor', 'stroke-width': 1, opacity: '0.5'
        }));
        svg.append(Lab.svg('text', {
          x: xScale(tick), y: pad.top + plotH + 20, 'text-anchor': 'middle',
          'font-size': 11.5, fill: 'currentColor', opacity: '0.75',
          text: tick.toFixed(1)
        }));
      }
      svg.append(Lab.svg('line', {
        x1: pad.left, y1: yMid, x2: pad.left + plotW, y2: yMid,
        stroke: 'currentColor', 'stroke-width': 1, opacity: '0.35'
      }));
      svg.append(Lab.svg('text', {
        x: pad.left, y: pad.top + 14, 'font-size': 11.5, fill: 'currentColor',
        opacity: '0.8', text: 'class +1'
      }));
      svg.append(Lab.svg('text', {
        x: pad.left, y: pad.top + plotH - 4, 'font-size': 11.5, fill: 'currentColor',
        opacity: '0.8', text: 'class \u22121'
      }));
      svg.append(Lab.svg('line', {
        class: 'role-inactive',
        x1: xScale(fit.b), y1: pad.top, x2: xScale(fit.b), y2: pad.top + plotH,
        stroke: 'currentColor', 'stroke-width': 2.4
      }));
      svg.append(Lab.svg('text', {
        x: xScale(fit.b), y: pad.top - 8, 'text-anchor': 'middle',
        'font-size': 12, 'font-weight': 700, fill: 'currentColor',
        text: 'b = ' + Lab.fmt(fit.b, 2)
      }));
      svg.append(Lab.svg('text', {
        x: pad.left + plotW / 2, y: height - 10, 'text-anchor': 'middle',
        'font-size': 11.5, fill: 'currentColor', opacity: '0.8',
        text: 'projected score x'
      }));

      for (const point of POINTS) {
        const px = xScale(point.x);
        const py = yMid + (point.y > 0 ? -lane : lane) + point.dy * 8;
        const row = pointRows([point], fit)[0];
        if (row.support) {
          svg.append(Lab.svg('circle', {
            class: 'role-candidate',
            cx: px, cy: py, r: 11,
            fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6,
            'stroke-dasharray': '4 3'
          }));
        }
        svg.append(Lab.svg('circle', {
          class: point.y > 0 ? 'role-active' : 'role-extra',
          cx: px, cy: py, r: 6.5,
          fill: 'currentColor', stroke: 'currentColor'
        }));
        svg.append(Lab.svg('text', {
          x: px, y: py - 13, 'text-anchor': 'middle', 'font-size': 11,
          fill: 'currentColor', opacity: '0.9',
          text: point.id + ' (' + point.label + ')'
        }));
      }
      view.append(svg);
    }

    function drawTable(fit) {
      Lab.clear(tableHost);
      const rows = pointRows(POINTS, fit).map(function (row) {
        return Lab.el('tr', {},
          Lab.el('td', {text: row.id}),
          Lab.el('td', {text: row.label}),
          Lab.el('td', {text: Lab.fmt(row.x, 1)}),
          Lab.el('td', {text: Lab.fmt(row.margin, 2)}),
          Lab.el('td', {text: Lab.fmt(row.hinge, 2)}),
          Lab.el('td', {text: row.support ? 'yes' : 'no'})
        );
      });
      tableHost.append(Lab.el('div', {
        class: 'table-scroll', tabindex: '0', role: 'region',
        'aria-label': 'Per-point signed margin and hinge loss'
      }, Lab.el('table', {},
        Lab.el('caption', {
          text: 'Signed margin y(x \u2212 b)/h and hinge at C = ' + fit.C
        }),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 'point'}),
            Lab.el('th', {text: 'class'}),
            Lab.el('th', {text: 'x'}),
            Lab.el('th', {text: 'signed margin'}),
            Lab.el('th', {text: 'hinge'}),
            Lab.el('th', {text: 'support?'})
          )
        ),
        Lab.el('tbody', {}, rows)
      )));
    }

    function render() {
      const index = Math.max(0, Math.min(C_VALUES.length - 1, Math.trunc(Number(input.value))));
      const C = C_VALUES[index];
      const fit = fitSoftMargin(POINTS, C);
      output.textContent = String(C);
      input.setAttribute('aria-valuetext', 'C = ' + C);
      drawChart(fit);
      drawTable(fit);
      readouts.boundary.set(Lab.fmt(fit.b, 2));
      readouts.margin.set(Lab.fmt(marginWidth(fit), 2));
      readouts.hinge.set(Lab.fmt(fit.hinge, 2));
      readouts.objective.set(Lab.fmt(fit.objective, 2));
      const inside = fit.support.length;
      const edge = fit.support.filter(point => Math.abs(signedMargin(point, fit) - 1) < 1e-9).length;
      status.textContent = 'C = ' + C + ': boundary x = ' + Lab.fmt(fit.b, 2) +
        ', half-width h = ' + Lab.fmt(fit.h, 2) + ', hinge sum ' +
        Lab.fmt(fit.hinge, 2) + '. ' + inside + ' support vector' +
        (inside === 1 ? '' : 's') + ' (' + edge + ' exactly on the margin). ' +
        'Objective ' + Lab.fmt(fit.objective, 2) + '.';
    }

    input.addEventListener('input', render);
    reset.addEventListener('click', function () {
      input.value = String(DEFAULT_C_INDEX);
      render();
    });
    render();
  }

  Lab.mount('m09-lab', mountSvm);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
