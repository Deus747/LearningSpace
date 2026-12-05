/*!
 * Diagram: dsa/searching-and-sorting/selection-vs-sort
 * Exact comparison counts of quickselect, median of medians and a stable merge sort
 * on the same input; selection stops at the median rank instead of ordering everything.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/selection-vs-sort', {
    requires: ['core', 'ui', 'plots', 'rng', 'dsa-sorting-select'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/selection-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.select;
      const FAMILIES = {random: 'Seeded random', sorted: 'Sorted ascending', equal: 'All equal'};
      const state = {family: 'random', exp: 4};
      const familySelect = el('select', {class: 'dsa-sort-select', id: 'dsa-selection-vs-family'},
        Object.keys(FAMILIES).map(function (key) { return el('option', {value: key, text: FAMILIES[key]}); }));
      const nSlider = Lab.slider({id: 'dsa-selection-vs-n', label: 'Input size n', min: 3, max: 8, step: 1, value: state.exp,
        format: function (v) { return 'n = ' + Math.pow(2, Number(v)); }});
      const plotHost = el('div', {});
      const plot = new Lab.BarChart(plotHost, {height: 300});
      const quickRead = Lab.readout({label: 'Quickselect', value: '—', tone: 'active'});
      const momRead = Lab.readout({label: 'Median of medians', value: '—', tone: 'extra'});
      const mergeRead = Lab.readout({label: 'Merge sort', value: '—', tone: 'success'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function valuesFor(family, n) {
        if (family === 'sorted') return Array.from({length: n}, function (_, i) { return i + 1; });
        if (family === 'equal') return new Array(n).fill(1);
        const rng = Lab.rng(800 + n);
        return Array.from({length: n}, function () { return rng.int(0, 4 * n); });
      }

      function recompute() {
        const n = Math.pow(2, Number(nSlider.getValue()));
        const family = familySelect.value;
        const values = valuesFor(family, n);
        const k = (n - 1) >>> 1;
        const counts = S.selectionCounts(values, k);
        plot.update({
          categories: ['quickselect', 'median of medians', 'merge sort'],
          values: [counts.quickselect, counts.mom, counts.mergeSort],
          tones: ['active', 'extra', 'success'],
          valueDigits: 0,
          yMin: 0,
          legend: [
            {role: 'active', label: 'quickselect, last pivot'},
            {role: 'extra', label: 'median of medians'},
            {role: 'success', label: 'stable merge sort'}
          ],
          caption: 'Comparisons at n = ' + n + ', rank k = ' + k + ' (' + FAMILIES[family].toLowerCase() + ').'
        });
        quickRead.set(String(counts.quickselect));
        momRead.set(String(counts.mom));
        mergeRead.set(String(counts.mergeSort));
        const ratio = counts.quickselect > 0 ? (counts.mergeSort / counts.quickselect).toFixed(2) : '—';
        status.textContent = 'At n = ' + n + ' and rank k = ' + k + ' on ' + FAMILIES[family].toLowerCase() +
          ' input, quickselect makes ' + counts.quickselect + ' comparisons, median of medians ' + counts.mom +
          ' and the merge sort ' + counts.mergeSort + '. Sorting costs ' + ratio + ' times quickselect here; the selection algorithms never order the side they discard.';
      }

      familySelect.addEventListener('change', recompute);
      nSlider.input.addEventListener('input', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-selection-vs-family'}, el('span', {text: 'Input family'}), familySelect),
          nSlider.root
        ),
        plotHost,
        el('div', {class: 'dsa-sort-readouts'}, quickRead.root, momRead.root, mergeRead.root),
        status
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
