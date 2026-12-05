/*!
 * Diagram: dsa/arrays-and-hashing/window-staircase
 * The feasible (l, r) cells of the distinct-character predicate form a
 * staircase. The stepper walks the pointer path along that staircase.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/window-staircase', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-window'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/window-figures'],
    mount: function (host) {
      const W = Lab.dsa.window;
      const el = Lab.el;
      const svg = Lab.svg;
      let text = 'abcabcbb';
      let data = W.uniqueStaircase(text);
      let frames = data.path;
      const chart = svg('svg', {class: 'window-fig-stair-svg', viewBox: '0 0 310 280', role: 'img',
        'aria-label': 'Feasible l, r grid for distinct windows with the pointer path'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const windowOut = Lab.readout({label: 'Window [l, r)', value: '', tone: 'active'});
      const bestOut = Lab.readout({label: 'Best length', value: '', tone: 'success'});
      const feasibleOut = Lab.readout({label: 'Feasible cells', value: '', tone: 'extra'});
      let stepper = null;

      const input = el('input', {type: 'text', value: text, maxlength: '10', size: '14',
        'aria-label': 'Text, at most 10 characters', on: {input: function () { rebuild(); }}});

      function draw(frame, index) {
        const n = data.n;
        const cell = n > 8 ? 23 : 26;
        const left = 38, top = 24, Wd = left + n * cell + 22, Ht = top + Math.max(1, n) * cell + 22;
        chart.setAttribute('viewBox', '0 0 ' + Math.max(270, Wd) + ' ' + Math.max(240, Ht));
        Lab.clear(chart);
        for (let r = 0; r <= n; r += 1) {
          chart.append(svg('text', {x: left + r * cell + cell / 2, y: top - 8, 'text-anchor': 'middle',
            class: 'window-fig-axis', text: String(r)}));
        }
        for (let l = 0; l < n; l += 1) {
          chart.append(svg('text', {x: left - 10, y: top + l * cell + cell / 2 + 4, 'text-anchor': 'end',
            class: 'window-fig-axis', text: String(l)}));
          for (let r = 0; r <= n; r += 1) {
            let cls = 'window-fig-cell';
            if (r <= l) cls += ' is-excluded';
            else if (r <= data.maxR[l]) cls += ' is-feasible';
            else cls += ' is-infeasible';
            if (r === data.maxR[l]) cls += ' is-boundary';
            chart.append(svg('rect', {x: left + r * cell + 1, y: top + l * cell + 1,
              width: cell - 2, height: cell - 2, class: cls}));
          }
        }
        // Boundary step path: vertical at maxR[l], horizontal to the next row's maxR.
        if (data.boundary.length) {
          let d = 'M ' + (left + data.boundary[0].r * cell) + ' ' + (top);
          data.boundary.forEach(function (p, l) {
            d += ' L ' + (left + p.r * cell) + ' ' + (top + (l + 1) * cell);
            if (l + 1 < data.boundary.length) {
              d += ' L ' + (left + data.boundary[l + 1].r * cell) + ' ' + (top + (l + 1) * cell);
            }
          });
          chart.append(svg('path', {d: d, class: 'window-fig-boundary'}));
        }
        // Full pointer path in the background, the walked prefix in front.
        const pathPoints = data.path.map(function (p) {
          return (left + p.r * cell + cell / 2) + ',' + (top + p.l * cell + cell / 2);
        });
        if (pathPoints.length > 1) {
          chart.append(svg('polyline', {points: pathPoints.join(' '), class: 'window-fig-path-ghost'}));
          chart.append(svg('polyline', {points: pathPoints.slice(0, (index || 0) + 1).join(' '), class: 'window-fig-path'}));
        }
        if (frame) {
          chart.append(svg('circle', {cx: left + frame.r * cell + cell / 2, cy: top + frame.l * cell + cell / 2,
            r: 6, class: 'window-fig-pointer'}));
        }
        windowOut.set(frame ? '[' + frame.l + ', ' + frame.r + ')' : '\u2014');
        bestOut.set(frame ? String(frame.best) : '0');
        feasibleOut.set(String(data.feasible));
      }

      function rebuild() {
        text = input.value.slice(0, 10);
        data = W.uniqueStaircase(text);
        frames = data.path;
        stepper.setFrames(frames);
        status.textContent = 'Text "' + text + '": the feasible cells are ' + data.feasible +
          '; every window on the boundary is maximal for its l.';
        draw(frames[0], 0);
      }

      function preset(value) {
        text = value; input.value = value; rebuild();
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls window-fig-controls'},
          el('label', {class: 'ui-check'}, 'Text ', input),
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Staircase presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: 'abcabcbb', on: {click: function () { preset('abcabcbb'); }}}),
            el('button', {type: 'button', text: 'abba', on: {click: function () { preset('abba'); }}}),
            el('button', {type: 'button', text: 'all distinct', on: {click: function () { preset('abcdef'); }}})
          )),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Feasible (l, r) cells'}), chart),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Current pointer position'}),
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, windowOut.root, bestOut.root, feasibleOut.root),
            el('p', {class: 'dsa-arr-note', text: 'A cell is feasible when s[l:r] has distinct characters. The amber boundary is r = maxR[l]; the blue line is the order in which the two pointers visit cells.'}),
            stepHost)),
        status,
        Lab.legend([
          {role: 'success', label: 'feasible window', glyph: '\u25a0'},
          {role: 'candidate', label: 'staircase boundary maxR[l]', glyph: '\u2500'},
          {role: 'active', label: 'pointer path', glyph: '\u25cf'},
          {role: 'inactive', label: 'infeasible or r <= l', glyph: '\u2205'}
        ])
      );
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 600,
        labels: {prev: 'Previous pointer step', next: 'Next pointer step', reset: 'Start'},
        render: function (frame, index) { draw(frame, index); },
        explain: function (frame) { return frame.message || ('Window [' + frame.l + ', ' + frame.r + ') has length ' + (frame.r - frame.l) + '.'); }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
