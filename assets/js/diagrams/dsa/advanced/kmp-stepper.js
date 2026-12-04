/*!
 * Diagram: dsa/advanced/kmp-stepper
 * KMP: the failure table for the pattern, the matched prefix length q, the
 * fallback on mismatch and every reported occurrence. Comparisons and shifts
 * are counted per frame.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/kmp-stepper', {
    requires: ['core', 'ui', 'dsa-advanced-strings'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const S = Lab.dsa.strings;
      const el = Lab.el;
      let text = 'abababacaba';
      let pattern = 'ababaca';
      let frames = S.kmpTrace(text, pattern);
      const textCells = el('div', {class: 'dsa-adv-cells'});
      const patCells = el('div', {class: 'dsa-adv-cells'});
      const piCells = el('div', {class: 'dsa-adv-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const compareOut = Lab.readout({label: 'Comparisons', value: '0', tone: 'candidate'});
      const shiftOut = Lab.readout({label: 'Shift', value: '0', tone: 'extra'});
      const matchOut = Lab.readout({label: 'Matches', value: '0', tone: 'success'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const textInput = el('input', {
        type: 'text', value: text, maxlength: '24', size: '18', 'aria-label': 'Text, at most 24 characters',
        on: {input: function () { rebuild(); }}
      });
      const patInput = el('input', {
        type: 'text', value: pattern, maxlength: '12', size: '12', 'aria-label': 'Pattern, at most 12 characters',
        on: {input: function () { rebuild(); }}
      });

      function rebuild() {
        const p = patInput.value.slice(0, 12);
        const t = textInput.value.slice(0, 24);
        if (!p.length) { status.textContent = 'The pattern must not be empty.'; return; }
        text = t; pattern = p;
        frames = S.kmpTrace(text, pattern);
        stepper.setFrames(frames);
        status.textContent = 'KMP with pi = ' + JSON.stringify(S.prefixFunction(pattern)) + '; matches ' + JSON.stringify(S.kmpSearch(text, pattern)) + '.';
      }

      function render(frame) {
        textCells.replaceChildren();
        for (let i = 0; i < text.length; i += 1) {
          let role = i === frame.i ? 'active' : i < frame.i ? 'inactive' : 'default';
          if (frame.matches.some((m) => i >= m && i < m + pattern.length)) role = 'success';
          textCells.append(el('div', {class: 'dsa-adv-cell role-' + role},
            el('b', {text: text[i]}), el('small', {text: String(i)})));
        }
        patCells.replaceChildren();
        for (let j = 0; j < pattern.length; j += 1) {
          const role = j < frame.q ? 'candidate' : 'default';
          patCells.append(el('div', {class: 'dsa-adv-cell role-' + role},
            el('b', {text: pattern[j]}), el('small', {text: String(j)})));
        }
        piCells.replaceChildren();
        for (let j = 0; j < pattern.length; j += 1) {
          piCells.append(el('div', {class: 'dsa-adv-cell role-' + (j === frame.i ? 'active' : 'default')},
            el('b', {text: String(frame.pi[j])}), el('small', {text: 'pi[' + j + ']'})));
        }
        compareOut.set(String(frame.comparisons));
        shiftOut.set(String(frame.shifts));
        matchOut.set(String(frame.matches.length));
        formula.textContent = 'q = ' + frame.q + ': the first ' + frame.q + ' pattern characters match the text suffix ending at ' +
          (frame.i < text.length ? frame.i : text.length - 1) + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'KMP presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'ababaca', on: {click: function () { textInput.value = 'abababacaba'; patInput.value = 'ababaca'; rebuild(); }}}),
        el('button', {type: 'button', text: 'aaaa', on: {click: function () { textInput.value = 'aaaaaaaa'; patInput.value = 'aa'; rebuild(); }}}),
        el('button', {type: 'button', text: 'no match', on: {click: function () { textInput.value = 'abcabcabd'; patInput.value = 'abd'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Text ', textInput),
          el('label', {class: 'ui-check'}, 'Pattern ', patInput), presets),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'Text'}), textCells,
          el('h4', {text: 'Pattern'}), patCells,
          el('h4', {text: 'Failure table'}), piCells,
          el('div', {class: 'dsa-adv-row'}, compareOut.root, shiftOut.root, matchOut.root), formula),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current text index i', glyph: '\u25cf'},
          {role: 'candidate', label: 'matched prefix of length q', glyph: '\u25ac'},
          {role: 'success', label: 'reported occurrence', glyph: '\u2713'},
          {role: 'inactive', label: 'already scanned', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 500,
        labels: {prev: 'Previous comparison', next: 'Next comparison', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
