/*!
 * Lesson logic — M07: decision trees.
 *
 * Pure logic (Node-safe), exported on `Lab.lessons.decisionTrees`:
 *   XS, LABELS        -> the fixed 8-row, one-feature running example
 *   classCounts(labels) -> [zeros, ones]
 *   gini(counts) / entropy(counts) -> node impurity (entropy in bits)
 *   impurity(counts, criterion) -> 'gini' | 'entropy'
 *   candidateThresholds(xs) -> midpoints of consecutive distinct values
 *   splitCounts(xs, labels, threshold) -> {threshold, left, right, leftLabels, rightLabels}
 *   splitScore(xs, labels, threshold, criterion) ->
 *       {threshold, leftCounts, rightCounts, leftImpurity, rightImpurity,
 *        weighted, gain}
 *   bestSplit(xs, labels, criterion) -> best splitScore; ties go to the
 *       smallest threshold because thresholds are scanned in ascending order
 *   leafLabel(labels) -> majority class; ties resolve to 0
 *   growTree(xs, labels, maxDepth, criterion) -> {count, leaf} for a leaf,
 *       or {count, threshold, left, right} for an internal node
 *   predictTree(tree, x) -> 0 | 1
 *   treeError(tree, xs, labels) -> training error fraction
 *   varianceImpurity(values) / bestRegressionSplit(xs, ys) -> regression tree
 *       impurity and the best squared-error split {threshold, weighted, gain}
 *   splitFrames(criterion) -> 9 stepper frames: root, 7 candidates, best split
 *
 * DOM (requires core.js and tree-viz.js):
 *   Mounts #m07-lab once. A criterion select rebuilds the frames; the stepper
 *   walks the candidate thresholds; TreeView draws the current split and the
 *   table reveals only the candidates already evaluated.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const lessons = Lab.lessons = Lab.lessons || {};

  const XS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
  const LABELS = Object.freeze([1, 0, 1, 1, 0, 0, 1, 0]);
  const CRITERIA = Object.freeze({gini: 'Gini', entropy: 'Entropy (bits)'});

  function classCounts(labels) {
    let zeros = 0;
    let ones = 0;
    for (const label of labels) {
      if (label === 0) zeros += 1;
      else if (label === 1) ones += 1;
    }
    return [zeros, ones];
  }

  function gini(counts) {
    const n = counts[0] + counts[1];
    if (n === 0) return 0;
    let squares = 0;
    for (const count of counts) {
      const p = count / n;
      squares += p * p;
    }
    return 1 - squares;
  }

  function entropy(counts) {
    const n = counts[0] + counts[1];
    if (n === 0) return 0;
    let total = 0;
    for (const count of counts) {
      if (count > 0) {
        const p = count / n;
        total -= p * Math.log2(p);
      }
    }
    return total;
  }

  function impurity(counts, criterion) {
    if (criterion === 'gini') return gini(counts);
    if (criterion === 'entropy') return entropy(counts);
    throw new RangeError('unknown impurity criterion: ' + criterion);
  }

  function candidateThresholds(xs) {
    const thresholds = [];
    for (let i = 0; i + 1 < xs.length; i += 1) {
      if (xs[i + 1] > xs[i]) thresholds.push((xs[i] + xs[i + 1]) / 2);
    }
    return thresholds;
  }

  function splitCounts(xs, labels, threshold) {
    const leftLabels = [];
    const rightLabels = [];
    for (let i = 0; i < xs.length; i += 1) {
      if (xs[i] <= threshold) leftLabels.push(labels[i]);
      else rightLabels.push(labels[i]);
    }
    return {
      threshold: threshold,
      leftLabels: leftLabels,
      rightLabels: rightLabels,
      left: classCounts(leftLabels),
      right: classCounts(rightLabels)
    };
  }

  function splitScore(xs, labels, threshold, criterion) {
    const split = splitCounts(xs, labels, threshold);
    const n = labels.length;
    const leftImpurity = impurity(split.left, criterion);
    const rightImpurity = impurity(split.right, criterion);
    const weighted = (split.leftLabels.length / n) * leftImpurity +
      (split.rightLabels.length / n) * rightImpurity;
    return {
      threshold: threshold,
      leftCounts: split.left,
      rightCounts: split.right,
      leftImpurity: leftImpurity,
      rightImpurity: rightImpurity,
      weighted: weighted,
      gain: impurity(classCounts(labels), criterion) - weighted
    };
  }

  function bestSplit(xs, labels, criterion) {
    let best = null;
    for (const threshold of candidateThresholds(xs)) {
      const score = splitScore(xs, labels, threshold, criterion);
      if (!best || score.weighted < best.weighted - 1e-12) best = score;
    }
    return best;
  }

  function leafLabel(labels) {
    const counts = classCounts(labels);
    return counts[0] >= counts[1] ? 0 : 1;
  }

  function growTree(xs, labels, maxDepth, criterion) {
    const counts = classCounts(labels);
    const node = {count: labels.length, leaf: leafLabel(labels)};
    if (maxDepth === 0 || counts[0] === 0 || counts[1] === 0 || labels.length < 2) {
      return node;
    }
    const split = bestSplit(xs, labels, criterion);
    if (!split || split.gain <= 1e-12) return node;
    const leftRows = [];
    const rightRows = [];
    for (let i = 0; i < xs.length; i += 1) {
      (xs[i] <= split.threshold ? leftRows : rightRows).push([xs[i], labels[i]]);
    }
    return {
      count: labels.length,
      threshold: split.threshold,
      left: growTree(leftRows.map(function (row) { return row[0]; }),
        leftRows.map(function (row) { return row[1]; }), maxDepth - 1, criterion),
      right: growTree(rightRows.map(function (row) { return row[0]; }),
        rightRows.map(function (row) { return row[1]; }), maxDepth - 1, criterion)
    };
  }

  function predictTree(tree, x) {
    let node = tree;
    while (node && node.threshold !== undefined) {
      node = x <= node.threshold ? node.left : node.right;
    }
    return node ? node.leaf : 0;
  }

  function treeError(tree, xs, labels) {
    let errors = 0;
    for (let i = 0; i < xs.length; i += 1) {
      if (predictTree(tree, xs[i]) !== labels[i]) errors += 1;
    }
    return errors / labels.length;
  }

  function varianceImpurity(values) {
    if (values.length === 0) return 0;
    let mean = 0;
    for (const value of values) mean += value;
    mean /= values.length;
    let total = 0;
    for (const value of values) {
      const delta = value - mean;
      total += delta * delta;
    }
    return total / values.length;
  }

  function bestRegressionSplit(xs, ys) {
    const root = varianceImpurity(ys);
    let best = null;
    for (const threshold of candidateThresholds(xs)) {
      const left = [];
      const right = [];
      for (let i = 0; i < xs.length; i += 1) {
        (xs[i] <= threshold ? left : right).push(ys[i]);
      }
      const weighted = (left.length / ys.length) * varianceImpurity(left) +
        (right.length / ys.length) * varianceImpurity(right);
      if (!best || weighted < best.weighted - 1e-12) {
        best = {threshold: threshold, weighted: weighted, gain: root - weighted};
      }
    }
    return best;
  }

  function fmt(value, digits) {
    if (!Number.isFinite(value)) return '–';
    return value.toFixed(digits === undefined ? 3 : digits);
  }

  function splitFrames(criterion) {
    const rootCounts = classCounts(LABELS);
    const rootImpurity = impurity(rootCounts, criterion);
    const candidates = candidateThresholds(XS);
    const best = bestSplit(XS, LABELS, criterion);
    const frames = [{
      kind: 'root',
      criterion: criterion,
      threshold: null,
      split: null,
      evaluated: 0,
      best: best,
      message: 'Root: 8 rows, four of each class. ' +
        (criterion === 'gini' ? 'Gini' : 'Entropy') + ' impurity ' +
        fmt(rootImpurity) + (criterion === 'entropy' ? ' bits' : '') +
        '. Step forward to score the first threshold.'
    }];

    candidates.forEach(function (threshold, index) {
      const score = splitScore(XS, LABELS, threshold, criterion);
      frames.push({
        kind: 'candidate',
        criterion: criterion,
        threshold: threshold,
        split: score,
        evaluated: index + 1,
        best: best,
        message: 'Candidate x ≤ ' + fmt(threshold, 1) + ': children ' +
          score.leftCounts.join(':') + ' and ' + score.rightCounts.join(':') +
          '; weighted impurity ' + fmt(score.weighted) + ', gain ' + fmt(score.gain) + '.'
      });
    });

    frames.push({
      kind: 'best',
      criterion: criterion,
      threshold: best.threshold,
      split: best,
      evaluated: candidates.length,
      best: best,
      message: 'Best split x ≤ ' + fmt(best.threshold, 1) + ': weighted impurity ' +
        fmt(best.weighted) + ', gain ' + fmt(best.gain) + '. The left leaf predicts ' +
        leafLabel(splitCounts(XS, LABELS, best.threshold).leftLabels) + ', the right leaf predicts ' +
        leafLabel(splitCounts(XS, LABELS, best.threshold).rightLabels) + '.'
    });
    return frames;
  }

  lessons.decisionTrees = {
    XS: XS,
    LABELS: LABELS,
    CRITERIA: CRITERIA,
    classCounts: classCounts,
    gini: gini,
    entropy: entropy,
    impurity: impurity,
    candidateThresholds: candidateThresholds,
    splitCounts: splitCounts,
    splitScore: splitScore,
    bestSplit: bestSplit,
    leafLabel: leafLabel,
    growTree: growTree,
    predictTree: predictTree,
    treeError: treeError,
    varianceImpurity: varianceImpurity,
    bestRegressionSplit: bestRegressionSplit,
    splitFrames: splitFrames
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  function mountLab(host) {
    if (!host) return;
    const select = host.querySelector('#m07-criterion');
    const treeHost = host.querySelector('#m07-tree');
    const readoutHost = host.querySelector('#m07-readouts');
    const tableHost = host.querySelector('#m07-table');
    const legendHost = host.querySelector('#m07-legend');
    const stepsHost = host.querySelector('#m07-steps');
    const statusEl = host.querySelector('#m07-status');
    if (!select || !treeHost || !readoutHost || !tableHost || !legendHost ||
        !stepsHost || !statusEl) return;
    if (typeof Lab.Stepper !== 'function' || typeof Lab.TreeView !== 'function') return;

    const treeView = new Lab.TreeView(treeHost, {
      nodeRadius: 26,
      levelHeight: 64,
      minGap: 24
    });

    const rootReadout = Lab.readout({label: 'Root impurity', value: '–'});
    const weightedReadout = Lab.readout({label: 'Weighted impurity', value: '–'});
    const gainReadout = Lab.readout({label: 'Gain', value: '–'});
    const thresholdReadout = Lab.readout({label: 'Threshold', value: '–'});
    readoutHost.append(rootReadout.root, weightedReadout.root,
      gainReadout.root, thresholdReadout.root);

    legendHost.append(Lab.legend([
      {role: 'active', label: 'root node', glyph: '●'},
      {role: 'candidate', label: 'candidate split', glyph: '?'},
      {role: 'success', label: 'chosen split', glyph: '✓'}
    ]));

    function criterion() {
      return CRITERIA[select.value] ? select.value : 'gini';
    }

    function treeState(frame) {
      if (!frame.split) {
        return {
          nodes: [{id: 'root', label: classCounts(LABELS).join(':'), role: 'active'}],
          caption: 'The root contains four rows of class 0 and four of class 1.'
        };
      }
      const split = splitCounts(XS, LABELS, frame.split.threshold);
      const childRole = frame.kind === 'best' ? 'success' : 'candidate';
      return {
        nodes: [
          {id: 'root', label: classCounts(LABELS).join(':'), role: 'active'},
          {id: 'left', parent: 'root', label: frame.split.leftCounts.join(':'),
            badge: 'y=' + leafLabel(split.leftLabels), role: childRole},
          {id: 'right', parent: 'root', label: frame.split.rightCounts.join(':'),
            badge: 'y=' + leafLabel(split.rightLabels), role: childRole}
        ],
        edgeRoles: {'root-left': childRole, 'root-right': childRole},
        caption: (frame.kind === 'best' ? 'Chosen split' : 'Candidate split') +
          ' x ≤ ' + fmt(frame.split.threshold, 1) +
          '. Node labels are class 0 : class 1 counts; the badge is the leaf prediction.'
      };
    }

    function renderTable(frame) {
      Lab.clear(tableHost);
      const rows = [];
      const candidates = candidateThresholds(XS);
      candidates.forEach(function (threshold, index) {
        const evaluated = index < frame.evaluated;
        const score = evaluated ? splitScore(XS, LABELS, threshold, criterion()) : null;
        const isCurrent = frame.kind === 'candidate' && frame.threshold === threshold;
        const isBest = frame.kind === 'best' && frame.best &&
          frame.best.threshold === threshold;
        const note = isBest ? 'best' : (isCurrent ? 'current' : '');
        rows.push(Lab.el('tr', { 'aria-current': isCurrent ? 'true' : undefined },
          Lab.el('td', {text: fmt(threshold, 1)}),
          Lab.el('td', {text: score ? score.leftCounts.join(':') : '–'}),
          Lab.el('td', {text: score ? score.rightCounts.join(':') : '–'}),
          Lab.el('td', {text: score ? fmt(score.weighted) : '–'}),
          Lab.el('td', {text: score ? fmt(score.gain) : '–'}),
          Lab.el('td', {text: note})
        ));
      });
      const label = CRITERIA[criterion()];
      tableHost.append(Lab.el('div', {
        class: 'table-scroll', tabindex: '0', role: 'region',
        'aria-label': 'Candidate split table'
      }, Lab.el('table', {},
        Lab.el('caption', {text: 'Candidate thresholds scored by ' + label}),
        Lab.el('thead', {},
          Lab.el('tr', {},
            Lab.el('th', {text: 't'}),
            Lab.el('th', {text: 'left 0:1'}),
            Lab.el('th', {text: 'right 0:1'}),
            Lab.el('th', {text: label}),
            Lab.el('th', {text: 'gain'}),
            Lab.el('th', {text: 'note'})
          )
        ),
        Lab.el('tbody', {}, rows)
      )));
    }

    function renderFrame(frame) {
      treeView.update(treeState(frame));
      const rootImpurity = impurity(classCounts(LABELS), criterion());
      rootReadout.set(fmt(rootImpurity), 'default');
      weightedReadout.set(frame.split ? fmt(frame.split.weighted) : '–',
        frame.split ? 'candidate' : 'default');
      gainReadout.set(frame.split ? fmt(frame.split.gain) : '–',
        frame.kind === 'best' ? 'success' : (frame.split ? 'candidate' : 'default'));
      thresholdReadout.set(frame.threshold === null ? '–' : fmt(frame.threshold, 1),
        frame.kind === 'best' ? 'success' : 'default');
      renderTable(frame);
    }

    function rebuild() {
      const frames = splitFrames(criterion());
      if (!stepper) {
        stepper = Lab.Stepper(stepsHost, {
          frames: frames,
          render: renderFrame,
          explain: function (frame) { return frame.message; },
          autoplayMs: 1400
        });
      } else {
        const current = stepper.index;
        stepper.setFrames(frames);
        stepper.goTo(Math.min(current, frames.length - 1));
      }
      statusEl.textContent = 'Criterion: ' + CRITERIA[criterion()] +
        ' · 7 candidate thresholds · ties go to the smallest threshold.';
    }

    let stepper = null;
    select.addEventListener('change', rebuild);
    rebuild();
  }

  if (typeof Lab.mount === 'function') Lab.mount('m07-lab', mountLab);
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
