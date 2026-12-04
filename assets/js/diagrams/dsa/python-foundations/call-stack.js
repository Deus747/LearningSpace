/*!
 * Diagram: dsa/python-foundations/call-stack
 * Steps through a recursive call: each frame shows the active stack, the
 * local arguments and the value returned when a frame is popped.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/call-stack', {
    requires: ['ui', 'dsa-foundations'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      let kind = 'sum';
      let n = 4;
      let trace = F.callTrace(kind, n);

      const kindSelect = el('select', {
        id: 'dsa-stack-kind',
        'aria-label': 'Recursive function',
        on: {change: function () { kind = kindSelect.value; rebuild(); }}
      },
        el('option', {value: 'sum', text: 'sum_to(n) = n + sum_to(n − 1)'}),
        el('option', {value: 'factorial', text: 'factorial(n) = n × factorial(n − 1)'})
      );
      const nSlider = Lab.slider({
        id: 'dsa-stack-n', label: 'Input n', min: 1, max: 8, step: 1, value: n,
        onInput: function (value) { n = value; rebuild(); }
      });
      const stackHost = el('div', {class: 'ui-chips', style: {alignItems: 'stretch'}});
      const stepHost = el('div');
      const depthRead = Lab.readout({label: 'Current depth', value: '—', tone: 'active'});
      const maxRead = Lab.readout({label: 'Maximum depth', value: '—', tone: 'candidate'});
      const callsRead = Lab.readout({label: 'Calls made', value: '—', tone: 'extra'});
      const resultRead = Lab.readout({label: 'Returned value', value: '—', tone: 'success'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-stack-kind', text: 'Function'}), kindSelect),
          nSlider.root),
        stackHost,
        el('div', {class: 'lab-grid'}, depthRead.root, maxRead.root, callsRead.root, resultRead.root),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'frame currently executing', glyph: '▶'},
          {role: 'candidate', label: 'suspended caller waiting for a return', glyph: '⏸'},
          {role: 'success', label: 'value returned by the finished frame', glyph: '↵'}
        ])
      );

      function render(frame) {
        const cards = frame.stack.slice().reverse().map(function (entry, index) {
          const top = index === 0;
          return el('div', {
            class: 'ui-chip role-' + (top ? 'active' : 'candidate'),
            style: {display: 'inline-block', minWidth: '10rem', padding: '0.55rem 0.7rem', verticalAlign: 'top'}
          },
            el('strong', {text: (top ? '▶ ' : '⏸ ') + entry.label}),
            el('div', {style: {fontSize: '0.78rem', marginTop: '0.2rem'}},
              'locals: n = ' + entry.locals.n + (entry.returns === undefined ? '' : ', returns = ' + entry.returns)));
        });
        stackHost.replaceChildren.apply(stackHost, cards.length ? cards : [el('p', {text: 'Stack empty: every call has returned.'})]);
        depthRead.set(String(frame.depth), 'active');
        maxRead.set(String(trace.maxDepth), 'candidate');
        callsRead.set(String(frame.calls), 'extra');
        const lastReturn = frame.returned !== undefined ? frame.returned : (frame.stack.length ? frame.stack[frame.stack.length - 1].returns : trace.result);
        resultRead.set(lastReturn === undefined ? '—' : String(lastReturn), 'success');
      }

      function rebuild() {
        trace = F.callTrace(kind, n);
        stepper.setFrames(trace.frames);
        stepper.reset();
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: trace.frames,
        autoplayMs: 750,
        labels: {prev: 'Previous event', next: 'Next event', reset: 'Restart call'},
        render: render,
        explain: function (frame) { return frame.message; }
      });

      stepper.reset();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
