/*!
 * Diagram: dsa/linear-structures/list-pointer
 * One node row for pointer surgery: reverse, insert or delete, with prev and
 * curr highlighted and every next pointer printed, so the invariant is visible.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/list-pointer', {
    requires: ['core', 'ui', 'dsa-linear'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const L = Lab.dsa.linear;
      const el = Lab.el;
      const state = {mode: 'reverse', values: [1, 2, 3, 4], index: 1, value: 9};
      let frames = [];
      const row = el('div', {class: 'dsa-lin-row'});
      const chain = el('p', {class: 'dsa-lin-formula'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const headOut = Lab.readout({label: 'Head', value: '', tone: 'success'});
      const writesOut = Lab.readout({label: 'Link updates', value: '0', tone: 'candidate'});
      const invariant = el('p', {class: 'dsa-lin-note'});
      let stepper = null;

      const valuesInput = el('input', {
        type: 'text', value: state.values.join(', '), size: '20',
        'aria-label': 'List values, at most 8 integers',
        on: {change: function () { rebuild(); }}
      });
      const indexInput = el('input', {
        type: 'number', min: '0', max: '8', step: '1', value: String(state.index),
        'aria-label': 'Position for insertion or deletion', on: {input: function () { rebuild(); }}
      });
      const valueInput = el('input', {
        type: 'number', value: String(state.value), step: '1',
        'aria-label': 'Value to insert', on: {input: function () { rebuild(); }}
      });
      const indexWrap = el('span', {class: 'ui-check'}, 'index ', indexInput);
      const valueWrap = el('span', {class: 'ui-check'}, 'value ', valueInput);

      const modeSeg = Lab.ui.seg({
        label: 'Operation', value: 'reverse',
        items: [{value: 'reverse', label: 'Reverse'}, {value: 'insert', label: 'Insert'}, {value: 'delete', label: 'Delete'}],
        onChange: function (value) { state.mode = value; syncControls(); rebuild(); }
      });

      function syncControls() {
        indexWrap.style.display = state.mode === 'reverse' ? 'none' : '';
        valueWrap.style.display = state.mode === 'insert' ? '' : 'none';
      }

      function render(frame) {
        row.replaceChildren();
        const nodes = frame.nodes;
        nodes.forEach(function (node) {
          let role = 'default';
          if (node.id === frame.curr) role = 'active';
          else if (node.id === frame.prev) role = 'candidate';
          if (state.mode === 'insert' && frame.action === 'insert' && node.id === frame.curr) role = 'success';
          if (frame.action === 'delete' && frame.curr === null && node.id === frame.prev) role = 'candidate';
          row.append(el('div', {class: 'dsa-lin-node role-' + role},
            el('b', {text: String(node.value)}),
            el('small', {text: '#' + node.id + ' \u2192 ' + (node.next === null ? '\u2205' : node.next)})));
          row.append(el('span', {class: 'dsa-lin-arrow', text: '\u2192'}));
        });
        if (!nodes.length) row.append(el('span', {class: 'dsa-lin-note', text: 'empty list'}));
        headOut.set(frame.head === null ? 'null' : '#' + frame.head);
        const upto = frames.indexOf(frame);
        let updates = 0;
        frames.slice(0, upto + 1).forEach(function (f) {
          if (state.mode === 'reverse' && f.action === 'reverse') updates += 1;
          if (state.mode === 'insert' && f.action === 'insert') updates += 2;
          if (state.mode === 'delete' && f.action === 'delete') updates += 2;
        });
        writesOut.set(String(updates));
        chain.textContent = 'head \u2192 ' + (frame.head === null ? '\u2205' : frame.head) +
          '; prev = ' + (frame.prev === null ? 'null' : frame.prev) + ', curr = ' + (frame.curr === null ? 'null' : frame.curr);
        if (state.mode === 'reverse') invariant.textContent = 'Invariant: prev heads the reversed prefix, curr heads the untouched suffix.';
        else if (state.mode === 'insert') invariant.textContent = 'Invariant: every node before the insertion point is unchanged; the new node is spliced between prev and curr.';
        else invariant.textContent = 'Invariant: every node except the deleted one remains reachable; prev now points to the deleted node\'s successor.';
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
        const n = values.length;
        if (state.mode === 'reverse') frames = L.reverseTrace(values);
        else if (state.mode === 'insert') {
          const at = Number(indexInput.value);
          if (!Number.isInteger(at) || at < 0 || at > n) { status.textContent = 'Insertion index must lie in [0, ' + n + '].'; return; }
          if (!Number.isInteger(Number(valueInput.value))) { status.textContent = 'Inserted value must be an integer.'; return; }
          frames = L.insertTrace(values, at, Number(valueInput.value));
        } else {
          if (n === 0) { status.textContent = 'The list is empty; there is nothing to delete.'; return; }
          const at = Number(indexInput.value);
          if (!Number.isInteger(at) || at < 0 || at >= n) { status.textContent = 'Deletion index must lie in [0, ' + (n - 1) + '].'; return; }
          frames = L.deleteTrace(values, at);
        }
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'List presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Reverse 4', on: {click: function () {
          state.mode = 'reverse'; modeSeg.set('reverse'); valuesInput.value = '1, 2, 3, 4'; syncControls(); rebuild();
        }}}),
        el('button', {type: 'button', text: 'Insert in middle', on: {click: function () {
          state.mode = 'insert'; modeSeg.set('insert'); valuesInput.value = '10, 20, 30'; indexInput.value = '1'; valueInput.value = '15'; syncControls(); rebuild();
        }}}),
        el('button', {type: 'button', text: 'Delete head', on: {click: function () {
          state.mode = 'delete'; modeSeg.set('delete'); valuesInput.value = '10, 20, 30'; indexInput.value = '0'; syncControls(); rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root,
          el('label', {class: 'ui-check'}, 'Values ', valuesInput), indexWrap, valueWrap, presets),
        el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Nodes (value, id, next)'}), row, chain, invariant,
          el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, headOut.root, writesOut.root)),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'curr, the node being rewired', glyph: '\u25cf'},
          {role: 'candidate', label: 'prev, the node behind it', glyph: '\u25cb'},
          {role: 'success', label: 'newly inserted node', glyph: '+'},
          {role: 'default', label: 'untouched node', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 650,
        labels: {prev: 'Previous pointer', next: 'Next pointer', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      syncControls();
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
