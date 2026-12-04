/*!
 * Diagram: dl/cnn/filter-explorer
 * Sliding-window cross-correlation: paintable image, editable filter, step-through window, arithmetic strip.
 *
 * Requires: ui, motion, cnn. Shared store "cnn-image" holds the 10x10 drawing used by several CNN figures.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dl/cnn/filter-explorer', {
    requires: ['ui', 'motion', 'cnn'],
    mount: function (host, ctx) {
      const C = Lab.CNN;
      const M = Lab.motion;
      const el = Lab.el;
      const {seg, buildGrid, roving, setSigned, setInk, op, column, clone, flat, maxAbs, fmt, tone, intensity} = Lab.ui;
      const {windowRect} = C;
      const shared = ctx.store('cnn-image', clone(C.IMAGES.seven.matrix));

      const N = 10;
      const K = 3;
      let kernel = clone(C.KERNELS.vertical.matrix);
      let stride = 1;
      let pad = 0;
      let progressive = false;
      let out = C.conv2d(shared.get(), kernel, {stride: stride, pad: pad});
      let currentIndex = 0;
      let animate = true;
      let stepper = null;
      let inputView = null;
      let outputView = null;
      let windowEl = null;
      let shownRect = null;
      let rectTween = null;
      let sumTween = null;
      let sumShown = 0;
      let painting = null;

      const inputWrap = el('div', {class: 'ui-gridwrap'});
      const outputWrap = el('div', {class: 'ui-gridwrap'});
      const formula = el('p', {class: 'ui-formula'});
      const kernelView = buildGrid(K, K, {className: 'cnn-kernel', label: 'Filter weights, 3 by 3. Edit any number.', tag: function () { return 'div'; }});
      const kernelInputs = kernelView.cells.map(function (row, i) {
        return row.map(function (cell, j) {
          const input = el('input', {
            type: 'number', min: '-9', max: '9', step: '1', value: String(kernel[i][j]),
            'aria-label': 'filter weight row ' + (i + 1) + ' column ' + (j + 1),
            on: {input: function () {
              const v = Number(input.value);
              if (input.value === '' || !Number.isFinite(v)) return;
              kernel[i][j] = Math.max(-9, Math.min(9, v));
              kernelPresets.set(null);
              recompute();
            }}
          });
          cell.append(input);
          return input;
        });
      });

      const calcWin = buildGrid(K, K, {className: 'cnn-mini', role: 'img', label: 'Pixels under the window'});
      const calcKer = buildGrid(K, K, {className: 'cnn-mini', role: 'img', label: 'Filter weights'});
      const calcProd = buildGrid(K, K, {className: 'cnn-mini', role: 'img', label: 'Pixel times weight'});
      const sumEl = el('output', {class: 'cnn-sum', 'aria-label': 'Sum of the products'});
      const calc = el('div', {class: 'cnn-calc'},
        column('Pixels under the window', '', calcWin.root), op('×'),
        column('Filter', '', calcKer.root), op('='),
        column('Products', '', calcProd.root), op('Σ'),
        column('Sum → one output cell', '', sumEl));

      const imagePresets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Image presets'},
        el('span', {class: 'ui-seg-label', text: 'Image'}),
        ['seven', 'plus', 'box', 'slash', 'blank'].map(function (key) {
          return el('button', {type: 'button', text: C.IMAGES[key].name, on: {click: function () { shared.set(clone(C.IMAGES[key].matrix), 'preset'); }}});
        }));
      const kernelPresets = seg({
        label: 'Filter', value: 'vertical',
        items: ['vertical', 'horizontal', 'diagonalUp', 'sharpen', 'box', 'identity'].map(function (key) {
          return {value: key, label: C.KERNELS[key].name};
        }),
        onChange: function (key) {
          kernel = clone(C.KERNELS[key].matrix);
          recompute();
          flashOutput();
        }
      });
      const strideSeg = seg({label: 'Stride', value: 1, items: [{value: 1, label: '1'}, {value: 2, label: '2'}], onChange: function (v) { stride = v; recompute(); flashOutput(); }});
      const padSeg = seg({label: 'Padding', value: 0, items: [{value: 0, label: 'none'}, {value: 1, label: '1 ring of 0s'}], onChange: function (v) { pad = v; recompute({rebuildInput: true}); flashOutput(); }});
      const progressiveBox = el('input', {type: 'checkbox', id: 'cnn-progressive', on: {change: function () { progressive = progressiveBox.checked; showCurrent(false); }}});

      /* ----- input image ----- */
      function buildInput() {
        const span = N + 2 * pad;
        const isPad = function (r, c) { return r < pad || c < pad || r >= N + pad || c >= N + pad; };
        const grid = buildGrid(span, span, {
          className: 'cnn-image', role: 'grid',
          label: 'Input image, 10 by 10 pixels. Activate a pixel to flip it between 0 and 1; drag to paint.',
          tag: function (r, c) { return isPad(r, c) ? 'span' : 'button'; }
        });
        const real = [];
        for (let i = 0; i < N; i += 1) {
          const row = [];
          for (let j = 0; j < N; j += 1) {
            const node = grid.cells[i + pad][j + pad];
            node.dataset.i = String(i);
            node.dataset.j = String(j);
            row.push(node);
          }
          real.push(row);
        }
        for (let r = 0; r < span; r += 1) {
          for (let c = 0; c < span; c += 1) {
            if (isPad(r, c)) { grid.cells[r][c].classList.add('is-pad'); grid.cells[r][c].textContent = '0'; }
          }
        }
        roving(grid.root, real);
        windowEl = el('div', {class: 'cnn-window', 'aria-hidden': 'true'}, el('span', {class: 'cnn-window-tag', text: 'window'}));
        shownRect = null;
        inputWrap.replaceChildren(grid.root, windowEl);
        inputView = {root: grid.root, real: real};
      }

      function paintInput() {
        const image = shared.get();
        const usedRow = C.coverage(N, K, stride, pad);
        inputView.real.forEach(function (row, i) {
          row.forEach(function (node, j) {
            const v = image[i][j];
            setInk(node, v, v ? '1' : '0');
            node.classList.toggle('is-unused', !(usedRow[i] && usedRow[j]));
            node.setAttribute('aria-pressed', String(v > 0));
            node.setAttribute('aria-label', 'row ' + (i + 1) + ', column ' + (j + 1) + ', value ' + v + (usedRow[i] && usedRow[j] ? '' : ', never read by any window'));
          });
        });
      }

      function setPixel(i, j, value) {
        const image = shared.get();
        if (image[i][j] === value) return;
        const next = clone(image);
        next[i][j] = value;
        shared.set(next, 'paint');
      }

      inputWrap.addEventListener('pointerdown', function (event) {
        const node = event.target.closest('button.ui-cell');
        if (!node) return;
        event.preventDefault();
        const i = Number(node.dataset.i);
        const j = Number(node.dataset.j);
        painting = shared.get()[i][j] ? 0 : 1;
        setPixel(i, j, painting);
        inputWrap.setPointerCapture(event.pointerId);
      });
      inputWrap.addEventListener('pointermove', function (event) {
        if (painting === null) return;
        const under = document.elementFromPoint(event.clientX, event.clientY);
        const node = under && under.closest ? under.closest('button.ui-cell') : null;
        if (node && inputWrap.contains(node)) setPixel(Number(node.dataset.i), Number(node.dataset.j), painting);
      });
      ['pointerup', 'pointercancel'].forEach(function (type) {
        inputWrap.addEventListener(type, function () { painting = null; });
      });
      inputWrap.addEventListener('click', function (event) {
        const node = event.target.closest('button.ui-cell');
        if (!node || event.detail !== 0) return; // pointer clicks were handled on pointerdown
        const i = Number(node.dataset.i);
        const j = Number(node.dataset.j);
        setPixel(i, j, shared.get()[i][j] ? 0 : 1);
        const refreshed = inputView.real[i][j];
        if (refreshed) refreshed.focus();
      });

      /* ----- kernel ----- */
      function paintKernel() {
        const max = maxAbs(flat(kernel));
        kernel.forEach(function (row, i) {
          row.forEach(function (v, j) {
            const cell = kernelView.cells[i][j];
            cell.classList.remove('is-pos', 'is-neg', 'is-zero');
            cell.classList.add('is-' + tone(v));
            cell.style.setProperty('--a', intensity(v, max).toFixed(3));
            if (document.activeElement !== kernelInputs[i][j]) kernelInputs[i][j].value = String(v);
          });
        });
      }

      /* ----- output map ----- */
      function frames() {
        const list = [];
        for (let r = 0; r < out.length; r += 1) for (let c = 0; c < out[0].length; c += 1) list.push({r: r, c: c});
        return list;
      }

      function buildOutput() {
        const oh = out.length;
        const ow = out[0].length;
        const grid = buildGrid(oh, ow, {
          className: 'cnn-map', role: 'grid',
          label: 'Feature map, ' + oh + ' by ' + ow + '. Activate a cell to move the window there.',
          tag: function () { return 'button'; }
        });
        roving(grid.root, grid.cells);
        grid.root.addEventListener('click', function (event) {
          const node = event.target.closest('button.ui-cell');
          if (node && stepper) stepper.goTo(Number(node.dataset.r) * ow + Number(node.dataset.c));
        });
        outputWrap.replaceChildren(grid.root);
        outputView = grid;
      }

      function paintOutput() {
        const ow = out[0].length;
        const max = maxAbs(flat(out));
        outputView.cells.forEach(function (row, r) {
          row.forEach(function (node, c) {
            const visible = !progressive || r * ow + c <= currentIndex;
            if (visible) {
              setSigned(node, out[r][c], max);
              node.setAttribute('aria-label', 'output row ' + (r + 1) + ', column ' + (c + 1) + ': ' + fmt(out[r][c]));
            } else {
              node.classList.remove('is-pos', 'is-neg', 'is-zero');
              node.classList.add('is-pending');
              node.style.setProperty('--a', '0');
              node.textContent = '–';
              node.setAttribute('aria-label', 'output row ' + (r + 1) + ', column ' + (c + 1) + ': not computed yet');
            }
          });
        });
      }

      function flashOutput() {
        if (!outputView) return;
        const cells = flat(outputView.cells);
        M.hide(cells);
        M.enter(cells, {from: 'scale', each: 6, duration: 280});
      }

      /* ----- window and arithmetic ----- */
      function applyRect(rect) {
        shownRect = rect;
        windowEl.style.left = rect.left + '%';
        windowEl.style.top = rect.top + '%';
        windowEl.style.width = rect.size + '%';
        windowEl.style.height = rect.size + '%';
      }

      function moveWindow(target, animated) {
        if (rectTween) rectTween.cancel();
        const from = shownRect;
        if (!animated || !from) { applyRect(target); return; }
        rectTween = M.tween({duration: 240, onUpdate: function (t) {
          applyRect({left: M.lerp(from.left, target.left, t), top: M.lerp(from.top, target.top, t), size: M.lerp(from.size, target.size, t)});
        }});
      }

      function paintCalc(detail) {
        const kmax = maxAbs(flat(kernel));
        for (let i = 0; i < K; i += 1) {
          for (let j = 0; j < K; j += 1) {
            setInk(calcWin.cells[i][j], detail.window[i][j], String(detail.window[i][j]));
            setSigned(calcKer.cells[i][j], kernel[i][j], kmax);
            setSigned(calcProd.cells[i][j], detail.products[i][j], kmax);
          }
        }
        if (sumTween) sumTween.cancel();
        const from = sumShown;
        sumTween = M.tween({from: from, to: detail.sum, duration: 260, onUpdate: function (v) {
          sumShown = v;
          sumEl.textContent = fmt(Math.round(v * 100) / 100);
        }});
        sumEl.className = 'cnn-sum is-' + tone(detail.sum);
      }

      function showFrame(frame, index, animated) {
        currentIndex = index;
        const image = shared.get();
        const detail = C.convDetail(image, kernel, frame.r, frame.c, {stride: stride, pad: pad});
        moveWindow(windowRect(detail.top, detail.left, K, N, pad), animated);
        paintCalc(detail);
        outputView.cells.forEach(function (row, r) {
          row.forEach(function (node, c) {
            const here = r === frame.r && c === frame.c;
            node.classList.toggle('is-current', here);
            if (here) node.setAttribute('aria-current', 'true'); else node.removeAttribute('aria-current');
          });
        });
        paintOutput();
        if (animated) M.pulse(outputView.cells[frame.r][frame.c]);
      }

      function showCurrent(animated) {
        const list = frames();
        showFrame(list[Math.min(currentIndex, list.length - 1)], Math.min(currentIndex, list.length - 1), animated);
      }

      function updateFormula() {
        const oh = out.length;
        const span = N + 2 * pad - K;
        let text = 'Output side = ⌊(N + 2P − K) / S⌋ + 1 = ⌊(' + N + ' + ' + (2 * pad) + ' − ' + K + ') / ' + stride + '⌋ + 1 = ' + oh + '.';
        const used = C.coverage(N, K, stride, pad);
        const unused = used.filter(function (u) { return !u; }).length;
        if (unused > 0) text += ' ∅ The last row and column of pixels are never read: ' + span + ' is not divisible by ' + stride + ', so the floor drops them.';
        else if (span % stride !== 0) text += ' The last padded row and column are never read; they hold only padding, so no pixel is lost.';
        formula.textContent = text;
      }

      function recompute(options) {
        const o = options || {};
        const before = out;
        out = C.conv2d(shared.get(), kernel, {stride: stride, pad: pad});
        const resized = out.length !== before.length || out[0].length !== before[0].length;
        if (o.rebuildInput) buildInput();
        if (resized) buildOutput();
        paintInput();
        paintKernel();
        updateFormula();
        if (!stepper) return;
        animate = false;
        if (resized) {
          const keep = Math.min(currentIndex, out.length * out[0].length - 1);
          stepper.setFrames(frames());
          stepper.goTo(keep);
        } else {
          stepper.goTo(currentIndex);
        }
        animate = true;
      }

      shared.subscribe(function (image, source) {
        recompute();
        if (source === 'preset') flashOutput();
      });

      /* ----- assemble ----- */
      buildInput();
      buildOutput();
      paintInput();
      paintKernel();
      updateFormula();

      const stage = el('div', {class: 'cnn-stage'},
        column('Image', 'click or drag to paint', inputWrap), op('∗'),
        column('Filter', 'edit the numbers', kernelView.root), op('='),
        column('Feature map', 'click a cell', outputWrap));
      const stepHost = el('div', {class: 'cnn-steps'});
      const progressiveLabel = el('label', {class: 'ui-check', for: 'cnn-progressive'}, progressiveBox, ' Build the map only as the window reaches each cell');

      host.append(
        stage, calc, formula,
        el('div', {class: 'ui-controls'}, imagePresets, kernelPresets.root, strideSeg.root, padSeg.root, progressiveLabel),
        stepHost,
        Lab.legend([
          {role: 'candidate', label: 'current window and output cell', glyph: '▢'},
          {role: 'active', label: 'positive response (+)', glyph: '+'},
          {role: 'error', label: 'negative response (−, hatched)', glyph: '−'},
          {role: 'inactive', label: 'pixel no window ever reads', glyph: '∅'}
        ]));

      stepper = Lab.Stepper(stepHost, {
        frames: frames(),
        autoplayMs: 380,
        labels: {prev: 'Previous cell', next: 'Next cell', reset: 'Back to first cell'},
        render: function (frame, index) { showFrame(frame, index, animate); },
        explain: function (frame) {
          const d = C.convDetail(shared.get(), kernel, frame.r, frame.c, {stride: stride, pad: pad});
          return 'Output cell (' + (frame.r + 1) + ', ' + (frame.c + 1) + '): window top-left at pixel (' + (d.top + 1) + ', ' + (d.left + 1) + '). Sum of the nine products = ' + fmt(d.sum) + '.';
        }
      });

      // Start on the most informative cell: the one with the strongest response.
      let best = 0;
      frames().forEach(function (f, i) { if (Math.abs(out[f.r][f.c]) > Math.abs(out[frames()[best].r][frames()[best].c])) best = i; });
      animate = false;
      stepper.goTo(best);
      animate = true;

      const revealTargets = flat(outputView.cells);
      M.hide(revealTargets);
      M.whenVisible(host, function () { M.enter(revealTargets, {from: 'scale', each: 10, duration: 300}); });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
