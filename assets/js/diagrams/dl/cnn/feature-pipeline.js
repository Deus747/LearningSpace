/*!
 * Diagram: dl/cnn/feature-pipeline
 * Four filters -> ReLU -> max-pool on the shared drawing, with a shift-equivariance measurement.
 *
 * Requires: ui, motion, cnn. Shared store "cnn-image" holds the 10x10 drawing used by several CNN figures.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dl/cnn/feature-pipeline', {
    requires: ['ui', 'motion', 'cnn'],
    mount: function (host, ctx) {
      const C = Lab.CNN;
      const M = Lab.motion;
      const el = Lab.el;
      const {seg, buildGrid, roving, setSigned, setInk, chip, op, column, raf, clone, flat, maxAbs, fmt} = Lab.ui;
      const shared = ctx.store('cnn-image', clone(C.IMAGES.seven.matrix));

      const keys = ['vertical', 'horizontal', 'diagonalUp', 'diagonalDown'];
      let shift = {dr: 0, dc: 0};
      let reluOn = true;
      let poolSize = 2;
      let selected = {row: 0, r: 0, c: 0};
      let selectedChosen = false;
      let results = [];
      const previous = new Map();

      const imageGrid = buildGrid(10, 10, {className: 'cnn-thumb-grid', role: 'img', label: 'The drawing, shifted by the nudge buttons'});
      const detail = el('p', {class: 'ui-formula', role: 'status', 'aria-live': 'polite'});
      const eqChip = chip('Conv maps moved with the image:', '–');
      const relChip = chip('Relative change — conv maps:', '–');
      const relPoolChip = chip('pooled maps:', '–');
      const shiftLabel = chip('Shift:', '(0, 0)');

      const rowsView = keys.map(function (key, row) {
        const kernelGrid = buildGrid(3, 3, {className: 'cnn-kernel-mini', role: 'img', label: C.KERNELS[key].name + ' filter weights'});
        const convGrid = buildGrid(8, 8, {className: 'cnn-heat', role: 'img', label: C.KERNELS[key].name + ' convolution output'});
        const reluGrid = buildGrid(8, 8, {className: 'cnn-heat', role: 'img', label: C.KERNELS[key].name + ' after ReLU'});
        const poolHost = el('div', {class: 'cnn-pool-host'});
        const view = {key: key, row: row, kernelGrid: kernelGrid, convGrid: convGrid, reluGrid: reluGrid, poolHost: poolHost, poolGrid: null};
        buildPool(view);
        const kmax = maxAbs(flat(C.KERNELS[key].matrix));
        C.KERNELS[key].matrix.forEach(function (r, i) { r.forEach(function (v, j) { setSigned(kernelGrid.cells[i][j], v, kmax, fmt(v)); }); });
        view.root = el('div', {class: 'cnn-pipe-row'},
          el('div', {class: 'cnn-stagecell cnn-stage-filter'}, el('span', {class: 'cnn-rowname', text: C.KERNELS[key].name}), kernelGrid.root),
          el('div', {class: 'cnn-stagecell'}, convGrid.root), op('→'),
          el('div', {class: 'cnn-stagecell'}, reluGrid.root), op('→'),
          el('div', {class: 'cnn-stagecell'}, poolHost));
        return view;
      });

      function buildPool(view) {
        const n = C.outputSize(8, poolSize, poolSize, 0);
        const grid = buildGrid(n, n, {
          className: 'cnn-pool', role: 'grid', label: C.KERNELS[view.key].name + ' pooled map. Activate a cell to see which value won.',
          tag: function () { return 'button'; }
        });
        roving(grid.root, grid.cells);
        grid.root.addEventListener('click', function (event) {
          const node = event.target.closest('button.ui-cell');
          if (!node) return;
          selected = {row: view.row, r: Number(node.dataset.r), c: Number(node.dataset.c)};
          selectedChosen = true;
          paintSelection(true);
        });
        view.poolHost.replaceChildren(grid.root);
        view.poolGrid = grid;
      }

      function compute() {
        const base = shared.get();
        const moved = C.shift(base, shift.dr, shift.dc);
        return keys.map(function (key) {
          const kernel = C.KERNELS[key].matrix;
          const conv = C.conv2d(moved, kernel);
          const act = reluOn ? C.relu(conv) : conv;
          const baseConv = C.conv2d(base, kernel);
          const baseAct = reluOn ? C.relu(baseConv) : baseConv;
          return {conv: conv, act: act, pooled: C.maxPool(act, poolSize), baseConv: baseConv, baseAct: baseAct, basePooled: C.maxPool(baseAct, poolSize)};
        });
      }

      function paintMap(grid, values, max, showText, id) {
        const changed = [];
        const old = previous.get(id);
        values.forEach(function (rowValues, r) {
          rowValues.forEach(function (v, c) {
            const node = grid.cells[r][c];
            setSigned(node, v, max, showText ? fmt(v) : '');
            node.title = fmt(v);
            if (old && old[r] && Math.abs(old[r][c] - v) > 1e-9) changed.push(node);
          });
        });
        previous.set(id, clone(values));
        return changed;
      }

      function paintSelection(animated) {
        rowsView.forEach(function (view) {
          flat(view.reluGrid.cells).forEach(function (node) { node.classList.remove('is-window', 'is-pick'); });
          flat(view.poolGrid.cells).forEach(function (node) { node.classList.remove('is-current'); });
        });
        const view = rowsView[selected.row];
        const result = results[selected.row];
        const pooledCell = view.poolGrid.cells[selected.r] && view.poolGrid.cells[selected.r][selected.c];
        if (!pooledCell) return;
        pooledCell.classList.add('is-current');
        const [pr, pc] = result.pooled.picks[selected.r][selected.c];
        const lo = {r: selected.r * poolSize, c: selected.c * poolSize};
        const winCells = [];
        for (let i = 0; i < poolSize; i += 1) {
          for (let j = 0; j < poolSize; j += 1) {
            const node = view.reluGrid.cells[lo.r + i][lo.c + j];
            node.classList.add('is-window');
            winCells.push(node);
          }
        }
        const pick = view.reluGrid.cells[pr][pc];
        pick.classList.add('is-pick');
        const values = [];
        for (let i = 0; i < poolSize; i += 1) for (let j = 0; j < poolSize; j += 1) values.push(fmt(result.act[lo.r + i][lo.c + j]));
        detail.textContent = C.KERNELS[view.key].name + ', pooled cell (' + (selected.r + 1) + ', ' + (selected.c + 1) + '): the ' + poolSize + '×' + poolSize +
          ' window (dotted) holds ' + values.join(', ') + '. The winner is ' + fmt(result.pooled.values[selected.r][selected.c]) + ' at map cell (' + (pr + 1) + ', ' + (pc + 1) + ') ✓.';
        if (animated) { M.pulse(winCells, {scale: 1.12}); M.pulse(pick, {scale: 1.4}); }
      }

      function relMean(pick) {
        const values = results.map(function (r) { return pick(r); }).filter(function (v) { return v !== null; });
        return values.length ? values.reduce(function (s, v) { return s + v; }, 0) / values.length : null;
      }

      function paint() {
        results = compute();
        const moved = C.shift(shared.get(), shift.dr, shift.dc);
        moved.forEach(function (rowValues, i) { rowValues.forEach(function (v, j) { setInk(imageGrid.cells[i][j], v); }); });
        const changed = [];
        results.forEach(function (result, i) {
          const view = rowsView[i];
          const max = maxAbs(flat(result.baseConv));
          changed.push.apply(changed, paintMap(view.convGrid, result.conv, max, false, 'c' + i));
          changed.push.apply(changed, paintMap(view.reluGrid, result.act, max, false, 'r' + i));
          const poolChanged = paintMap(view.poolGrid, result.pooled.values, max, true, 'p' + i + ':' + poolSize);
          changed.push.apply(changed, poolChanged);
          view.convGrid.root.setAttribute('aria-label', C.KERNELS[view.key].name + ' convolution output, strongest response ' + fmt(Math.max.apply(null, flat(result.conv))));
        });
        if (!selectedChosen) {
          const first = results[0].pooled.values;
          let best = {r: 0, c: 0};
          first.forEach(function (rowValues, r) { rowValues.forEach(function (v, c) { if (v > first[best.r][best.c]) best = {r: r, c: c}; }); });
          selected = {row: 0, r: best.r, c: best.c};
        }
        selected.r = Math.min(selected.r, results[0].pooled.values.length - 1);
        selected.c = Math.min(selected.c, results[0].pooled.values[0].length - 1);
        paintSelection(false);

        const moving = shift.dr !== 0 || shift.dc !== 0;
        shiftLabel.set('(' + shift.dr + ', ' + shift.dc + ') px');
        if (moving) {
          let matching = 0;
          let total = 0;
          results.forEach(function (r) {
            const m = C.movedCells(r.baseConv, r.conv, shift.dr, shift.dc);
            matching += m.matching;
            total += m.total;
          });
          eqChip.set(matching + ' / ' + total + ' cells');
          const convRel = relMean(function (r) { return C.relativeChange(r.baseAct, r.act); });
          const poolRel = relMean(function (r) { return C.relativeChange(r.basePooled.values, r.pooled.values); });
          relChip.set(convRel === null ? '–' : convRel.toFixed(2));
          relPoolChip.set(poolRel === null ? '–' : poolRel.toFixed(2));
        } else {
          eqChip.set('–'); relChip.set('–'); relPoolChip.set('–');
        }
        if (changed.length && changed.length < 120) M.pulse(changed, {scale: 1.3, duration: 320});
      }

      const schedule = raf(paint);
      shared.subscribe(schedule);

      function nudge(dr, dc) {
        shift = {dr: Math.max(-3, Math.min(3, shift.dr + dr)), dc: Math.max(-3, Math.min(3, shift.dc + dc))};
        paint();
      }
      const shiftControls = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Shift the drawing'},
        el('span', {class: 'ui-seg-label', text: 'Shift drawing'}),
        [['←', 0, -1, 'left'], ['→', 0, 1, 'right'], ['↑', -1, 0, 'up'], ['↓', 1, 0, 'down']].map(function (d) {
          return el('button', {type: 'button', text: d[0], 'aria-label': 'Shift drawing ' + d[3] + ' by one pixel', on: {click: function () { nudge(d[1], d[2]); }}});
        }),
        el('button', {type: 'button', text: 'Reset', on: {click: function () { shift = {dr: 0, dc: 0}; paint(); }}}));
      const poolSeg = seg({label: 'Pool window', value: 2, items: [2, 3, 4].map(function (n) { return {value: n, label: n + '×' + n}; }), onChange: function (n) {
        poolSize = n;
        previous.clear();
        rowsView.forEach(buildPool);
        selected = {row: selected.row, r: 0, c: 0};
        selectedChosen = false;
        paint();
        if (8 % n !== 0) detail.textContent += ' Note: 8 is not divisible by ' + n + ', so the last ' + (8 % n) + ' row(s) and column(s) of the map take no part in pooling.';
      }});
      const reluBox = el('input', {type: 'checkbox', id: 'cnn-relu', checked: true, on: {change: function () { reluOn = reluBox.checked; paint(); }}});

      const head = el('div', {class: 'cnn-pipe-head', 'aria-hidden': 'true'},
        el('span', {text: 'Filter'}), el('span', {text: 'Convolve'}), el('span', {}), el('span', {text: 'ReLU: keep positives'}), el('span', {}), el('span', {text: 'Max-pool: keep the winner'}));
      const board = el('div', {class: 'cnn-pipe'},
        el('div', {class: 'cnn-pipe-image'}, el('span', {class: 'cnn-rowname', text: 'Your drawing'}), imageGrid.root),
        el('div', {class: 'cnn-pipe-rows'}, head, rowsView.map(function (v) { return v.root; })));

      host.append(
        el('div', {class: 'ui-scroll'}, board),
        detail,
        el('div', {class: 'ui-controls'}, shiftControls, poolSeg.root, el('label', {class: 'ui-check', for: 'cnn-relu'}, reluBox, ' ReLU')),
        el('div', {class: 'ui-chips'}, shiftLabel.root, eqChip.root, relChip.root, relPoolChip.root),
        Lab.legend([
          {role: 'active', label: 'positive response (+)', glyph: '+'},
          {role: 'error', label: 'negative response (−, hatched)', glyph: '−'},
          {role: 'candidate', label: 'pool window (dotted)', glyph: '⠿'},
          {role: 'success', label: 'winner that was kept', glyph: '✓'}
        ]));

      paint();
      const stageGroups = [[board.querySelector('.cnn-pipe-image')]].concat(
        [0, 1, 2, 3].map(function (col) {
          return rowsView.map(function (v) { return v.root.querySelectorAll('.cnn-stagecell')[col]; });
        }));
      stageGroups.forEach(function (group) { M.hide(group); });
      M.whenVisible(host, function () { M.sequence(stageGroups, {each: 50, gap: 110, duration: 380}); });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
