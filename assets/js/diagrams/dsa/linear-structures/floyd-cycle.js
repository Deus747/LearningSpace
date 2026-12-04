/*!
 * Diagram: dsa/linear-structures/floyd-cycle
 * Tortoise and hare on a rho-shaped list: each step, the meeting point, then
 * the reset-to-head argument that locates the cycle start (mu) and length (lambda).
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/floyd-cycle', {
    requires: ['core', 'ui', 'dsa-linear'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const L = Lab.dsa.linear;
      const el = Lab.el;
      const state = {values: [1, 2, 3, 4, 5, 6], cycleAt: 2, hasCycle: true};
      let frames = [];
      const row = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const stepsOut = Lab.readout({label: 'Steps', value: '0', tone: 'candidate'});
      const muOut = Lab.readout({label: 'mu (tail)', value: '\u2013', tone: 'active'});
      const lambdaOut = Lab.readout({label: 'lambda (cycle)', value: '\u2013', tone: 'extra'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const valuesInput = el('input', {
        type: 'text', value: state.values.join(', '), size: '20',
        'aria-label': 'List values, at most 8 integers', on: {change: function () { rebuild(); }}
      });
      const cycleInput = el('input', {
        type: 'number', min: '0', max: '7', step: '1', value: String(state.cycleAt),
        'aria-label': 'Index the last node points back to', on: {input: function () { rebuild(); }}
      });
      const cycleBox = el('input', {
        type: 'checkbox', checked: true,
        on: {change: function () { state.hasCycle = cycleBox.checked; rebuild(); }}
      });
      const cycleLabel = el('label', {class: 'ui-check'}, cycleBox, ' cycle back to index ', cycleInput);

      function render(frame) {
        row.replaceChildren();
        state.values.forEach(function (value, i) {
          let role = 'default';
          if (i === frame.slow) role = 'active';
          if (i === frame.fast) role = 'candidate';
          if (frame.meeting !== null && i === frame.meeting && frame.phase === 'done') role = 'success';
          const next = i + 1 < state.values.length ? String(i + 1) : (state.hasCycle ? String(state.cycleAt) : '\u2205');
          row.append(el('div', {class: 'dsa-lin-node role-' + role},
            el('b', {text: String(value)}),
            el('small', {text: '#' + i + ' \u2192 ' + next})));
          row.append(el('span', {class: 'dsa-lin-arrow', text: '\u2192'}));
        });
        if (state.hasCycle && state.values.length) {
          row.append(el('div', {class: 'dsa-lin-node role-extra'},
            el('b', {text: '\u21ba'}), el('small', {text: 'to #' + state.cycleAt})));
        }
        stepsOut.set(String(frame.steps));
        muOut.set(frame.mu === null ? '\u2013' : String(frame.mu));
        lambdaOut.set(frame.lambda === null ? '\u2013' : String(frame.lambda));
        formula.textContent = 'slow #' + (frame.slow === null ? '\u2205' : frame.slow) +
          ', fast #' + (frame.fast === null ? '\u2205' : frame.fast) +
          (frame.meeting !== null ? '; meeting #' + frame.meeting : '');
      }

      function rebuild() {
        const parts = valuesInput.value.split(/[,\s]+/).filter(Boolean);
        if (parts.length === 0 || parts.length > 8) { status.textContent = 'Enter between 1 and 8 integers.'; return; }
        const values = [];
        for (const part of parts) {
          if (!/^-?\d+$/.test(part)) { status.textContent = '"' + part + '" is not an integer.'; return; }
          values.push(Number(part));
        }
        state.values = values;
        let cycleAt = Number(cycleInput.value);
        if (!Number.isInteger(cycleAt) || cycleAt < 0 || cycleAt >= values.length) {
          status.textContent = 'Cycle index must lie in [0, ' + (values.length - 1) + '].';
          return;
        }
        state.cycleAt = cycleAt;
        const built = L.buildList(values, {cycleAt: state.hasCycle ? cycleAt : -1});
        frames = L.floydTrace(built.nodes, built.head);
        stepper.setFrames(frames);
        const last = frames[frames.length - 1];
        status.textContent = last.lambda
          ? 'Cycle detected: mu = ' + last.mu + ', lambda = ' + last.lambda + '.'
          : 'No cycle: fast reaches null.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Cycle presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'rho: tail 2, cycle 4', on: {click: function () {
          valuesInput.value = '1, 2, 3, 4, 5, 6'; cycleInput.value = '2'; cycleBox.checked = true; state.hasCycle = true; rebuild();
        }}}),
        el('button', {type: 'button', text: 'self-loop', on: {click: function () {
          valuesInput.value = '7, 8, 9'; cycleInput.value = '2'; cycleBox.checked = true; state.hasCycle = true; rebuild();
        }}}),
        el('button', {type: 'button', text: 'acyclic', on: {click: function () {
          valuesInput.value = '1, 2, 3, 4'; cycleBox.checked = false; state.hasCycle = false; rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'Values ', valuesInput), cycleLabel, presets),
        el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Nodes (value, id, next)'}), row, formula,
          el('div', {class: 'dsa-lin-row'}, stepsOut.root, muOut.root, lambdaOut.root)),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'slow (tortoise), one step', glyph: 'S'},
          {role: 'candidate', label: 'fast (hare), two steps', glyph: 'F'},
          {role: 'success', label: 'meeting node', glyph: '\u2713'},
          {role: 'extra', label: 'cycle-closing edge', glyph: '\u21ba'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 800,
        labels: {prev: 'Previous step', next: 'Next step', reset: 'Start at head'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
