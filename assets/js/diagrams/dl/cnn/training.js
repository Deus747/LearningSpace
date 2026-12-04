/*!
 * Diagram: dl/cnn/training
 * A real two-filter CNN trained by full-batch gradient descent on synthetic line images.
 *
 * Requires: ui, motion, cnn, plots. Shared store "cnn-image" holds the 10x10 drawing used by several CNN figures.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dl/cnn/training', {
    requires: ['ui', 'motion', 'cnn', 'plots'],
    mount: function (host, ctx) {
      const C = Lab.CNN;
      const M = Lab.motion;
      const el = Lab.el;
      const {seg, buildGrid, setSigned, setInk, chip, clone, flat, maxAbs, fixed} = Lab.ui;

      const EPOCHS = 40;
      const SEED_DATA = 11;
      const data = C.stripeDataset(40, 8, SEED_DATA);
      const samples = [
        {name: 'horizontal-line image', label: 0, image: data.images[0]},
        {name: 'vertical-line image', label: 1, image: data.images[1]}
      ];
      let seed = 1;
      let frames = [];
      let zMax = 1;
      let displayed = null;
      let kernelTween = null;
      let stepper = null;

      const filterViews = [0, 1].map(function (f) {
        const grid = buildGrid(3, 3, {className: 'cnn-kernel-mini cnn-kernel-big', role: 'img', label: 'Filter ' + 'AB'[f] + ' weights'});
        const caption = el('p', {class: 'ui-caption'});
        return {grid: grid, caption: caption, root: el('div', {class: 'cnn-filter-card'}, el('h4', {class: 'ui-col-title', text: 'Filter ' + 'AB'[f]}), grid.root, caption)};
      });
      const sampleViews = samples.map(function (sample) {
        const grid = buildGrid(8, 8, {className: 'cnn-thumb-grid cnn-sample', role: 'img', label: sample.name});
        sample.image.forEach(function (row, r) { row.forEach(function (v, c) { setInk(grid.cells[r][c], v); }); });
        const bars = [0, 1].map(function (f) {
          const fill = el('div', {class: 'ui-bar-fill ' + (f === 0 ? 'role-active' : 'role-extra')});
          const value = el('span', {class: 'ui-bar-value'});
          return {fill: fill, value: value, root: el('div', {class: 'ui-bar-row ui-bar-small'}, el('span', {class: 'ui-bar-label', text: 'Filter ' + 'AB'[f] + ' response'}), el('div', {class: 'ui-bar'}, fill), value)};
        });
        const verdict = el('p', {class: 'cnn-verdict'});
        return {grid: grid, bars: bars, verdict: verdict, root: el('div', {class: 'cnn-sample-card'}, el('h4', {class: 'ui-col-title', text: sample.name}), grid.root, bars.map(function (b) { return b.root; }), verdict)};
      });

      const epochChip = chip('Epoch', '0');
      const lossChip = chip('Loss', '');
      const accChip = chip('Training accuracy', '');
      const plotHost = el('div', {class: 'cnn-plot'});
      const plot = typeof Lab.LinePlot === 'function' ? new Lab.LinePlot(plotHost, {height: 230}) : null;
      const stepHost = el('div', {class: 'cnn-steps'});
      const seedSeg = seg({label: 'Random start (seed)', value: 1, items: [1, 2, 3, 4].map(function (s) { return {value: s, label: String(s)}; }), onChange: function (s) { seed = s; build(); }});

      function paintModel(shown, frame) {
        const max = maxAbs(flat(flat(shown.k)), 0.5);
        shown.k.forEach(function (kernel, f) {
          kernel.forEach(function (row, i) { row.forEach(function (v, j) { setSigned(filterViews[f].grid.cells[i][j], v, max, fixed(v, 1)); }); });
          const vote = shown.v[f];
          filterViews[f].caption.textContent = 'Output weight ' + (vote >= 0 ? '+' : '−') + Math.abs(vote).toFixed(2) + ': a strong response votes “' + (vote >= 0 ? 'vertical' : 'horizontal') + '”.';
        });
        samples.forEach(function (sample, s) {
          const fwd = C.forwardTiny(frame.model, sample.image);
          sampleViews[s].bars.forEach(function (bar, f) {
            bar.fill.style.width = Math.min(100, fwd.z[f] / zMax * 100) + '%';
            bar.value.textContent = fwd.z[f].toFixed(2);
          });
          const verdict = fwd.p >= 0.5 ? 'vertical' : 'horizontal';
          sampleViews[s].verdict.textContent = 'P(vertical) = ' + fwd.p.toFixed(2) + ' → “' + verdict + '” ' + (verdict === (sample.label ? 'vertical' : 'horizontal') ? '✓' : '✗');
        });
      }

      function render(frame) {
        epochChip.set(frame.epoch + ' / ' + EPOCHS);
        lossChip.set(frame.loss.toFixed(3));
        accChip.set(Math.round(frame.accuracy * 100) + '%');
        const target = {k: frame.model.kernels.map(function (k) { return clone(k); }), v: frame.model.v.slice()};
        if (kernelTween) kernelTween.cancel();
        const from = displayed || target;
        kernelTween = M.tween({duration: 260, onUpdate: function (t) {
          displayed = {
            k: target.k.map(function (k, f) { return k.map(function (row, i) { return row.map(function (v, j) { return M.lerp(from.k[f][i][j], v, t); }); }); }),
            v: target.v.map(function (v, f) { return M.lerp(from.v[f], v, t); })
          };
          paintModel(displayed, frame);
        }});
        if (plot) {
          plot.update({
            series: [{name: 'training loss', role: 'active', markers: true, points: frames.filter(function (f) { return f.epoch <= frame.epoch; }).map(function (f) { return [f.epoch, f.loss]; })}],
            xLabel: 'epoch', yLabel: 'loss', xDomain: [0, EPOCHS], yDomain: [0, 0.8], legend: false
          });
        }
      }

      function build() {
        frames = C.trainFrames({seed: seed, epochs: EPOCHS, lr: 1.0, every: 2, dataSeed: SEED_DATA});
        zMax = 0.5;
        frames.forEach(function (frame) { samples.forEach(function (s) { C.forwardTiny(frame.model, s.image).z.forEach(function (z) { zMax = Math.max(zMax, z); }); }); });
        displayed = null;
        if (stepper) stepper.setFrames(frames);
      }

      host.append(
        el('div', {class: 'cnn-learn'},
          el('div', {class: 'cnn-learn-col'}, el('h4', {class: 'ui-col-title', text: 'The filters being learned'}), filterViews.map(function (v) { return v.root; })),
          el('div', {class: 'cnn-learn-col cnn-learn-mid'}, el('h4', {class: 'ui-col-title', text: 'Loss falls as the filters improve'}), plotHost,
            el('div', {class: 'ui-chips'}, epochChip.root, lossChip.root, accChip.root)),
          el('div', {class: 'cnn-learn-col'}, el('h4', {class: 'ui-col-title', text: 'How each filter responds'}), sampleViews.map(function (v) { return v.root; }))),
        el('div', {class: 'ui-controls'}, seedSeg.root),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'positive weight / filter A bar (+)', glyph: '+'},
          {role: 'error', label: 'negative weight (−, hatched)', glyph: '−'},
          {role: 'extra', label: 'filter B response bar', glyph: '▮'}
        ]));

      stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 600,
        labels: {prev: 'Previous epoch', next: 'Next epoch', reset: 'Back to the random start'},
        render: render,
        explain: function (frame) {
          return 'Epoch ' + frame.epoch + ': loss ' + frame.loss.toFixed(3) + ', training accuracy ' + Math.round(frame.accuracy * 100) + '%.';
        }
      });
      build();
      const revealables = [filterViews[0].root, filterViews[1].root, sampleViews[0].root, sampleViews[1].root];
      M.hide(revealables);
      M.whenVisible(host, function () { M.enter(revealables, {from: 'rise', each: 90, duration: 460}); });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
