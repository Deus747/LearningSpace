/*!
 * Diagram: dsa/python-foundations/testing-panels
 * Views: edge | fuzz | invariants | bias  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/testing-panels', {
    requires: ['plots', 'ui', 'dsa-foundations-testing'],
    styles: ['dsa/python-foundations/testing-panels'],
    mount: function (host, ctx) {
      const T = Lab.dsa.testing;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'edge';

      if (view === 'edge') {
        const grid = T.edgeGrid();
        const table = el('table', {class: 'dsa-tb-table'});
        const note = el('p', {class: 'dsa-tb-note', role: 'status', 'aria-live': 'polite'});
        table.replaceChildren(
          el('thead', null, el('tr', null,
            [el('th', {text: 'input case'})].concat(grid.columns.map(function (column) { return el('th', {text: column.label}); })))),
          el('tbody', null, grid.rows.map(function (row) {
            return el('tr', null,
              el('td', null, el('code', {text: row.label})),
              row.cells.map(function (cell) {
                return el('td', {class: cell.pass ? 'role-success' : 'role-error'},
                  (cell.pass ? '✓ ' : '✗ ') + cell.value);
              }));
          }))
        );
        note.textContent = 'The naive max raises on the empty input; the safe version returns None. Every other cell is the value the case should produce.';
        host.append(
          el('div', {class: 'ui-scroll'}, table),
          note,
          Lab.legend([
            {role: 'success', label: 'case handled, expected value', glyph: '✓'},
            {role: 'error', label: 'case fails on this implementation', glyph: '✗'}
          ])
        );
        return;
      }

      if (view === 'fuzz') {
        const trace = T.shrinkTrace();
        const arrayHost = el('div', {class: 'dsa-tb-array'});
        const stepHost = el('div');
        const readMin = Lab.readout({label: 'Current failing input', value: '6 elements', tone: 'candidate'});
        const readTarget = Lab.readout({label: 'Target', value: '5', tone: 'error'});

        const stepper = Lab.Stepper(stepHost, {
          frames: trace.frames,
          labels: {prev: 'Previous shrink', next: 'Next shrink', reset: 'Back to the seeded input'},
          render: function (frame) {
            arrayHost.replaceChildren.apply(arrayHost, frame.values.map(function (value, index) {
              const isTarget = value === trace.target;
              return el('span', {class: 'dsa-tb-cell' + (isTarget ? ' role-error' : ' role-active') + (index % 2 === 0 ? ' is-scanned' : '')},
                el('span', {class: 'dsa-tb-cell-index', text: String(index)}),
                el('span', {class: 'dsa-tb-cell-value', text: String(value)}),
                isTarget ? el('span', {class: 'dsa-tb-cell-tag', text: 'target'}) : null,
                index % 2 === 0 ? el('span', {class: 'dsa-tb-cell-tag', text: 'scanned'}) : null);
            }));
            readMin.set(frame.values.length + ' element' + (frame.values.length === 1 ? '' : 's'), 'candidate');
          },
          explain: function (frame) { return frame.note; }
        });
        stepper.goTo(trace.frames.length - 1);

        host.append(
          arrayHost,
          el('div', {class: 'dsa-tb-readout'}, readMin.root, readTarget.root),
          stepHost,
          Lab.legend([
            {role: 'error', label: 'target that the bug misses', glyph: '●'},
            {role: 'active', label: 'element the bug scans (even index)', glyph: '▣'}
          ])
        );
        return;
      }

      if (view === 'invariants') {
        const toggle = el('input', {type: 'checkbox', id: 'dsa-tb-inv-broken'});
        const label = el('label', {class: 'ui-check', for: 'dsa-tb-inv-broken'}, toggle, ' use the broken insert (append without ordering)');
        const valuesHost = el('div', {class: 'dsa-tb-values'});
        const stepHost = el('div');
        const readInv = Lab.readout({label: 'Invariant after the operation', value: 'holds', tone: 'success'});
        let frames = T.invariantFrames(false);

        const stepper = Lab.Stepper(stepHost, {
          frames: frames.frames,
          labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Back to the empty list'},
          render: function (frame) {
            valuesHost.replaceChildren.apply(valuesHost, frame.values.length
              ? frame.values.map(function (value, index) {
                const broken = index > 0 && frame.values[index - 1] > value;
                return el('span', {class: 'dsa-tb-value' + (broken ? ' role-error' : ' role-active')}, String(value));
              })
              : [el('span', {class: 'dsa-tb-empty', text: '(empty)'})]);
            readInv.set(frame.holds ? 'holds' : 'violated at this step', frame.holds ? 'success' : 'error');
          },
          explain: function (frame) { return frame.note; }
        });
        stepper.goTo(frames.frames.length - 1);
        toggle.addEventListener('change', function () {
          frames = T.invariantFrames(toggle.checked);
          stepper.setFrames(frames.frames);
          stepper.goTo(frames.frames.length - 1);
        });

        host.append(
          el('div', {class: 'ui-controls'}, label),
          valuesHost,
          el('div', {class: 'dsa-tb-readout'}, readInv.root),
          stepHost,
          Lab.legend([
            {role: 'active', label: 'value in order', glyph: '●'},
            {role: 'error', label: 'inversion (invariant violated)', glyph: '✗'}
          ])
        );
        return;
      }

      if (view === 'bias') {
        const model = T.biasModel();
        const plotHost = el('div');
        const readSlope = Lab.readout({label: 'Fitted exponent', value: model.slope.toFixed(3), tone: 'error'});
        const readTrue = Lab.readout({label: 'True exponent', value: '1.500', tone: 'success'});
        const plot = new Lab.LinePlot(plotHost, {height: 260, legend: true});
        const x = model.points.map(function (p) { return Math.log10(p.n); });
        const y = model.points.map(function (p) { return Math.log10(p.count); });
        const first = model.points[0];
        const last = model.points[model.points.length - 1];
        const intercept = Math.log10(first.count) - model.slope * Math.log10(first.n);
        plot.update({
          series: [
            {name: 'measured counts', points: model.points.map(function (p, index) { return [x[index], y[index]]; }), role: 'candidate', markers: true},
            {name: 'fitted slope ' + model.slope.toFixed(3), points: [[Math.log10(first.n), Math.log10(first.count)], [Math.log10(last.n), Math.log10(last.count)]], role: 'error', dashed: true},
            {name: 'true slope 1.5', points: [[Math.log10(first.n), intercept + 1.5 * Math.log10(first.n)], [Math.log10(last.n), intercept + 1.5 * Math.log10(last.n)]], role: 'success', dashed: true}
          ],
          xLabel: 'log₁₀ n', yLabel: 'log₁₀ T(n)',
          caption: 'T(n) = n^1.5 + 50n sampled at n = 10, 15, …, 40; the lower-order term biases the slope.'
        });
        host.append(
          el('div', {class: 'dsa-tb-readout'}, readSlope.root, readTrue.root),
          plotHost,
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'The fitted exponent is ' + model.slope.toFixed(3) + ' on n in [10, 40], not the true 1.5: a narrow range and a 50n term flatten the line.'}),
          Lab.legend([
            {role: 'candidate', label: 'measured log-log points', glyph: '●'},
            {role: 'error', label: 'fitted line (biased slope)', glyph: '┄'},
            {role: 'success', label: 'true exponent 1.5 through the first point', glyph: '┄'}
          ])
        );
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
