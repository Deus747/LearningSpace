/*!
 * Diagram: dsa/linear-structures/mono-histogram
 * Largest rectangle in a histogram: the increasing stack, the bar popped at
 * each index, its maximal width, and the best area found so far.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/mono-histogram', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-linear-monotonic'],
    styles: ['dsa/linear-structures/linear', 'dsa/linear-structures/mono'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const M = Lab.dsa.monotonic;
      const el = Lab.el;
      let heights = [2, 1, 5, 6, 2, 3];
      let frames = M.histogramTrace(heights);
      const drawing = el('div', {class: 'mono-panel'});
      const stackRow = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const iOut = Lab.readout({label: 'Index i', value: '0', tone: 'active'});
      const areaOut = Lab.readout({label: 'Popped area', value: '\u2013', tone: 'candidate'});
      const bestOut = Lab.readout({label: 'Best area', value: '0', tone: 'success'});
      const widthOut = Lab.readout({label: 'Width', value: '\u2013', tone: 'extra'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: heights.join(', '), size: '30',
        'aria-label': 'Histogram heights, at most 10 non-negative integers', on: {change: function () { rebuild(); }}
      });

      function drawSvg(frame) {
        const n = heights.length;
        if (!n) { drawing.replaceChildren(el('p', {class: 'dsa-lin-note', text: 'An empty histogram has area 0.'})); return; }
        const gap = Math.max(34, Math.min(56, 560 / n));
        const W = Math.max(320, gap * n + 40);
        const H = 214;
        const baseY = 178;
        const top = 24;
        const maxH = Math.max(1, Math.max.apply(null, heights));
        const unit = (baseY - top) / maxH;
        const cx = function (i) { return 20 + gap * i + gap / 2; };
        const svg = Lab.svg('svg', {
          viewBox: '0 0 ' + W + ' ' + H, class: 'mono-svg', role: 'img',
          'aria-label': 'Histogram with the stack and the popped rectangle at index ' + frame.i
        });
        svg.append(Lab.svg('line', {x1: '10', y1: baseY, x2: W - 10, y2: baseY, class: 'mono-arc'}));
        heights.forEach(function (h, i) {
          const onStack = frame.stack.indexOf(i) >= 0;
          const isCurrent = i === frame.i;
          let cls = 'mono-bar' + (onStack ? ' mono-bar-stack' : '') + (isCurrent ? ' mono-bar-current' : '');
          const width = gap - 12;
          svg.append(Lab.svg('rect', {x: cx(i) - width / 2, y: baseY - h * unit, width: width, height: Math.max(1, h * unit), class: cls}));
          svg.append(Lab.svg('text', {x: cx(i), y: baseY - h * unit - 5, class: 'mono-svg-value', 'text-anchor': 'middle', text: String(h)}));
          svg.append(Lab.svg('text', {x: cx(i), y: baseY + 15, class: 'mono-svg-index', 'text-anchor': 'middle', text: String(i)}));
        });
        if (frame.popped !== null && frame.window) {
          const lo = frame.window[0], hi = frame.window[1], h = heights[frame.popped];
          svg.append(Lab.svg('rect', {
            x: 20 + gap * lo + 3, y: baseY - h * unit, width: gap * (hi - lo) - 6, height: h * unit,
            class: 'mono-popped'
          }));
        }
        if (frame.best > 0 && frame.bestHi > frame.bestLo) {
          const h = frame.bestHeight;
          svg.append(Lab.svg('rect', {
            x: 20 + gap * frame.bestLo + 3, y: baseY - h * unit, width: gap * (frame.bestHi - frame.bestLo) - 6, height: h * unit,
            class: 'mono-best'
          }));
          svg.append(Lab.svg('text', {
            x: 20 + gap * (frame.bestLo + frame.bestHi) / 2, y: baseY - h * unit - 16,
            class: 'mono-svg-label', 'text-anchor': 'middle', text: 'best ' + frame.best
          }));
        }
        drawing.replaceChildren(svg);
      }

      function render(frame) {
        drawSvg(frame);
        stackRow.replaceChildren();
        if (!frame.stack.length) stackRow.append(el('span', {class: 'dsa-lin-note', text: 'stack empty'}));
        frame.stack.forEach(function (index) {
          stackRow.append(el('div', {class: 'dsa-lin-item role-extra'}, '#' + index + ' (h=' + heights[index] + ')'));
        });
        iOut.set(String(frame.i));
        areaOut.set(frame.area === null ? '\u2013' : String(frame.area));
        bestOut.set(String(frame.best));
        widthOut.set(frame.window === null ? '\u2013' : String(frame.window[1] - frame.window[0]));
        formula.textContent = frame.action === 'done'
          ? 'Largest rectangle: height ' + frame.bestHeight + ' over [' + frame.bestLo + ', ' + frame.bestHi + '), area ' + frame.best + '.'
          : frame.area === null
            ? 'Bars on the stack have increasing heights; no rectangle is closed at index ' + frame.i + '.'
            : 'Bar ' + frame.popped + ' (h=' + heights[frame.popped] + ') closes over [' + frame.window[0] + ', ' +
              frame.window[1] + '): area ' + (heights[frame.popped] * (frame.window[1] - frame.window[0])) + '.';
      }

      function rebuild() {
        const parsed = A.parseIntList(input.value, {min: 0, max: 99, maxLen: 10});
        if (!parsed.ok) { formula.textContent = parsed.error; return; }
        heights = parsed.values;
        frames = M.histogramTrace(heights);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Histogram presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '2,1,5,6,2,3', on: {click: function () { input.value = '2, 1, 5, 6, 2, 3'; rebuild(); }}}),
        el('button', {type: 'button', text: 'equal 2,2,2', on: {click: function () { input.value = '2, 2, 2'; rebuild(); }}}),
        el('button', {type: 'button', text: '4,2,0,3,2,5', on: {click: function () { input.value = '4, 2, 0, 3, 2, 5'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Heights ', input), presets),
        drawing,
        el('div', {class: 'mono-panel'}, el('h4', {text: 'Stack (increasing heights, bottom to top)'}), stackRow,
          el('div', {class: 'mono-readouts'}, iOut.root, areaOut.root, bestOut.root, widthOut.root), formula),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'current index i', glyph: '\u25cf'},
          {role: 'extra', label: 'bar on the stack', glyph: '\u25a0'},
          {role: 'candidate', label: 'rectangle closed by the pop', glyph: '\u25a4'},
          {role: 'success', label: 'best rectangle so far', glyph: '\u2713'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 700,
        labels: {prev: 'Previous index', next: 'Next index', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
