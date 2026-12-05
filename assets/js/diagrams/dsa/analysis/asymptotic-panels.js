/*!
 * Diagram: dsa/analysis/asymptotic-panels
 * Views: sandwich | ladder | sumrule | race  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/asymptotic-panels', {
    requires: ['plots', 'ui', 'dsa-analysis-asymptotic'],
    styles: ['dsa/analysis/asymptotic-panels'],
    mount: function (host, ctx) {
      const A = Lab.dsa.asymptotic;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'sandwich';

      if (view === 'sandwich') {
        const c1 = Lab.slider({id: 'dsa-asym-c1', label: 'lower constant c₁', min: 0.1, max: 1, step: 0.1, value: 0.5, ticks: [0.1, 0.5, 1], onInput: function () { update(); }});
        const c2 = Lab.slider({id: 'dsa-asym-c2', label: 'upper constant c₂', min: 1, max: 3, step: 0.25, value: 2, ticks: [1, 2, 3], onInput: function () { update(); }});
        const plotHost = el('div');
        const readHolds = Lab.readout({label: 'Sandwich holds on n ≤ 16', value: 'Yes', tone: 'success'});
        const readBand = Lab.readout({label: 'Band', value: '[0.5, 2]·n²', tone: 'candidate'});
        const plot = new Lab.LinePlot(plotHost, {height: 280, legend: true});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function update() {
          const lo = c1.getValue();
          const hi = Math.max(lo, c2.getValue());
          const model = A.sandwichModel('n2', 'n2', lo, hi, 1, 16);
          plot.update({
            series: [
              {name: 'c₁·g', points: model.rows.map(function (r) { return [r.n, r.lower]; }), role: 'candidate', dashed: true},
              {name: 'f = g = n²', points: model.rows.map(function (r) { return [r.n, r.f]; }), role: 'active'},
              {name: 'c₂·g', points: model.rows.map(function (r) { return [r.n, r.upper]; }), role: 'extra', dashed: true}
            ],
            xLabel: 'n', yLabel: 'value',
            caption: 'The two dashed envelopes bracket f; the claim is that f stays between them for every n ≥ n₀.'
          });
          readHolds.set(model.holds ? 'Yes' : 'No', model.holds ? 'success' : 'error');
          readBand.set('[' + lo + ', ' + hi + ']·n²', 'candidate');
          status.textContent = 'With c₁ = ' + lo + ' and c₂ = ' + hi + ', the sandwich ' + (model.holds ? 'holds' : 'fails') + ' for n = 1..16.';
        }

        host.append(
          el('div', {class: 'ui-controls'}, c1.root, c2.root),
          el('div', {class: 'dsa-asym-readout'}, readHolds.root, readBand.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'active', label: 'f(n) = n²', glyph: '●'},
            {role: 'candidate', label: 'lower envelope c₁·g', glyph: '┄'},
            {role: 'extra', label: 'upper envelope c₂·g', glyph: '┄'}
          ])
        );
        update();
        return;
      }

      if (view === 'ladder') {
        const rows = A.ladderRows(20);
        const chain = el('div', {class: 'dsa-asym-ladder'});
        rows.forEach(function (row, index) {
          chain.appendChild(el('div', {class: 'dsa-asym-ladder-row'},
            el('div', {class: 'dsa-asym-ladder-fn role-' + (index % 2 === 0 ? 'active' : 'extra')},
              el('span', {class: 'dsa-asym-ladder-name', text: row.smallerLabel}),
              el('span', {class: 'dsa-asym-ladder-relation', text: '≪'}),
              el('span', {class: 'dsa-asym-ladder-name', text: row.largerLabel})),
            el('div', {class: 'dsa-asym-ladder-cross', text: 'first all-later strict n: ' + row.first})));
        });
        host.append(
          el('div', {class: 'dsa-asym-ladder-head'}, 'Each arrow means the left function is eventually smaller; the value is the first n from which every larger index keeps the strict inequality.'),
          chain,
          Lab.legend([
            {role: 'active', label: 'alternating rung: upper function', glyph: '●'},
            {role: 'extra', label: 'alternating rung: next function', glyph: '◆'}
          ])
        );
        return;
      }

      if (view === 'sumrule') {
        const model = A.sumRule(16);
        const plotHost = el('div');
        const readRatio = Lab.readout({label: 'Ratio at n = 16', value: model.rows[15].ratio.toFixed(3), tone: 'candidate'});
        const readTotal = Lab.readout({label: 'n² + 3n + 5 at n = 16', value: String(model.rows[15].total), tone: 'active'});
        const plot = new Lab.LinePlot(plotHost, {height: 260, legend: true});
        plot.update({
          series: [
            {name: 'n² + 3n + 5', points: model.rows.map(function (r) { return [r.n, r.total]; }), role: 'active'},
            {name: 'n² (dominant term)', points: model.rows.map(function (r) { return [r.n, r.dominant]; }), role: 'candidate', dashed: true}
          ],
          xLabel: 'n', yLabel: 'value',
          caption: 'The lower-order terms change the constant, not the growth class; the ratio tends to 1.'
        });
        host.append(
          el('div', {class: 'dsa-asym-readout'}, readTotal.root, readRatio.root),
          plotHost,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'At n = 1 the ratio is ' + model.rows[0].ratio.toFixed(3) + '; at n = 16 it is ' + model.rows[15].ratio.toFixed(3) + '. The extra terms are a constant fraction at small n and vanish relative to n².'}),
          Lab.legend([
            {role: 'active', label: 'full expression n² + 3n + 5', glyph: '●'},
            {role: 'candidate', label: 'dominant term n²', glyph: '┄'}
          ])
        );
        return;
      }

      if (view === 'race') {
        const ids = ['n', 'nlog', 'n2', 'twoPow'];
        const ns = [];
        for (let n = 1; n <= 16; n += 1) ns.push(n);
        const series = A.growthRace(ids, ns);
        const plotHost = el('div');
        const plot = new Lab.LinePlot(plotHost, {height: 300, legend: true});
        const roles = ['active', 'candidate', 'extra', 'error'];
        plot.update({
          series: series.map(function (s, index) {
            return {name: s.label, points: s.points.map(function (p) { return [Math.log10(p[0]), Math.log10(Math.max(1, p[1]))]; }), role: roles[index], markers: true};
          }),
          xLabel: 'log₁₀ n', yLabel: 'log₁₀ value',
          caption: 'A log-log race separates polynomial growth into straight lines of different slopes; 2ⁿ curves upward.'
        });
        host.append(
          plotHost,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'At n = 16: n = 16, n log₂ n = 64, n² = 256, 2ⁿ = 65536.'}),
          Lab.legend([
            {role: 'active', label: 'n', glyph: '●'},
            {role: 'candidate', label: 'n log₂ n', glyph: '◆'},
            {role: 'extra', label: 'n²', glyph: '▣'},
            {role: 'error', label: '2ⁿ', glyph: '▲'}
          ])
        );
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
