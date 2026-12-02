/*!
 * Lesson logic — DSA 21: greedy algorithms.
 *
 * Pure logic (Node-safe):
 *   normalizeIntervals(intervals) -> [{id, label, start, end}]
 *       intervals = [{start, end, label?}]; start and end are finite numbers
 *       with start <= end. Missing labels become "1", "2", ...
 *   greedySchedule(intervals, heuristic) -> result
 *       heuristic: 'finish' (earliest end, the optimal rule), 'start'
 *       (earliest start) or 'duration' (shortest interval). result =
 *       {heuristic, ordered, selected, rejected, count, lastEnd, schedule}.
 *       `ordered` is a copy with {id, label, start, end, order}; `selected`
 *       and `rejected` hold original ids in decision order; `schedule` holds
 *       the selected interval objects.
 *   greedyFrames(intervals, heuristic) -> frame[]
 *       One start frame, one frame per consideration and one summary frame.
 *       frame = {kind:'start'|'accept'|'reject'|'summary', ordered, current,
 *                selected, rejected, lastEnd, message}; current is an id or null.
 *   maxNonOverlapping(intervals) -> number
 *       Exact maximum cardinality by O(n^2) DP over intervals sorted by end.
 *   coinGreedy(coins, amount) -> number[] | null
 *       Repeatedly take the largest coin. Returns null when the remaining
 *       amount cannot be formed, which is exactly the counterexample pattern.
 *   coinOptimalCount(coins, amount) -> number | null
 *       Fewest coins by unbounded-knapsack DP, for comparison only.
 *
 * DOM (requires core.js):
 *   Mounts #greedy-algorithms-lab once: preset and heuristic selects, a
 *   timeline SVG, readouts, Lab.Stepper, live status, legend and reset.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  Lab.lessons = Lab.lessons || {};

  /* ------------------------------------------------------------------ *
   * Validation and normalisation
   * ------------------------------------------------------------------ */

  const HEURISTIC_LABELS = {
    finish: 'earliest finish',
    start: 'earliest start',
    duration: 'shortest duration'
  };

  function assertHeuristic(heuristic) {
    if (!Object.prototype.hasOwnProperty.call(HEURISTIC_LABELS, heuristic)) {
      throw new RangeError('heuristic must be "finish", "start" or "duration"');
    }
  }

  function normalizeIntervals(intervals) {
    if (!Array.isArray(intervals)) throw new TypeError('intervals must be an array');
    return intervals.map(function (interval, index) {
      if (!interval || typeof interval !== 'object') {
        throw new TypeError('each interval must be {start, end, label?}');
      }
      const start = Number(interval.start);
      const end = Number(interval.end);
      if (!Number.isFinite(start) || !Number.isFinite(end)) {
        throw new TypeError('interval start and end must be finite numbers');
      }
      if (end < start) throw new RangeError('each interval needs start <= end');
      const label = interval.label === undefined || interval.label === null
        ? String(index + 1)
        : String(interval.label);
      return {id: index, label: label, start: start, end: end};
    });
  }

  function formatInterval(item) {
    return item.label + ' [' + item.start + ', ' + item.end + ']';
  }

  function orderIntervals(items, heuristic) {
    const ordered = items.slice();
    if (heuristic === 'start') {
      ordered.sort(function (a, b) {
        return (a.start - b.start) || (a.end - b.end) || (a.id - b.id);
      });
    } else if (heuristic === 'duration') {
      ordered.sort(function (a, b) {
        return ((a.end - a.start) - (b.end - b.start)) ||
          (a.start - b.start) || (a.id - b.id);
      });
    } else {
      ordered.sort(function (a, b) {
        return (a.end - b.end) || (a.start - b.start) || (a.id - b.id);
      });
    }
    return ordered.map(function (item, order) {
      return {
        id: item.id,
        label: item.label,
        start: item.start,
        end: item.end,
        order: order
      };
    });
  }

  /* ------------------------------------------------------------------ *
   * Interval scheduling
   * ------------------------------------------------------------------ */

  function greedySchedule(intervals, heuristic) {
    const key = heuristic || 'finish';
    assertHeuristic(key);
    const items = normalizeIntervals(intervals);
    const ordered = orderIntervals(items, key);
    const selected = [];
    const rejected = [];
    let lastEnd = null;

    for (const item of ordered) {
      if (lastEnd === null || item.start >= lastEnd) {
        selected.push(item.id);
        lastEnd = item.end;
      } else {
        rejected.push(item.id);
      }
    }

    return {
      heuristic: key,
      ordered: ordered,
      selected: selected,
      rejected: rejected,
      count: selected.length,
      lastEnd: lastEnd,
      schedule: selected.map(function (id) { return items[id]; })
    };
  }

  function greedyFrames(intervals, heuristic) {
    const key = heuristic || 'finish';
    assertHeuristic(key);
    const result = greedySchedule(intervals, key);
    const ordered = result.ordered;
    const frames = [];

    if (ordered.length === 0) {
      return [{
        kind: 'summary',
        ordered: [],
        current: null,
        selected: [],
        rejected: [],
        lastEnd: null,
        message: 'There are no intervals, so the greedy schedule is empty.'
      }];
    }

    frames.push({
      kind: 'start',
      ordered: ordered,
      current: null,
      selected: [],
      rejected: [],
      lastEnd: null,
      message: 'Sorted by ' + HEURISTIC_LABELS[key] + '. Start with ' +
        formatInterval(ordered[0]) + '.'
    });

    const selected = [];
    const rejected = [];
    let lastEnd = null;
    for (const item of ordered) {
      const accepted = lastEnd === null || item.start >= lastEnd;
      let message;
      if (accepted) {
        const before = lastEnd === null ? '−∞' : String(lastEnd);
        selected.push(item.id);
        lastEnd = item.end;
        message = formatInterval(item) + ': start ' + item.start + ' ≥ last end ' +
          before + ', so select it; last end becomes ' + lastEnd + '.';
      } else {
        rejected.push(item.id);
        message = formatInterval(item) + ': start ' + item.start + ' < last end ' +
          lastEnd + ', so skip it; it overlaps the last selected interval.';
      }
      frames.push({
        kind: accepted ? 'accept' : 'reject',
        ordered: ordered,
        current: item.id,
        selected: selected.slice(),
        rejected: rejected.slice(),
        lastEnd: lastEnd,
        message: message
      });
    }

    frames.push({
      kind: 'summary',
      ordered: ordered,
      current: null,
      selected: selected.slice(),
      rejected: rejected.slice(),
      lastEnd: lastEnd,
      message: 'Greedy chose ' + selected.length + ' of ' + ordered.length +
        ' intervals: ' + result.schedule.map(formatInterval).join(', ') + '.'
    });
    return frames;
  }

  /** Exact maximum number of pairwise compatible intervals, by DP over ends. */
  function maxNonOverlapping(intervals) {
    const items = normalizeIntervals(intervals);
    if (items.length === 0) return 0;
    const ordered = items.slice().sort(function (a, b) {
      return (a.end - b.end) || (a.start - b.start) || (a.id - b.id);
    });
    const best = new Array(ordered.length).fill(0);
    for (let j = 0; j < ordered.length; j += 1) {
      let take = 1;
      for (let i = j - 1; i >= 0; i -= 1) {
        if (ordered[i].end <= ordered[j].start) {
          take = 1 + best[i];
          break;
        }
      }
      best[j] = j === 0 ? take : Math.max(best[j - 1], take);
    }
    return best[best.length - 1];
  }

  /* ------------------------------------------------------------------ *
   * Coin change: the greedy choice is not always optimal
   * ------------------------------------------------------------------ */

  function normalizeCoins(coins) {
    if (!Array.isArray(coins) || coins.length === 0) {
      throw new TypeError('coins must be a non-empty array');
    }
    const seen = new Set();
    const clean = [];
    for (const coin of coins) {
      if (!Number.isInteger(coin) || coin <= 0) {
        throw new RangeError('each coin must be a positive integer');
      }
      if (!seen.has(coin)) {
        seen.add(coin);
        clean.push(coin);
      }
    }
    return clean;
  }

  function normalizeAmount(amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new RangeError('amount must be a non-negative integer');
    }
    return amount;
  }

  function coinGreedy(coins, amount) {
    const clean = normalizeCoins(coins);
    let remaining = normalizeAmount(amount);
    const used = [];
    for (const coin of clean.slice().sort(function (a, b) { return b - a; })) {
      while (remaining >= coin) {
        used.push(coin);
        remaining -= coin;
      }
    }
    return remaining === 0 ? used : null;
  }

  function coinOptimalCount(coins, amount) {
    const clean = normalizeCoins(coins);
    const target = normalizeAmount(amount);
    const inf = target + 1;
    const best = new Array(target + 1).fill(inf);
    best[0] = 0;
    for (let value = 1; value <= target; value += 1) {
      for (const coin of clean) {
        if (coin <= value) best[value] = Math.min(best[value], best[value - coin] + 1);
      }
    }
    return best[target] <= target ? best[target] : null;
  }

  Lab.lessons.greedy = {
    normalizeIntervals: normalizeIntervals,
    greedySchedule: greedySchedule,
    greedyFrames: greedyFrames,
    maxNonOverlapping: maxNonOverlapping,
    coinGreedy: coinGreedy,
    coinOptimalCount: coinOptimalCount,
    heuristicLabels: Object.freeze(Object.assign({}, HEURISTIC_LABELS))
  };

  /* ------------------------------------------------------------------ *
   * DOM
   * ------------------------------------------------------------------ */

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  const PRESETS = {
    classic: {
      name: 'CLRS activity set (11 intervals)',
      intervals: [
        {label: 'A', start: 1, end: 4},
        {label: 'B', start: 3, end: 5},
        {label: 'C', start: 0, end: 6},
        {label: 'D', start: 5, end: 7},
        {label: 'E', start: 3, end: 9},
        {label: 'F', start: 5, end: 9},
        {label: 'G', start: 6, end: 10},
        {label: 'H', start: 8, end: 11},
        {label: 'I', start: 8, end: 12},
        {label: 'J', start: 2, end: 14},
        {label: 'K', start: 12, end: 16}
      ]
    },
    shortest: {
      name: 'Shortest-first counterexample',
      intervals: [
        {label: 'A', start: 0, end: 6},
        {label: 'B', start: 0, end: 10},
        {label: 'C', start: 6, end: 10}
      ]
    },
    touching: {
      name: 'Touching endpoints',
      intervals: [
        {label: 'A', start: 1, end: 3},
        {label: 'B', start: 3, end: 5},
        {label: 'C', start: 5, end: 7}
      ]
    },
    single: {
      name: 'One long interval',
      intervals: [{label: 'A', start: 2, end: 9}]
    },
    empty: {name: 'Empty input', intervals: []}
  };

  function timelineHeight(total) {
    return 42 + total * 26 + 14;
  }

  function drawTimeline(host, frame) {
    Lab.clear(host);
    const ordered = frame && Array.isArray(frame.ordered) ? frame.ordered : [];
    if (ordered.length === 0) {
      host.append(Lab.el('p', {
        class: 'lab-card-caption',
        text: 'No intervals to draw.'
      }));
      return;
    }

    const width = 720;
    const rowHeight = 26;
    const top = 42;
    const gutter = 154;
    const right = 36;
    const height = timelineHeight(ordered.length);
    const first = Math.min.apply(null, ordered.map(function (item) { return item.start; }));
    const last = Math.max.apply(null, ordered.map(function (item) { return item.end; }));
    const span = Math.max(1, last - first);
    const plot = width - gutter - right;
    const x = function (value) {
      return gutter + ((value - first) / span) * plot;
    };
    const selected = new Set(frame.selected || []);
    const rejected = new Set(frame.rejected || []);

    const descParts = ordered.map(function (item) {
      let state = 'not considered';
      if (frame.current === item.id) {
        state = rejected.has(item.id) ? 'current, skipped' : 'current, selected';
      } else if (selected.has(item.id)) state = 'selected';
      else if (rejected.has(item.id)) state = 'skipped';
      return item.label + ' from ' + item.start + ' to ' + item.end + ', ' + state;
    });

    const svg = Lab.svg('svg', {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 ' + width + ' ' + height,
      role: 'img',
      'aria-labelledby': 'greedy-timeline-title greedy-timeline-desc',
      style: 'width:100%;height:auto'
    });
    svg.append(Lab.svg('title', {
      id: 'greedy-timeline-title',
      text: 'Intervals in greedy decision order'
    }));
    svg.append(Lab.svg('desc', {
      id: 'greedy-timeline-desc',
      text: descParts.join('; ') + '.'
    }));

    const g = Lab.svg('g', {'font-family': 'system-ui, sans-serif', fill: 'currentColor'});
    g.append(Lab.svg('text', {
      x: 14,
      y: 18,
      'font-size': 12,
      'font-weight': 700,
      text: 'Time →'
    }));
    g.append(Lab.svg('text', {
      x: gutter,
      y: 18,
      'font-size': 11,
      opacity: 0.75,
      text: 'Bar = interval; ✓ selected, ✗ skipped, thick outline = current, · not considered'
    }));

    if (frame.lastEnd !== null && frame.lastEnd !== undefined) {
      const markerX = x(frame.lastEnd);
      g.append(Lab.svg('line', {
        x1: markerX,
        y1: 30,
        x2: markerX,
        y2: top + ordered.length * rowHeight - 3,
        class: 'role-candidate',
        stroke: 'currentColor',
        'stroke-width': 1.3,
        'stroke-dasharray': '4 4'
      }));
      g.append(Lab.svg('text', {
        x: Math.min(markerX + 4, width - right - 72),
        y: 33,
        'font-size': 10.5,
        class: 'role-candidate',
        text: 'last end ' + frame.lastEnd
      }));
    }

    ordered.forEach(function (item, index) {
      const y = top + index * rowHeight;
      let role = 'default';
      let glyph = '·';
      let dash = '3 4';
      if (frame.current === item.id) {
        role = 'active';
        glyph = rejected.has(item.id) ? '✗' : '✓';
        dash = null;
      } else if (selected.has(item.id)) {
        role = 'success';
        glyph = '✓';
        dash = null;
      } else if (rejected.has(item.id)) {
        role = 'inactive';
        glyph = '✗';
        dash = '5 3';
      }

      g.append(Lab.svg('text', {
        x: gutter - 10,
        y: y + 16,
        'text-anchor': 'end',
        'font-size': 11,
        class: 'role-' + role,
        text: item.label + '  ' + item.start + '–' + item.end
      }));

      const x1 = x(item.start);
      const x2 = Math.max(x1 + 3, x(item.end));
      const rect = Lab.svg('rect', {
        x: x1,
        y: y + 5,
        width: x2 - x1,
        height: 16,
        rx: 4,
        class: 'role-' + role,
        fill: 'currentColor',
        'fill-opacity': role === 'default' ? 0.08 : 0.2,
        stroke: 'currentColor',
        'stroke-width': frame.current === item.id ? 2.4 : 1.3
      });
      if (dash) rect.setAttribute('stroke-dasharray', dash);
      g.append(rect);
      g.append(Lab.svg('text', {
        x: Math.min(x2 + 6, width - 12),
        y: y + 17,
        'font-size': 12,
        class: 'role-' + role,
        text: glyph
      }));
    });

    const axisY = top + ordered.length * rowHeight - 2;
    g.append(Lab.svg('line', {
      x1: gutter,
      y1: axisY,
      x2: width - right,
      y2: axisY,
      stroke: 'currentColor',
      'stroke-width': 1,
      opacity: 0.3
    }));
    [first, last].forEach(function (value) {
      g.append(Lab.svg('text', {
        x: x(value),
        y: axisY + 13,
        'text-anchor': 'middle',
        'font-size': 10.5,
        opacity: 0.75,
        text: String(value)
      }));
    });
    svg.append(g);
    host.append(svg);
  }

  function mountGreedyLab(host) {
    const presetSelect = host.querySelector('#greedy-algorithms-preset');
    const heuristicSelect = host.querySelector('#greedy-algorithms-heuristic');
    const resetButton = host.querySelector('#greedy-algorithms-reset');
    const timelineHost = host.querySelector('#greedy-algorithms-timeline');
    const readoutHost = host.querySelector('#greedy-algorithms-readouts');
    const stepsHost = host.querySelector('#greedy-algorithms-steps');
    const legendHost = host.querySelector('#greedy-algorithms-legend');
    const statusEl = host.querySelector('#greedy-algorithms-status');
    if (!presetSelect || !heuristicSelect || !timelineHost || !readoutHost ||
        !stepsHost) return;

    let intervals = [];
    let optimum = 0;

    if (legendHost) {
      legendHost.append(Lab.legend([
        {role: 'active', label: 'interval being considered (✓ accept, ✗ skip)', glyph: '●'},
        {role: 'success', label: 'selected (compatible)', glyph: '✓'},
        {role: 'inactive', label: 'skipped (overlaps the last selection)', glyph: '✗'},
        {role: 'candidate', label: 'last selected end', glyph: '┊'},
        {role: 'default', label: 'not considered yet', glyph: '·'}
      ]));
    }

    function addReadout(label, value, tone) {
      readoutHost.append(Lab.readout({label: label, value: value, tone: tone || 'default'}).root);
    }

    function paint(frame) {
      drawTimeline(timelineHost, frame);
      Lab.clear(readoutHost);
      const selected = frame ? frame.selected.length : 0;
      const total = intervals.length;
      addReadout('selected', selected + ' / ' + total, selected === 0 ? 'default' : 'success');
      addReadout('last end', frame && frame.lastEnd !== null && frame.lastEnd !== undefined
        ? String(frame.lastEnd)
        : '—', frame && frame.lastEnd !== null && frame.lastEnd !== undefined ? 'active' : 'inactive');
      addReadout('maximum possible', String(optimum), 'candidate');
      addReadout('rule', HEURISTIC_LABELS[heuristicSelect.value], 'default');

      if (!statusEl) return;
      if (total === 0) {
        statusEl.textContent = 'No intervals: the greedy schedule is empty and the maximum is 0.';
      } else if (frame && frame.kind === 'summary') {
        statusEl.textContent = 'Chose ' + selected + ' interval(s). The exact maximum is ' +
          optimum + (selected === optimum
            ? ', so this rule matched the optimum on this input.'
            : ', so this rule is not optimal on this input.');
      } else {
        statusEl.textContent = 'Rule: ' + HEURISTIC_LABELS[heuristicSelect.value] +
          '. The scan carries one value, last end, and accepts when start ≥ last end.';
      }
    }

    const stepper = Lab.Stepper(stepsHost, {
      frames: [],
      render: paint
    });

    function applyPreset(key) {
      const preset = PRESETS[key] || PRESETS.classic;
      intervals = preset.intervals.map(function (item) {
        return {label: item.label, start: item.start, end: item.end};
      });
      optimum = maxNonOverlapping(intervals);
      stepper.setFrames(greedyFrames(intervals, heuristicSelect.value));
    }

    presetSelect.addEventListener('change', function () {
      applyPreset(presetSelect.value);
    });
    heuristicSelect.addEventListener('change', function () {
      stepper.setFrames(greedyFrames(intervals, heuristicSelect.value));
    });
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        presetSelect.value = 'classic';
        heuristicSelect.value = 'finish';
        applyPreset('classic');
      });
    }

    applyPreset('classic');
  }

  if (typeof Lab.mount === 'function') {
    Lab.mount('greedy-algorithms-lab', mountGreedyLab);
  } else {
    mountGreedyLabWhenReady();
  }

  function mountGreedyLabWhenReady() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        const host = document.getElementById('greedy-algorithms-lab');
        if (host) mountGreedyLab(host);
      }, {once: true});
    } else {
      const host = document.getElementById('greedy-algorithms-lab');
      if (host) mountGreedyLab(host);
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
