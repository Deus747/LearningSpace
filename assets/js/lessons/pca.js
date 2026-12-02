/*!
 * Lesson logic — M11: dimensionality reduction and PCA.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.pca`:
 *   POINTS -> three fixed {id, x, y} rows: (2,1), (-1,2), (-1,-3)
 *   DEFAULT_ANGLE -> 0 (degrees)
 *   mean(points) -> {x, y}
 *   covariance(points) -> [[sxx, sxy], [sxy, syy]] with the n - 1 denominator
 *   directionFromAngle(degrees) -> {x, y} unit vector
 *   varianceAlong(points, direction) -> vᵀΣv / vᵀv
 *   eigen2(matrix) -> {values:[λ1, λ2], vectors:[[vx,vy],[vx,vy]]}
 *       sorted descending; each vector is unit length with a non-negative
 *       first component (or a non-negative second component when the first is
 *       zero), which fixes the arbitrary sign.
 *   principalAxes(points) -> {mean, covariance, values, vectors,
 *       totalVariance, ratios}
 *   projectPoints(points, angleDegrees) ->
 *       {angle, direction, mean, variance, totalVariance, explained,
 *        reconstructionError,
 *        projections:[{id, z, px, py, residualX, residualY, residualSquared}]}
 *
 * DOM (requires core.js):
 *   Mounts #m11-lab once. The angle slider rotates the projection direction,
 *   draws residuals, and updates variance, explained ratio and error readouts.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const POINTS = Object.freeze([
    Object.freeze({id: 'P1', x: 2, y: 1}),
    Object.freeze({id: 'P2', x: -1, y: 2}),
    Object.freeze({id: 'P3', x: -1, y: -3})
  ]);
  const DEFAULT_ANGLE = 0;
  const EPS = 1e-12;

  function mean(points) {
    let sumX = 0;
    let sumY = 0;
    for (const point of points) {
      sumX += point.x;
      sumY += point.y;
    }
    return {x: sumX / points.length, y: sumY / points.length};
  }

  function covariance(points) {
    if (points.length < 2) throw new RangeError('at least two points are required');
    const centre = mean(points);
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (const point of points) {
      const dx = point.x - centre.x;
      const dy = point.y - centre.y;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }
    const denominator = points.length - 1;
    return [[sxx / denominator, sxy / denominator], [sxy / denominator, syy / denominator]];
  }

  function directionFromAngle(degrees) {
    const radians = Number(degrees) * Math.PI / 180;
    return {x: Math.cos(radians), y: Math.sin(radians)};
  }

  function varianceAlong(points, direction) {
    const lengthSquared = direction.x * direction.x + direction.y * direction.y;
    if (!(lengthSquared > 0)) throw new RangeError('direction must be non-zero');
    const c = covariance(points);
    return (direction.x * direction.x * c[0][0] +
      2 * direction.x * direction.y * c[0][1] +
      direction.y * direction.y * c[1][1]) / lengthSquared;
  }

  function eigen2(matrix) {
    const a = Number(matrix[0][0]);
    const b = Number(matrix[0][1]);
    const d = Number(matrix[1][1]);
    const mid = (a + d) / 2;
    const radius = Math.sqrt(((a - d) / 2) * ((a - d) / 2) + b * b);
    const values = [mid + radius, mid - radius];
    const vectors = [];
    if (Math.abs(b) <= EPS && Math.abs(a - d) <= EPS) {
      return {values: values, vectors: [[1, 0], [0, 1]]};
    }
    for (const lambda of values) {
      let vx;
      let vy;
      if (Math.abs(b) <= EPS) {
        if (Math.abs(lambda - a) <= Math.abs(lambda - d)) {
          vx = 1;
          vy = 0;
        } else {
          vx = 0;
          vy = 1;
        }
      } else {
        vx = b;
        vy = lambda - a;
      }
      const length = Math.hypot(vx, vy);
      vx /= length;
      vy /= length;
      if (vx < 0 || (Math.abs(vx) <= EPS && vy < 0)) {
        vx = -vx;
        vy = -vy;
      }
      vectors.push([vx, vy]);
    }
    return {values: values, vectors: vectors};
  }

  function principalAxes(points) {
    const c = covariance(points);
    const eig = eigen2(c);
    const totalVariance = c[0][0] + c[1][1];
    const ratios = eig.values.map(value => (totalVariance > 0 ? value / totalVariance : 0));
    return {
      mean: mean(points),
      covariance: c,
      values: eig.values,
      vectors: eig.vectors,
      totalVariance: totalVariance,
      ratios: ratios
    };
  }

  function projectPoints(points, angleDegrees) {
    const angle = Number(angleDegrees);
    const direction = directionFromAngle(angle);
    const centre = mean(points);
    const c = covariance(points);
    const totalVariance = c[0][0] + c[1][1];
    const projections = [];
    let sumSquares = 0;
    let error = 0;
    for (const point of points) {
      const dx = point.x - centre.x;
      const dy = point.y - centre.y;
      const z = dx * direction.x + dy * direction.y;
      const px = centre.x + z * direction.x;
      const py = centre.y + z * direction.y;
      const rx = point.x - px;
      const ry = point.y - py;
      const residualSquared = rx * rx + ry * ry;
      sumSquares += z * z;
      error += residualSquared;
      projections.push({
        id: point.id,
        z: z,
        px: px,
        py: py,
        residualX: rx,
        residualY: ry,
        residualSquared: residualSquared
      });
    }
    const denominator = points.length - 1;
    const variance = sumSquares / denominator;
    return {
      angle: angle,
      direction: direction,
      mean: centre,
      variance: variance,
      totalVariance: totalVariance,
      explained: totalVariance > 0 ? variance / totalVariance : 0,
      reconstructionError: error,
      projections: projections
    };
  }

  Lab.lessons.pca = {
    POINTS: POINTS,
    DEFAULT_ANGLE: DEFAULT_ANGLE,
    mean: mean,
    covariance: covariance,
    directionFromAngle: directionFromAngle,
    varianceAlong: varianceAlong,
    eigen2: eigen2,
    principalAxes: principalAxes,
    projectPoints: projectPoints
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const fmt = (value, digits) => Number(value).toFixed(digits === undefined ? 2 : digits);

  function mountPca(host) {
    const input = host.querySelector('#m11-angle');
    const output = host.querySelector('#m11-angle-value');
    const view = host.querySelector('#m11-view');
    const readoutHost = host.querySelector('#m11-readouts');
    const tableHost = host.querySelector('#m11-table');
    const legendHost = host.querySelector('#m11-legend');
    const status = host.querySelector('#m11-status');
    const snap = host.querySelector('#m11-snap');
    const reset = host.querySelector('#m11-reset');
    if (!input || !output || !view || !readoutHost || !tableHost || !legendHost ||
        !status || !snap || !reset) return;
    if (typeof Lab.svg !== 'function' || typeof Lab.readout !== 'function' ||
        typeof Lab.legend !== 'function') return;

    const axes = principalAxes(POINTS);
    const pc1Angle = Math.atan2(axes.vectors[0][1], axes.vectors[0][0]) * 180 / Math.PI;

    const readouts = {
      variance: Lab.readout({label: 'variance along v', value: '3.00', tone: 'active'}),
      explained: Lab.readout({label: 'explained', value: '30.0%', tone: 'candidate'}),
      error: Lab.readout({label: 'squared reconstruction error', value: '14.00', tone: 'extra'}),
      pc1: Lab.readout({label: 'PC1 variance (maximum)', value: fmt(axes.values[0], 2), tone: 'success'})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    legendHost.append(Lab.legend([
      {role: 'inactive', label: 'data point', glyph: '\u25cf'},
      {role: 'active', label: 'chosen direction v(\u03b8)', glyph: '\u2192'},
      {role: 'success', label: 'projection onto v', glyph: '\u25a0'},
      {role: 'inactive', label: 'residual (dashed)', glyph: '\u2504'},
      {role: 'candidate', label: 'first principal axis (PC1)', glyph: '\u2016'}
    ]));

    function drawChart(result) {
      Lab.clear(view);
      const width = 560;
      const height = 520;
      const pad = 34;
      const domain = [-4.2, 4.2];
      const plotW = width - 2 * pad;
      const plotH = height - 2 * pad;
      const scaleX = x => pad + (x - domain[0]) / (domain[1] - domain[0]) * plotW;
      const scaleY = y => pad + (domain[1] - y) / (domain[1] - domain[0]) * plotH;
      const cx = scaleX(0);
      const cy = scaleY(0);
      const svg = Lab.svg('svg', {
        viewBox: '0 0 ' + width + ' ' + height,
        style: 'width:100%;height:auto',
        role: 'img',
        'aria-labelledby': 'm11-chart-title m11-chart-desc'
      });
      svg.append(Lab.svg('title', {id: 'm11-chart-title', text: 'Projection of three points onto a chosen direction'}));
      svg.append(Lab.svg('desc', {
        id: 'm11-chart-desc',
        text: 'Three points, a line through their mean at the chosen angle, square projection markers on the line, and dashed residual segments from each point to its projection.'
      }));

      for (let tick = -4; tick <= 4; tick += 1) {
        svg.append(Lab.svg('line', {
          x1: scaleX(tick), y1: pad, x2: scaleX(tick), y2: pad + plotH,
          stroke: 'currentColor', 'stroke-width': 1, opacity: tick === 0 ? '0.25' : '0.07'
        }));
        svg.append(Lab.svg('line', {
          x1: pad, y1: scaleY(tick), x2: pad + plotW, y2: scaleY(tick),
          stroke: 'currentColor', 'stroke-width': 1, opacity: tick === 0 ? '0.25' : '0.07'
        }));
      }
      svg.append(Lab.svg('text', {
        x: width - pad, y: cy - 7, 'text-anchor': 'end',
        'font-size': 11, fill: 'currentColor', opacity: '0.7', text: 'x'
      }));
      svg.append(Lab.svg('text', {
        x: cx + 7, y: pad + 12,
        'font-size': 11, fill: 'currentColor', opacity: '0.7', text: 'y'
      }));

      const u1 = axes.vectors[0];
      svg.append(Lab.svg('line', {
        class: 'role-candidate',
        x1: scaleX(-4.1 * u1[0]), y1: scaleY(-4.1 * u1[1]),
        x2: scaleX(4.1 * u1[0]), y2: scaleY(4.1 * u1[1]),
        stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-dasharray': '7 5', opacity: '0.8'
      }));
      svg.append(Lab.svg('text', {
        class: 'role-candidate',
        x: scaleX(3.5 * u1[0]) + 6, y: scaleY(3.5 * u1[1]) - 7,
        'font-size': 11, 'font-weight': 700, fill: 'currentColor',
        text: 'PC1'
      }));

      const v = result.direction;
      svg.append(Lab.svg('line', {
        class: 'role-active',
        x1: scaleX(-4.1 * v.x), y1: scaleY(-4.1 * v.y),
        x2: scaleX(4.1 * v.x), y2: scaleY(4.1 * v.y),
        stroke: 'currentColor', 'stroke-width': 2.6
      }));
      svg.append(Lab.svg('text', {
        class: 'role-active',
        x: scaleX(4.1 * v.x) + 4, y: scaleY(4.1 * v.y) - 6,
        'font-size': 11.5, 'font-weight': 700, fill: 'currentColor',
        text: 'v'
      }));

      for (const projection of result.projections) {
        const point = POINTS.find(item => item.id === projection.id);
        svg.append(Lab.svg('line', {
          class: 'role-inactive',
          x1: scaleX(point.x), y1: scaleY(point.y),
          x2: scaleX(projection.px), y2: scaleY(projection.py),
          stroke: 'currentColor', 'stroke-width': 1.3,
          'stroke-dasharray': '4 3', opacity: '0.75'
        }));
        svg.append(Lab.svg('rect', {
          class: 'role-success',
          x: scaleX(projection.px) - 4.5, y: scaleY(projection.py) - 4.5,
          width: 9, height: 9,
          fill: 'currentColor', stroke: 'currentColor'
        }));
        svg.append(Lab.svg('circle', {
          class: 'role-inactive',
          cx: scaleX(point.x), cy: scaleY(point.y), r: 6,
          fill: 'currentColor', stroke: 'currentColor'
        }));
        svg.append(Lab.svg('text', {
          class: 'role-inactive',
          x: scaleX(point.x) + 9, y: scaleY(point.y) - 8,
          'font-size': 11, 'font-weight': 700, fill: 'currentColor',
          text: point.id
        }));
      }
      view.append(svg);
    }

    function drawTable(result) {
      Lab.clear(tableHost);
      const rows = result.projections.map(function (projection) {
        return Lab.el('tr', {},
          Lab.el('td', {text: projection.id}),
          Lab.el('td', {text: fmt(projection.z, 3)}),
          Lab.el('td', {text: '(' + fmt(projection.px, 2) + ', ' + fmt(projection.py, 2) + ')'}),
          Lab.el('td', {text: fmt(projection.residualSquared, 3)})
        );
      });
      tableHost.append(Lab.el('div', {
        class: 'table-scroll', tabindex: '0', role: 'region',
        'aria-label': 'Projection coordinates and squared residuals'
      }, Lab.el('table', {},
        Lab.el('caption', {
          text: 'Projection z and one-component reconstruction at \u03b8 = ' + fmt(result.angle, 1) + '\u00b0'
        }),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 'point'}),
            Lab.el('th', {text: 'z = x\u0303\u00b7v'}),
            Lab.el('th', {text: 'reconstruction'}),
            Lab.el('th', {text: 'squared residual'})
          )
        ),
        Lab.el('tbody', {}, rows)
      )));
    }

    function render() {
      const angle = Number(input.value);
      const result = projectPoints(POINTS, angle);
      output.textContent = fmt(angle, angle % 1 === 0 ? 0 : 1) + '\u00b0';
      input.setAttribute('aria-valuetext', fmt(angle, 1) + ' degrees');
      drawChart(result);
      drawTable(result);
      readouts.variance.set(fmt(result.variance, 2), 'active');
      readouts.explained.set(fmt(result.explained * 100, 1) + '%', 'candidate');
      readouts.error.set(fmt(result.reconstructionError, 2), 'extra');
      readouts.pc1.set(fmt(axes.values[0], 2), 'success');
      status.textContent = '\u03b8 = ' + fmt(angle, 1) + '\u00b0: variance ' +
        fmt(result.variance, 2) + ' of ' + fmt(result.totalVariance, 2) + ' (' +
        fmt(result.explained * 100, 1) + '%), squared reconstruction error ' +
        fmt(result.reconstructionError, 2) + '. The first principal axis is at ' +
        fmt(pc1Angle, 3) + '\u00b0 with variance ' + fmt(axes.values[0], 2) + '.';
    }

    input.addEventListener('input', render);
    snap.addEventListener('click', function () {
      input.value = '71.5';
      render();
      status.textContent += ' The slider stop is 71.5°; the exact PC1 angle is ' +
        fmt(pc1Angle, 3) + '°.';
    });
    reset.addEventListener('click', function () {
      input.value = String(DEFAULT_ANGLE);
      render();
    });
    render();
  }

  Lab.mount('m11-lab', mountPca);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
