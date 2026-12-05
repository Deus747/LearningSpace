/*!
 * Diagram: dsa/python-foundations/control-flow-panels
 * Views: latebind | defaulttime | depth | binder  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  function title(text) {
    return Lab.el('h4', {class: 'ui-col-title', text: text});
  }

  Lab.diagram.define('dsa/python-foundations/control-flow-panels', {
    requires: ['plots', 'ui', 'dsa-foundations-flow'],
    styles: ['dsa/python-foundations/control-flow-panels'],
    mount: function (host, ctx) {
      const F = Lab.dsa.flow;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'latebind';

      if (view === 'latebind') {
        const select = el('select', {id: 'dsa-cf-late-model', 'aria-label': 'Capture model'},
          el('option', {value: 'cell', text: 'closure over the loop cell: lambda: i'}),
          el('option', {value: 'default', text: 'default argument: lambda i=i: i'}),
          el('option', {value: 'partial', text: 'functools.partial(lambda i: i, i)'}));
        const cards = el('div', {class: 'dsa-cf-funcs'});
        const read = Lab.readout({label: 'Results of the three calls', value: '[2, 2, 2]', tone: 'error'});
        const note = el('p', {class: 'dsa-cf-note'});
        const stepHost = el('div');

        function model() { return select.value; }

        function draw(modelId, called) {
          const trace = F.lateBindingFrames(modelId);
          cards.replaceChildren.apply(cards, [0, 1, 2].map(function (index) {
            const frame = trace.frames[index + 1];
            const done = called > index;
            return el('div', {class: 'dsa-cf-func role-' + (modelId === 'cell' ? 'error' : 'success') + (done ? ' is-called' : '')},
              el('span', {class: 'dsa-cf-func-name', text: 'funcs[' + index + ']'}),
              el('span', {class: 'dsa-cf-func-cell', text: frame.value}),
              el('span', {class: 'dsa-cf-func-result', text: done ? '→ ' + frame.result : '→ ?'}));
          }));
          const shown = trace.results.map(function (value, index) { return index < called ? String(value) : '–'; });
          read.set('[' + shown.join(', ') + ']', modelId === 'cell' ? 'error' : 'success');
          note.textContent = modelId === 'cell'
            ? 'One cell is shared by all three functions; the last loop value 2 is what every call reads.'
            : 'Each function owns its value, fixed when the function object was created.';
        }

        const stepper = Lab.Stepper(stepHost, {
          frames: [0, 1, 2, 3],
          labels: {prev: 'Previous call', next: 'Call next function', reset: 'Back to after the loop'},
          render: function (frame) { draw(model(), frame); },
          explain: function (frame) {
            return frame === 0 ? 'The loop has finished; no function has been called yet.'
              : 'Call funcs[' + (frame - 1) + '] and record its result.';
          }
        });
        select.addEventListener('change', function () { stepper.reset(); draw(model(), 0); });
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-cf-late-model', text: 'Capture model'}), select)),
          cards,
          el('div', {class: 'dsa-cf-readout'}, read.root),
          note,
          stepHost,
          Lab.legend([
            {role: 'error', label: 'shared cell', glyph: '↺'},
            {role: 'success', label: 'per-function value', glyph: '◆'}
          ])
        );
        draw(model(), 0);
        return;
      }

      if (view === 'defaulttime') {
        const events = F.defaultTimeline();
        const axis = el('div', {class: 'dsa-cf-timeline'});
        axis.replaceChildren.apply(axis, events.map(function (event, index) {
          return el('div', {class: 'dsa-cf-event' + (index === 0 ? ' role-candidate' : ' role-active')},
            el('span', {class: 'dsa-cf-time', text: event.time}),
            el('code', {class: 'dsa-cf-code', text: event.event}),
            el('span', {class: 'dsa-cf-detail', text: event.detail}),
            el('span', {class: 'dsa-cf-count', text: 'acc contents: [' + Array.from({length: event.count}, function (_, i) { return i + 1; }).join(', ') + ']'}),
            index < events.length - 1 ? el('span', {class: 'dsa-cf-arrow', text: '→'}) : null);
        }));
        host.append(
          axis,
          el('p', {class: 'dsa-cf-note', text: 'The amber event happens once, when the def statement executes. The three blue events happen later, and each binds the identifier created at the amber event.'}),
          Lab.legend([
            {role: 'candidate', label: 'definition time (once)', glyph: '◆'},
            {role: 'active', label: 'call time (per call)', glyph: '●'}
          ])
        );
        return;
      }

      if (view === 'depth') {
        const nSlider = Lab.slider({
          id: 'dsa-cf-depth-n', label: 'input n', min: 0, max: 40, step: 1, value: 12,
          ticks: [0, 10, 20, 30, 40],
          onInput: function () { update(); }
        });
        const limitSlider = Lab.slider({
          id: 'dsa-cf-depth-limit', label: 'frame limit L', min: 4, max: 40, step: 1, value: 16,
          ticks: [4, 16, 28, 40],
          onInput: function () { update(); }
        });
        const plotHost = el('div');
        const readFail = Lab.readout({label: 'First failing n', value: '16', tone: 'error'});
        const readDepth = Lab.readout({label: 'Depth at n', value: '13', tone: 'active'});
        const plot = new Lab.LinePlot(plotHost, {height: 260, legend: true});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function update() {
          const n = nSlider.getValue();
          const limit = limitSlider.getValue();
          const series = F.depthSeries(40, limit);
          const ok = series.points.filter(function (p) { return p.ok && p.n <= n; });
          const fail = series.points.filter(function (p) { return !p.ok && p.n <= n; });
          plot.update({
            series: [
              {name: 'depth ≤ limit', points: ok.map(function (p) { return [p.n, p.depth]; }), role: 'success', markers: true},
              {name: 'depth > limit', points: fail.map(function (p) { return [p.n, p.depth]; }), role: 'error', markers: true}
            ],
            hlines: [{y: limit, label: 'limit L', role: 'candidate'}],
            xLabel: 'input n', yLabel: 'active frames', caption: 'Depth model: depth(n) = n + 1 for sum_to.'
          });
          const depth = n + 1;
          readDepth.set(String(depth), depth <= limit ? 'success' : 'error');
          readFail.set(series.firstFailure === null ? 'none ≤ 40' : String(series.firstFailure), series.firstFailure === null ? 'success' : 'error');
          status.textContent = depth <= limit
            ? 'At n = ' + n + ', depth ' + depth + ' ≤ limit ' + limit + ': the call completes.'
            : 'At n = ' + n + ', depth ' + depth + ' > limit ' + limit + ': RecursionError before the base case.';
        }

        host.append(
          el('div', {class: 'ui-controls'}, nSlider.root, limitSlider.root),
          el('div', {class: 'dsa-cf-readout'}, readDepth.root, readFail.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'success', label: 'frame depth within the limit', glyph: '●'},
            {role: 'error', label: 'frame depth beyond the limit', glyph: '×'},
            {role: 'candidate', label: 'limit L (model parameter)', glyph: '┄'}
          ])
        );
        update();
        return;
      }

      if (view === 'binder') {
        const select = el('select', {id: 'dsa-cf-bind-call', 'aria-label': 'Call'},
          F.BIND_CALLS.map(function (call) { return el('option', {value: call.id, text: call.label}); }));
        const table = el('table', {class: 'dsa-cf-bind-table'});
        const verdict = el('p', {class: 'dsa-cf-verdict', role: 'status', 'aria-live': 'polite'});
        const sig = el('code', {class: 'dsa-cf-signature', text: 'def f(a, b=2, *rest, scale=1, **options)'});

        function draw() {
          const result = F.bindCall(select.value);
          table.replaceChildren(
            el('thead', null, el('tr', null, el('th', {text: 'parameter'}), el('th', {text: 'bound value'}))),
            el('tbody', null,
              ['a', 'b', 'rest', 'scale', 'options'].map(function (name) {
                const has = Object.prototype.hasOwnProperty.call(result.bindings, name);
                let shown = 'unbound (call fails)';
                if (has) {
                  const value = result.bindings[name];
                  if (name === 'rest') shown = '(' + value.join(', ') + (value.length === 1 ? ',' : '') + ')';
                  else if (name === 'options') shown = value && Object.keys(value).length ? JSON.stringify(value) : '{}';
                  else shown = String(value);
                }
                return el('tr', null,
                  el('td', null, el('code', {text: name})),
                  el('td', {class: has ? '' : 'role-inactive'}, shown));
              }))
          );
          verdict.textContent = result.ok
            ? result.label + ' binds every parameter: ' + JSON.stringify(result.bindings)
            : result.label + ' → ' + result.error;
          verdict.className = 'dsa-cf-verdict ' + (result.ok ? 'role-success' : 'role-error');
        }

        select.addEventListener('change', draw);
        host.append(
          el('div', {class: 'ui-controls'}, el('div', {class: 'lab-slider'},
            el('label', {class: 'lab-slider-label', for: 'dsa-cf-bind-call', text: 'Call'}), select)),
          el('p', null, sig),
          el('div', {class: 'ui-scroll'}, table),
          verdict,
          Lab.legend([
            {role: 'success', label: 'call binds', glyph: '✓'},
            {role: 'error', label: 'binding error', glyph: '✗'}
          ])
        );
        draw();
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
