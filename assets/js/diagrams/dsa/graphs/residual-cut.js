/*!
 * Diagram: dsa/graphs/residual-cut
 * The residual capacity matrix after each Edmonds–Karp augmentation, with the augmenting path highlighted.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/residual-cut', {
    requires: ['ui', 'array-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const preset = G.PRESETS.flow;
      let frames = [];
      let matrix = null;
      let stepper = null;

      const host = el('div', {class: 'ui-scroll'});
      const readout = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'cell on the augmenting path', glyph: '●'},
        {role: 'success', label: 'source side of the min cut', glyph: '✓'},
        {role: 'inactive', label: 'zero residual capacity', glyph: '○'}
      ]);

      function render(frame) {
        const roles = {};
        if (frame.path) {
          for (let i = 1; i < frame.path.length; i += 1) {
            const u = frame.path[i - 1];
            const v = frame.path[i];
            if (frame.residual[u][v] > 0) roles[u + ',' + v] = 'active';
          }
        }
        if (frame.cut) {
          for (let i = 0; i < preset.n; i += 1) {
            if (frame.cut[i]) roles[i + ',' + i] = 'success';
          }
        }
        matrix.update({
          cells: frame.residual,
          roles: roles,
          rowLabels: Array.from({length: preset.n}, function (_, i) { return 'from ' + i; }),
          colLabels: Array.from({length: preset.n}, function (_, i) { return 'to ' + i; }),
          caption: frame.status
        });
        readout.textContent = 'Flow ' + frame.flow + (frame.bottleneck === null ? '' : '; bottleneck ' + frame.bottleneck) + (frame.cut ? '; cut capacity 23' : '');
      }

      function rebuild() {
        frames = G.flowFrames(preset.n, preset.edges, preset.source, preset.sink, {positions: preset.positions, title: 'Residual capacities'});
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-residual-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      const stepperHost = el('div', {class: 'dsa-graphs-residual-stepper'});
      stage.append(host, readout, legend, stepperHost);
      matrix = new Lab.MatrixView(host, {cellWidth: 34, cellHeight: 28, gap: 4});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (matrix) matrix.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
