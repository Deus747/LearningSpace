/*!
 * Diagram: dsa/linear-structures/queue-shunting
 * Infix token stream converted to RPN with an output queue and an operator
 * stack; every push and pop is a step.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/queue-shunting', {
    requires: ['core', 'ui', 'dsa-linear-queues-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const Q = Lab.dsa.queueModels;
      const el = Lab.el;
      let frames = [];

      const tokenRow = el('div', {class: 'dsa-lin-row'});
      const outputRow = el('div', {class: 'dsa-lin-row'});
      const stackHost = el('div', {class: 'dsa-lin-stack'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const tokenOut = Lab.readout({label: 'Token', value: '\u2013', tone: 'active'});
      const outLenOut = Lab.readout({label: 'Output tokens', value: '0', tone: 'success'});
      const stackOut = Lab.readout({label: 'Operator stack', value: '0', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {type: 'text', value: '1+2*3', size: '24',
        'aria-label': 'Infix expression with single-digit operands', on: {change: function () { rebuild(); }}});

      function render(frame) {
        const text = input.value;
        tokenRow.replaceChildren();
        for (let i = 0; i < text.length; i += 1) {
          if (text[i] === ' ') continue;
          let role = 'default';
          if (i === frame.i) role = frame.valid === false ? 'error' : 'active';
          else if (i < frame.i) role = 'inactive';
          tokenRow.append(el('div', {class: 'dsa-lin-node dsa-lin-token role-' + role},
            el('b', {text: text[i]}), el('small', {text: String(i)})));
        }
        outputRow.replaceChildren(el('span', {class: 'dsa-lin-tag', text: 'out'}));
        if (!frame.output.length) outputRow.append(el('span', {class: 'dsa-lin-note', text: 'empty'}));
        frame.output.forEach(function (token, i) {
          outputRow.append(el('div', {class: 'dsa-lin-node dsa-lin-token role-' + (i === frame.output.length - 1 ? 'success' : 'default')},
            el('b', {text: token}), el('small', {text: String(i)})));
          outputRow.append(el('span', {class: 'dsa-lin-arrow', text: '\u2192'}));
        });
        stackHost.replaceChildren();
        if (!frame.stack.length) stackHost.append(el('div', {class: 'dsa-lin-note', text: 'empty stack'}));
        frame.stack.forEach(function (token, i) {
          stackHost.append(el('div', {class: 'dsa-lin-item role-' + (i === frame.stack.length - 1 ? 'candidate' : 'default')},
            token + (i === frame.stack.length - 1 ? '  \u2190 top' : '')));
        });
        tokenOut.set(frame.token === null ? '\u2013' : frame.token);
        outLenOut.set(String(frame.output.length));
        stackOut.set(String(frame.stack.length));
        formula.textContent = 'Before pushing an operator, pop while the top has higher precedence, or equal precedence and the new operator is left associative.';
      }

      function rebuild() {
        const text = String(input.value);
        if (text.length > 24) { status.textContent = 'At most 24 characters.'; return; }
        frames = Q.shuntingTrace(text);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Expression presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Precedence', on: {click: function () { input.value = '1+2*3'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Parentheses', on: {click: function () { input.value = '(1+2)*3'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Right assoc', on: {click: function () { input.value = '2^3^2'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Unmatched', on: {click: function () { input.value = '(1+2'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check dsa-lin-ops'}, 'Infix ', input)),
        el('div', {class: 'ui-controls'}, presets),
        el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Input tokens (token, index)'}), tokenRow),
        el('div', {class: 'dsa-lin-stage'},
          el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Output queue (front to back)'}), outputRow),
          el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Operator stack (bottom to top)'}), stackHost)),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, tokenOut.root, outLenOut.root, stackOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current token', glyph: '\u25cf'},
          {role: 'candidate', label: 'stack top', glyph: '\u25b2'},
          {role: 'success', label: 'last output', glyph: '\u2713'},
          {role: 'inactive', label: 'consumed', glyph: '\u00b7'},
          {role: 'error', label: 'error', glyph: '!'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 700,
        labels: {prev: 'Previous token', next: 'Next token', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
