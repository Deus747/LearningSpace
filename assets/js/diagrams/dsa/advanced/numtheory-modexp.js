/*!
 * Diagram: dsa/advanced/numtheory-modexp
 * Square-and-multiply as a binary-expansion stepper: the exponent bits are
 * consumed from the least significant end; a 1-bit multiplies the result by
 * the current base and every step squares the base. The invariant
 * result * base^e = a^b (mod m) is printed at each frame.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/numtheory-modexp', {
    requires: ['core', 'ui', 'dsa-advanced-numbers', 'dsa-advanced-numtheory-more'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/numtheory-figures'],
    mount: function (host) {
      const T = Lab.dsa.numtheory;
      const el = Lab.el;
      let base = 3, exponent = 13, mod = 7;
      let model = T.modexpBits(base, exponent, mod);
      let stepper = null;

      const bitHost = el('div', {class: 'dsa-adv-panel'});
      const tableHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const resultOut = Lab.readout({label: 'result', value: '', tone: 'success'});
      const baseOut = Lab.readout({label: 'base', value: '', tone: 'active'});
      const mulOut = Lab.readout({label: 'Multiplications so far', value: '', tone: 'candidate'});
      const sqOut = Lab.readout({label: 'Squarings so far', value: '', tone: 'extra'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const baseInput = el('input', {type: 'number', min: '0', max: '9999', step: '1', value: String(base), 'aria-label': 'Base a', on: {change: rebuild}});
      const expInput = el('input', {type: 'number', min: '0', max: '4000', step: '1', value: String(exponent), 'aria-label': 'Exponent b', on: {change: rebuild}});
      const modInput = el('input', {type: 'number', min: '2', max: '4096', step: '1', value: String(mod), 'aria-label': 'Modulus m', on: {change: rebuild}});

      function rebuild() {
        const a = Number(baseInput.value), b = Number(expInput.value), m = Number(modInput.value);
        if (!Number.isInteger(a) || a < 0 || a > 9999) { status.textContent = 'base must be an integer in [0, 9999].'; return; }
        if (!Number.isInteger(b) || b < 0 || b > 4000) { status.textContent = 'exponent must be an integer in [0, 4000].'; return; }
        if (!Number.isInteger(m) || m < 2 || m > 4096) { status.textContent = 'modulus must be an integer in [2, 4096].'; return; }
        base = a; exponent = b; mod = m;
        model = T.modexpBits(base, exponent, mod);
        stepper.setFrames(model.frames);
        if (model.frames.length > 1) stepper.goTo(1);
        status.textContent = base + '^' + exponent + ' mod ' + mod + ' = ' + model.result + ' using ' +
          model.multiplies + ' multiplications and ' + model.squarings + ' squarings.';
      }

      function render(frame) {
        const shown = frame.bits.split('');
        const bitCells = el('div', {class: 'dsa-numtheory-bits'});
        shown.forEach(function (bit, msbIndex) {
          const lsbIndex = shown.length - 1 - msbIndex;
          const processed = lsbIndex <= frame.bitIndex;
          const current = lsbIndex === frame.bitIndex;
          const role = current ? 'active' : processed ? 'success' : 'inactive';
          bitCells.append(el('div', {class: 'dsa-numtheory-bit role-' + role},
            el('b', {text: bit}),
            el('small', {text: 'bit ' + lsbIndex + (bit === '1' ? ' | x base' : '')}),
            el('span', {class: 'dsa-numtheory-bit-glyph', text: current ? '\u25b2' : bit === '1' ? '\u00d7' : '' })));
        });
        const table = el('table', {class: 'dsa-adv-table'});
        table.append(el('thead', {}, el('tr', {},
          el('th', {text: 'bit'}), el('th', {text: 'value'}), el('th', {text: 'result'}), el('th', {text: 'base'}))));
        const body = el('tbody');
        for (let i = 0; i <= frame.bitIndex && i < model.frames.length - 1; i += 1) {
          const f = model.frames[i + 1];
          body.append(el('tr', {class: i === frame.bitIndex ? 'role-active' : ''},
            el('td', {text: String(i)}), el('td', {text: f.bit}), el('td', {text: String(f.result)}), el('td', {text: String(f.base)})));
        }
        table.append(body);
        bitHost.replaceChildren(el('h4', {text: 'Exponent ' + frame.exponent + ' = ' + frame.bits + ' (least significant bit right)'}), bitCells);
        tableHost.replaceChildren(el('h4', {text: 'Iterations'}), table);
        resultOut.set(String(frame.result));
        baseOut.set(String(frame.base));
        let mult = 0, squarings = 0;
        for (let i = 1; i <= frame.bitIndex + 1; i += 1) {
          if (model.frames[i] && model.frames[i].multiplied) mult += 1;
          squarings += 1;
        }
        mulOut.set(String(mult));
        sqOut.set(String(squarings));
        formula.textContent = 'Invariant: result x base^e = ' + base + '^' + exponent + ' (mod ' + mod + '); currently result = ' +
          frame.result + ', base = ' + frame.base + ', remaining exponent bits above bit ' + frame.bitIndex + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Modular exponentiation presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '3^13 mod 7', on: {click: function () { baseInput.value = '3'; expInput.value = '13'; modInput.value = '7'; rebuild(); }}}),
        el('button', {type: 'button', text: '7^22 mod 13', on: {click: function () { baseInput.value = '7'; expInput.value = '22'; modInput.value = '13'; rebuild(); }}}),
        el('button', {type: 'button', text: '2^10 mod 1000', on: {click: function () { baseInput.value = '2'; expInput.value = '10'; modInput.value = '1000'; rebuild(); }}}),
        el('button', {type: 'button', text: 'b = 0', on: {click: function () { baseInput.value = '5'; expInput.value = '0'; modInput.value = '7'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'a ', baseInput), el('label', {class: 'ui-check'}, 'b ', expInput),
          el('label', {class: 'ui-check'}, 'm ', modInput), presets),
        el('div', {class: 'dsa-adv-stage'}, bitHost, tableHost),
        el('div', {class: 'dsa-adv-readouts'}, resultOut.root, baseOut.root, mulOut.root, sqOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'bit being processed', glyph: '\u25b2'},
          {role: 'success', label: 'bit already consumed', glyph: '\u2713'},
          {role: 'inactive', label: 'bit not yet read', glyph: '\u00b7'},
          {role: 'candidate', label: 'multiplication count', glyph: '\u00d7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: model.frames, autoplayMs: 900,
        labels: {prev: 'Previous bit', next: 'Next bit', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
