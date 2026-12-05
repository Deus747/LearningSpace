/*!
 * Diagram: dsa/linear-structures/list-sentinel
 * Doubly linked deletion on the edge cases: header sentinel, plain head/tail
 * code, and a plain list that forgets the tail on the single-node case.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/list-sentinel', {
    requires: ['core', 'ui', 'dsa-linear-lists-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const M = Lab.dsa.listModels;
      const el = Lab.el;
      const state = {mode: 'sentinel', values: [10, 20, 30]};
      let frames = [];

      const nodeRow = el('div', {class: 'dsa-lin-row dsa-lin-dchain'});
      const chainLine = el('p', {class: 'dsa-lin-formula'});
      const branchLine = el('p', {class: 'dsa-lin-formula'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const writesOut = Lab.readout({label: 'Fields written', value: '0', tone: 'candidate'});
      const deleteCasesOut = Lab.readout({label: 'Delete cases', value: '0', tone: 'active'});
      const reachOut = Lab.readout({label: 'Reachable', value: '0', tone: 'success'});
      const tailOut = Lab.readout({label: 'Tail', value: '\u2013', tone: 'extra'});
      let stepper = null;

      const valuesInput = el('input', {type: 'text', value: '10, 20, 30', size: '16',
        'aria-label': 'Element values, at most 5 integers', on: {change: function () { rebuild(); }}});
      const modeSeg = Lab.ui.seg({
        label: 'Representation', value: 'sentinel',
        items: [
          {value: 'sentinel', label: 'Header sentinel'},
          {value: 'plain', label: 'Plain head/tail'},
          {value: 'buggy', label: 'Plain, tail missed'}
        ],
        onChange: function (value) { state.mode = value; rebuild(); }
      });

      function displayNodes(frame) {
        const ordered = frame.nodes.slice().sort(function (x, y) {
          if (x.id === -1) return -1;
          if (y.id === -1) return 1;
          return x.id - y.id;
        });
        ordered.forEach(function (node) {
          const isHeader = node.id === -1;
          const isTarget = node.id === frame.target && frame.action === 'begin';
          const isNeighbour = !isTarget && (node.id === frame.pred || node.id === frame.succ) && frame.action === 'begin';
          const isStale = frame.stale && node.id === frame.tail;
          const isRemoved = node.id === frame.removed && frame.action !== 'begin';
          const unreachable = !isHeader && frame.reachable.indexOf(node.id) < 0;
          let role = 'default';
          if (isStale) role = 'error';
          else if (isTarget) role = 'active';
          else if (isNeighbour) role = 'candidate';
          else if (isHeader) role = 'extra';
          else if (isRemoved) role = 'inactive';
          else if (unreachable) role = 'inactive';
          nodeRow.append(el('div', {class: 'dsa-lin-dnode role-' + role},
            el('small', {text: isHeader ? 'H sentinel' : '#' + node.id + (isRemoved ? ' removed' : '')}),
            el('b', {text: isHeader ? 'H' : String(node.value)}),
            el('small', {class: 'dsa-lin-dfields', text: 'prev ' + (node.prev === null ? '\u2205' : (node.prev === -1 ? 'H' : '#' + node.prev)) +
              ' \u00b7 next ' + (node.next === null ? '\u2205' : (node.next === -1 ? 'H' : '#' + node.next))})));
          nodeRow.append(el('span', {class: 'dsa-lin-arrow', text: '\u21c4'}));
        });
      }

      function render(frame) {
        nodeRow.replaceChildren();
        displayNodes(frame);
        chainLine.textContent = 'head = ' + (frame.head === null ? '\u2205' : '#' + frame.head) +
          ' \u00b7 tail = ' + (frame.tail === null ? '\u2205' : '#' + frame.tail) +
          ' \u00b7 reachable = [' + frame.reachableValues.join(', ') + ']';
        const deleteBranches = frames.slice(0, frames.indexOf(frame) + 1)
          .filter(function (f) { return f.action === 'delete'; })
          .map(function (f) { return f.branch; });
        const unique = Array.from(new Set(deleteBranches));
        deleteCasesOut.set(String(unique.length));
        writesOut.set(String(frame.writes));
        reachOut.set(String(frame.reachable.length));
        tailOut.set(frame.tail === null ? '\u2205' : '#' + frame.tail);
        branchLine.textContent = 'Branch: ' + (frame.branch || '\u2013') +
          (frame.stepWrites ? ' (' + frame.stepWrites + ' pointer fields)' : '') +
          ' \u00b7 delete cases so far: ' + (unique.length ? unique.join(' \u2192 ') : 'none');
      }

      function rebuild() {
        const parts = String(valuesInput.value).split(/[,\s]+/).filter(Boolean);
        if (parts.length > 5) { status.textContent = 'At most 5 values.'; return; }
        const values = [];
        for (const part of parts) {
          if (!/^-?\d+$/.test(part)) { status.textContent = '"' + part + '" is not an integer.'; return; }
          values.push(Number(part));
        }
        state.values = values;
        frames = M.sentinelTrace(values, state.mode);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Sentinel presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Three elements', on: {click: function () {
          valuesInput.value = '10, 20, 30'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'One element', on: {click: function () {
          valuesInput.value = '10'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Empty list', on: {click: function () {
          valuesInput.value = ''; rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root,
          el('label', {class: 'ui-check'}, 'Values ', valuesInput), presets),
        el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Doubly linked state (prev \u00b7 value \u00b7 next)'}),
          nodeRow, chainLine, branchLine),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, writesOut.root, deleteCasesOut.root, reachOut.root, tailOut.root),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'node about to be removed', glyph: '\u25cf'},
          {role: 'candidate', label: 'its prev and next neighbours', glyph: '\u25cb'},
          {role: 'extra', label: 'header sentinel H', glyph: 'H'},
          {role: 'inactive', label: 'removed or unreachable node', glyph: '\u2205'},
          {role: 'error', label: 'stale tail left by a missed case', glyph: '!'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 800,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
