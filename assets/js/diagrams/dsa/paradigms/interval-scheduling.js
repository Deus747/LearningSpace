/*!
 * Diagram: dsa/paradigms/interval-scheduling
 * Earliest-finish-time greedy on a timeline; each frame accepts or rejects one interval.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/interval-scheduling', {
    requires: ['ui', 'dsa-paradigms'],
    styles: ['dsa/paradigms/intervals'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      const presets = {
        clrs: {
          name: 'Eleven intervals',
          intervals: [[1, 4, 'a'], [3, 5, 'b'], [0, 6, 'c'], [5, 7, 'd'], [3, 9, 'e'], [5, 9, 'f'], [6, 10, 'g'], [8, 11, 'h'], [8, 12, 'i'], [2, 14, 'j'], [12, 16, 'k']]
        },
        small: {
          name: 'Six intervals',
          intervals: [[1, 3, 'A'], [2, 5, 'B'], [4, 7, 'C'], [6, 9, 'D'], [8, 10, 'E'], [0, 11, 'F']]
        }
      };
      let presetKey = 'clrs';
      let frames = [];
      let stepper = null;
      const host = el('div', {class: 'ui-scroll'});
      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Interval preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });
      const selectedOut = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'interval considered now', glyph: '●'},
        {role: 'success', label: 'accepted', glyph: '✓'},
        {role: 'error', label: 'rejected (overlap)', glyph: '✗'},
        {role: 'inactive', label: 'not considered yet', glyph: '○'}
      ]);

      function timeline(frame) {
        const intervals = frame.intervals;
        const min = Math.min.apply(null, intervals.map(function (x) { return x.start; }));
        const max = Math.max.apply(null, intervals.map(function (x) { return x.end; }));
        const width = 560;
        const left = 36;
        const right = 16;
        const rowH = 24;
        const top = 22;
        const height = top + intervals.length * rowH + 28;
        const scale = function (t) { return left + ((t - min) / (max - min || 1)) * (width - left - right); };
        const svg = Lab.svg('svg', {class: 'dsa-paradigms-intervals-svg', viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'Interval timeline: ' + frame.status});
        svg.append(Lab.svg('line', {class: 'dsa-paradigms-intervals-axis', x1: left, y1: height - 20, x2: width - right, y2: height - 20}));
        for (let t = min; t <= max; t += 1) {
          svg.append(Lab.svg('line', {class: 'dsa-paradigms-intervals-axis', x1: scale(t), y1: height - 24, x2: scale(t), y2: height - 16}));
          svg.append(Lab.svg('text', {class: 'dsa-paradigms-intervals-tick', x: scale(t), y: height - 5, 'text-anchor': 'middle', text: String(t)}));
        }
        intervals.forEach(function (item, i) {
          const y = top + i * rowH;
          svg.append(Lab.svg('rect', {
            class: 'dsa-paradigms-intervals-bar role-' + item.role,
            x: scale(item.start), y: y, width: Math.max(2, scale(item.end) - scale(item.start)), height: 15, rx: 2
          }));
          svg.append(Lab.svg('text', {class: 'dsa-paradigms-intervals-label', x: scale(item.start) + 4, y: y + 12, text: item.label + ' [' + item.start + ',' + item.end + ')'}));
        });
        return svg;
      }

      function render(frame) {
        host.replaceChildren(timeline(frame));
        selectedOut.textContent = 'Chosen (' + frame.count + '): ' + (frame.selected.length ? frame.selected.join(', ') : 'none');
      }

      function rebuild() {
        frames = P.intervalFrames(presets[presetKey].intervals);
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-interval-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(el('label', {class: 'ui-check'}, 'Intervals', presetSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-interval-stepper'});
      stage.append(controls, host, selectedOut, legend, stepperHost);
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
