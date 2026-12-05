/*!
 * Diagram: dsa/paradigms/dc-proof
 * Views: maximum-subarray crossing split, Karatsuba's three products, exponentiation by squaring.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/dc-proof', {
    requires: ['ui', 'array-viz', 'dsa-paradigms', 'dsa-paradigms-more'],
    styles: ['dsa/paradigms/proofs'],
    mount: function (stage, ctx) {
      const M = Lab.dsa.paradigmsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'crossing';

      function readouts(items) {
        return el('div', {class: 'dsa-paradigms-proofs-readouts'}, items.map(function (item) {
          return Lab.readout({label: item[0], value: item[1]}).root;
        }));
      }

      if (view === 'crossing') {
        const data = M.maxCrossing([-2, 1, -3, 4, -1, 2, 1, -5, 4]);
        const host = el('div');
        const arrayView = new Lab.ArrayView(host, {showIndices: true, cell: 52, gap: 8});
        const roles = {3: 'success', 4: 'success', 5: 'success', 6: 'success'};
        arrayView.update({
          values: data.a,
          roles: roles,
          dimmed: [0, 2],
          pointers: [{index: 4, label: 'mid', role: 'active', side: 'bottom'}],
          caption: 'Amber cells [3, 7) are the crossing range; the left suffix ends at index 3 and the right prefix starts at index 4.'
        });
        const legend = Lab.legend([
          {role: 'success', label: 'crossing range [lo, hi)', glyph: '■'},
          {role: 'active', label: 'midpoint split', glyph: '●'},
          {role: 'inactive', label: 'outside the crossing range', glyph: '–'}
        ]);
        stage.append(readouts([
          ['Left suffix', String(data.left.sum)],
          ['Right prefix', String(data.right.sum)],
          ['Crossing', String(data.crossing.sum)],
          ['Whole best', String(data.best.value)]
        ]), host, legend, el('p', {class: 'dsa-paradigms-proofs-note', text: 'Left suffix a[3..3] = 4; right prefix a[4..6] = −1 + 2 + 1 = 2; crossing = 4 + 2 = 6 on [3, 7). The divide-and-conquer optimum equals Kadane\'s 6.'}));
        return {update: function () {}, destroy: function () { arrayView.destroy(); }};
      }

      if (view === 'karatsuba') {
        const d = M.karatsubaPieces(1234, 5678);
        const panel = el('div', {class: 'dsa-paradigms-proofs-panel'});
        panel.append(
          el('p', {class: 'dsa-paradigms-proofs-title', text: 'Split at 10^2'}),
          el('div', {class: 'dsa-paradigms-proofs-chips'}, [
            el('span', {class: 'dsa-paradigms-proofs-chip', text: 'a = ' + d.a}),
            el('span', {class: 'dsa-paradigms-proofs-chip', text: 'b = ' + d.b}),
            el('span', {class: 'dsa-paradigms-proofs-chip', text: 'c = ' + d.c}),
            el('span', {class: 'dsa-paradigms-proofs-chip', text: 'd = ' + d.d})
          ]),
          el('table', {class: 'dsa-paradigms-proofs-table'},
            el('tbody', {},
              el('tr', {}, el('td', {text: 'z₀ = b·d'}), el('td', {class: 'num', text: '34·78 = ' + d.z0})),
              el('tr', {}, el('td', {text: 'z₂ = a·c'}), el('td', {class: 'num', text: '12·56 = ' + d.z2})),
              el('tr', {}, el('td', {text: 'z₁ = (a+b)(c+d) − z₀ − z₂'}), el('td', {class: 'num', text: '46·134 − 2652 − 672 = ' + d.z1})),
              el('tr', {}, el('td', {text: 'combine'}), el('td', {class: 'num', text: d.combine}))
            )),
          el('p', {class: 'dsa-paradigms-proofs-note', text: 'Three multiplications (34·78, 12·56, 46·134) replace the four of schoolbook; the recursive count for four digits is ' + d.multiplications + '.'})
        );
        const result = el('div', {class: 'dsa-paradigms-proofs-panel'});
        result.append(
          el('p', {class: 'dsa-paradigms-proofs-title', text: 'Result'}),
          Lab.readout({label: '1234 × 5678', value: String(d.value)}).root,
          el('p', {class: 'dsa-paradigms-proofs-note', text: 'The three-product identity is exact: z₂·10⁴ + z₁·10² + z₀ = ' + d.value + '.'})
        );
        stage.append(el('div', {class: 'dsa-paradigms-proofs-panels'}, panel, result), el('p', {class: 'dsa-paradigms-proofs-note', text: 'Each half is split at 10² because both factors have four decimal digits; b·d, a·c and (a+b)(c+d) are the only multiplications.'}));
        return {update: function () {}};
      }

      // power
      const data = M.powerSteps(3, 13);
      const readoutsHost = el('div', {class: 'dsa-paradigms-proofs-readouts'});
      const bitsHost = el('div', {class: 'dsa-paradigms-proofs-bits'});
      const tableHost = el('div', {class: 'ui-scroll'});
      const stepperHost = el('div');
      const legend = Lab.legend([
        {role: 'active', label: 'bit being consumed', glyph: '●'},
        {role: 'inactive', label: 'bit not set', glyph: '○'}
      ]);
      let stepper = null;
      function render(step) {
        const currentBit = step.bit;
        readoutsHost.replaceChildren(
          Lab.readout({label: 'Result', value: String(step.result)}).root,
          Lab.readout({label: 'Base', value: String(step.base)}).root,
          Lab.readout({label: 'Multiplications', value: String(step.multiplications)}).root
        );
        bitsHost.replaceChildren();
        data.bits.forEach(function (bit, i) {
          bitsHost.append(el('span', {class: 'dsa-paradigms-proofs-bit' + (bit ? ' on' : '') + (i === currentBit ? ' role-active' : ''), text: String(bit)}));
        });
        const rows = data.steps.map(function (s, i) {
          return el('tr', {class: i === data.steps.indexOf(step) ? 'role-active' : ''},
            el('td', {text: s.bit === null ? 'start' : 'bit ' + s.bit}),
            el('td', {class: 'num', text: String(s.result)}),
            el('td', {class: 'num', text: String(s.base)}),
            el('td', {class: 'num', text: String(s.multiplications)}));
        });
        tableHost.replaceChildren(el('table', {class: 'dsa-paradigms-proofs-table'},
          el('thead', {}, el('tr', {}, el('th', {text: 'step'}), el('th', {text: 'result'}), el('th', {text: 'base'}), el('th', {text: 'mults'}))),
          el('tbody', {}, rows)));
      }
      stage.append(stepperHost, readoutsHost, el('p', {class: 'dsa-paradigms-proofs-title', text: 'Exponent bits (most significant left)'}), bitsHost, tableHost, legend);
      stepper = Lab.Stepper(stepperHost, {
        frames: data.steps,
        render: render,
        explain: function (step) { return step.status; }
      });
      return {update: function () { render(data.steps[data.steps.length - 1]); }, destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
