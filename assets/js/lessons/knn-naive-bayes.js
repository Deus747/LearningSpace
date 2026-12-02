/*!
 * Lesson logic — ML 06: k-nearest neighbours and Naive Bayes.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.knnNaiveBayes`:
 *   GRID -> {rows: 9, cols: 9}
 *   DEFAULT_PROBE -> [3, 4]
 *   TRAIN -> fixed labelled points [{id, label, r, c, x, y}]
 *   cellToFeature(r, c, rows = 9, cols = 9) -> {x, y} in [-1, 1]^2
 *   euclidean(a, b) -> distance between {x, y} points
 *   knnVote(points, query, k) -> {label, votes, share, neighbours, tie, nearest}
 *       neighbours are sorted by distance, then by input order; ties in the vote
 *       go to the label with the nearer neighbour, then to the lexicographic label.
 *   classifyGrid(points, rows, cols, k) -> {roles, labels, classes}
 *       every cell keyed "r,c"; roles map A -> active, B -> extra.
 *
 * DOM (requires core.js and grid-viz.js):
 *   Mounts #knn-lab once: k slider, clickable 9x9 classification grid, readouts,
 *   neighbour table, legend, status and reset.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  const GRID = Object.freeze({rows: 9, cols: 9});
  const DEFAULT_PROBE = Object.freeze([3, 4]);

  const TRAIN = Object.freeze([
    {id: 'A1', label: 'A', r: 1, c: 1},
    {id: 'A2', label: 'A', r: 2, c: 1},
    {id: 'A3', label: 'A', r: 2, c: 2},
    {id: 'A4', label: 'A', r: 3, c: 2},
    {id: 'B1', label: 'B', r: 7, c: 7},
    {id: 'B2', label: 'B', r: 7, c: 6},
    {id: 'B3', label: 'B', r: 6, c: 7},
    {id: 'B4', label: 'B', r: 6, c: 6},
    {id: 'B5', label: 'B', r: 3, c: 3}
  ].map(function (point) {
    const feature = cellToFeature(point.r, point.c);
    return Object.freeze({
      id: point.id,
      label: point.label,
      r: point.r,
      c: point.c,
      x: feature.x,
      y: feature.y
    });
  }));

  function cellToFeature(r, c, rows, cols) {
    const rowCount = rows === undefined ? GRID.rows : Number(rows);
    const colCount = cols === undefined ? GRID.cols : Number(cols);
    if (!(rowCount > 1 && colCount > 1)) {
      throw new RangeError('cellToFeature needs at least two rows and two columns');
    }
    const row = Number(r);
    const col = Number(c);
    return {
      x: (col - (colCount - 1) / 2) / ((colCount - 1) / 2),
      y: ((rowCount - 1) / 2 - row) / ((rowCount - 1) / 2)
    };
  }

  function euclidean(a, b) {
    return Math.hypot(Number(a.x) - Number(b.x), Number(a.y) - Number(b.y));
  }

  function knnVote(points, query, k) {
    if (!Array.isArray(points) || points.length === 0) {
      throw new RangeError('at least one training point is required');
    }
    const count = Math.trunc(Number(k));
    if (!Number.isFinite(count) || count < 1 || count > points.length) {
      throw new RangeError('k must be an integer between 1 and the number of points');
    }
    const ranked = points.map(function (point, index) {
      return {
        index: index,
        id: point.id,
        label: String(point.label),
        x: Number(point.x),
        y: Number(point.y),
        distance: euclidean(point, query)
      };
    }).sort(function (a, b) {
      return a.distance === b.distance ? a.index - b.index : a.distance - b.distance;
    });
    const neighbours = ranked.slice(0, count);

    const votes = {};
    const nearestByLabel = {};
    for (const neighbour of neighbours) {
      votes[neighbour.label] = (votes[neighbour.label] || 0) + 1;
      if (nearestByLabel[neighbour.label] === undefined || neighbour.distance < nearestByLabel[neighbour.label]) {
        nearestByLabel[neighbour.label] = neighbour.distance;
      }
    }
    const labels = Object.keys(votes).sort();
    let topCount = -1;
    for (const label of labels) topCount = Math.max(topCount, votes[label]);
    const tied = labels.filter(label => votes[label] === topCount);
    tied.sort(function (a, b) {
      if (nearestByLabel[a] !== nearestByLabel[b]) return nearestByLabel[a] - nearestByLabel[b];
      return a < b ? -1 : a > b ? 1 : 0;
    });
    const label = tied[0];
    const share = {};
    for (const key of labels) share[key] = votes[key] / count;

    return {
      label: label,
      votes: votes,
      share: share,
      neighbours: neighbours,
      tie: tied.length > 1,
      nearest: neighbours[0]
    };
  }

  function classifyGrid(points, rows, cols, k) {
    const rowCount = Math.trunc(Number(rows));
    const colCount = Math.trunc(Number(cols));
    if (!(rowCount > 0 && colCount > 0)) throw new RangeError('rows and cols must be positive');
    const roles = {};
    const labels = {};
    const classes = {};
    for (let r = 0; r < rowCount; r += 1) {
      for (let c = 0; c < colCount; c += 1) {
        const feature = cellToFeature(r, c, rowCount, colCount);
        const vote = knnVote(points, feature, k);
        const key = r + ',' + c;
        classes[key] = vote.label;
        roles[key] = vote.label === 'A' ? 'active' : 'extra';
        labels[key] = vote.label;
      }
    }
    return {roles: roles, labels: labels, classes: classes};
  }

  function countVotes(vote) {
    return Object.keys(vote.votes).sort().map(function (label) {
      return label + ' ' + vote.votes[label];
    }).join(', ');
  }

  Lab.lessons.knnNaiveBayes = {
    GRID: GRID,
    DEFAULT_PROBE: DEFAULT_PROBE,
    TRAIN: TRAIN,
    cellToFeature: cellToFeature,
    euclidean: euclidean,
    knnVote: knnVote,
    classifyGrid: classifyGrid,
    countVotes: countVotes
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountKnn(host) {
    const kInput = host.querySelector('#knn-k');
    const kOutput = host.querySelector('#knn-k-value');
    const gridHost = host.querySelector('#knn-grid');
    const readoutHost = host.querySelector('#knn-readouts');
    const tableHost = host.querySelector('#knn-neighbours');
    const legendHost = host.querySelector('#knn-legend');
    const status = host.querySelector('#knn-status');
    const reset = host.querySelector('#knn-reset');
    if (!kInput || !kOutput || !gridHost || !readoutHost || !tableHost ||
        !legendHost || !status || !reset) return;
    if (typeof Lab.GridView !== 'function') return;

    let probe = DEFAULT_PROBE.slice();
    const readouts = {
      prediction: Lab.readout({label: 'prediction', value: 'B', tone: 'extra'}),
      votes: Lab.readout({label: 'votes', value: 'A 0, B 1', tone: 'candidate'}),
      nearest: Lab.readout({label: 'nearest distance', value: '0.250', tone: 'active'})
    };
    for (const key of Object.keys(readouts)) readoutHost.append(readouts[key].root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'predicted class A region', glyph: 'A'},
      {role: 'extra', label: 'predicted class B region', glyph: 'B'},
      {role: 'success', label: 'probe cell (click any cell)', glyph: '?'}
    ]));

    const view = new Lab.GridView(gridHost, {
      width: 620,
      onCellClick: function (r, c) {
        probe = [r, c];
        render();
      }
    });

    function probeKey() {
      return probe[0] + ',' + probe[1];
    }

    function render() {
      const k = Math.trunc(Number(kInput.value));
      const feature = cellToFeature(probe[0], probe[1]);
      const vote = knnVote(TRAIN, feature, k);
      const classified = classifyGrid(TRAIN, GRID.rows, GRID.cols, k);
      const roles = Object.assign({}, classified.roles);
      const labels = Object.assign({}, classified.labels);
      for (const point of TRAIN) labels[point.r + ',' + point.c] = point.id;
      roles[probeKey()] = 'success';
      labels[probeKey()] = vote.label + '?';

      kOutput.textContent = String(k);
      readouts.prediction.set(vote.label, vote.label === 'A' ? 'active' : 'extra');
      readouts.votes.set(countVotes(vote), 'candidate');
      readouts.nearest.set(Lab.fmt(vote.nearest.distance, 3), 'active');

      view.update({
        rows: GRID.rows,
        cols: GRID.cols,
        roles: roles,
        labels: labels,
        selected: probeKey(),
        heat: false,
        showValues: false,
        caption: 'Predicted regions for k = ' + k + '; training points keep their id.'
      });

      Lab.clear(tableHost);
      const table = Lab.el('table', {},
        Lab.el('caption', {text: 'The ' + k + ' nearest training points to the probe'}),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 'rank'}),
            Lab.el('th', {text: 'point'}),
            Lab.el('th', {text: 'class'}),
            Lab.el('th', {text: 'distance'})
          )
        ),
        Lab.el('tbody', {}, vote.neighbours.map(function (neighbour, index) {
          return Lab.el('tr', {class: neighbour.label === vote.label ? 'is-selected' : ''},
            Lab.el('td', {text: String(index + 1)}),
            Lab.el('td', {}, Lab.el('code', {text: neighbour.id})),
            Lab.el('td', {text: neighbour.label}),
            Lab.el('td', {text: Lab.fmt(neighbour.distance, 6)})
          );
        }))
      );
      tableHost.append(table);

      status.textContent = 'k = ' + k + ': probe (' + probe[0] + ',' + probe[1] + ') → class ' +
        vote.label + '; votes ' + countVotes(vote) + '; nearest ' + vote.nearest.id +
        ' at distance ' + Lab.fmt(vote.nearest.distance, 6) +
        (vote.tie ? '; the vote was tied and resolved by distance then label order.' : '.');
    }

    kInput.addEventListener('input', render);
    reset.addEventListener('click', function () {
      kInput.value = '1';
      probe = DEFAULT_PROBE.slice();
      render();
    });
    render();
  }

  Lab.mount('knn-lab', mountKnn);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
