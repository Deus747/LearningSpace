/*!
 * Diagram: dsa/paradigms/merge-sort-trace
 * The array during recursive merge sort: split ranges, then merged sorted ranges.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/merge-sort-trace', {
    requires: ['ui', 'array-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      const presets = {
        seven: {name: 'Seven elements', values: [5, 2, 9, 1, 5, 6, 3]},
        eight: {name: 'Eight elements', values: [8, 3, 7, 1, 6, 2, 5, 4]}
      };
      let presetKey = 'seven';
      let frames = [];
      let view = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Array preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });
      const host = el('div', {class: 'ui-scroll'});
      const readout = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'range boundary / active range start', glyph: '●'},
        {role: 'candidate', label: 'midpoint of the split', glyph: '◐'},
        {role: 'success', label: 'merged range', glyph: '✓'}
      ]);

      function render(frame) {
        const roles = {};
        if (frame.roles) Object.assign(roles, frame.roles);
        if (frame.lo !== undefined && frame.lo < frame.hi) roles[frame.lo] = roles[frame.lo] || 'active';
        view.update({
          values: frame.array,
          roles: roles,
          pointers: [
            {index: frame.lo, label: 'lo', role: 'active', side: 'top'},
            {index: Math.max(frame.lo, frame.hi - 1), label: 'hi−1', role: 'inactive', side: 'bottom'}
          ].filter(function (p) { return p.index >= 0 && p.index < frame.array.length; }),
          caption: frame.status
        });
        readout.textContent = 'Range [' + frame.lo + ', ' + frame.hi + '); comparisons ' + frame.comparisons + '.';
      }

      function rebuild() {
        frames = P.mergeSortTrace(presets[presetKey].values);
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-merge-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(el('label', {class: 'ui-check'}, 'Array', presetSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-merge-stepper'});
      stage.append(controls, host, readout, legend, stepperHost);
      view = new Lab.ArrayView(host, {showIndices: true, wrap: true, maxPerRow: 8});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (view) view.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
