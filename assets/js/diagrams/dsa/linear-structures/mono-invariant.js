/*!
 * Diagram: dsa/linear-structures/mono-invariant
 * The next-greater invariant as a picture: for each index t, the arc ends at
 * the first index whose value is strictly greater; every value inside the arc
 * is at most a[t].
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/mono-invariant', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-linear-monotonic'],
    styles: ['dsa/linear-structures/linear', 'dsa/linear-structures/mono'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const M = Lab.dsa.monotonic;
      const el = Lab.el;
      let values = [2, 1, 5, 6, 2, 3];
      let spans = M.spans(values);
      let frames = spans.map(function (span) {
        return {
          t: span.t, end: span.end, answer: span.answer, maxInside: span.maxInside,
          message: 't = ' + span.t + ': every value in [' + span.t + ', ' + span.end + ') is at most a[' + span.t +
            '] = ' + values[span.t] + ', and ' + (span.answer === null ? 'no later value is greater' : 'a[' + span.end + '] = ' + span.answer + ' is the first greater value') + '.'
        };
      });
      const drawing = el('div', {class: 'mono-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const tOut = Lab.readout({label: 'Index t', value: '0', tone: 'active'});
      const endOut = Lab.readout({label: 'Span end', value: '0', tone: 'candidate'});
      const answerOut = Lab.readout({label: 'Next greater', value: '\u2013', tone: 'success'});
      const maxOut = Lab.readout({label: 'Max inside', value: '0', tone: 'extra'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '24',
        'aria-label': 'Array values, at most 10 integers', on: {change: function () { rebuild(); }}
      });

      function drawSvg(frame) {
        const n = values.length;
        if (!n) { drawing.replaceChildren(el('p', {class: 'dsa-lin-note', text: 'An empty array has no spans.'})); return; }
        const gap = Math.max(44, Math.min(60, 560 / n));
        const W = Math.max(320, gap * n + 40);
        const H = 168;
        const baseY = 108;
        const cx = function (t) { return 20 + gap * t + gap / 2; };
        const svg = Lab.svg('svg', {
          viewBox: '0 0 ' + W + ' ' + H, class: 'mono-svg', role: 'img',
          'aria-label': 'Array with next-greater spans; selected index ' + frame.t
        });
        spans.forEach(function (span) {
          const selected = span.t === frame.t;
          const lift = 34 + (span.t % 3) * 9;
          const x1 = cx(span.t), x2 = span.end < n ? cx(span.end) : W - 12;
          const mid = (x1 + x2) / 2;
          svg.append(Lab.svg('path', {
            d: 'M ' + x1 + ' ' + (baseY - 28) + ' Q ' + mid + ' ' + (baseY - 28 - lift) + ' ' + x2 + ' ' + (baseY - 28),
            class: 'mono-arc' + (selected ? ' mono-arc-active' : '')
          }));
          if (span.end < n && selected) {
            svg.append(Lab.svg('path', {
              d: 'M ' + (x2 - 5) + ' ' + (baseY - 32) + ' L ' + x2 + ' ' + (baseY - 28) + ' L ' + (x2 - 5) + ' ' + (baseY - 24),
              class: 'mono-arc mono-arc-active'
            }));
          }
        });
        values.forEach(function (value, t) {
          let cls = 'mono-node';
          if (t === frame.t) cls += ' mono-node-active';
          else if (spans[frame.t] && t === spans[frame.t].end) cls += ' mono-node-success';
          else if (spans[frame.t] && t > frame.t && t < spans[frame.t].end) cls += ' mono-node-candidate';
          else cls += ' mono-node-inactive';
          svg.append(Lab.svg('rect', {x: cx(t) - 19, y: baseY - 20, width: '38', height: '34', rx: '5', class: cls}));
          svg.append(Lab.svg('text', {x: cx(t), y: baseY + 2, class: 'mono-svg-value', 'text-anchor': 'middle', text: String(value)}));
          svg.append(Lab.svg('text', {x: cx(t), y: baseY + 26, class: 'mono-svg-index', 'text-anchor': 'middle', text: 'a[' + t + ']'}));
        });
        svg.append(Lab.svg('text', {
          x: 12, y: 14, class: 'mono-svg-label',
          text: 'span [' + frame.t + ', ' + frame.end + '): all values \u2264 a[' + frame.t + '] = ' + values[frame.t]
        }));
        drawing.replaceChildren(svg);
      }

      function render(frame) {
        if (!frame) return;
        drawSvg(frame);
        tOut.set(String(frame.t));
        endOut.set(String(frame.end));
        answerOut.set(frame.answer === null ? 'none' : String(frame.answer));
        maxOut.set(String(frame.maxInside));
        formula.textContent = frame.answer === null
          ? 'No index after ' + frame.t + ' has a value greater than ' + values[frame.t] + '; the answer is \u22121 and the span reaches the end.'
          : 'a[' + frame.end + '] = ' + frame.answer + ' is the first value greater than a[' + frame.t + '] = ' + values[frame.t] +
            '; everything between is at most ' + values[frame.t] + '.';
      }

      function rebuild() {
        const parsed = A.parseIntList(input.value, {min: -99, max: 99, maxLen: 10});
        if (!parsed.ok) { formula.textContent = parsed.error; return; }
        values = parsed.values;
        spans = M.spans(values);
        frames = spans.map(function (span) {
          return {
            t: span.t, end: span.end, answer: span.answer, maxInside: span.maxInside,
            message: 't = ' + span.t + ': every value in [' + span.t + ', ' + span.end + ') is at most ' + values[span.t] + '.'
          };
        });
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Next-greater presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '2,1,5,6,2,3', on: {click: function () { input.value = '2, 1, 5, 6, 2, 3'; rebuild(); }}}),
        el('button', {type: 'button', text: '3,3,4,2', on: {click: function () { input.value = '3, 3, 4, 2'; rebuild(); }}}),
        el('button', {type: 'button', text: 'decreasing', on: {click: function () { input.value = '5, 4, 3, 2, 1'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Array ', input), presets),
        drawing,
        el('div', {class: 'mono-readouts'}, tOut.root, endOut.root, answerOut.root, maxOut.root),
        formula, stepHost,
        Lab.legend([
          {role: 'active', label: 'selected index t', glyph: '\u25cf'},
          {role: 'candidate', label: 'inside the span [t, end)', glyph: '\u25ac'},
          {role: 'success', label: 'first greater value, or the end', glyph: '\u2192'},
          {role: 'inactive', label: 'outside the span', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 650,
        labels: {prev: 'Previous index', next: 'Next index', reset: 'First index'},
        render: render,
        explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
