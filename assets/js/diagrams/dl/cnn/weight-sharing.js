/*!
 * Diagram: dl/cnn/weight-sharing
 * Dense vs local vs shared connectivity on a 1-D signal, and a log-scale parameter count for real image sizes.
 *
 * Requires: ui, motion, cnn. Shared store "cnn-image" holds the 10x10 drawing used by several CNN figures.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dl/cnn/weight-sharing', {
    requires: ['ui', 'motion', 'cnn'],
    mount: function (host, ctx) {
      const C = Lab.CNN;
      const M = Lab.motion;
      const el = Lab.el;
      const svg = Lab.svg;
      const {seg} = Lab.ui;
      const {logFraction} = C;

      const N_IN = 8;
      const K = 3;
      const W = 640;
      const H = 230;
      const xIn = function (i) { return 50 + i * 80; };
      const xOut = function (o) { return 50 + (o + 1) * 80; };
      const Y_IN = 44;
      const Y_OUT = 186;
      const DASH = ['', '8 5', '2 5'];
      const ROLE = ['role-active', 'role-candidate', 'role-extra'];
      let mode = 'shared';
      let hot = null;
      let drawing = null;

      const edgeLayer = svg('g', {class: 'cnn-edges'});
      const nodeLayer = svg('g', {class: 'cnn-nodes'});
      const diagram = svg('svg', {class: 'cnn-diagram', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-labelledby': 'cnn-share-title cnn-share-desc'},
        svg('title', {id: 'cnn-share-title'}, 'Connections between 8 inputs and 6 outputs'),
        svg('desc', {id: 'cnn-share-desc'}, 'Switch between dense, local-only and local-shared connections to see how many distinct weights each needs.'),
        edgeLayer, nodeLayer);

      const nodes = [];
      for (let i = 0; i < N_IN; i += 1) {
        nodeLayer.append(svg('g', {class: 'cnn-node role-inactive'},
          svg('circle', {cx: xIn(i), cy: Y_IN, r: 14}),
          svg('text', {x: xIn(i), y: Y_IN + 4, 'text-anchor': 'middle'}, String(i + 1))));
      }
      for (let o = 0; o < N_IN - K + 1; o += 1) {
        const group = svg('g', {class: 'cnn-node cnn-node-out role-extra', tabindex: '0', role: 'button', 'aria-label': 'Output unit ' + (o + 1) + ': highlight its connections'},
          svg('circle', {cx: xOut(o), cy: Y_OUT, r: 14}),
          svg('text', {x: xOut(o), y: Y_OUT + 4, 'text-anchor': 'middle'}, String(o + 1)));
        group.addEventListener('pointerenter', function () { highlight(o); });
        group.addEventListener('focus', function () { highlight(o); });
        group.addEventListener('pointerleave', function () { highlight(null); });
        group.addEventListener('blur', function () { highlight(null); });
        nodeLayer.append(group);
        nodes.push(group);
      }
      nodeLayer.append(
        svg('text', {class: 'cnn-axis-label', x: 8, y: 20}, 'inputs (pixels)'),
        svg('text', {class: 'cnn-axis-label', x: 8, y: 222}, 'outputs (one filter position each)'));

      const summary = el('p', {class: 'ui-formula', role: 'status', 'aria-live': 'polite'});
      const modeSeg = seg({
        label: 'Connections', value: mode,
        items: [{value: 'dense', label: 'Dense: all to all'}, {value: 'local', label: 'Local only'}, {value: 'shared', label: 'Local + shared weights'}],
        onChange: function (v) { mode = v; drawEdges(true); }
      });

      function highlight(o) {
        hot = o;
        edgeLayer.querySelectorAll('line').forEach(function (line) {
          const on = o !== null && Number(line.dataset.to) === o;
          line.classList.toggle('is-hot', on);
          line.classList.toggle('is-dim', o !== null && !on);
        });
      }

      function drawEdges(animated) {
        if (drawing) drawing.cancel();
        edgeLayer.replaceChildren();
        const map = C.connectionMap(N_IN, K, mode);
        map.edges.forEach(function (edge) {
          const line = svg('line', {
            class: 'cnn-edge' + (mode === 'shared' ? ' is-weight ' + ROLE[edge.w] : ''),
            x1: xIn(edge.from), y1: Y_IN + 14, x2: xOut(edge.to), y2: Y_OUT - 14,
            dataset: {to: edge.to, w: edge.w}
          });
          if (mode === 'shared' && DASH[edge.w]) line.setAttribute('stroke-dasharray', DASH[edge.w]);
          edgeLayer.append(line);
        });
        const text = {
          dense: 'Every output looks at every input: ' + N_IN + ' × ' + map.nOut + ' = ' + map.params + ' weights.',
          local: 'Each output looks only at its ' + K + ' neighbours: ' + map.nOut + ' × ' + K + ' = ' + map.params + ' weights, all different.',
          shared: 'Every output reuses the same ' + K + ' weights (solid, dashed, dotted lines): ' + map.params + ' weights in total.'
        };
        summary.textContent = text[mode];
        highlight(hot);
        if (animated) drawing = M.draw(Array.from(edgeLayer.querySelectorAll('line')), {duration: 520, each: 12});
      }

      /* ----- parameter bars ----- */
      let side = 28;
      let filters = 8;
      let kernelSize = 3;
      let channels = 1;
      const MAX_EXP = 12;
      const bars = {};
      function barRow(key, label, roleName) {
        const fill = el('div', {class: 'ui-bar-fill ' + roleName});
        const value = el('strong', {class: 'ui-bar-value'});
        bars[key] = {fill: fill, value: value, shown: 0.01};
        return el('div', {class: 'ui-bar-row'}, el('span', {class: 'ui-bar-label', text: label}), el('div', {class: 'ui-bar'}, fill), value);
      }
      const note = el('p', {class: 'ui-formula', role: 'status', 'aria-live': 'polite'});
      const sideSlider = Lab.slider({id: 'cnn-side', label: 'Image side (pixels)', min: 8, max: 224, step: 4, value: side, ticks: [8, 28, 112, 224], format: function (v) { return v + '×' + v; }, onInput: function () { side = sideSlider.getValue(); updateBars(); }});
      const filterSlider = Lab.slider({id: 'cnn-filters', label: 'Filters (output channels)', min: 1, max: 64, step: 1, value: filters, ticks: [1, 8, 32, 64], format: function (v) { return String(v); }, onInput: function () { filters = filterSlider.getValue(); updateBars(); }});
      const kernelSeg = seg({label: 'Filter size', value: 3, items: [3, 5, 7].map(function (k) { return {value: k, label: k + '×' + k}; }), onChange: function (v) { kernelSize = v; updateBars(); }});
      const channelSeg = seg({label: 'Input channels', value: 1, items: [{value: 1, label: '1 (grey)'}, {value: 3, label: '3 (RGB)'}], onChange: function (v) { channels = v; updateBars(); }});
      const axis = el('div', {class: 'ui-bar-axis', 'aria-hidden': 'true'}, [0, 3, 6, 9, 12].map(function (e) {
        return el('span', {style: {left: (e / MAX_EXP * 100) + '%'}, text: e === 0 ? '1' : '10' + String(e).replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]; })});
      }));
      const barsBox = el('div', {class: 'cnn-bars'},
        barRow('dense', 'Dense layer, same output', 'role-candidate'),
        barRow('conv', 'Convolution layer', 'role-success'),
        axis, note);

      function setBar(key, value) {
        const target = logFraction(value, MAX_EXP);
        const bar = bars[key];
        const from = bar.shown;
        if (bar.tween) bar.tween.cancel();
        bar.tween = M.tween({from: from, to: target, duration: 360, onUpdate: function (f) { bar.shown = f; bar.fill.style.width = (f * 100) + '%'; }});
        bar.value.textContent = value.toLocaleString('en-US');
      }

      function updateBars() {
        const cmp = C.sameOutputComparison(side, channels, filters, kernelSize);
        setBar('dense', cmp.dense);
        setBar('conv', cmp.conv);
        note.textContent = 'To produce the same ' + side + '×' + side + '×' + filters + ' output from a ' + side + '×' + side + '×' + channels + ' image, a dense layer needs ' +
          cmp.dense.toLocaleString('en-US') + ' weights. Sliding ' + filters + ' shared ' + kernelSize + '×' + kernelSize + ' filters needs ' + cmp.conv.toLocaleString('en-US') +
          ': ' + Math.round(cmp.ratio).toLocaleString('en-US') + '× fewer (log scale).';
      }

      host.append(
        modeSeg.root,
        el('div', {class: 'ui-scroll'}, diagram),
        summary,
        Lab.legend([
          {role: 'active', label: 'weight w₁ (solid)', glyph: '━'},
          {role: 'candidate', label: 'weight w₂ (dashed)', glyph: '╌'},
          {role: 'extra', label: 'weight w₃ (dotted) · output units are purple', glyph: '┈'}
        ]),
        el('h4', {class: 'cnn-subhead', text: 'What that saves on a real image'}),
        el('div', {class: 'ui-controls'}, sideSlider.root, filterSlider.root, kernelSeg.root, channelSeg.root),
        barsBox);

      drawEdges(false);
      updateBars();
      const edgeEls = function () { return Array.from(edgeLayer.querySelectorAll('line')); };
      M.hide(edgeEls());
      M.whenVisible(host, function () {
        edgeEls().forEach(function (line) { line.style.removeProperty('opacity'); });
        drawEdges(true);
      });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
