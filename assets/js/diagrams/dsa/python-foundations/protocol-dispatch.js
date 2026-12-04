/*!
 * Diagram: dsa/python-foundations/protocol-dispatch
 * Resolves an expression against a class that defines a subset of special
 * methods, showing each lookup and the fallback that is used.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/protocol-dispatch', {
    requires: ['ui', 'dsa-foundations'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      const state = {classId: 'sequence', exprId: 'contains'};
      let trace = F.dispatchTrace(state.classId, state.exprId);

      const classSelect = el('select', {
        id: 'dsa-proto-class', 'aria-label': 'Class definition',
        on: {change: function () { state.classId = classSelect.value; rebuild(); }}
      }, F.PROTOCOL_CLASSES.map(function (entry) {
        return el('option', {value: entry.id, text: entry.label});
      }));
      const exprSelect = el('select', {
        id: 'dsa-proto-expr', 'aria-label': 'Expression',
        on: {change: function () { state.exprId = exprSelect.value; rebuild(); }}
      }, F.PROTOCOL_EXPRESSIONS.map(function (entry) {
        return el('option', {value: entry.id, text: entry.label});
      }));

      classSelect.value = state.classId;
      exprSelect.value = state.exprId;
      const exprLine = el('p', {style: {fontSize: '1.05rem', margin: '0.4rem 0'}});
      const stepsHost = el('div');
      const stepHost = el('div');
      const methodRead = Lab.readout({label: 'Method used', value: '—', tone: 'active'});
      const resultRead = Lab.readout({label: 'Result', value: '—', tone: 'success'});
      const fallbackRead = Lab.readout({label: 'Fallback', value: '—', tone: 'candidate'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-proto-class', text: 'Class'}), classSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-proto-expr', text: 'Expression'}), exprSelect)),
        exprLine,
        stepsHost,
        el('div', {class: 'lab-grid'}, methodRead.root, fallbackRead.root, resultRead.root),
        stepHost,
        Lab.legend([
          {role: 'success', label: 'method found and used', glyph: '✓'},
          {role: 'candidate', label: 'fallback path', glyph: '↳'},
          {role: 'error', label: 'no method and no fallback', glyph: '⨯'},
          {role: 'inactive', label: 'lookup not performed', glyph: '·'}
        ])
      );

      function render(frame, index, total) {
        exprLine.replaceChildren(
          el('code', {text: 'x'}),
          el('span', {text: ' of class '}),
          el('strong', {text: trace.className}),
          el('span', {text: ' under '}),
          el('code', {text: trace.expression})
        );
        const rows = trace.steps.map(function (step, i) {
          const done = i <= index;
          const current = i === index;
          let role = done ? (step.found ? 'success' : 'candidate') : 'inactive';
          if (current && !step.found && trace.error && i === trace.steps.length - 1) role = 'error';
          return el('div', {
            class: 'ui-chip role-' + role,
            style: {display: 'block', margin: '0.3rem 0', padding: '0.5rem 0.65rem', textAlign: 'left'}
          },
            el('strong', {text: (step.found ? '✓ ' : '∅ ') + step.check}),
            el('div', {style: {fontSize: '0.82rem'}}, step.note));
        });
        stepsHost.replaceChildren.apply(stepsHost, rows);
        const atEnd = index === total - 1;
        methodRead.set(atEnd ? (trace.method || 'none') : 'resolving…', atEnd ? (trace.error ? 'error' : 'active') : 'candidate');
        fallbackRead.set(trace.fallback || 'none', trace.fallback ? 'candidate' : 'inactive');
        resultRead.set(atEnd ? trace.result : '—', trace.error ? 'error' : 'success');
      }

      function rebuild() {
        trace = F.dispatchTrace(state.classId, state.exprId);
        stepper.setFrames(trace.steps.map(function (step, index) { return {step: step, index: index}; }));
        stepper.reset();
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: trace.steps.map(function (step, index) { return {step: step, index: index}; }),
        autoplayMs: 850,
        labels: {prev: 'Previous lookup', next: 'Next lookup', reset: 'Restart dispatch'},
        render: function (frame, index, total) { render(frame, index, total); },
        explain: function (frame, index, total) {
          return trace.text + (index === total - 1 ? '' : ' Current check: ' + frame.step.note);
        }
      });

      stepper.reset();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
