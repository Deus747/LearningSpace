/*!
 * Diagram: dsa/linear-structures/queue-brackets
 * A bracket string scanned left to right with the unmatched-opener stack
 * shown under the current character.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/queue-brackets', {
    requires: ['core', 'ui', 'dsa-linear-stacks'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const S = Lab.dsa.stacks;
      const el = Lab.el;
      let frames = [];

      const charsRow = el('div', {class: 'dsa-lin-row'});
      const stackHost = el('div', {class: 'dsa-lin-stack'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const indexOut = Lab.readout({label: 'Position', value: '\u2013', tone: 'candidate'});
      const depthOut = Lab.readout({label: 'Stack depth', value: '0', tone: 'active'});
      const resultOut = Lab.readout({label: 'Result', value: '\u2013', tone: 'default'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {type: 'text', value: '([{}])', size: '22',
        'aria-label': 'Bracket string of at most 22 characters', on: {change: function () { rebuild(); }}});

      function render(frame) {
        charsRow.replaceChildren();
        const text = input.value;
        for (let i = 0; i < text.length; i += 1) {
          let role = 'default';
          if (i === frame.i) role = frame.valid === false ? 'error' : 'active';
          if (i < frame.i && text[i] !== ' ') role = 'inactive';
          charsRow.append(el('div', {class: 'dsa-lin-node dsa-lin-token role-' + role},
            el('b', {text: text[i]}),
            el('small', {text: String(i)})));
        }
        if (!text.length) charsRow.append(el('span', {class: 'dsa-lin-note', text: 'empty string'}));
        stackHost.replaceChildren();
        if (!frame.stack.length) stackHost.append(el('div', {class: 'dsa-lin-note', text: 'empty stack'}));
        frame.stack.forEach(function (ch, k) {
          const top = k === frame.stack.length - 1;
          stackHost.append(el('div', {class: 'dsa-lin-item role-' + (top ? 'active' : 'default')},
            ch + (top ? '  \u2190 top' : '') + (frame.positions[k] !== undefined ? '  @' + frame.positions[k] : '')));
        });
        indexOut.set(frame.i === null ? '\u2013' : String(frame.i));
        depthOut.set(String(frame.stack.length));
        if (frame.valid === true) resultOut.set('balanced');
        else if (frame.valid === false) resultOut.set('rejected');
        else resultOut.set('\u2013');
        formula.textContent = 'After the prefix, the stack holds exactly the unmatched openers, most recent on top.';
      }

      function rebuild() {
        const text = String(input.value);
        if (text.length > 22) { status.textContent = 'At most 22 characters.'; return; }
        frames = S.bracketTrace(text);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Bracket presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Nested', on: {click: function () { input.value = '([{}])'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Crossed', on: {click: function () { input.value = '([)]'; rebuild(); }}}),
        el('button', {type: 'button', text: 'Two openers', on: {click: function () { input.value = '(('; rebuild(); }}}),
        el('button', {type: 'button', text: 'Lone closer', on: {click: function () { input.value = ']'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check dsa-lin-ops'}, 'String ', input)),
        el('div', {class: 'ui-controls'}, presets),
        el('div', {class: 'dsa-lin-stage'},
          el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Scan (character, index)'}), charsRow, formula),
          el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Unmatched-opener stack (bottom to top)'}), stackHost)),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, indexOut.root, depthOut.root, resultOut.root),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current character or stack top', glyph: '\u25cf'},
          {role: 'inactive', label: 'already processed character', glyph: '\u00b7'},
          {role: 'error', label: 'rejection position', glyph: '!'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 650,
        labels: {prev: 'Previous character', next: 'Next character', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
