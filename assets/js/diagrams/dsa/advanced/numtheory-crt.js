/*!
 * Diagram: dsa/advanced/numtheory-crt
 * Chinese remainder reconstruction: one term per congruence, the running sum
 * modulo M, and a strip of residues 0..M-1 showing which ones satisfy the
 * congruences processed so far. Exactly one survives all of them.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/numtheory-crt', {
    requires: ['core', 'ui', 'dsa-advanced-numbers', 'dsa-advanced-numtheory-more'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/numtheory-figures'],
    mount: function (host) {
      const T = Lab.dsa.numtheory;
      const el = Lab.el;
      let residues = [2, 3, 2], moduli = [3, 5, 7];
      let model = T.crtFrames(residues, moduli);
      let stepper = null;

      const tableHost = el('div', {class: 'dsa-adv-panel'});
      const stripHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const MOut = Lab.readout({label: 'M', value: '', tone: 'default'});
      const xOut = Lab.readout({label: 'x', value: '', tone: 'success'});
      const termsOut = Lab.readout({label: 'Terms added', value: '', tone: 'active'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'CRT presets'},
        el('span', {class: 'ui-seg-label', text: 'Systems'}),
        el('button', {type: 'button', text: '2,3,2 mod 3,5,7', on: {click: function () { set([2, 3, 2], [3, 5, 7]); }}}),
        el('button', {type: 'button', text: '1,2,3 mod 4,5,9', on: {click: function () { set([1, 2, 3], [4, 5, 9]); }}}),
        el('button', {type: 'button', text: '1,2 mod 2,4 (fails)', on: {click: function () { set([1, 2], [2, 4]); }}})
      );

      function set(res, mods) {
        residues = res.slice(); moduli = mods.slice();
        model = T.crtFrames(residues, moduli);
        if (model.error) {
          stepper.setFrames([]);
          tableHost.replaceChildren(el('h4', {text: 'No reconstruction'}), el('p', {class: 'dsa-adv-note', text: model.error}));
          stripHost.replaceChildren(el('h4', {text: 'Residue strip'}), el('p', {class: 'dsa-adv-note', text: 'The construction has no inverse terms, so there is no solution to display.'}));
          xOut.set('\u2013');
          MOut.set('\u2013');
          termsOut.set('0');
          formula.textContent = 'The moduli must be pairwise coprime: ' + moduli.join(', ') + ' fails that precondition.';
          status.textContent = 'Error: ' + model.error + '.';
          return;
        }
        stepper.setFrames(model.frames);
        if (model.frames.length > 1) stepper.goTo(1);
        MOut.set(String(model.M));
        status.textContent = 'System ' + residues.map(function (a, i) { return 'x = ' + a + ' mod ' + moduli[i]; }).join(', ') +
          ' has the unique solution x = ' + model.x + ' mod ' + model.M + '.';
      }

      function render(frame) {
        const table = el('table', {class: 'dsa-adv-table'});
        table.append(el('thead', {}, el('tr', {},
          el('th', {text: 'i'}), el('th', {text: 'a_i'}), el('th', {text: 'm_i'}), el('th', {text: 'M/m_i'}),
          el('th', {text: 'y_i'}), el('th', {text: 'term'}), el('th', {text: 'sum mod M'}))));
        const body = el('tbody');
        model.frames.forEach(function (f, index) {
          if (f.i < 0 || index > frame.i + 1) return;
          body.append(el('tr', {class: index === frame.i + 1 ? 'role-active' : ''},
            el('td', {text: String(f.i + 1)}), el('td', {text: String(f.residue)}), el('td', {text: String(f.modulus)}),
            el('td', {text: String(f.Mi)}), el('td', {text: String(f.inverse)}), el('td', {text: String(f.term)}),
            el('td', {text: String(f.runningMod)})));
        });
        table.append(body);
        tableHost.replaceChildren(el('h4', {text: 'Construction x = sum a_i (M/m_i) y_i mod M'}), table);

        const processed = frame.i;
        const cells = el('div', {class: 'dsa-numtheory-strip'});
        let partial = 0;
        for (let v = 0; v < model.M; v += 1) {
          let ok = processed >= 0;
          for (let i = 0; i <= processed; i += 1) {
            if (v % moduli[i] !== ((residues[i] % moduli[i]) + moduli[i]) % moduli[i]) { ok = false; break; }
          }
          const final = processed === moduli.length - 1 && ok;
          if (ok && !final) partial += 1;
          cells.append(el('div', {
            class: 'dsa-numtheory-strip-cell' + (final ? ' dsa-numtheory-match' : ok ? ' dsa-numtheory-partial' : ' dsa-numtheory-excluded'),
            title: v + ': ' + (ok ? (final ? 'satisfies every congruence' : 'satisfies the congruences processed so far') : 'already excluded'),
            'aria-label': 'Residue ' + v + (final ? ', the unique solution' : ok ? ', still a candidate' : ', excluded')
          }, final ? String(v) : ok ? '\u00b7' : ''));
        }
        stripHost.replaceChildren(el('h4', {text: 'Residues 0 .. M-1'}), cells,
          el('p', {class: 'dsa-numtheory-strip-note',
            text: (processed < 0 ? 'No congruence applied yet.' : partial + ' residue' + (partial === 1 ? '' : 's') + ' still satisfy the first ' + (processed + 1) + ' congruence' + (processed === 0 ? '' : 's') + '.') + ' The strip runs from 0 on the left to M-1 on the right.'}));
        xOut.set(String(frame.i === model.frames.length - 2 ? model.x : '\u2013'));
        termsOut.set(String(Math.max(0, frame.i + 1)));
        formula.textContent = 'sum mod M = ' + frame.runningMod + (frame.i === model.frames.length - 2 ? ' = x' : ' (partial)');
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, presets),
        el('div', {class: 'dsa-adv-stage'}, tableHost, stripHost),
        el('div', {class: 'dsa-adv-readouts'}, MOut.root, xOut.root, termsOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'term being added / partial residue', glyph: '\u25cf'},
          {role: 'success', label: 'unique solution', glyph: '\u2713'},
          {role: 'inactive', label: 'excluded residue', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: model.frames, autoplayMs: 900,
        labels: {prev: 'Previous term', next: 'Next term', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      set(residues, moduli);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
