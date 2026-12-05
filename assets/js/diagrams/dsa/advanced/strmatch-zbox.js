/*!
 * Diagram: dsa/advanced/strmatch-zbox
 * Z-function with the rightmost Z-box [L, R): the copied prefix length, the
 * comparisons that extend it, and the new box when the match passes R.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/strmatch-zbox', {
    requires: ['core', 'ui', 'dsa-advanced-strings'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const S = Lab.dsa.strings;
      const el = Lab.el;
      let s = 'abacaba';
      let frames = S.zTrace(s);
      const cells = el('div', {class: 'dsa-adv-cells'});
      const zCells = el('div', {class: 'dsa-adv-cells'});
      const boxRow = el('div', {class: 'dsa-adv-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const lOut = Lab.readout({label: 'Box L', value: '0', tone: 'candidate'});
      const rOut = Lab.readout({label: 'Box R', value: '0', tone: 'candidate'});
      const zOut = Lab.readout({label: 'Z[i]', value: '\u2013', tone: 'success'});
      const compOut = Lab.readout({label: 'Comparisons', value: '0', tone: 'extra'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: s, maxlength: '16', size: '18',
        'aria-label': 'String, at most 16 characters',
        on: {input: function () { rebuild(); }}
      });

      function rebuild() {
        s = input.value.slice(0, 16);
        if (!s.length) { formula.textContent = 'The string must not be empty.'; return; }
        frames = S.zTrace(s);
        stepper.setFrames(frames);
      }

      function render(frame) {
        cells.replaceChildren();
        for (let j = 0; j < s.length; j += 1) {
          const inBox = j >= frame.l && j < frame.r;
          const inPrefix = frame.i > 0 && j < frame.z[frame.i];
          const inSuffix = frame.i > 0 && j >= frame.i && j < frame.i + frame.z[frame.i];
          let role = inBox ? 'candidate' : 'default';
          if (inPrefix || inSuffix) role = 'success';
          if (j === frame.i) role = 'active';
          cells.append(el('div', {class: 'dsa-adv-cell role-' + role + (inBox ? ' dsa-adv-inbox' : ''), title: 's[' + j + '] = ' + s[j]},
            el('b', {text: s[j]}), el('small', {text: String(j)})));
        }
        zCells.replaceChildren();
        for (let j = 0; j < s.length; j += 1) {
          zCells.append(el('div', {class: 'dsa-adv-cell role-' + (j === frame.i ? 'active' : j < frame.r ? 'candidate' : 'default')},
            el('b', {text: String(frame.z[j])}), el('small', {text: 'Z[' + j + ']'})));
        }
        boxRow.replaceChildren();
        for (let j = 0; j < s.length; j += 1) {
          const mark = j === frame.l ? '[' : j === frame.r - 1 ? ']' : '';
          boxRow.append(el('div', {class: 'dsa-adv-boxcell role-' + (j >= frame.l && j < frame.r ? 'candidate' : 'inactive')},
            el('small', {text: mark || '\u00b7'})));
        }
        lOut.set(String(frame.l));
        rOut.set(String(frame.r));
        zOut.set(String(frame.z[frame.i]));
        compOut.set(String(frame.comparisons));
        formula.textContent = frame.i === 0
          ? 'Z[0] = ' + s.length + ' by convention; the scan begins at i = 1 with an empty box.'
          : frame.copied > 0
            ? 'i = ' + frame.i + ': the first ' + frame.copied + ' characters are known equal from the box, so Z[' + frame.i + '] starts at ' + frame.copied + '.'
            : 'i = ' + frame.i + ': compares s[0] with s[' + frame.i + '] and extends Z[' + frame.i + '] to ' + frame.z[frame.i] + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Z-function presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'abacaba', on: {click: function () { input.value = 'abacaba'; rebuild(); }}}),
        el('button', {type: 'button', text: 'aaaa', on: {click: function () { input.value = 'aaaa'; rebuild(); }}}),
        el('button', {type: 'button', text: 'ababab', on: {click: function () { input.value = 'ababab'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'String ', input), presets),
        el('div', {class: 'dsa-adv-panel'},
          el('h4', {text: 'String, Z-box (amber) and equal prefix/suffix (green)'}), cells,
          el('h4', {text: 'Z-function'}), zCells,
          el('h4', {text: 'Z-box bracket [L, R)'}), boxRow,
          el('div', {class: 'dsa-adv-readouts'}, lOut.root, rOut.root, zOut.root, compOut.root),
          formula),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'current index i', glyph: '\u25cf'},
          {role: 'candidate', label: 'inside the Z-box [L, R)', glyph: '\u25a4'},
          {role: 'success', label: 'characters known equal without comparison', glyph: '\u2713'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 700,
        labels: {prev: 'Previous index', next: 'Next index', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
