/*!
 * Diagram: system/secant-tangent  (the reference implementation for docs/DIAGRAMS.md)
 *
 * The secant slope (f(a+h) - f(a)) / h converges to f'(a) as h -> 0.
 * Demonstrates: Lab.diagram.define, `requires`, Lab.slider / Lab.readout / Lab.legend,
 * Lab.linearScale, SVG drawing with role colours, and a non-colour cue for every role
 * (solid / dashed / dotted strokes plus legend glyphs).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('system/secant-tangent', {
    requires: ['plots', 'ui'],
    mount: function (host, ctx) {
      const el = Lab.el;
      const svg = Lab.svg;
      const FUNCS = {
        square: {label: 'f(x) = x²', f: function (x) { return x * x; }, df: function (x) { return 2 * x; }, dom: [-2, 2]},
        sin: {label: 'f(x) = sin x', f: Math.sin, df: Math.cos, dom: [-3, 3]},
        exp: {label: 'f(x) = eˣ', f: Math.exp, df: Math.exp, dom: [-2, 2]}
      };
      const state = {fn: 'sin', a: 0.5, h: 1.2};
      const W = 560;
      const H = 300;

      const stage = svg('svg', {viewBox: '0 0 ' + W + ' ' + H, class: 'sys-plot', role: 'img', 'aria-label': 'Secant and tangent lines of a function'});
      const secantRead = Lab.readout({label: 'Secant slope', value: '', tone: 'candidate'});
      const trueRead = Lab.readout({label: "f′(a)", value: '', tone: 'success'});
      const errRead = Lab.readout({label: 'Difference', value: '', tone: 'error'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function draw() {
        const spec = FUNCS[state.fn];
        const [x0, x1] = spec.dom;
        const xs = Lab.range(0, 241).map(function (i) { return x0 + (x1 - x0) * i / 240; });
        const ys = xs.map(spec.f);
        const pad = (Math.max.apply(null, ys) - Math.min.apply(null, ys)) * 0.12;
        const sx = Lab.linearScale([x0, x1], [36, W - 16]);
        const sy = Lab.linearScale([Math.min.apply(null, ys) - pad, Math.max.apply(null, ys) + pad], [H - 24, 16]);
        const a = state.a;
        const h = state.h;
        const fa = spec.f(a);
        const slope = (spec.f(a + h) - fa) / h;
        const exact = spec.df(a);
        const line = function (m, x, y) {
          const xa = x0;
          const xb = x1;
          return [sx.scale(xa), sy.scale(y + m * (xa - x)), sx.scale(xb), sy.scale(y + m * (xb - x))];
        };
        const path = xs.map(function (x, i) { return (i ? 'L' : 'M') + sx.scale(x).toFixed(1) + ' ' + sy.scale(ys[i]).toFixed(1); }).join('');
        const sec = line(slope, a, fa);
        const tan = line(exact, a, fa);
        Lab.clear(stage);
        stage.append(
          svg('line', {x1: 36, y1: sy.scale(0), x2: W - 16, y2: sy.scale(0), class: 'sys-axis'}),
          svg('line', {x1: sx.scale(0), y1: 16, x2: sx.scale(0), y2: H - 24, class: 'sys-axis'}),
          svg('path', {d: path, class: 'sys-curve role-active', fill: 'none'}),
          svg('line', {x1: tan[0], y1: tan[1], x2: tan[2], y2: tan[3], class: 'sys-tangent role-success'}),
          svg('line', {x1: sec[0], y1: sec[1], x2: sec[2], y2: sec[3], class: 'sys-secant role-candidate'}),
          svg('circle', {cx: sx.scale(a), cy: sy.scale(fa), r: 5, class: 'sys-pt role-success'}),
          svg('circle', {cx: sx.scale(a + h), cy: sy.scale(spec.f(a + h)), r: 5, class: 'sys-pt role-candidate'}),
          svg('text', {x: sx.scale(a) + 8, y: sy.scale(fa) - 8, class: 'sys-label'}, 'a'),
          svg('text', {x: sx.scale(a + h) + 8, y: sy.scale(spec.f(a + h)) - 8, class: 'sys-label'}, 'a + h'));
        secantRead.set(Lab.fmt(slope, 4));
        trueRead.set(Lab.fmt(exact, 4));
        errRead.set(Lab.fmt(Math.abs(slope - exact), 4));
        status.textContent = spec.label + ' at a = ' + Lab.fmt(a, 2) + ' with h = ' + Lab.fmt(h, 3) + ': the secant slope is ' + Lab.fmt(slope, 4) + ' against f′(a) = ' + Lab.fmt(exact, 4) + '.';
      }

      const aSlider = Lab.slider({id: 'sys-a', label: 'Point a', min: -1.5, max: 1.5, step: 0.05, value: state.a, ticks: [-1.5, 0, 1.5], onInput: function () { state.a = aSlider.getValue(); draw(); }});
      const hSlider = Lab.slider({id: 'sys-h', label: 'Step h', min: 0.01, max: 1.5, step: 0.01, value: state.h, ticks: [0.01, 0.75, 1.5], onInput: function () { state.h = hSlider.getValue(); draw(); }});
      const fnSeg = Lab.ui.seg({
        label: 'Function', value: state.fn,
        items: Object.keys(FUNCS).map(function (k) { return {value: k, label: FUNCS[k].label}; }),
        onChange: function (k) { state.fn = k; draw(); }
      });

      host.append(
        el('div', {class: 'ui-controls'}, fnSeg.root),
        stage,
        el('div', {class: 'sys-readouts'}, secantRead.root, trueRead.root, errRead.root),
        el('div', {class: 'ui-controls'}, aSlider.root, hSlider.root),
        status,
        Lab.legend([
          {role: 'active', label: 'f (solid)', glyph: '━'},
          {role: 'candidate', label: 'secant through a and a + h (dashed)', glyph: '╌'},
          {role: 'success', label: 'tangent at a (dotted)', glyph: '┈'}
        ]));
      draw();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
