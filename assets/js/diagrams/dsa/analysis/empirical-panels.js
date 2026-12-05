/*!
 * Diagram: dsa/analysis/empirical-panels
 * Views: ratio | fit | bias | limits  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/empirical-panels', {
    requires: ['plots', 'ui', 'dsa-analysis-empirical'],
    styles: ['dsa/analysis/analysis-panels'],
    mount: function (host, ctx) {
      const E = Lab.dsa.empirical;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'ratio';
      const log10 = Math.log10;

      function modelSelect(id, value, ids) {
        return el('select', {id: id, 'aria-label': 'Count model'},
          ids.map(function (modelId) {
            const model = E.MODELS.filter(function (entry) { return entry.id === modelId; })[0];
            return el('option', {value: modelId, text: model.label});
          })
        );
      }

      if (view === 'ratio') {
        const state = {id: 'quadraticPlus', exp: 10};
        const select = modelSelect('dsa-emp-ratio-model', state.id, ['linear', 'linearithmic', 'quadratic', 'quadraticPlus', 'quadraticPlus100', 'log']);
        select.value = state.id;
        select.addEventListener('change', function () { state.id = select.value; update(); });
        const expSlider = Lab.slider({
          id: 'dsa-emp-ratio-exp', label: 'Largest n = 2^e', min: 6, max: 16, step: 1, value: state.exp,
          ticks: [{value: 6, label: '64'}, {value: 10, label: '1,024'}, {value: 16, label: '65,536'}],
          onInput: function (value) { state.exp = value; update(); }
        });
        const plotHost = el('div');
        const readRatio = Lab.readout({label: 'Ratio at largest n', value: '—', tone: 'active'});
        const readLimit = Lab.readout({label: 'Limit 2^k', value: '—', tone: 'candidate'});
        const readGap = Lab.readout({label: 'Gap to the limit', value: '—', tone: 'extra'});
        const readImplied = Lab.readout({label: 'Implied exponent', value: '—', tone: 'success'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 230, legend: false});

        function update() {
          const nMax = Math.pow(2, state.exp);
          const ns = E.rangeNs(8, nMax);
          const rows = E.ratioSeries(state.id, ns);
          const model = E.MODELS.filter(function (entry) { return entry.id === state.id; })[0];
          const last = rows[rows.length - 1];
          plot.update({
            series: [
              {name: 'T(2n) / T(n)', points: rows.map(function (row) { return [log10(row.n), row.ratio]; }), role: 'active', markers: true},
              {name: 'limit ' + model.limit, points: [[log10(ns[0]), model.limit], [log10(ns[ns.length - 1]), model.limit]], role: 'candidate', dashed: true}
            ],
            xLabel: 'log₁₀ n', yLabel: 'T(2n) / T(n)',
            legend: [],
            caption: 'Each point is the ratio of the count at 2n to the count at n; the dashed line is the leading-term limit.'
          });
          readRatio.set(last.ratio.toFixed(4), 'active');
          readLimit.set(String(model.limit), 'candidate');
          readGap.set(Math.abs(model.limit - last.ratio).toFixed(4), 'extra');
          readImplied.set(last.implied.toFixed(4), 'success');
          status.textContent = model.label + ', n = ' + ns[0] + '…' + nMax + ': the ratio rises to ' +
            last.ratio.toFixed(4) + ' against the limit ' + model.limit + '; the implied exponent is ' + last.implied.toFixed(4) + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-emp-ratio-model', text: 'Count model'}), select),
            expSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readRatio.root, readLimit.root, readGap.root, readImplied.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'active', label: 'ratio T(2n)/T(n)', glyph: '●'},
            {role: 'candidate', label: 'leading-term limit 2^k', glyph: '┈'}
          ])
        );
        update();
        return;
      }

      if (view === 'fit') {
        const state = {id: 'quadraticPlus', exp: 8};
        const select = modelSelect('dsa-emp-fit-model', state.id, ['quadraticPlus', 'quadratic', 'linearithmic', 'quadraticPlus100']);
        select.value = state.id;
        select.addEventListener('change', function () { state.id = select.value; update(); });
        const expSlider = Lab.slider({
          id: 'dsa-emp-fit-exp', label: 'Largest n = 2^e', min: 6, max: 12, step: 1, value: state.exp,
          ticks: [{value: 6, label: '64'}, {value: 8, label: '256'}, {value: 12, label: '4,096'}],
          onInput: function (value) { state.exp = value; update(); }
        });
        const topHost = el('div');
        const residualHost = el('div');
        const readSlope = Lab.readout({label: 'Fitted exponent', value: '—', tone: 'active'});
        const readR2 = Lab.readout({label: 'R²', value: '—', tone: 'candidate'});
        const readResidual = Lab.readout({label: 'Largest |residual|', value: '—', tone: 'extra'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const top = new Lab.LinePlot(topHost, {height: 220, legend: false});
        const residual = new Lab.BarChart(residualHost, {height: 125});

        function update() {
          const nMax = Math.pow(2, state.exp);
          const ns = E.rangeNs(8, nMax);
          const result = E.fitModel(state.id, ns);
          const model = E.MODELS.filter(function (entry) { return entry.id === state.id; })[0];
          const fitPoints = result.rows.map(function (row) {
            return [log10(row.x), (result.intercept + result.slope * Math.log(row.x)) / Math.LN10];
          });
          top.update({
            series: [
              {name: 'log₁₀ count', points: result.rows.map(function (row) { return [log10(row.x), log10(row.y)]; }), role: 'active', markers: true},
              {name: 'least-squares line', points: fitPoints, role: 'candidate', dashed: true}
            ],
            xLabel: 'log₁₀ n', yLabel: 'log₁₀ count',
            legend: [],
            caption: 'The slope of the fitted line estimates the exponent; points are the counts at powers of two.'
          });
          const maxAbs = Math.max.apply(null, result.rows.map(function (row) { return Math.abs(row.residual); }));
          const headroom = maxAbs > 0 ? maxAbs * 1.35 : 0.001;
          residual.update({
            categories: result.rows.map(function (row) { return String(row.x); }),
            values: result.rows.map(function (row) { return row.residual; }),
            tones: result.rows.map(function (row) { return row.residual >= 0 ? 'extra' : 'candidate'; }),
            yMin: -headroom,
            yMax: headroom,
            valueDigits: 4,
            legend: [],
            caption: 'Residual = log count − fitted log count.'
          });
          readSlope.set(result.slope.toFixed(4), 'active');
          readR2.set(result.r2.toFixed(6), 'candidate');
          readResidual.set(result.maxAbsResidual.toFixed(4), 'extra');
          status.textContent = model.label + ', n = ' + ns[0] + '…' + nMax + ': fitted exponent ' + result.slope.toFixed(4) +
            ', R² = ' + result.r2.toFixed(6) + ', largest residual ' + result.maxAbsResidual.toFixed(4) + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-emp-fit-model', text: 'Count model'}), select),
            expSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readSlope.root, readR2.root, readResidual.root),
          el('div', {class: 'dsa-analysis-split'}, topHost, residualHost),
          status,
          Lab.legend([
            {role: 'active', label: 'log-log counts', glyph: '●'},
            {role: 'candidate', label: 'fit and negative residuals', glyph: '┈'},
            {role: 'extra', label: 'positive residuals', glyph: '+'}
          ])
        );
        update();
        return;
      }

      if (view === 'bias') {
        const ranges = [
          {id: '8-32', label: '8 – 32 (narrow)', min: 8, max: 32},
          {id: '8-256', label: '8 – 256', min: 8, max: 256},
          {id: '8-4096', label: '8 – 4,096', min: 8, max: 4096},
          {id: '256-1024', label: '256 – 1,024', min: 256, max: 1024}
        ];
        const state = {id: 'quadraticPlus100', range: '8-32'};
        const select = modelSelect('dsa-emp-bias-model', state.id, ['quadraticPlus', 'quadraticPlus100']);
        select.value = state.id;
        select.addEventListener('change', function () { state.id = select.value; update(); });
        const rangeSelect = el('select', {id: 'dsa-emp-bias-range', 'aria-label': 'Fitting range'},
          ranges.map(function (range) { return el('option', {value: range.id, text: range.label}); }));
        rangeSelect.value = state.range;
        rangeSelect.addEventListener('change', function () { state.range = rangeSelect.value; update(); });
        const plotHost = el('div');
        const readSlope = Lab.readout({label: 'Fitted exponent', value: '—', tone: 'active'});
        const readTrue = Lab.readout({label: 'Leading exponent', value: '2.0000', tone: 'candidate'});
        const readBias = Lab.readout({label: 'Bias (fit − leading)', value: '—', tone: 'error'});
        const readR2 = Lab.readout({label: 'R²', value: '—', tone: 'extra'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 230, legend: false});

        function update() {
          const range = ranges.filter(function (entry) { return entry.id === state.range; })[0];
          const result = E.biasSeries(state.id, range.min, range.max);
          const model = E.MODELS.filter(function (entry) { return entry.id === state.id; })[0];
          const points = result.fit.rows;
          const fitPoints = points.map(function (row) {
            return [log10(row.x), (result.fit.intercept + result.fit.slope * Math.log(row.x)) / Math.LN10];
          });
          plot.update({
            series: [
              {name: 'log₁₀ count', points: points.map(function (row) { return [log10(row.x), log10(row.y)]; }), role: 'active', markers: true},
              {name: 'fitted line, slope ' + result.slope.toFixed(4), points: fitPoints, role: 'candidate', dashed: true}
            ],
            xLabel: 'log₁₀ n', yLabel: 'log₁₀ count',
            legend: [],
            caption: 'A positive lower-order term bends the log-log curve downward as n grows, so a narrow low range biases the fitted exponent below the leading exponent.'
          });
          readSlope.set(result.slope.toFixed(4), 'active');
          readTrue.set('2.0000', 'candidate');
          readBias.set((result.slope - 2).toFixed(4), 'error');
          readR2.set(result.fit.r2.toFixed(6), 'extra');
          status.textContent = model.label + ' on ' + range.label + ': fitted exponent ' + result.slope.toFixed(4) +
            ', bias ' + (result.slope - 2).toFixed(4) + '; true leading exponent 2.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-emp-bias-model', text: 'Count model'}), select),
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-emp-bias-range', text: 'Fitting range'}), rangeSelect)),
          el('div', {class: 'dsa-analysis-readouts'}, readSlope.root, readTrue.root, readBias.root, readR2.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'active', label: 'measured counts', glyph: '●'},
            {role: 'candidate', label: 'fitted line', glyph: '┈'}
          ])
        );
        update();
        return;
      }

      if (view === 'convergence') {
        const state = {exp: 12};
        const expSlider = Lab.slider({
          id: 'dsa-emp-conv-exp', label: 'Largest n = 2^e', min: 4, max: 16, step: 1, value: state.exp,
          ticks: [{value: 4, label: '16'}, {value: 8, label: '256'}, {value: 12, label: '4,096'}, {value: 16, label: '65,536'}],
          onInput: function (value) { state.exp = value; update(); }
        });
        const plotHost = el('div');
        const readPlain = Lab.readout({label: 'Fitted, n² + n', value: '—', tone: 'active'});
        const readHeavy = Lab.readout({label: 'Fitted, n² + 100n', value: '—', tone: 'extra'});
        const readLimit = Lab.readout({label: 'Leading exponent', value: '2.0000', tone: 'candidate'});
        const readGap = Lab.readout({label: 'Gap of n² + 100n', value: '—', tone: 'error'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 220, legend: false});

        function seriesFor(id) {
          const points = [];
          for (let e = 4; e <= 16; e += 1) {
            points.push([e, E.biasSeries(id, 8, Math.pow(2, e)).slope]);
          }
          return points;
        }

        function update() {
          const plain = seriesFor('quadraticPlus');
          const heavy = seriesFor('quadraticPlus100');
          const at = function (points) { return points[state.exp - 4][1]; };
          plot.update({
            series: [
              {name: 'n² + n', points: plain, role: 'active', markers: true},
              {name: 'n² + 100n', points: heavy, role: 'extra', markers: true}
            ],
            hlines: [{y: 2, label: 'leading exponent 2', role: 'candidate'}],
            vlines: [{x: state.exp, role: 'inactive'}],
            xLabel: 'largest n = 2^e', yLabel: 'fitted exponent',
            caption: 'Each point refits the same model on 8…2^e; the estimate climbs toward 2 as the range widens.'
          });
          readPlain.set(at(plain).toFixed(4), 'active');
          readHeavy.set(at(heavy).toFixed(4), 'extra');
          readLimit.set('2.0000', 'candidate');
          readGap.set((2 - at(heavy)).toFixed(4), 'error');
          status.textContent = 'Largest n = ' + Math.pow(2, state.exp) + ': n²+n fits ' + at(plain).toFixed(4) +
            ', n²+100n fits ' + at(heavy).toFixed(4) + ' against the leading exponent 2.';
        }

        host.append(
          expSlider.root,
          el('div', {class: 'dsa-analysis-readouts'}, readPlain.root, readHeavy.root, readLimit.root, readGap.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'active', label: 'n² + n', glyph: '●'},
            {role: 'extra', label: 'n² + 100n', glyph: '◆'},
            {role: 'candidate', label: 'leading exponent 2', glyph: '┈'}
          ])
        );
        update();
        return;
      }

      if (view === 'limits') {
        const state = {exp: 12};
        const expSlider = Lab.slider({
          id: 'dsa-emp-limits-exp', label: 'Largest n = 2^e', min: 9, max: 20, step: 1, value: state.exp,
          ticks: [{value: 8, label: '256'}, {value: 12, label: '4,096'}, {value: 20, label: '1,048,576'}],
          onInput: function (value) { state.exp = value; update(); }
        });
        const plotHost = el('div');
        const readLog = Lab.readout({label: 'Fitted exponent, log₂ n', value: '—', tone: 'error'});
        const readPower = Lab.readout({label: 'Fitted exponent, power', value: '—', tone: 'candidate'});
        const readRatio = Lab.readout({label: 'Power ÷ log at largest n', value: '—', tone: 'extra'});
        const readWidth = Lab.readout({label: 'Range width (doublings)', value: '—', tone: 'active'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 230, legend: false});

        function update() {
          const nMax = Math.pow(2, state.exp);
          const model = E.hiddenLog(256, nMax);
          plot.update({
            series: [
              {name: 'log₂ n', points: model.rows.map(function (row) { return [log10(row.n), log10(row.logValue)]; }), role: 'active', markers: true},
              {name: 'n^' + model.logSlope.toFixed(4), points: model.rows.map(function (row) { return [log10(row.n), log10(row.powerValue)]; }), role: 'candidate', dashed: true}
            ],
            xLabel: 'log₁₀ n', yLabel: 'log₁₀ value',
            legend: [],
            caption: 'The power is anchored to the logarithm at the left edge and uses the logarithm’s fitted slope.'
          });
          readLog.set(model.logSlope.toFixed(4), 'error');
          readPower.set(model.powerSlope.toFixed(4), 'candidate');
          readRatio.set(model.endRatio.toFixed(4), 'extra');
          readWidth.set(String(Math.log2(nMax) - 8), 'active');
          status.textContent = 'n = 256…' + nMax + ': log slope ' + model.logSlope.toFixed(4) +
            ', matched power slope ' + model.powerSlope.toFixed(4) + ', endpoint ratio ' + model.endRatio.toFixed(4) + '.';
        }

        host.append(
          expSlider.root,
          el('div', {class: 'dsa-analysis-readouts'}, readLog.root, readPower.root, readRatio.root, readWidth.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'active', label: 'log₂ n', glyph: '●'},
            {role: 'candidate', label: 'power with the same finite-range slope', glyph: '┈'}
          ])
        );
        update();
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
