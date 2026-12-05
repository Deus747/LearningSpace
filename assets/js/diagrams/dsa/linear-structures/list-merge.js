/*!
 * Diagram: dsa/linear-structures/list-merge
 * Two sorted linked lists merged into one output chain, with the comparison
 * counter and the i / j fronts shown at every step.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/list-merge', {
    requires: ['core', 'ui', 'dsa-linear-lists-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const M = Lab.dsa.listModels;
      const el = Lab.el;
      const state = {a: [1, 3, 5], b: [2, 3, 6]};
      let frames = [];

      const aRow = el('div', {class: 'dsa-lin-row'});
      const bRow = el('div', {class: 'dsa-lin-row'});
      const outRow = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const compareOut = Lab.readout({label: 'Comparisons', value: '0', tone: 'candidate'});
      const outLenOut = Lab.readout({label: 'Output length', value: '0', tone: 'success'});
      const nextOut = Lab.readout({label: 'Next node', value: '\u2013', tone: 'active'});
      let stepper = null;

      const aInput = el('input', {type: 'text', value: '1, 3, 5', size: '14',
        'aria-label': 'First sorted list', on: {change: function () { rebuild(); }}});
      const bInput = el('input', {type: 'text', value: '2, 3, 6', size: '14',
        'aria-label': 'Second sorted list', on: {change: function () { rebuild(); }}});

      function parse(text) {
        const parts = String(text).split(/[,\s]+/).filter(Boolean);
        if (parts.length > 6) return {error: 'At most 6 values per list.'};
        const values = [];
        for (const part of parts) {
          if (!/^-?\d+$/.test(part)) return {error: '"' + part + '" is not an integer.'};
          values.push(Number(part));
        }
        for (let i = 1; i < values.length; i += 1) {
          if (values[i] < values[i - 1]) return {error: 'Each list must be non-decreasing.'};
        }
        return {values: values};
      }

      function node(value, role, label) {
        return el('div', {class: 'dsa-lin-node role-' + role},
          el('b', {text: String(value)}),
          label ? el('small', {text: label}) : null);
      }

      function listRow(container, values, front, label) {
        container.replaceChildren(el('span', {class: 'dsa-lin-tag', text: label}));
        values.forEach(function (value, i) {
          container.append(node(value, i === front ? 'candidate' : 'default', '#' + i));
          container.append(el('span', {class: 'dsa-lin-arrow', text: i + 1 < values.length ? '\u2192' : '\u2205'}));
        });
        if (!values.length) container.append(el('span', {class: 'dsa-lin-note', text: 'empty'}));
      }

      function render(frame) {
        listRow(aRow, state.a, frame.i < state.a.length ? frame.i : -1, 'a');
        listRow(bRow, state.b, frame.j < state.b.length ? frame.j : -1, 'b');
        outRow.replaceChildren(el('span', {class: 'dsa-lin-tag', text: 'out'}));
        if (!frame.out.length) outRow.append(el('span', {class: 'dsa-lin-note', text: 'empty'}));
        frame.out.forEach(function (value, i) {
          outRow.append(node(value, i === frame.out.length - 1 ? 'success' : 'default', '#' + i));
          outRow.append(el('span', {class: 'dsa-lin-arrow', text: i + 1 < frame.out.length ? '\u2192' : '\u2205'}));
        });
        compareOut.set(String(frame.comparisons));
        outLenOut.set(String(frame.out.length));
        if (frame.action === 'take a') nextOut.set('a[' + (frame.i - 1) + '] = ' + frame.out[frame.out.length - 1]);
        else if (frame.action === 'take b') nextOut.set('b[' + (frame.j - 1) + '] = ' + frame.out[frame.out.length - 1]);
        else if (frame.action === 'done') nextOut.set('done');
        else nextOut.set('\u2013');
      }

      function rebuild() {
        const a = parse(aInput.value, {});
        const b = parse(bInput.value, {});
        if (a.error) { status.textContent = 'List a: ' + a.error; return; }
        if (b.error) { status.textContent = 'List b: ' + b.error; return; }
        if (!a.values.length && !b.values.length) { status.textContent = 'Both lists are empty; there is nothing to merge.'; return; }
        state.a = a.values;
        state.b = b.values;
        frames = M.mergeCounted(state.a, state.b);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Merge presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Interleaved', on: {click: function () {
          aInput.value = '1, 3, 5'; bInput.value = '2, 3, 6'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Ties', on: {click: function () {
          aInput.value = '1, 3'; bInput.value = '1, 2'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Disjoint', on: {click: function () {
          aInput.value = '1, 2, 3'; bInput.value = '4, 5, 6'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'One empty', on: {click: function () {
          aInput.value = ''; bInput.value = '2, 5'; rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'a ', aInput),
          el('label', {class: 'ui-check'}, 'b ', bInput),
          presets),
        el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Inputs and output'}), aRow, bRow,
          el('div', {class: 'dsa-lin-divider'}),
          outRow),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, compareOut.root, outLenOut.root, nextOut.root),
        stepHost, status,
        Lab.legend([
          {role: 'candidate', label: 'current front a[i] or b[j]', glyph: '\u25cf'},
          {role: 'success', label: 'last emitted output node', glyph: '\u2713'},
          {role: 'default', label: 'waiting node', glyph: '\u25a1'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 750,
        labels: {prev: 'Previous comparison', next: 'Next comparison', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
