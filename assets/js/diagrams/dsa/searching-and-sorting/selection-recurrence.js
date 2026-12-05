/*!
 * Diagram: dsa/searching-and-sorting/selection-recurrence
 * The per-level work of T(n) <= T(n/5) + T(7n/10) + cn: each level is 9/10 of the
 * previous one, so the sum is bounded by 10n.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/selection-recurrence', {
    requires: ['core', 'ui', 'plots', 'dsa-sorting-select'],
    styles: ['dsa/searching-and-sorting/shared', 'dsa/searching-and-sorting/selection-figures'],
    mount: function (stage) {
      const el = Lab.el;
      const S = Lab.dsa.select;
      const state = {n: 400};
      const nSlider = Lab.slider({id: 'dsa-selection-rec-n', label: 'Input size n', min: 100, max: 1000, step: 100, value: state.n,
        format: function (v) { return 'n = ' + v; }});
      const plotHost = el('div', {});
      const plot = new Lab.BarChart(plotHost, {height: 290});
      const totalRead = Lab.readout({label: 'Sum of all levels', value: '—', tone: 'active'});
      const boundRead = Lab.readout({label: 'Bound 10n', value: '—', tone: 'success'});
      const ratioRead = Lab.readout({label: 'Sum / n', value: '—', tone: 'candidate'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function recompute() {
        const n = Number(nSlider.getValue());
        const data = S.momLevels(n);
        const shown = data.levels.slice(0, 12);
        plot.update({
          categories: shown.map(function (level) { return 'L' + level.level; }),
          values: shown.map(function (level) { return level.work; }),
          tones: shown.map(function (_, i) { return i === 0 ? 'active' : 'extra'; }),
          valueDigits: 1,
          yMin: 0,
          legend: [
            {role: 'active', label: 'level 0 work n'},
            {role: 'extra', label: 'each later level × 0.9'}
          ],
          caption: 'First 12 levels at n = ' + n + '; the series is n·(9/10)^i.'
        });
        totalRead.set(data.total.toFixed(1));
        boundRead.set(String(10 * n));
        ratioRead.set((data.total / n).toFixed(3));
        const second = data.levels[1].work;
        status.textContent = 'At n = ' + n + ' the first level costs ' + n + ' units and the second ' + second.toFixed(1) +
          ', a ratio of ' + (second / n).toFixed(2) + '. The geometric sum is bounded by n/(1 − 9/10) = 10n = ' + (10 * n) +
          '; the computed total over all levels is ' + data.total.toFixed(1) + ', or ' + (data.total / n).toFixed(3) + 'n.';
      }

      nSlider.input.addEventListener('input', recompute);

      stage.append(
        el('div', {class: 'dsa-sort-form'}, nSlider.root),
        plotHost,
        el('div', {class: 'dsa-sort-readouts'}, totalRead.root, boundRead.root, ratioRead.root),
        status,
        Lab.legend([
          {role: 'active', label: 'first level, work n', glyph: '●'},
          {role: 'extra', label: 'later level, work 0.9× the previous', glyph: '◆'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
