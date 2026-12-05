/*!
 * Diagram: dsa/advanced/strmatch-failure
 * Prefix-function construction: the border of the prefix ending at i, the
 * fallback chain, and the failure links of the KMP automaton.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/strmatch-failure', {
    requires: ['core', 'ui', 'dsa-advanced-strings'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const S = Lab.dsa.strings;
      const el = Lab.el;
      let pattern = 'ababaca';
      let frames = S.failureTrace(pattern);
      const cells = el('div', {class: 'dsa-adv-cells'});
      const piCells = el('div', {class: 'dsa-adv-cells'});
      const linkHost = el('div', {class: 'dsa-adv-links'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const kOut = Lab.readout({label: 'Border k', value: '0', tone: 'candidate'});
      const piOut = Lab.readout({label: 'pi[i]', value: '\u2013', tone: 'success'});
      const fallOut = Lab.readout({label: 'Fallbacks so far', value: '0', tone: 'extra'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: pattern, maxlength: '12', size: '14',
        'aria-label': 'Pattern, at most 12 characters',
        on: {input: function () { rebuild(); }}
      });

      function drawLinks() {
        const pi = S.prefixFunction(pattern);
        const m = pattern.length;
        if (!m) { linkHost.replaceChildren(el('p', {class: 'dsa-adv-note', text: 'An empty pattern has no states.'})); return; }
        const W = Math.max(320, 44 * (m + 1) + 24);
        const H = 112;
        const y = 42;
        const step = (W - 40) / Math.max(1, m);
        const x = function (q) { return 20 + q * step; };
        const svg = Lab.svg('svg', {
          viewBox: '0 0 ' + W + ' ' + H, class: 'dsa-adv-diagram', role: 'img',
          'aria-label': 'KMP automaton: states 0 to ' + m + ', success edges and failure links'
        });
        for (let q = 0; q < m; q += 1) {
          const x1 = x(q) + 11, x2 = x(q + 1) - 11;
          svg.append(Lab.svg('line', {x1: x1, y1: y, x2: x2 - 4, y2: y, class: 'dsa-adv-edge'}));
          svg.append(Lab.svg('path', {d: 'M ' + (x2 - 6) + ' ' + (y - 4) + ' L ' + x2 + ' ' + y + ' L ' + (x2 - 6) + ' ' + (y + 4), class: 'dsa-adv-edge'}));
          svg.append(Lab.svg('text', {x: (x1 + x2) / 2, y: y - 7, class: 'dsa-adv-svg-label', 'text-anchor': 'middle', text: pattern[q]}));
        }
        for (let q = 1; q <= m; q += 1) {
          const target = pi[q - 1];
          if (target >= q) continue;
          const xq = x(q), xt = x(target);
          const mid = (xq + xt) / 2;
          const dip = y + 34 + (q % 4) * 7;
          svg.append(Lab.svg('path', {
            d: 'M ' + xq + ' ' + (y + 12) + ' Q ' + mid + ' ' + dip + ' ' + xt + ' ' + (y + 15),
            class: 'dsa-adv-fail'
          }));
        }
        for (let q = 0; q <= m; q += 1) {
          svg.append(Lab.svg('circle', {cx: x(q), cy: y, r: '11', class: 'dsa-adv-state'}));
          svg.append(Lab.svg('text', {x: x(q), y: y + 4, class: 'dsa-adv-svg-state', 'text-anchor': 'middle', text: String(q)}));
        }
        const links = [];
        for (let q = 1; q <= m; q += 1) links.push(q + '\u2192' + pi[q - 1]);
        svg.append(Lab.svg('text', {x: 20, y: 90, class: 'dsa-adv-svg-note',
          text: 'solid: consume P[q]; dashed: failure link q \u2192 pi[q\u22121]'}));
        svg.append(Lab.svg('text', {x: 20, y: 104, class: 'dsa-adv-svg-note',
          text: links.join(', ')}));
        linkHost.replaceChildren(svg);
      }

      function rebuild() {
        pattern = input.value.slice(0, 12);
        if (!pattern.length) { formula.textContent = 'The pattern must not be empty.'; return; }
        frames = S.failureTrace(pattern);
        stepper.setFrames(frames);
        drawLinks();
      }

      function render(frame, index) {
        cells.replaceChildren();
        for (let j = 0; j < pattern.length; j += 1) {
          let role = 'default';
          if (j < frame.k) role = 'candidate';
          if (frame.k > 0 && j >= frame.i - frame.k + 1 && j <= frame.i) role = 'success';
          if (j === frame.i) role = 'active';
          cells.append(el('div', {class: 'dsa-adv-cell role-' + role, title: 'pattern[' + j + '] = ' + pattern[j]},
            el('b', {text: pattern[j]}), el('small', {text: String(j)})));
        }
        piCells.replaceChildren();
        for (let j = 0; j < pattern.length; j += 1) {
          piCells.append(el('div', {class: 'dsa-adv-cell role-' + (j === frame.i ? 'active' : 'default')},
            el('b', {text: String(frame.pi[j])}), el('small', {text: 'pi[' + j + ']'})));
        }
        const fallbacks = frames.slice(0, index + 1).filter(function (f) { return f.action === 'fallback'; }).length;
        kOut.set(String(frame.k));
        piOut.set(String(frame.pi[frame.i]));
        fallOut.set(String(fallbacks));
        formula.textContent = frame.k > 0
          ? 'The prefix P[0:' + frame.k + ') equals the suffix P[' + (frame.i - frame.k + 1) + ':' + (frame.i + 1) +
            '), so pi[' + frame.i + '] \u2265 ' + frame.k + '.'
          : 'No non-empty border ends at index ' + frame.i + ': the fallback chain reached k = 0.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Prefix-function presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'ababaca', on: {click: function () { input.value = 'ababaca'; rebuild(); }}}),
        el('button', {type: 'button', text: 'aabaaab', on: {click: function () { input.value = 'aabaaab'; rebuild(); }}}),
        el('button', {type: 'button', text: 'aaaa', on: {click: function () { input.value = 'aaaa'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Pattern ', input), presets),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'Pattern, border prefix (hatched) and matching suffix'}), cells,
          el('h4', {text: 'Prefix function'}), piCells,
          el('div', {class: 'dsa-adv-readouts'}, kOut.root, piOut.root, fallOut.root),
          formula),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'KMP automaton and failure links'}), linkHost),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'current index i', glyph: '\u25cf'},
          {role: 'candidate', label: 'border prefix P[0:k), hatched', glyph: '\u25a4'},
          {role: 'success', label: 'same border as a suffix of P[0:i]', glyph: '\u2192'}
        ])
      );

      drawLinks();
      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 650,
        labels: {prev: 'Previous step', next: 'Next step', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0], 0);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
