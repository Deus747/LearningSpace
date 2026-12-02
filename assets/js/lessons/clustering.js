/*!
 * Lesson logic — M10: k-means and hierarchical clustering.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.clustering`:
 *   POINTS -> nine fixed {id, x, y} grid points
 *   INITS -> four {id, label, k, centroids} initialisations used by the lab
 *   assign(points, centroids) -> labels; ties go to the lowest centroid index
 *   updateCentroids(points, labels, k, previous) -> centroids; an empty
 *       cluster keeps previous[j]
 *   inertia(points, centroids, labels) -> within-cluster sum of squares
 *   kmeansFrames(points, initialCentroids, {maxIter=20}) -> frames
 *       {phase:'initialise'|'update'|'assign', iteration, centroids, labels,
 *        inertia, moved, changed, message}
 *   convergedKmeans(points, initialCentroids, {maxIter=20}) ->
 *       {centroids, labels, inertia, iterations, frames}
 *   rowsFor(points, centroids, labels) -> per-point distance rows
 *
 * DOM (requires core.js):
 *   Mounts #m10-lab once. A Stepper walks assignment and update frames; the
 *   init select rebuilds the frames; readouts and table follow the frame.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const POINTS = Object.freeze([
    Object.freeze({id: 'A', x: 1, y: 1}),
    Object.freeze({id: 'B', x: 1, y: 2}),
    Object.freeze({id: 'C', x: 2, y: 1}),
    Object.freeze({id: 'D', x: 4, y: 4}),
    Object.freeze({id: 'E', x: 4, y: 5}),
    Object.freeze({id: 'F', x: 5, y: 4}),
    Object.freeze({id: 'G', x: 7, y: 7}),
    Object.freeze({id: 'H', x: 7, y: 8}),
    Object.freeze({id: 'I', x: 8, y: 7})
  ]);

  const INITS = Object.freeze([
    Object.freeze({id: 'far2', label: 'k = 2, far apart', k: 2, centroids: Object.freeze([[1, 1], [7, 7]])}),
    Object.freeze({id: 'left2', label: 'k = 2, both near the left group', k: 2, centroids: Object.freeze([[1, 1], [2, 1]])}),
    Object.freeze({id: 'one3', label: 'k = 3, one centroid per group', k: 3, centroids: Object.freeze([[1, 1], [4, 4], [7, 7]])}),
    Object.freeze({id: 'left3', label: 'k = 3, two centroids in the left group', k: 3, centroids: Object.freeze([[1, 1], [1, 2], [7, 7]])})
  ]);

  const EPS = 1e-12;
  const num = (value, digits) => Number(value).toFixed(digits);

  function copyCentroids(centroids) {
    return centroids.map(function (centre) { return [Number(centre[0]), Number(centre[1])]; });
  }

  function assign(points, centroids) {
    if (!Array.isArray(centroids) || centroids.length === 0) {
      throw new RangeError('at least one centroid is required');
    }
    return points.map(function (point) {
      let best = 0;
      let bestDistance = Infinity;
      for (let j = 0; j < centroids.length; j += 1) {
        const dx = point.x - centroids[j][0];
        const dy = point.y - centroids[j][1];
        const distance = dx * dx + dy * dy;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = j;
        }
      }
      return best;
    });
  }

  function updateCentroids(points, labels, k, previous) {
    const centroids = [];
    for (let j = 0; j < k; j += 1) {
      let sumX = 0;
      let sumY = 0;
      let count = 0;
      for (let i = 0; i < points.length; i += 1) {
        if (labels[i] === j) {
          sumX += points[i].x;
          sumY += points[i].y;
          count += 1;
        }
      }
      if (count > 0) centroids.push([sumX / count, sumY / count]);
      else if (previous && previous[j]) centroids.push([previous[j][0], previous[j][1]]);
      else centroids.push([0, 0]);
    }
    return centroids;
  }

  function inertia(points, centroids, labels) {
    let total = 0;
    for (let i = 0; i < points.length; i += 1) {
      const centre = centroids[labels[i]];
      const dx = points[i].x - centre[0];
      const dy = points[i].y - centre[1];
      total += dx * dx + dy * dy;
    }
    return total;
  }

  function sameLabels(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
    return true;
  }

  function movement(from, to) {
    let total = 0;
    for (let j = 0; j < to.length; j += 1) {
      const dx = to[j][0] - from[j][0];
      const dy = to[j][1] - from[j][1];
      total += dx * dx + dy * dy;
    }
    return Math.sqrt(total);
  }

  function centreList(centroids) {
    return centroids.map(function (centre, index) {
      return 'C' + (index + 1) + ' (' + num(centre[0], 2) + ', ' + num(centre[1], 2) + ')';
    }).join(' · ');
  }

  function kmeansFrames(points, initialCentroids, options) {
    const opts = options || {};
    const maxIter = Number(opts.maxIter) > 0 ? Math.trunc(Number(opts.maxIter)) : 20;
    const centroids = copyCentroids(initialCentroids);
    let labels = assign(points, centroids);
    const frames = [];
    frames.push({
      phase: 'initialise',
      iteration: 0,
      centroids: copyCentroids(centroids),
      labels: labels.slice(),
      inertia: inertia(points, centroids, labels),
      moved: 0,
      changed: false,
      message: 'Initialise: ' + centreList(centroids) + '. Inertia ' +
        num(inertia(points, centroids, labels), 2) + '.'
    });

    for (let iteration = 1; iteration <= maxIter; iteration += 1) {
      const nextCentroids = updateCentroids(points, labels, centroids.length, centroids);
      const moved = movement(centroids, nextCentroids);
      const updateInertia = inertia(points, nextCentroids, labels);
      frames.push({
        phase: 'update',
        iteration: iteration,
        centroids: copyCentroids(nextCentroids),
        labels: labels.slice(),
        inertia: updateInertia,
        moved: moved,
        changed: false,
        message: 'Update ' + iteration + ': centroids moved by ' + num(moved, 3) +
          '. Inertia ' + num(updateInertia, 2) + ' with the current labels.'
      });
      const nextLabels = assign(points, nextCentroids);
      const changed = !sameLabels(labels, nextLabels);
      frames.push({
        phase: 'assign',
        iteration: iteration,
        centroids: copyCentroids(nextCentroids),
        labels: nextLabels.slice(),
        inertia: inertia(points, nextCentroids, nextLabels),
        moved: 0,
        changed: changed,
        message: changed
          ? 'Assign ' + iteration + ': labels changed. Inertia ' +
            num(inertia(points, nextCentroids, nextLabels), 2) + '.'
          : 'Assign ' + iteration + ': no label changed, so the loop has converged at inertia ' +
            num(inertia(points, nextCentroids, nextLabels), 2) + '.'
      });
      if (!changed) break;
      centroids.length = 0;
      for (const centre of nextCentroids) centroids.push(centre);
      labels = nextLabels;
    }
    return frames;
  }

  function convergedKmeans(points, initialCentroids, options) {
    const frames = kmeansFrames(points, initialCentroids, options);
    const last = frames[frames.length - 1];
    return {
      centroids: copyCentroids(last.centroids),
      labels: last.labels.slice(),
      inertia: last.inertia,
      iterations: last.iteration,
      frames: frames
    };
  }

  function rowsFor(points, centroids, labels) {
    return points.map(function (point, index) {
      const centre = centroids[labels[index]];
      const dx = point.x - centre[0];
      const dy = point.y - centre[1];
      return {
        id: point.id,
        x: point.x,
        y: point.y,
        cluster: labels[index],
        distance: Math.sqrt(dx * dx + dy * dy)
      };
    });
  }

  Lab.lessons.clustering = {
    POINTS: POINTS,
    INITS: INITS,
    assign: assign,
    updateCentroids: updateCentroids,
    inertia: inertia,
    kmeansFrames: kmeansFrames,
    convergedKmeans: convergedKmeans,
    rowsFor: rowsFor
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const CLUSTER_ROLES = ['active', 'extra', 'candidate'];

  function mountClustering(host) {
    const select = host.querySelector('#m10-init');
    const view = host.querySelector('#m10-view');
    const readoutHost = host.querySelector('#m10-readouts');
    const tableHost = host.querySelector('#m10-table');
    const stepperHost = host.querySelector('#m10-steps');
    const legendHost = host.querySelector('#m10-legend');
    if (!select || !view || !readoutHost || !tableHost || !stepperHost || !legendHost) return;
    if (typeof Lab.Stepper !== 'function' || typeof Lab.svg !== 'function' ||
        typeof Lab.readout !== 'function' || typeof Lab.legend !== 'function') return;

    const readouts = {
      phase: Lab.readout({label: 'phase', value: 'initialise', tone: 'inactive'}),
      inertia: Lab.readout({label: 'inertia', value: '48.00', tone: 'candidate'}),
      centroids: Lab.readout({label: 'centroids', value: centreList([[1, 1], [7, 7]]), tone: 'active'}),
      moved: Lab.readout({label: 'centroid movement', value: '0.000', tone: 'extra'})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'cluster 1', glyph: '1'},
      {role: 'extra', label: 'cluster 2', glyph: '2'},
      {role: 'candidate', label: 'cluster 3', glyph: '3'},
      {role: 'default', label: 'centroid', glyph: '◆'}
    ]));

    function currentInit() {
      return INITS.find(item => item.id === select.value) || INITS[0];
    }

    function drawChart(frame) {
      Lab.clear(view);
      const width = 560;
      const height = 520;
      const pad = {left: 52, right: 24, top: 28, bottom: 54};
      const domain = [0, 9];
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;
      const scaleX = x => pad.left + (x - domain[0]) / (domain[1] - domain[0]) * plotW;
      const scaleY = y => pad.top + (domain[1] - y) / (domain[1] - domain[0]) * plotH;
      const svg = Lab.svg('svg', {
        viewBox: '0 0 ' + width + ' ' + height,
        style: 'width:100%;height:auto',
        role: 'img',
        'aria-labelledby': 'm10-chart-title m10-chart-desc'
      });
      svg.append(Lab.svg('title', {id: 'm10-chart-title', text: 'k-means assignments and centroids'}));
      svg.append(Lab.svg('desc', {
        id: 'm10-chart-desc',
        text: 'Nine points on an integer grid, coloured by cluster, with diamond markers at the current centroids and thin lines joining each point to its centroid.'
      }));

      for (let tick = 0; tick <= 8; tick += 1) {
        svg.append(Lab.svg('line', {
          x1: scaleX(tick), y1: pad.top, x2: scaleX(tick), y2: pad.top + plotH,
          stroke: 'currentColor', 'stroke-width': 1, opacity: tick === 0 ? '0.25' : '0.08'
        }));
        svg.append(Lab.svg('line', {
          x1: pad.left, y1: scaleY(tick), x2: pad.left + plotW, y2: scaleY(tick),
          stroke: 'currentColor', 'stroke-width': 1, opacity: tick === 0 ? '0.25' : '0.08'
        }));
        svg.append(Lab.svg('text', {
          x: scaleX(tick), y: pad.top + plotH + 20, 'text-anchor': 'middle',
          'font-size': 11, fill: 'currentColor', opacity: '0.7', text: String(tick)
        }));
        svg.append(Lab.svg('text', {
          x: pad.left - 12, y: scaleY(tick) + 4, 'text-anchor': 'end',
          'font-size': 11, fill: 'currentColor', opacity: '0.7', text: String(tick)
        }));
      }
      svg.append(Lab.svg('text', {
        x: pad.left + plotW / 2, y: height - 10, 'text-anchor': 'middle',
        'font-size': 11.5, fill: 'currentColor', opacity: '0.8', text: 'x'
      }));
      svg.append(Lab.svg('text', {
        x: 16, y: pad.top + plotH / 2, 'text-anchor': 'middle',
        'font-size': 11.5, fill: 'currentColor', opacity: '0.8',
        transform: 'rotate(-90 16 ' + (pad.top + plotH / 2) + ')', text: 'y'
      }));

      for (let i = 0; i < POINTS.length; i += 1) {
        const point = POINTS[i];
        const cluster = frame.labels[i];
        const role = CLUSTER_ROLES[cluster % CLUSTER_ROLES.length];
        const centre = frame.centroids[cluster];
        svg.append(Lab.svg('line', {
          class: 'role-' + role,
          x1: scaleX(point.x), y1: scaleY(point.y),
          x2: scaleX(centre[0]), y2: scaleY(centre[1]),
          stroke: 'currentColor', 'stroke-width': 1.2, opacity: '0.28'
        }));
        svg.append(Lab.svg('circle', {
          class: 'role-' + role,
          cx: scaleX(point.x), cy: scaleY(point.y), r: 8,
          fill: 'var(--lab-bg)', stroke: 'currentColor', 'stroke-width': 2
        }));
        svg.append(Lab.svg('text', {
          class: 'role-' + role,
          x: scaleX(point.x), y: scaleY(point.y) + 3.5,
          'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700,
          fill: 'currentColor', text: point.id
        }));
        svg.append(Lab.svg('text', {
          class: 'role-' + role,
          x: scaleX(point.x) + 10, y: scaleY(point.y) + 13,
          'font-size': 9, 'font-weight': 700, fill: 'currentColor',
          opacity: '0.85', text: 'C' + (cluster + 1)
        }));
      }

      for (let j = 0; j < frame.centroids.length; j += 1) {
        const role = CLUSTER_ROLES[j % CLUSTER_ROLES.length];
        const centre = frame.centroids[j];
        const cx = scaleX(centre[0]);
        const cy = scaleY(centre[1]);
        svg.append(Lab.svg('rect', {
          class: 'role-' + role,
          x: cx - 7, y: cy - 7, width: 14, height: 14,
          transform: 'rotate(45 ' + cx + ' ' + cy + ')',
          fill: 'var(--lab-bg)', stroke: 'currentColor', 'stroke-width': 2.6
        }));
        svg.append(Lab.svg('line', {
          class: 'role-' + role,
          x1: cx - 9, y1: cy, x2: cx + 9, y2: cy,
          stroke: 'currentColor', 'stroke-width': 1
        }));
        svg.append(Lab.svg('line', {
          class: 'role-' + role,
          x1: cx, y1: cy - 9, x2: cx, y2: cy + 9,
          stroke: 'currentColor', 'stroke-width': 1
        }));
        svg.append(Lab.svg('text', {
          class: 'role-' + role,
          x: cx + 12, y: cy - 10, 'font-size': 11, 'font-weight': 700,
          fill: 'currentColor', text: 'C' + (j + 1)
        }));
      }
      view.append(svg);
    }

    function drawTable(frame) {
      Lab.clear(tableHost);
      const rows = rowsFor(POINTS, frame.centroids, frame.labels).map(function (row) {
        return Lab.el('tr', {},
          Lab.el('td', {text: row.id}),
          Lab.el('td', {text: '(' + row.x + ', ' + row.y + ')'}),
          Lab.el('td', {text: 'C' + (row.cluster + 1)}),
          Lab.el('td', {text: num(row.distance, 3)})
        );
      });
      tableHost.append(Lab.el('div', {
        class: 'table-scroll', tabindex: '0', role: 'region',
        'aria-label': 'Current k-means assignments'
      }, Lab.el('table', {},
        Lab.el('caption', {
          text: 'Assignments at step ' + frame.iteration + ' (' + frame.phase +
            '), inertia ' + num(frame.inertia, 2)
        }),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 'point'}),
            Lab.el('th', {text: 'coordinates'}),
            Lab.el('th', {text: 'cluster'}),
            Lab.el('th', {text: 'distance'})
          )
        ),
        Lab.el('tbody', {}, rows)
      )));
    }

    function renderFrame(frame) {
      drawChart(frame);
      drawTable(frame);
      readouts.phase.set(frame.phase);
      const converged = frame.phase === 'assign' && !frame.changed;
      readouts.inertia.set(num(frame.inertia, 2), converged ? 'success' : 'candidate');
      readouts.centroids.set(centreList(frame.centroids), 'active');
      readouts.moved.set(num(frame.moved, 3), 'extra');
    }

    const stepper = Lab.Stepper(stepperHost, {
      frames: function () { return kmeansFrames(POINTS, currentInit().centroids); },
      render: renderFrame,
      explain: function (frame) { return frame.message; }
    });

    select.addEventListener('change', function () {
      const init = currentInit();
      stepper.setFrames(function () { return kmeansFrames(POINTS, init.centroids); });
    });
  }

  Lab.mount('m10-lab', mountClustering);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
