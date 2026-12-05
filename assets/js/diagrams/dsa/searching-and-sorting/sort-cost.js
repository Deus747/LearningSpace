/*!
 * Diagram: dsa/searching-and-sorting/sort-cost
 * Exact comparison counts of one comparison sort on four input families, against the
 * n log2 n lower-bound reference. All inputs are generated deterministically.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/sort-cost', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-sorting-sorts'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.sorts;
      const FAMILIES = {
        random: 'Seeded random',
        sorted: 'Already sorted',
        reversed: 'Reversed',
        few: 'Three distinct values'
      };
      const state = {kind: 'insertion', family: 'random', n: 64};

      const kindSelect = el('select', {class: 'dsa-sort-select', id: 'dsa-sortcost-kind'},
        S.KINDS.map(function (k) { return el('option', {value: k.id, text: k.label}); }));
      kindSelect.value = state.kind;
      const familySelect = el('select', {class: 'dsa-sort-select', id: 'dsa-sortcost-family'},
        Object.keys(FAMILIES).map(function (key) { return el('option', {value: key, text: FAMILIES[key]}); }));
      familySelect.value = state.family;
      const nSlider = Lab.slider({id: 'dsa-sortcost-n', label: 'Largest n', min: 3, max: 8, step: 1, value: 6,
        format: function (v) { return 'n = ' + Math.pow(2, Number(v)); }});
      const plotHost = el('div', {});
      const plot = new Lab.LinePlot(plotHost, {height: 300});
      const readCount = Lab.readout({label: 'Comparisons at n', value: '—', tone: 'active'});
      const readPer = Lab.readout({label: 'Comparisons / n', value: '—', tone: 'candidate'});
      const readBound = Lab.readout({label: '⌈log₂ n!⌉', value: '—', tone: 'success'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function valuesFor(family, n) {
        if (family === 'sorted') return Array.from({length: n}, function (_, i) { return i + 1; });
        if (family === 'reversed') return Array.from({length: n}, function (_, i) { return n - i; });
        if (family === 'few') return Array.from({length: n}, function (_, i) { return i % 3; });
        const rng = Lab.rng(9001 + n);
        return Array.from({length: n}, function () { return rng.int(0, 4 * n); });
      }

      function recompute() {
        const maxN = Math.pow(2, Number(nSlider.getValue()));
        const points = [];
        const boundPoints = [];
        for (let n = 8; n <= maxN; n *= 2) {
          const values = valuesFor(state.family, n);
          const counts = S.counts(state.kind, values);
          points.push([n, counts.comparisons]);
          let logFact = 0;
          for (let k = 2; k <= n; k += 1) logFact += Math.log2(k);
          boundPoints.push([n, Math.ceil(logFact)]);
        }
        const last = points[points.length - 1];
        let logFact = 0;
        for (let k = 2; k <= last[0]; k += 1) logFact += Math.log2(k);
        const bound = Math.ceil(logFact);
        plot.update({
          series: [
            {name: S.KINDS.filter(function (k) { return k.id === state.kind; })[0].label, points: points, role: 'active', markers: true},
            {name: '⌈log₂ n!⌉ lower bound', points: boundPoints, role: 'success', dashed: true}
          ],
          xLabel: 'n', yLabel: 'comparisons',
          legend: true
        });
        readCount.set(String(last[1]));
        readPer.set((last[1] / last[0]).toFixed(2));
        readBound.set(String(bound));
        const ratio = (last[1] / bound).toFixed(2);
        status.textContent = 'At n = ' + last[0] + ', ' + S.KINDS.filter(function (k) { return k.id === state.kind; })[0].label + ' uses ' + last[1] + ' comparisons, ' + ratio + ' times the ⌈log₂ n!⌉ lower bound ' + bound + '. The reference is the information lower bound, not a prediction of the constant.';
      }

      kindSelect.addEventListener('change', function () { state.kind = kindSelect.value; recompute(); });
      familySelect.addEventListener('change', function () { state.family = familySelect.value; recompute(); });
      nSlider.input.addEventListener('input', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-sortcost-kind'}, el('span', {text: 'Algorithm'}), kindSelect),
          el('label', {class: 'dsa-sort-field', for: 'dsa-sortcost-family'}, el('span', {text: 'Input family'}), familySelect),
          nSlider.root
        ),
        el('div', {class: 'dsa-search-cost-grid'},
          el('div', {}, plotHost),
          el('div', {class: 'dsa-sort-readouts'}, readCount.root, readPer.root, readBound.root)
        ),
        status,
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
