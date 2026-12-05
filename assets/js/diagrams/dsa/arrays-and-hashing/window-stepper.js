/*!
 * Diagram: dsa/arrays-and-hashing/window-stepper
 * Three two-pointer/sliding-window mechanisms: pair sum on a sorted array,
 * longest substring without repeats, and the minimum covering window. The
 * pointers, the maintained quantity and the best-so-far are shown per step.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/window-stepper', {
    requires: ['core', 'ui', 'dsa-arrays', 'dsa-arrays-window'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const W = Lab.dsa.window;
      const el = Lab.el;
      const state = {mode: 'pair', values: [1, 2, 3, 4, 6], target: 8, text: 'abcabcbb', pattern: 'ABC'};
      let frames = [];
      const cells = el('div', {class: 'dsa-arr-cells'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const metric = Lab.readout({label: 'Window', value: '', tone: 'active'});
      const bestOut = Lab.readout({label: 'Best', value: '', tone: 'success'});
      let stepper = null;

      const arrayInput = el('input', {
        type: 'text', value: state.values.join(', '), size: '22',
        'aria-label': 'Sorted array, at most 12 integers',
        on: {change: function () { rebuild(); }}
      });
      const targetInput = el('input', {
        type: 'number', value: String(state.target), min: '-99', max: '99', step: '1',
        'aria-label': 'Pair-sum target', on: {input: function () { rebuild(); }}
      });
      const textInput = el('input', {
        type: 'text', value: state.text, maxlength: '24', size: '18',
        'aria-label': 'Text, at most 24 characters', on: {input: function () { rebuild(); }}
      });
      const patternInput = el('input', {
        type: 'text', value: state.pattern, maxlength: '12', size: '10',
        'aria-label': 'Pattern to cover, at most 12 characters', on: {input: function () { rebuild(); }}
      });
      const pairWrap = el('span', {class: 'ui-check window-fig-pair-inputs'}, 'Array ', arrayInput, ' target ', targetInput);
      const textWrap = el('span', {class: 'ui-check'}, 'Text ', textInput);
      const patternWrap = el('span', {class: 'ui-check'}, 'pattern ', patternInput);

      const modeSeg = Lab.ui.seg({
        label: 'Mechanism', value: 'pair',
        items: [
          {value: 'pair', label: 'Pair sum (sorted)'},
          {value: 'unique', label: 'Longest unique'},
          {value: 'min', label: 'Minimum cover'}
        ],
        onChange: function (value) { state.mode = value; syncControls(); rebuild(); }
      });

      function syncControls() {
        pairWrap.hidden = state.mode !== 'pair';
        textWrap.hidden = state.mode === 'pair';
        patternWrap.hidden = state.mode !== 'min';
      }

      function render(frame) {
        cells.replaceChildren();
        if (state.mode === 'pair') {
          state.values.forEach(function (value, i) {
            let role = 'default';
            if (frame.action === 'match' && frame.result && (i === frame.result[0] || i === frame.result[1])) role = 'success';
            else if (i === frame.l) role = 'candidate';
            else if (i === frame.r) role = 'active';
            else if (i < frame.l || i > frame.r) role = 'inactive';
            cells.append(el('div', {class: 'dsa-arr-cell role-' + role},
              el('b', {text: String(value)}), el('small', {text: 'l'.repeat(i === frame.l ? 1 : 0) + 'r'.repeat(i === frame.r ? 1 : 0) || String(i)})));
          });
          metric.set(frame.sum === null ? '\u2205' : String(frame.sum));
          bestOut.set(frame.result ? '[' + frame.result.join(', ') + ']' : 'none');
          formula.textContent = 'l = ' + frame.l + ', r = ' + frame.r + ', a[l] + a[r] = ' +
            (frame.sum === null ? '\u2205' : frame.sum) + ', target ' + state.target;
        } else {
          const s = state.mode === 'unique' ? state.text : state.text;
          for (let i = 0; i < s.length; i += 1) {
            let role = 'default';
            if (i >= frame.l && i < frame.r) role = 'active';
            else if (i < frame.l) role = 'inactive';
            if (frame.best !== null && frame.best !== undefined && i >= frame.bestStart && i < frame.bestStart + frame.best) role = 'success';
            cells.append(el('div', {class: 'dsa-arr-cell role-' + role},
              el('b', {text: s[i]}), el('small', {text: String(i)})));
          }
          if (state.mode === 'unique') {
            metric.set('"' + (frame.window || '') + '"');
            bestOut.set(String(frame.best) + ' chars');
            formula.textContent = 'window [' + frame.l + ', ' + frame.r + ') = "' + (frame.window || '') + '"; best ' + frame.best;
          } else {
            metric.set(frame.missing === 0 ? 'covered' : frame.missing + ' missing');
            bestOut.set(frame.best === null ? 'none' : String(frame.best) + ' chars');
            formula.textContent = 'window [' + frame.l + ', ' + frame.r + ') = "' + (frame.window || '') +
              '"; missing ' + frame.missing + (frame.best !== null ? '; best ' + frame.best : '');
          }
        }
      }

      function rebuild() {
        if (state.mode === 'pair') {
          const parsed = A.parseIntList(arrayInput.value, {min: -99, max: 99, maxLen: 12});
          if (!parsed.ok) { status.textContent = parsed.error; return; }
          for (let i = 1; i < parsed.values.length; i += 1) {
            if (parsed.values[i] < parsed.values[i - 1]) {
              status.textContent = 'Pair sum requires a non-decreasing array; a[' + i + '] < a[' + (i - 1) + '].';
              return;
            }
          }
          state.values = parsed.values;
          const target = Number(targetInput.value);
          if (!Number.isInteger(target) || Math.abs(target) > 99) { status.textContent = 'Target must be an integer in [-99, 99].'; return; }
          state.target = target;
          frames = W.pairSumSortedTrace(state.values, state.target);
        } else if (state.mode === 'unique') {
          state.text = textInput.value.slice(0, 24);
          frames = W.longestUniqueTrace(state.text);
        } else {
          state.text = textInput.value.slice(0, 24);
          state.pattern = patternInput.value.slice(0, 12);
          if (state.pattern === '') { status.textContent = 'The covering pattern must not be empty.'; return; }
          frames = W.minWindowTrace(state.text, state.pattern);
        }
        stepper.setFrames(frames);
        status.textContent = 'Showing ' + state.mode + ' mode on ' + (state.mode === 'pair' ? JSON.stringify(state.values) : '"' + state.text + '"') + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Window presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Pair 8', on: {click: function () {
          state.mode = 'pair'; modeSeg.set('pair'); arrayInput.value = '1, 2, 3, 4, 6'; targetInput.value = '8'; syncControls(); rebuild();
        }}}),
        el('button', {type: 'button', text: 'abcabcbb', on: {click: function () {
          state.mode = 'unique'; modeSeg.set('unique'); textInput.value = 'abcabcbb'; syncControls(); rebuild();
        }}}),
        el('button', {type: 'button', text: 'ADOBECODEBANC', on: {click: function () {
          state.mode = 'min'; modeSeg.set('min'); textInput.value = 'ADOBECODEBANC'; patternInput.value = 'ABC'; syncControls(); rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls window-fig-controls'}, modeSeg.root, pairWrap, textWrap, patternWrap, presets),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Sequence and window'}), cells),
          el('div', {class: 'dsa-arr-panel'}, el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, metric.root, bestOut.root), formula)),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'inside the current window', glyph: '\u25ac'},
          {role: 'candidate', label: 'left pointer l', glyph: 'L'},
          {role: 'success', label: 'best window found', glyph: '\u2713'},
          {role: 'inactive', label: 'outside the window', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 550,
        labels: {prev: 'Previous step', next: 'Next step', reset: 'Start'},
        render: render,
        explain: function (frame) { return frame.message; }
      });
      syncControls();
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
