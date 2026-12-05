/*!
 * Diagram: dsa/python-foundations/counter-scaling
 * Counts an operation as n grows, plots the counts and fits the exponent in
 * log-log space. Counts are formulas, not timings.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/counter-scaling', {
    requires: ['plots', 'ui', 'dsa-foundations'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      const state = {id: 'linear', maxN: 512, log: true};
      let impl = F.SCALING_IMPLEMENTATIONS.filter(function (entry) { return entry.id === state.id; })[0];

      const implSelect = el('select', {
        id: 'dsa-scale-impl', 'aria-label': 'Count model',
        on: {change: function () { state.id = implSelect.value; impl = F.SCALING_IMPLEMENTATIONS.filter(function (entry) { return entry.id === state.id; })[0]; update(); }}
      }, F.SCALING_IMPLEMENTATIONS.map(function (entry) {
        return el('option', {value: entry.id, text: entry.label});
      }));
      const maxSlider = Lab.slider({
        id: 'dsa-scale-max', label: 'Largest n', min: 64, max: 1024, step: 64, value: state.maxN,
        ticks: [64, 256, 512, 1024],
        onInput: function (value) { state.maxN = value; update(); }
      });
      const logBox = el('input', {
        type: 'checkbox', id: 'dsa-scale-log', checked: true,
        on: {change: function () { state.log = logBox.checked; update(); }}
      });
      const logLabel = el('label', {class: 'ui-check', for: 'dsa-scale-log'}, logBox, ' Log-log axes');

      const plotHost = el('div');
      const slopeRead = Lab.readout({label: 'Fitted exponent', value: '—', tone: 'active'});
      const r2Read = Lab.readout({label: 'R²', value: '—', tone: 'success'});
      const lastRead = Lab.readout({label: 'Count at largest n', value: '—', tone: 'candidate'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const plot = new Lab.LinePlot(plotHost, {height: 300, legend: true});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-scale-impl', text: 'Count model'}), implSelect),
          maxSlider.root, logLabel),
        el('div', {class: 'lab-grid'}, slopeRead.root, r2Read.root, lastRead.root),
        plotHost,
        status,
        Lab.legend([
          {role: 'active', label: 'operation count from the formula', glyph: '●'}
        ])
      );

      function ns() {
        const list = [];
        let n = 8;
        while (n <= state.maxN) { list.push(n); n *= 2; }
        if (list[list.length - 1] !== state.maxN) list.push(state.maxN);
        return list;
      }

      function update() {
        const values = ns();
        const raw = values.map(function (n) { return {x: n, y: impl.count(n)}; });
        const fit = F.logLogFit(raw);
        const points = state.log
          ? raw.map(function (p) { return [Math.log10(p.x), Math.log10(Math.max(1, p.y))]; })
          : raw.map(function (p) { return [p.x, p.y]; });
        plot.update({
          series: [{name: impl.label, points: points, role: 'active', markers: true}],
          xLabel: state.log ? 'log₁₀ n' : 'n',
          yLabel: state.log ? 'log₁₀ count' : 'count',
          caption: 'The count is computed by a formula; no wall-clock measurement is involved.'
        });
        slopeRead.set(Lab.fmt(fit.slope, 3), 'active');
        r2Read.set(Lab.fmt(fit.r2, 5), 'success');
        lastRead.set(Lab.fmt(raw[raw.length - 1].y, 0), 'candidate');
        status.textContent = impl.label + ' for n from ' + values[0] + ' to ' + state.maxN +
          ': fitted exponent ' + fit.slope.toFixed(3) + ' with R² ' + fit.r2.toFixed(5) +
          '; count at the largest n is ' + raw[raw.length - 1].y + '.';
      }

      implSelect.value = state.id;
      update();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
