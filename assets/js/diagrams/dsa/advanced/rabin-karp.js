/*!
 * Diagram: dsa/advanced/rabin-karp
 * A rolling polynomial hash over every window: remove the outgoing character,
 * shift, add the incoming one. A hash hit is always followed by a character
 * check, so false positives are visible and harmless.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/rabin-karp', {
    requires: ['core', 'ui', 'dsa-advanced-strings'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const S = Lab.dsa.strings;
      const el = Lab.el;
      let text = '2359023141526739921';
      let pattern = '4152';
      let base = 10, mod = 1000003;
      let frames = S.rabinKarpTrace(text, pattern, {base: base, mod: mod});
      const cells = el('div', {class: 'dsa-adv-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const hashOut = Lab.readout({label: 'Window hash', value: '', tone: 'active'});
      const targetOut = Lab.readout({label: 'Pattern hash', value: '', tone: 'extra'});
      const checksOut = Lab.readout({label: 'Hash hits checked', value: '0', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const textInput = el('input', {
        type: 'text', value: text, maxlength: '24', size: '26', 'aria-label': 'Text, at most 24 characters',
        on: {input: function () { rebuild(); }}
      });
      const patInput = el('input', {
        type: 'text', value: pattern, maxlength: '8', size: '10', 'aria-label': 'Pattern, at most 8 characters',
        on: {input: function () { rebuild(); }}
      });
      const baseSeg = Lab.ui.seg({
        label: 'Hash', value: '10/1000003',
        items: [
          {value: '10/1000003', label: 'base 10, mod 1000003'},
          {value: '3/97', label: 'base 3, mod 97'},
          {value: '10/97', label: 'base 10, mod 97'}
        ],
        onChange: function (value) {
          const parts = value.split('/');
          base = Number(parts[0]); mod = Number(parts[1]);
          rebuild();
        }
      });

      function rebuild() {
        const p = patInput.value.slice(0, 8);
        const t = textInput.value.slice(0, 24);
        if (!p.length) { formula.textContent = 'The pattern must not be empty.'; return; }
        text = t; pattern = p;
        frames = S.rabinKarpTrace(text, pattern, {base: base, mod: mod});
        stepper.setFrames(frames);
      }

      function render(frame) {
        cells.replaceChildren();
        const start = frame.i;
        for (let i = 0; i < text.length; i += 1) {
          let role = 'inactive';
          if (frame.patternHash !== null && i >= start && i < start + pattern.length) role = 'active';
          if (frame.matches.some((m) => i >= m && i < m + pattern.length)) role = 'success';
          cells.append(el('div', {class: 'dsa-adv-cell role-' + role},
            el('b', {text: text[i]}), el('small', {text: String(i)})));
        }
        const done = frame.action === 'done';
        hashOut.set(frame.hash === null || done ? '\u2013' : String(frame.hash));
        targetOut.set(frame.patternHash === null ? '\u2013' : String(frame.patternHash));
        checksOut.set(String(frame.checks));
        formula.textContent = done
          ? 'All windows processed: matches ' + JSON.stringify(frame.matches) + ' after ' + frame.checks + ' hash hit(s).'
          : frame.patternHash === null
            ? 'Pattern longer than the text: no window.'
            : 'window "' + text.slice(start, start + pattern.length) + '" at ' + start + ': hash ' + frame.hash +
              (frame.hit ? (frame.verified ? ' = target, characters match.' : ' = target, but characters differ (false positive).') : ' differs from target ' + frame.patternHash + '.');
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Rolling-hash presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '4152', on: {click: function () { textInput.value = '2359023141526739921'; patInput.value = '4152'; rebuild(); }}}),
        el('button', {type: 'button', text: 'overlap', on: {click: function () { textInput.value = 'aaaaaa'; patInput.value = 'aa'; rebuild(); }}}),
        el('button', {type: 'button', text: 'collision q=97', on: {click: function () { textInput.value = '3197'; patInput.value = '100'; base = 10; mod = 97; baseSeg.set('10/97'); rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Text ', textInput),
          el('label', {class: 'ui-check'}, 'Pattern ', patInput), baseSeg.root, presets),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'Text and current window'}), cells,
          el('div', {class: 'dsa-adv-readouts'}, hashOut.root, targetOut.root, checksOut.root), formula),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'current window', glyph: '\u25ac'},
          {role: 'success', label: 'verified occurrence', glyph: '\u2713'},
          {role: 'inactive', label: 'outside the window', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 700,
        labels: {prev: 'Previous window', next: 'Next window', reset: 'First window'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
