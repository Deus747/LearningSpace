/*!
 * Diagram: dsa/advanced/euclid-stepper
 * Extended Euclid as a table of divisions: each row keeps the Bezout
 * coefficients of the current remainder, so the last row is a*x + b*y = gcd.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/euclid-stepper', {
    requires: ['core', 'ui', 'dsa-advanced-numbers'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const N = Lab.dsa.numbers;
      const el = Lab.el;
      let a = 240, b = 46;
      let frames = N.extendedGcdTrace(a, b);
      const table = el('table', {class: 'dsa-adv-table'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const gOut = Lab.readout({label: 'current r', value: '', tone: 'success'});
      const xOut = Lab.readout({label: 'current x', value: '', tone: 'active'});
      const yOut = Lab.readout({label: 'current y', value: '', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const aInput = el('input', {
        type: 'number', min: '0', max: '10000', step: '1', value: String(a),
        'aria-label': 'First integer a', on: {input: function () { rebuild(); }}
      });
      const bInput = el('input', {
        type: 'number', min: '0', max: '10000', step: '1', value: String(b),
        'aria-label': 'Second integer b', on: {input: function () { rebuild(); }}
      });

      function rebuild() {
        const av = Number(aInput.value), bv = Number(bInput.value);
        if (!Number.isInteger(av) || !Number.isInteger(bv) || av < 0 || bv < 0 || av > 10000 || bv > 10000) {
          status.textContent = 'a and b must be integers in [0, 10000].';
          return;
        }
        if (av === 0 && bv === 0) { status.textContent = 'gcd(0, 0) is 0 and Bezout coefficients are not unique; choose a nonzero input.'; return; }
        a = av; b = bv;
        frames = N.extendedGcdTrace(a, b);
        stepper.setFrames(frames);
        const r = N.extendedGcd(a, b);
        status.textContent = 'gcd(' + a + ', ' + b + ') = ' + r.g + ' with ' + a + ' x ' + r.x + ' + ' + b + ' x ' + r.y + ' = ' + r.g + '.';
      }

      function render(frame, index) {
        table.replaceChildren();
        const head = el('tr', {}, el('th', {text: 'step'}), el('th', {text: 'q'}), el('th', {text: 'r'}), el('th', {text: 'x'}), el('th', {text: 'y'}));
        table.append(el('thead', {}, head));
        const body = el('tbody');
        for (let i = 0; i <= index; i += 1) {
          const f = frames[i];
          body.append(el('tr', {class: i === index ? 'role-active' : ''},
            el('td', {text: String(i)}),
            el('td', {text: f.q === null ? '\u2013' : String(f.q)}),
            el('td', {text: String(f.oldR)}),
            el('td', {text: String(f.oldS)}),
            el('td', {text: String(f.oldT)})));
        }
        table.append(body);
        gOut.set(String(frame.oldR));
        xOut.set(String(frame.oldS));
        yOut.set(String(frame.oldT));
        formula.textContent = a + ' x (' + frame.oldS + ') + ' + b + ' x (' + frame.oldT + ') = ' + frame.oldR;
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Euclid presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '240, 46', on: {click: function () { aInput.value = '240'; bInput.value = '46'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Fibonacci pair', on: {click: function () { aInput.value = '89'; bInput.value = '55'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Coprime', on: {click: function () { aInput.value = '17'; bInput.value = '31'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'a ', aInput),
          el('label', {class: 'ui-check'}, 'b ', bInput), presets),
        el('div', {class: 'dsa-adv-panel'}, el('h4', {text: 'Euclidean divisions and coefficients'}), table,
          el('div', {class: 'dsa-adv-readouts'}, gOut.root, xOut.root, yOut.root), formula),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current row', glyph: '\u25cf'},
          {role: 'success', label: 'final gcd', glyph: '\u2713'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 900,
        labels: {prev: 'Previous division', next: 'Next division', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0], 0);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
