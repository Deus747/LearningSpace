/*!
 * Diagram: dsa/analysis/recurrence-panels
 * Views: cases | plane | substitution | karatsuba | levels  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/recurrence-panels', {
    requires: ['plots', 'ui', 'dsa-analysis', 'dsa-analysis-recurrences'],
    styles: ['dsa/analysis/recurrence-panels', 'dsa/analysis/analysis-panels'],
    mount: function (host, ctx) {
      const R = Lab.dsa.recurrences;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'cases';

      if (view === 'cases') {
        const nSlider = Lab.slider({
          id: 'dsa-rec-cases-n', label: 'n = 2^k', min: 2, max: 5, step: 1, value: 3,
          ticks: [{value: 2, label: '4'}, {value: 3, label: '8'}, {value: 4, label: '16'}, {value: 5, label: '32'}],
          onInput: function () { update(); }
        });
        const grid = el('div', {class: 'dsa-analysis-cases'});
        const cards = R.caseComparison(8);
        const charts = [];
        const totals = [];
        const ratios = [];
        cards.forEach(function (card) {
          const chartHost = el('div');
          const total = Lab.readout({label: 'Tree total', value: '—', tone: 'success'});
          const ratio = Lab.readout({label: 'Largest ÷ smallest level', value: '—', tone: 'candidate'});
          const chart = new Lab.BarChart(chartHost, {height: 190});
          charts.push(chart);
          totals.push(total);
          ratios.push(ratio);
          grid.append(el('section', {class: 'dsa-analysis-case'},
            el('h4', {class: 'dsa-analysis-case-title', text: card.label}),
            el('p', {class: 'dsa-analysis-case-expression'}, el('code', {text: card.expression})),
            chartHost,
            el('div', {class: 'dsa-analysis-case-readouts'}, total.root, ratio.root)
          ));
        });
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function update() {
          const n = Math.pow(2, nSlider.getValue());
          const rows = R.caseComparison(n);
          rows.forEach(function (row, index) {
            const max = Math.max.apply(null, row.costs);
            charts[index].update({
              categories: row.costs.map(function (_, level) { return 'L' + level; }),
              values: row.costs,
              tones: row.costs.map(function (cost, level) {
                if (level === 0) return 'active';
                if (cost === max) return 'success';
                return 'extra';
              }),
              valueDigits: 0,
              legend: [],
              caption: 'Bar height = nodes × cost per node at that depth.'
            });
            totals[index].set(String(row.total), 'success');
            ratios[index].set(row.largestOverSmallest.toFixed(2), 'candidate');
          });
          status.textContent = 'n = ' + n + ': case 1 costs ' + rows[0].costs.join(', ') +
            '; case 2 costs ' + rows[1].costs.join(', ') + '; case 3 costs ' + rows[2].costs.join(', ') + '.';
        }

        host.append(
          nSlider.root,
          grid,
          status,
          Lab.legend([
            {role: 'active', label: 'root level', glyph: '●'},
            {role: 'success', label: 'largest non-root level', glyph: '◆'},
            {role: 'extra', label: 'other levels', glyph: '·'}
          ])
        );
        update();
        return;
      }

      if (view === 'plane') {
        const aSlider = Lab.slider({id: 'dsa-rec-a', label: 'a (subproblems)', min: 1, max: 8, step: 1, value: 7, ticks: [1, 2, 4, 8], onInput: function () { draw(); }});
        const bSlider = Lab.slider({id: 'dsa-rec-b', label: 'b (shrink factor)', min: 2, max: 4, step: 1, value: 2, ticks: [2, 3, 4], onInput: function () { draw(); }});
        const qSlider = Lab.slider({id: 'dsa-rec-q', label: 'q in f(n) = n^q', min: 0, max: 3, step: 0.25, value: 2, ticks: [0, 1, 2, 3], onInput: function () { draw(); }});
        const svgHost = el('div', {class: 'dsa-rec-plane'});
        const readP = Lab.readout({label: 'p = log_b a', value: '—', tone: 'candidate'});
        const readRatio = Lab.readout({label: 'growth ratio a / b^q', value: '—', tone: 'candidate'});
        const readCase = Lab.readout({label: 'Master case', value: '—', tone: 'active'});
        const readRegion = Lab.readout({label: 'Region', value: '—', tone: 'success'});
        const width = 620;
        const height = 340;
        const pad = 52;
        const sx = function (p) { return pad + (p / 3) * (width - 2 * pad); };
        const sy = function (q) { return height - pad - (q / 3) * (height - 2 * pad); };
        const svg = Lab.svg('svg', {viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'Master-theorem plane with the marker at p, q'});
        svgHost.appendChild(svg);
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function draw() {
          const model = R.masterPlane(aSlider.getValue(), bSlider.getValue(), qSlider.getValue());
          Lab.clear(svg);
          svg.appendChild(Lab.svg('rect', {x: pad, y: pad, width: width - 2 * pad, height: height - 2 * pad, class: 'dsa-rec-plane-frame'}));
          // q < p is the leaf region: below the diagonal, toward the bottom-right.
          svg.appendChild(Lab.svg('polygon', {
            points: sx(0) + ',' + sy(0) + ' ' + sx(3) + ',' + sy(0) + ' ' + sx(3) + ',' + sy(3),
            class: 'dsa-rec-plane-region is-leaf'
          }));
          // q > p is the root region: above the diagonal, toward the top-left.
          svg.appendChild(Lab.svg('polygon', {
            points: sx(0) + ',' + sy(0) + ' ' + sx(0) + ',' + sy(3) + ' ' + sx(3) + ',' + sy(3),
            class: 'dsa-rec-plane-region is-root'
          }));
          svg.appendChild(Lab.svg('line', {x1: sx(0), y1: sy(0), x2: sx(3), y2: sy(3), class: 'dsa-rec-plane-line'}));
          for (let tick = 0; tick <= 3; tick += 1) {
            svg.appendChild(Lab.svg('text', {x: sx(tick), y: height - pad + 20, class: 'dsa-rec-plane-axis', 'text-anchor': 'middle', text: String(tick)}));
            svg.appendChild(Lab.svg('text', {x: pad - 16, y: sy(tick) + 4, class: 'dsa-rec-plane-axis', 'text-anchor': 'end', text: String(tick)}));
          }
          svg.appendChild(Lab.svg('line', {x1: sx(model.p), y1: sy(0), x2: sx(model.p), y2: sy(model.q), class: 'dsa-rec-plane-guide'}));
          svg.appendChild(Lab.svg('line', {x1: sx(0), y1: sy(model.q), x2: sx(model.p), y2: sy(model.q), class: 'dsa-rec-plane-guide'}));
          svg.appendChild(Lab.svg('circle', {cx: sx(model.p), cy: sy(model.q), r: 9, class: 'dsa-rec-plane-marker role-active'}));
          svg.appendChild(Lab.svg('text', {
            x: sx(model.p) + (model.p > 2.2 ? -14 : 14), y: sy(model.q) + 26,
            class: 'dsa-rec-plane-label', 'text-anchor': model.p > 2.2 ? 'end' : 'start',
            text: 'a=' + model.a + ', b=' + model.b + ', q=' + model.q
          }));
          svg.appendChild(Lab.svg('text', {x: sx(1.55), y: sy(0.58), class: 'dsa-rec-plane-region-label', text: 'leaves dominate (q < p)'}));
          svg.appendChild(Lab.svg('text', {x: sx(0.12), y: sy(2.42), class: 'dsa-rec-plane-region-label', text: 'root dominates (q > p)'}));
          svg.appendChild(Lab.svg('text', {x: sx(2.28), y: sy(2.48), class: 'dsa-rec-plane-region-label', text: 'q = p'}));
          svg.appendChild(Lab.svg('text', {x: width / 2, y: height - 12, class: 'dsa-rec-plane-axis', 'text-anchor': 'middle', text: 'p = log_b a'}));
          svg.appendChild(Lab.svg('text', {x: 14, y: pad - 14, class: 'dsa-rec-plane-axis', text: 'q'}));
          readP.set(model.p.toFixed(3), 'candidate');
          readRatio.set(model.growthRatio.toFixed(3), 'candidate');
          readCase.set('Case ' + model.caseNumber, 'active');
          readRegion.set(model.relation, 'success');
          status.textContent = 'Marker at (p, q) = (' + model.p.toFixed(3) + ', ' + model.q + '), ' +
            (model.relation === 'levels balance' ? 'on' : model.relation === 'leaves dominate' ? 'below' : 'above') +
            ' the diagonal; a / b^q = ' + model.growthRatio.toFixed(3) + ', so master case ' + model.caseNumber + ' applies.';
        }

        host.append(
          el('div', {class: 'ui-controls'}, aSlider.root, bSlider.root, qSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readP.root, readRatio.root, readCase.root, readRegion.root),
          svgHost,
          status,
          Lab.legend([
            {role: 'active', label: 'marker at (p, q)', glyph: '●'},
            {role: 'candidate', label: 'guides to the axes', glyph: '┊'},
            {role: 'success', label: 'balanced diagonal q = p', glyph: '╱'},
            {role: 'extra', label: 'leaf-dominated region (case 1)', glyph: '▨'}
          ])
        );
        draw();
        return;
      }

      if (view === 'substitution') {
        const frames = R.substitutionFrames();
        const equationHost = el('div', {class: 'dsa-rec-equation'});
        const stepHost = el('div');
        const readK = Lab.readout({label: 'k', value: '0', tone: 'candidate'});
        const readN = Lab.readout({label: 'n = 2^k', value: '1', tone: 'active'});
        const readValue = Lab.readout({label: 'T(n)', value: '1', tone: 'success'});

        const stepper = Lab.Stepper(stepHost, {
          frames: frames,
          labels: {prev: 'Previous k', next: 'Next k', reset: 'Back to the base case'},
          render: function (frame) {
            equationHost.textContent = frame.equation;
            readK.set(String(frame.k), 'candidate');
            readN.set(String(frame.n), 'active');
            readValue.set(String(frame.value), 'success');
          },
          explain: function (frame) { return frame.note; }
        });
        stepper.goTo(0);
        host.append(
          equationHost,
          el('div', {class: 'dsa-analysis-readouts'}, readK.root, readN.root, readValue.root),
          stepHost,
          Lab.legend([
            {role: 'candidate', label: 'induction index k', glyph: '◆'},
            {role: 'active', label: 'input size n = 2^k', glyph: '●'},
            {role: 'success', label: 'closed form n log₂ n + n', glyph: 'Σ'}
          ])
        );
        return;
      }

      if (view === 'karatsuba') {
        const depthSlider = Lab.slider({id: 'dsa-rec-kdepth', label: 'recursion depth L', min: 0, max: 6, step: 1, value: 4,
          ticks: [0, 2, 4, 6], onInput: function () { update(); }});
        const plotHost = el('div');
        const readSchool = Lab.readout({label: 'Schoolbook 4^L', value: '—', tone: 'error'});
        const readKara = Lab.readout({label: 'Karatsuba 3^L', value: '—', tone: 'success'});
        const readRatio = Lab.readout({label: 'Schoolbook ÷ Karatsuba', value: '—', tone: 'candidate'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 250, legend: false});

        function update() {
          const depth = depthSlider.getValue();
          const shown = R.karatsubaCounts(depth);
          plot.update({
            series: [
              {name: 'schoolbook 4^L', points: shown.rows.map(function (row) { return [row.depth, row.schoolbook]; }), role: 'error', markers: true},
              {name: 'Karatsuba 3^L', points: shown.rows.map(function (row) { return [row.depth, row.karatsuba]; }), role: 'success', markers: true}
            ],
            xLabel: 'recursion depth L (n = 2^L digits)', yLabel: 'base multiplications',
            legend: [],
            caption: 'Base multiplications only; the combine step adds O(n) additions at each level.'
          });
          readSchool.set(String(shown.final.schoolbook), 'error');
          readKara.set(String(shown.final.karatsuba), 'success');
          readRatio.set(shown.ratio.toFixed(3), 'candidate');
          status.textContent = 'At depth L = ' + depth + ': schoolbook ' + shown.final.schoolbook +
            ', Karatsuba ' + shown.final.karatsuba + ', ratio ' + shown.ratio.toFixed(3) + '.';
        }

        host.append(
          depthSlider.root,
          el('div', {class: 'dsa-analysis-readouts'}, readSchool.root, readKara.root, readRatio.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'error', label: 'schoolbook 4^L', glyph: '■'},
            {role: 'success', label: 'Karatsuba 3^L', glyph: '●'}
          ])
        );
        update();
        return;
      }

      if (view === 'levels') {
        const presets = [
          {id: 'merge', label: 'merge sort: 2T(n/2) + n', a: 2, b: 2, q: 1},
          {id: 'binary', label: 'binary search: T(n/2) + 1', a: 1, b: 2, q: 0},
          {id: 'karatsuba', label: 'Karatsuba: 3T(n/2) + n', a: 3, b: 2, q: 1},
          {id: 'strassen', label: 'Strassen: 7T(n/2) + n²', a: 7, b: 2, q: 2}
        ];
        const select = el('select', {id: 'dsa-rec-preset', 'aria-label': 'Recurrence'},
          presets.map(function (preset) { return el('option', {value: preset.id, text: preset.label}); }));
        const initialPreset = (ctx.props && ctx.props.preset) || 'merge';
        if (presets.some(function (preset) { return preset.id === initialPreset; })) select.value = initialPreset;
        const nSlider = Lab.slider({id: 'dsa-rec-n', label: 'n (a power of b)', min: 1, max: 5, step: 1, value: 3,
          ticks: [{value: 1, label: '2'}, {value: 2, label: '4'}, {value: 3, label: '8'}, {value: 4, label: '16'}, {value: 5, label: '32'}],
          onInput: function () { update(); }});
        const plotHost = el('div');
        const readTotal = Lab.readout({label: 'Total tree cost', value: '—', tone: 'success'});
        const readCase = Lab.readout({label: 'Master case', value: '—', tone: 'active'});
        const readRatio = Lab.readout({label: 'Largest ÷ smallest level', value: '—', tone: 'candidate'});
        const plot = new Lab.BarChart(plotHost, {height: 220});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function update() {
          const spec = presets.filter(function (preset) { return preset.id === select.value; })[0];
          const n = Math.pow(spec.b, nSlider.getValue());
          const model = R.levelCosts(spec.a, spec.b, spec.q, n);
          const max = model.largest;
          const min = model.smallest;
          plot.update({
            categories: model.levels.map(function (level) { return 'L' + level.level; }),
            values: model.levels.map(function (level) { return level.cost; }),
            tones: model.levels.map(function (level) { return level.level === 0 ? 'active' : (level.cost === max ? 'candidate' : 'extra'); }),
            valueDigits: 0,
            yMin: 0,
            yMax: max * 1.18,
            legend: [],
            caption: 'Bar height is the total cost at that depth: nodes × cost per node.'
          });
          readTotal.set(String(model.total), 'success');
          readCase.set('Case ' + model.caseNumber, 'active');
          readRatio.set((max / min).toFixed(2), 'candidate');
          status.textContent = 'Case ' + model.caseNumber + ': level costs ' + model.levels.map(function (level) { return level.cost; }).join(', ') + ' for n = ' + n + '.';
        }

        select.addEventListener('change', update);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-rec-preset', text: 'Recurrence'}), select), nSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readTotal.root, readCase.root, readRatio.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'active', label: 'root level', glyph: '●'},
            {role: 'candidate', label: 'largest level', glyph: '▣'},
            {role: 'extra', label: 'other levels', glyph: '·'}
          ])
        );
        update();
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
