/*!
 * Diagram: dsa/arrays-and-hashing/window-pair-grid
 * Pair sums on a sorted array as an upper-triangular grid. Each comparison
 * eliminates a whole row (sum too small) or column (sum too large); the
 * current cell and the surviving rectangle are drawn.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/window-pair-grid', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-window'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/window-figures'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const W = Lab.dsa.window;
      const el = Lab.el;
      const svg = Lab.svg;
      let values = [1, 3, 4, 6, 8, 10], target = 10;
      let frames = W.pairGridTrace(values, target);
      const chart = svg('svg', {class: 'window-fig-pair-svg', viewBox: '0 0 300 290', role: 'img',
        'aria-label': 'Pair-sum grid with eliminated rows and columns'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const sumOut = Lab.readout({label: 'a[l] + a[r]', value: '', tone: 'candidate'});
      const compOut = Lab.readout({label: 'Comparisons', value: '', tone: 'active'});
      const resultOut = Lab.readout({label: 'Pair', value: '', tone: 'success'});
      let stepper = null;

      const arrayInput = el('input', {type: 'text', value: values.join(', '), size: '22',
        'aria-label': 'Sorted array, at most 10 integers', on: {change: function () { rebuild(); }}});
      const targetInput = el('input', {type: 'number', value: String(target), min: '-40', max: '40', step: 1,
        'aria-label': 'Pair-sum target', on: {input: function () { rebuild(); }}});

      function draw(frame) {
        const n = values.length;
        const cell = n > 7 ? 30 : 34;
        const left = 38, top = 28;
        chart.setAttribute('viewBox', '0 0 ' + Math.max(260, left + n * cell + 12) + ' ' + Math.max(250, top + n * cell + 24));
        Lab.clear(chart);
        const rowSet = new Set(frame.rowsEliminated || []);
        const colSet = new Set(frame.colsEliminated || []);
        const result = frame.result || [];
        for (let j = 0; j < n; j += 1) {
          const gone = colSet.has(j);
          chart.append(svg('text', {x: left + j * cell + cell / 2, y: top - 9, 'text-anchor': 'middle',
            class: 'window-fig-axis' + (gone ? ' is-gone' : ''), text: String(values[j])}));
        }
        for (let i = 0; i < n; i += 1) {
          const gone = rowSet.has(i);
          chart.append(svg('text', {x: left - 9, y: top + i * cell + cell / 2 + 4, 'text-anchor': 'end',
            class: 'window-fig-axis' + (gone ? ' is-gone' : ''), text: String(values[i])}));
          for (let j = 0; j < n; j += 1) {
            let cls = 'window-fig-cell';
            let label = '';
            if (i >= j) cls += ' is-excluded';
            else {
              label = String(values[i] + values[j]);
              if (rowSet.has(i) || colSet.has(j)) { cls += ' is-eliminated'; label = '\u2715'; }
              else if (i === frame.l && j === frame.r) cls += ' is-current';
              if (result.length === 2 && i === result[0] && j === result[1]) cls += ' is-result';
            }
            chart.append(svg('rect', {x: left + j * cell + 1, y: top + i * cell + 1,
              width: cell - 2, height: cell - 2, class: cls}));
            if (label) {
              chart.append(svg('text', {x: left + j * cell + cell / 2, y: top + i * cell + cell / 2 + 4,
                'text-anchor': 'middle', class: 'window-fig-cell-text' + (label === '\u2715' ? ' is-cross' : ''), text: label}));
            }
          }
        }
        // Surviving rectangle.
        const l = Math.max(0, Math.min(frame.l, n - 1)), r = Math.max(0, Math.min(frame.r, n - 1));
        chart.append(svg('rect', {x: left + (l + 1) * cell - 1, y: top + l * cell - 1,
          width: Math.max(0, r - l) * cell + 2, height: Math.max(0, r - l) * cell + 2,
          class: 'window-fig-survivor'}));
        sumOut.set(frame.sum === null ? '\u2014' : String(frame.sum));
        compOut.set(String(frame.comparisons));
        resultOut.set(frame.result ? '[' + frame.result.join(', ') + ']' : 'none');
        status.textContent = frame.message;
      }

      function rebuild() {
        const parsed = A.parseIntList(arrayInput.value, {min: -30, max: 30, maxLen: 10});
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        const arr = parsed.values;
        for (let i = 1; i < arr.length; i += 1) {
          if (arr[i] < arr[i - 1]) { status.textContent = 'Pair sum requires a non-decreasing array; a[' + i + '] < a[' + (i - 1) + '].'; return; }
        }
        const t = Number(targetInput.value);
        if (!Number.isInteger(t) || Math.abs(t) > 80) { status.textContent = 'Target must be an integer in [-80, 80].'; return; }
        values = arr; target = t;
        frames = W.pairGridTrace(values, target);
        stepper.setFrames(frames);
        draw(frames[0]);
      }

      function preset(arr, t) {
        values = arr.slice(); target = t;
        arrayInput.value = arr.join(', '); targetInput.value = String(t);
        frames = W.pairGridTrace(values, target);
        stepper.setFrames(frames);
        draw(frames[0]);
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls window-fig-controls'},
          el('label', {class: 'ui-check'}, 'Array ', arrayInput),
          el('label', {class: 'ui-check'}, 'target ', targetInput),
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Pair-grid presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: 'Target 10', on: {click: function () { preset([1, 3, 4, 6, 8, 10], 10); }}}),
            el('button', {type: 'button', text: 'No pair', on: {click: function () { preset([1, 2, 3, 9], 20); }}}),
            el('button', {type: 'button', text: 'Duplicates', on: {click: function () { preset([1, 1, 2, 2, 4], 3); }}})
          )),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Pair grid: a[i] + a[j]'}), chart),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Current comparison'}),
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, sumOut.root, compOut.root, resultOut.root),
            el('p', {class: 'dsa-arr-note', text: 'A cell is a pair (i, j) with i < j. Eliminated rows and columns are crossed out; the rectangle keeps every pair that can still be a solution.'}),
            stepHost)),
        status,
        Lab.legend([
          {role: 'candidate', label: 'current cell (l, r)', glyph: '\u25c6'},
          {role: 'success', label: 'returned pair', glyph: '\u2713'},
          {role: 'inactive', label: 'eliminated row or column / i >= j', glyph: '\u2715'},
          {role: 'extra', label: 'surviving rectangle', glyph: '\u25ad'}
        ])
      );
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 650,
        labels: {prev: 'Previous comparison', next: 'Next comparison', reset: 'Start'},
        render: draw, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
