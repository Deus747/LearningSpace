/*!
 * Diagram: dsa/python-foundations/iterators-panels
 * Views: pipeline | exhaust | yieldfrom | lazy  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  function stage(title, tone) {
    const value = Lab.el('div', {class: 'dsa-it-stage-value', text: '—'});
    const rootEl = Lab.el('div', {class: 'dsa-it-stage role-' + tone},
      Lab.el('h5', {class: 'dsa-it-stage-title', text: title}), value);
    return {root: rootEl, value: value};
  }

  Lab.diagram.define('dsa/python-foundations/iterators-panels', {
    requires: ['plots', 'ui', 'dsa-foundations-iterators'],
    styles: ['dsa/python-foundations/iterators-panels'],
    mount: function (host, ctx) {
      const I = Lab.dsa.iterators;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'pipeline';

      if (view === 'pipeline') {
        const source = stage('source: 1..6', 'candidate');
        const square = stage('map: x²', 'active');
        const filter = stage('filter: x > 10', 'extra');
        const take = stage('take 2', 'success');
        const row = el('div', {class: 'dsa-it-stages'}, source.root, el('span', {class: 'dsa-it-arrow', text: '→'}), square.root, el('span', {class: 'dsa-it-arrow', text: '→'}), filter.root, el('span', {class: 'dsa-it-arrow', text: '→'}), take.root);
        const stepHost = el('div');
        const readWork = Lab.readout({label: 'Source items pulled', value: '0', tone: 'candidate'});
        const readOutput = Lab.readout({label: 'Output so far', value: '[]', tone: 'success'});

        const stepper = Lab.Stepper(stepHost, {
          frames: I.pipelineFrames().frames,
          labels: {prev: 'Previous pull', next: 'Next pull', reset: 'Back to the first pull'},
          render: function (frame) {
            source.value.textContent = String(frame.source);
            square.value.textContent = String(frame.square);
            filter.value.textContent = frame.passed ? 'pass ✓' : 'reject ✗';
            take.value.textContent = frame.output.length ? '[' + frame.output.join(', ') + ']' : 'waiting';
            readWork.set(String(frame.step), 'candidate');
            readOutput.set('[' + frame.output.join(', ') + ']', 'success');
          },
          explain: function (frame) { return frame.text; }
        });
        stepper.goTo(4);

        host.append(
          row,
          el('div', {class: 'dsa-it-readout'}, readWork.root, readOutput.root),
          stepHost,
          Lab.legend([
            {role: 'candidate', label: 'source item under pull', glyph: '●'},
            {role: 'active', label: 'map result', glyph: '◆'},
            {role: 'extra', label: 'filter decision', glyph: '◇'},
            {role: 'success', label: 'emitted output', glyph: '✓'}
          ])
        );
        return;
      }

      if (view === 'exhaust') {
        const frames = I.exhaustFrames();
        const card = el('div', {class: 'dsa-it-iterator'});
        const stepHost = el('div');
        const readState = Lab.readout({label: 'Iterator state', value: 'fresh', tone: 'active'});
        const readResult = Lab.readout({label: 'Consumer result', value: '—', tone: 'candidate'});

        const stepper = Lab.Stepper(stepHost, {
          frames: frames,
          labels: {prev: 'Previous event', next: 'Next event', reset: 'Back to fresh'},
          render: function (frame) {
            card.replaceChildren(
              el('span', {class: 'dsa-it-iterator-title', text: 'one iterator over [1, 2, 3]'}),
              el('span', {class: 'dsa-it-iterator-bar' + (frame.remaining === 0 ? ' role-error' : ' role-active')},
                frame.remaining === 0 ? 'exhausted' : frame.remaining + ' value' + (frame.remaining === 1 ? '' : 's') + ' remaining')
            );
            readState.set(frame.remaining === 0 ? 'exhausted' : (frame.step === 0 ? 'fresh' : 'running'), frame.remaining === 0 ? 'error' : 'active');
            readResult.set(frame.result, frame.result === '[]' ? 'error' : 'candidate');
          },
          explain: function (frame) { return frame.label + ': ' + frame.note; }
        });
        stepper.goTo(2);

        host.append(
          card,
          el('div', {class: 'dsa-it-readout'}, readState.root, readResult.root),
          stepHost,
          Lab.legend([
            {role: 'active', label: 'values still available', glyph: '●'},
            {role: 'error', label: 'exhausted (absorbing)', glyph: '∅'}
          ])
        );
        return;
      }

      if (view === 'yieldfrom') {
        const frames = I.delegationFrames();
        const stackHost = el('div', {class: 'dsa-it-stack'});
        const yielded = Lab.el('div', {class: 'dsa-it-yielded'});
        const stepHost = el('div');
        const readYield = Lab.readout({label: 'Value yielded by outer', value: '—', tone: 'success'});

        const stepper = Lab.Stepper(stepHost, {
          frames: frames,
          labels: {prev: 'Previous next', next: 'Next next', reset: 'Back to the start'},
          render: function (frame) {
            stackHost.replaceChildren.apply(stackHost, frame.stack.length
              ? frame.stack.map(function (name, index) {
                return el('div', {class: 'dsa-it-frame role-' + (index === frame.stack.length - 1 ? 'active' : 'extra')},
                  el('span', {text: name + '()'}),
                  el('span', {class: 'dsa-it-frame-tag', text: index === frame.stack.length - 1 ? 'running' : 'suspended at yield from'}));
              })
              : [el('p', {class: 'dsa-it-empty', text: 'No active generator frames.'})]);
            yielded.textContent = frame.yielded === 'StopIteration' ? 'StopIteration (exhausted)' : 'yield ' + frame.yielded;
            readYield.set(frame.yielded, frame.yielded === 'StopIteration' ? 'error' : 'success');
          },
          explain: function (frame) { return frame.label + ': ' + frame.note; }
        });
        stepper.goTo(2);

        host.append(
          yielded,
          stackHost,
          el('div', {class: 'dsa-it-readout'}, readYield.root),
          stepHost,
          Lab.legend([
            {role: 'active', label: 'currently running frame', glyph: '●'},
            {role: 'extra', label: 'suspended at yield from', glyph: '◇'},
            {role: 'success', label: 'forwarded value', glyph: '→'}
          ])
        );
        return;
      }

      if (view === 'lazy') {
        const plotHost = el('div');
        const readLazy = Lab.readout({label: 'Lazy intermediate items', value: '1', tone: 'success'});
        const readEager = Lab.readout({label: 'Eager list items', value: '8', tone: 'error'});
        const plot = new Lab.LinePlot(plotHost, {height: 260, legend: true});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const series = I.lazySeries(8);
        plot.update({
          series: [
            {name: 'lazy (one item in flight)', points: series.points.map(function (p) { return [p.n, p.lazy]; }), role: 'success', markers: true},
            {name: 'eager list materialised', points: series.points.map(function (p) { return [p.n, p.eager]; }), role: 'error', markers: false}
          ],
          xLabel: 'source items', yLabel: 'items held',
          caption: 'The lazy pipeline holds one item at a time; the eager version stores all source items before processing.'
        });
        readLazy.set('1', 'success');
        readEager.set('8', 'error');
        status.textContent = 'For 8 source items, the lazy intermediate holds 1 item and the eager list holds 8; the output of the lazy pipeline is still materialised when collected.';

        host.append(
          el('div', {class: 'dsa-it-readout'}, readLazy.root, readEager.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'success', label: 'lazy intermediate', glyph: '●'},
            {role: 'error', label: 'eager materialised list', glyph: '■'}
          ])
        );
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
