/*!
 * Diagram: dsa/searching-and-sorting/selection-remaining
 * Remaining active size per quickselect round for two pivot rules, on sorted,
 * all-equal and random inputs. The last-element rule is quadratic on sorted input.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/selection-remaining', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-sorting-select'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/selection-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.select;
      const FAMILIES = {sorted: 'Sorted ascending', equal: 'All equal', random: 'Seeded random'};
      const state = {family: 'sorted', n: 32};

      const familySelect = el('select', {class: 'dsa-sort-select', id: 'dsa-selection-rem-family'},
        Object.keys(FAMILIES).map(function (key) { return el('option', {value: key, text: FAMILIES[key]}); }));
      const nSlider = Lab.slider({id: 'dsa-selection-rem-n', label: 'Input size n', min: 8, max: 128, step: 8, value: 32,
        format: function (v) { return 'n = ' + v; }});
      const plotHost = el('div', {});
      const plot = new Lab.LinePlot(plotHost, {height: 300});
      const lastRead = Lab.readout({label: 'Last-element comparisons', value: '—', tone: 'candidate'});
      const middleRead = Lab.readout({label: 'Middle-element comparisons', value: '—', tone: 'success'});
      const quadRead = Lab.readout({label: 'n(n−1)/2', value: '—', tone: 'error'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function valuesFor(family, n) {
        if (family === 'sorted') return Array.from({length: n}, function (_, i) { return i + 1; });
        if (family === 'equal') return new Array(n).fill(1);
        const rng = Lab.rng(500 + n);
        return Array.from({length: n}, function () { return rng.int(0, 4 * n); });
      }

      function recompute() {
        const n = Number(nSlider.getValue());
        const family = familySelect.value;
        const values = valuesFor(family, n);
        const last = S.selectRounds(values, 0, 'last');
        const middle = S.selectRounds(values, 0, 'middle');
        plot.update({
          series: [
            {name: 'last-element pivot', points: last.sizes.map(function (size, i) { return [i + 1, size]; }), role: 'candidate', markers: true},
            {name: 'middle-element pivot', points: middle.sizes.map(function (size, i) { return [i + 1, size]; }), role: 'success', dashed: true, markers: true}
          ],
          xLabel: 'round', yLabel: 'active size',
          legend: true
        });
        lastRead.set(String(last.totalComparisons));
        middleRead.set(String(middle.totalComparisons));
        quadRead.set(String(n * (n - 1) / 2));
        const ratio = middle.totalComparisons > 0 ? (last.totalComparisons / middle.totalComparisons).toFixed(1) : '—';
        status.textContent = 'For ' + FAMILIES[family].toLowerCase() + ' input at n = ' + n + ' and rank 0 (the minimum), the last-element rule makes ' +
          last.totalComparisons + ' comparisons over ' + last.sizes.length + ' rounds; the middle-element rule makes ' + middle.totalComparisons +
          ' over ' + middle.sizes.length + ' rounds, a ratio of ' + ratio + '. The quadratic bound n(n−1)/2 is ' + (n * (n - 1) / 2) + '.';
      }

      familySelect.addEventListener('change', recompute);
      nSlider.input.addEventListener('input', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-selection-rem-family'}, el('span', {text: 'Input family'}), familySelect),
          nSlider.root
        ),
        plotHost,
        el('div', {class: 'dsa-sort-readouts'}, lastRead.root, middleRead.root, quadRead.root),
        status
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
