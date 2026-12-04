/*!
 * Diagram: dsa/advanced/sieve
 * The sieve of Eratosthenes: each prime marks its multiples from p*p, and the
 * unmarked numbers that survive are exactly the primes. Counters update per prime.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/sieve', {
    requires: ['core', 'ui', 'dsa-advanced-numbers'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const N = Lab.dsa.numbers;
      const el = Lab.el;
      let n = 40;
      let frames = N.sieveTrace(n);
      const cells = el('div', {class: 'dsa-adv-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const primeOut = Lab.readout({label: 'Primes', value: '0', tone: 'success'});
      const markedOut = Lab.readout({label: 'Composites marked', value: '0', tone: 'inactive'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const nInput = el('input', {
        type: 'number', min: '2', max: '60', step: '1', value: String(n),
        'aria-label': 'Sieve limit n', on: {input: function () { rebuild(); }}
      });

      function rebuild() {
        const limit = Number(nInput.value);
        if (!Number.isInteger(limit) || limit < 2 || limit > 60) {
          status.textContent = 'n must be an integer in [2, 60].';
          return;
        }
        n = limit;
        frames = N.sieveTrace(n);
        stepper.setFrames(frames);
        status.textContent = 'Primes up to ' + n + ': ' + JSON.stringify(N.sieve(n)) + '.';
      }

      function render(frame) {
        cells.replaceChildren();
        frame.states.forEach(function (state, value) {
          if (value < 2) return;
          const role = state === 'prime' ? 'success' : state === 'composite' ? 'inactive' : 'default';
          cells.append(el('div', {class: 'dsa-adv-cell role-' + role},
            el('b', {text: String(value)}),
            el('small', {text: state === 'prime' ? 'P' : state === 'composite' ? '\u00d7' : '\u00b7'})));
        });
        primeOut.set(String(frame.primes.length));
        markedOut.set(String(frame.marked));
        formula.textContent = frame.p === null
          ? 'Strike out multiples of each prime p starting at p*p.'
          : 'p = ' + frame.p + ': mark multiples of ' + frame.p + ' from ' + (frame.p * frame.p) + ' upward.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Sieve presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'n = 30', on: {click: function () { nInput.value = '30'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 60', on: {click: function () { nInput.value = '60'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 12', on: {click: function () { nInput.value = '12'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'n ', nInput), presets),
        el('div', {class: 'dsa-adv-panel'}, el('h4', {text: 'Numbers 2..n (P = prime, x = composite)'}), cells,
          el('div', {class: 'dsa-adv-row'}, primeOut.root, markedOut.root), formula),
        stepHost, status,
        Lab.legend([
          {role: 'success', label: 'prime', glyph: 'P'},
          {role: 'inactive', label: 'composite', glyph: '\u00d7'},
          {role: 'default', label: 'unmarked', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 900,
        labels: {prev: 'Previous prime', next: 'Next prime', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
