/*!
 * Diagram: dsa/advanced/numtheory-tiling
 * Euclid as a rectangle tiled by the largest squares: each Euclidean division
 * removes q squares of the shorter side and leaves a smaller rectangle. The
 * last square has side gcd(a, b).
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/numtheory-tiling', {
    requires: ['core', 'ui', 'dsa-advanced-numbers', 'dsa-advanced-numtheory-more'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/numtheory-figures'],
    mount: function (host) {
      const T = Lab.dsa.numtheory;
      const el = Lab.el;
      let a = 34, b = 21;
      let model = T.tiling(a, b);
      let stepper = null;

      const svgHost = el('div', {class: 'dsa-adv-panel'});
      const tableHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const remainingOut = Lab.readout({label: 'Remaining rectangle', value: '', tone: 'active'});
      const squaresOut = Lab.readout({label: 'Squares placed', value: '', tone: 'extra'});
      const gcdOut = Lab.readout({label: 'Last side = gcd', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const aInput = el('input', {type: 'number', min: '2', max: '300', step: '1', value: String(a), 'aria-label': 'Rectangle width a', on: {change: rebuild}});
      const bInput = el('input', {type: 'number', min: '2', max: '300', step: '1', value: String(b), 'aria-label': 'Rectangle height b', on: {change: rebuild}});

      function rebuild() {
        const av = Number(aInput.value), bv = Number(bInput.value);
        if (!Number.isInteger(av) || !Number.isInteger(bv) || av < 2 || bv < 2 || av > 300 || bv > 300) {
          status.textContent = 'a and b must be integers in [2, 300].';
          return;
        }
        a = av; b = bv;
        model = T.tiling(a, b);
        stepper.setFrames(model.frames);
        if (model.frames.length > 1) stepper.goTo(1);
        status.textContent = 'gcd(' + a + ', ' + b + ') = ' + model.gcd + ' after ' + model.steps +
          ' divisions; ' + model.squares.length + ' squares tile the ' + model.a + ' x ' + model.b + ' rectangle.';
      }

      function drawSvg(frame) {
        const W = model.a, H = model.b;
        const scale = Math.min(620 / W, 380 / H);
        const pad = 10;
        const width = W * scale + 2 * pad;
        const height = H * scale + 2 * pad + 16;
        const svg = Lab.svg('svg', {
          viewBox: '0 0 ' + width + ' ' + height, class: 'dsa-numtheory-svg',
          role: 'img', 'aria-label': 'A ' + W + ' by ' + H + ' rectangle tiled by ' + frame.squares.length + ' squares; the remaining rectangle is ' + frame.w + ' by ' + frame.h + '.'
        });
        svg.append(Lab.svg('title', {}, 'Euclid as a square tiling'));
        svg.append(Lab.svg('desc', {}, frame.message));
        svg.append(Lab.svg('rect', {
          x: pad, y: pad, width: W * scale, height: H * scale, class: 'dsa-numtheory-outline'
        }));
        frame.squares.forEach(function (s) {
          const done = frame.action === 'done' && s.step === frame.step;
          const current = s.step === frame.step && !done;
          const role = done ? 'success' : current ? 'active' : 'default';
          const px = s.size * scale;
          svg.append(Lab.svg('rect', {
            x: pad + s.x * scale + 0.5, y: pad + s.y * scale + 0.5,
            width: Math.max(0.5, px - 1), height: Math.max(0.5, px - 1),
            class: 'dsa-numtheory-square role-' + role
          }));
          if (px >= 26) {
            svg.append(Lab.svg('text', {
              x: pad + s.x * scale + px / 2, y: pad + s.y * scale + px / 2 + 4,
              class: 'dsa-numtheory-square-label', 'font-size': String(Math.min(22, Math.max(16, px * 0.3)))
            }, String(s.size)));
          }
          svg.append(Lab.svg('title', {}, 'Square of side ' + s.size + ' placed at step ' + s.step));
        });
        svg.append(Lab.svg('text', {x: pad, y: height - 5, class: 'dsa-numtheory-scale'},
          '1 unit = ' + scale.toFixed(1) + ' px; last square side ' + (frame.squares.length ? frame.squares[frame.squares.length - 1].size : model.gcd)));
        svgHost.replaceChildren(svg);
      }

      function drawTable(frame) {
        tableHost.replaceChildren(el('h4', {text: 'Division removed by this step'}));
        const ul = el('ul', {class: 'dsa-numtheory-term-list'});
        const rows = [];
        for (let i = 1; i <= frame.step; i += 1) {
          const before = model.frames[i - 1];
          const q = model.frames[i].quotient;
          const side = Math.min(before.w, before.h);
          rows.push(el('li', {class: 'dsa-numtheory-term'},
            (before.w >= before.h ? before.w + ' = ' + q + ' x ' + side + ' + ' + (before.w - q * side)
              : before.h + ' = ' + q + ' x ' + side + ' + ' + (before.h - q * side))));
        }
        ul.append.apply(ul, rows);
        tableHost.append(ul);
        const note = el('p', {class: 'dsa-adv-note', text: 'Each line is one Euclidean division; the removed squares are blue in the current step and green at the end.'});
        tableHost.append(note);
      }

      function render(frame) {
        drawSvg(frame);
        drawTable(frame);
        remainingOut.set(frame.w + ' x ' + frame.h);
        squaresOut.set(String(frame.squares.length));
        gcdOut.set(String(frame.action === 'done' ? model.gcd : '\u2013'));
        formula.textContent = frame.action === 'done'
          ? 'gcd(' + model.a + ', ' + model.b + ') = ' + model.gcd + '; ' + model.squares.length + ' squares, ' + model.steps + ' divisions.'
          : 'Step ' + frame.step + ' of ' + model.steps + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Tiling presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '34 x 21', on: {click: function () { aInput.value = '34'; bInput.value = '21'; rebuild(); }}}),
        el('button', {type: 'button', text: '89 x 55', on: {click: function () { aInput.value = '89'; bInput.value = '55'; rebuild(); }}}),
        el('button', {type: 'button', text: '240 x 46', on: {click: function () { aInput.value = '240'; bInput.value = '46'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'a ', aInput), el('label', {class: 'ui-check'}, 'b ', bInput), presets),
        el('div', {class: 'dsa-adv-stage dsa-numtheory-single'}, svgHost, tableHost),
        el('div', {class: 'dsa-adv-readouts'}, remainingOut.root, squaresOut.root, gcdOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'squares placed in this step', glyph: '\u25a0'},
          {role: 'success', label: 'final squares (side gcd)', glyph: '\u2713'},
          {role: 'default', label: 'earlier squares', glyph: '\u25a1'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: model.frames, autoplayMs: 900,
        labels: {prev: 'Previous division', next: 'Next division', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
