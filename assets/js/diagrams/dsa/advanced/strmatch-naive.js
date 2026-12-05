/*!
 * Diagram: dsa/advanced/strmatch-naive
 * The naive matcher as an alignment grid: every offset restarts the pattern
 * comparison, so the same run of characters is compared again and again.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/strmatch-naive', {
    requires: ['core', 'ui', 'dsa-advanced-strings'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const S = Lab.dsa.strings;
      const el = Lab.el;
      let text = 'aaaaaab';
      let pattern = 'aaab';
      let frames = S.naiveTrace(text, pattern);
      const textCells = el('div', {class: 'dsa-adv-cells'});
      const grid = el('div', {class: 'dsa-adv-grid'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const offsetOut = Lab.readout({label: 'Offset i', value: '0', tone: 'active'});
      const compOut = Lab.readout({label: 'Comparisons', value: '0', tone: 'candidate'});
      const boundOut = Lab.readout({label: 'Worst-case bound', value: '0', tone: 'inactive'});
      const matchOut = Lab.readout({label: 'Matches', value: '0', tone: 'success'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const textInput = el('input', {
        type: 'text', value: text, maxlength: '16', size: '16', 'aria-label': 'Text, at most 16 characters',
        on: {input: function () { rebuild(); }}
      });
      const patInput = el('input', {
        type: 'text', value: pattern, maxlength: '8', size: '8', 'aria-label': 'Pattern, at most 8 characters',
        on: {input: function () { rebuild(); }}
      });

      function rebuild() {
        const p = patInput.value.slice(0, 8);
        const t = textInput.value.slice(0, 16);
        if (!p.length) { formula.textContent = 'The pattern must not be empty.'; return; }
        text = t; pattern = p;
        frames = S.naiveTrace(text, pattern);
        stepper.setFrames(frames);
      }

      function render(frame, index) {
        textCells.replaceChildren();
        for (let j = 0; j < text.length; j += 1) {
          textCells.append(el('div', {class: 'dsa-adv-cell role-default'},
            el('b', {text: text[j]}), el('small', {text: String(j)})));
        }
        grid.replaceChildren();
        const m = pattern.length;
        const offsets = Math.max(1, text.length - m + 1);
        grid.append(el('div', {class: 'dsa-adv-gridhead'},
          el('span', {text: 'offset'})),
          el('div', {class: 'dsa-adv-gridpatt'}, Array.from(pattern).map(function (ch) {
            return el('span', {class: 'dsa-adv-gridcell role-default', text: ch});
          })));
        for (let i = 0; i < offsets; i += 1) {
          const rowFrame = frames[Math.min(i, frames.length - 2)];
          const row = el('div', {class: 'dsa-adv-gridrow' + (i === frame.i ? ' current' : '')},
            el('span', {class: 'dsa-adv-gridlabel', text: String(i)}));
          for (let j = 0; j < m; j += 1) {
            let role = 'inactive';
            let glyph = '\u00b7';
            if (i < frame.i || (i === frame.i && frame.action !== 'done')) {
              if (j < rowFrame.j) { role = 'success'; glyph = '='; }
              else if (j === rowFrame.mismatchAt && rowFrame.action === 'mismatch') { role = 'error'; glyph = '\u00d7'; }
              else { role = 'inactive'; glyph = '\u00b7'; }
            }
            if (i === frame.i && j === frame.j && frame.action === 'mismatch') { role = 'error'; glyph = '\u00d7'; }
            if (i === frame.i && frame.action === 'match') { role = 'success'; glyph = '='; }
            const cell = el('span', {class: 'dsa-adv-gridcell role-' + role, title: 'offset ' + i + ', pattern position ' + j}, glyph);
            row.append(cell);
          }
          if (frame.matches.indexOf(i) >= 0) row.append(el('span', {class: 'dsa-adv-gridflag', text: '\u2713'}));
          grid.append(row);
        }
        offsetOut.set(String(frame.i));
        compOut.set(String(frame.comparisons));
        boundOut.set(String(m * Math.max(0, text.length - m + 1)));
        matchOut.set(String(frame.matches.length));
        formula.textContent = frame.action === 'done'
          ? 'Every offset has been tried: ' + frame.comparisons + ' comparisons, ' + frame.matches.length + ' occurrence(s).'
          : 'Offset ' + frame.i + ': ' + frame.j + ' character(s) matched, ' + frame.comparisons + ' comparison(s) so far.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Naive-matching presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'near miss', on: {click: function () { textInput.value = 'aaaaaab'; patInput.value = 'aaab'; rebuild(); }}}),
        el('button', {type: 'button', text: 'occurrence', on: {click: function () { textInput.value = 'ababacababaca'; patInput.value = 'ababaca'; rebuild(); }}}),
        el('button', {type: 'button', text: 'overlap', on: {click: function () { textInput.value = 'aaaaa'; patInput.value = 'aa'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Text ', textInput),
          el('label', {class: 'ui-check'}, 'Pattern ', patInput), presets),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'Text'}), textCells,
          el('div', {class: 'dsa-adv-readouts'}, offsetOut.root, compOut.root, boundOut.root, matchOut.root),
          el('h4', {text: 'Alignment grid: = match, \u00d7 mismatch, \u00b7 not compared'}), grid,
          formula),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'current offset (row)', glyph: '\u25cf'},
          {role: 'success', label: 'compared and equal, or a full match', glyph: '='},
          {role: 'error', label: 'comparison that failed', glyph: '\u00d7'},
          {role: 'inactive', label: 'not compared at this offset', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 750,
        labels: {prev: 'Previous offset', next: 'Next offset', reset: 'First offset'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0], 0);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
