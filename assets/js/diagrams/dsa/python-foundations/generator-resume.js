/*!
 * Diagram: dsa/python-foundations/generator-resume
 * Shows a generator frame suspending at yield and resuming with its locals
 * intact, against the source line that is executing.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/generator-resume', {
    requires: ['ui', 'dsa-foundations'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      let n = 3;
      let trace = F.generatorFrames(n);
      const code = [
        'def running_sum(n):',
        '    total = 0',
        '    for i in range(1, n + 1):',
        '        total += i',
        '        yield total',
        '# generator frame ends'
      ];

      const nSlider = Lab.slider({
        id: 'dsa-gen-n', label: 'n', min: 0, max: 8, step: 1, value: n,
        onInput: function (value) { n = value; rebuild(); }
      });
      const presets = el('div', {class: 'ui-controls'},
        [0, 1, 3, 5].map(function (value) {
          return el('button', {
            type: 'button', text: 'n = ' + value,
            on: {click: function () { n = value; nSlider.setValue(value, {silent: true}); rebuild(); }}
          });
        }));
      const codeHost = el('pre', {style: {whiteSpace: 'pre-wrap', margin: '0.5rem 0'}});
      const localsHost = el('div', {class: 'ui-chips'});
      const stepHost = el('div');
      const yieldRead = Lab.readout({label: 'Value yielded', value: '—', tone: 'active'});
      const phaseRead = Lab.readout({label: 'Generator phase', value: 'created', tone: 'candidate'});
      const countRead = Lab.readout({label: 'Values so far', value: '0', tone: 'extra'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      host.append(
        el('div', {class: 'ui-controls'}, nSlider.root),
        presets,
        el('div', {class: 'lab-grid'}, codeHost, localsHost),
        el('div', {class: 'lab-grid'}, yieldRead.root, phaseRead.root, countRead.root),
        stepHost,
        status,
        Lab.legend([
          {role: 'active', label: 'line executing in the resumed frame', glyph: '▶'},
          {role: 'candidate', label: 'local preserved across the suspension', glyph: '▣'},
          {role: 'success', label: 'yielded value', glyph: '↵'}
        ])
      );

      function render(frame) {
        const lines = code.map(function (line, index) {
          const active = frame.line === index + 1;
          return el('div', {
            class: active ? 'role-active' : null,
            style: active ? {fontWeight: '700'} : null
          }, (active ? '▶ ' : '  ') + String(index + 1).padStart(2, ' ') + '  ' + line);
        });
        codeHost.replaceChildren.apply(codeHost, lines);
        const locals = Object.keys(frame.locals);
        localsHost.replaceChildren.apply(localsHost, locals.length
          ? locals.map(function (name) {
            return el('span', {class: 'ui-chip role-candidate'}, el('code', {text: name}), ' = ' + frame.locals[name]);
          })
          : [el('span', {class: 'ui-chip role-inactive'}, 'no live locals yet')]);
        const yielded = trace.frames.slice(0, trace.frames.indexOf(frame) + 1).filter(function (entry) { return entry.phase === 'suspended'; }).length;
        yieldRead.set(frame.yielded === null ? '—' : String(frame.yielded), frame.yielded === null ? 'inactive' : 'success');
        phaseRead.set(frame.phase, frame.phase === 'done' ? 'success' : frame.phase === 'suspended' ? 'active' : 'candidate');
        countRead.set(String(yielded), 'extra');
        status.textContent = frame.message;
      }

      function rebuild() {
        trace = F.generatorFrames(n);
        stepper.setFrames(trace.frames);
        stepper.reset();
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: trace.frames,
        autoplayMs: 850,
        labels: {prev: 'Previous suspension', next: 'Resume generator', reset: 'Create generator'},
        render: render,
        explain: function (frame) { return frame.message; }
      });

      stepper.reset();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
