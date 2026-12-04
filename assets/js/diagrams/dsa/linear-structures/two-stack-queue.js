/*!
 * Diagram: dsa/linear-structures/two-stack-queue
 * A queue from an input and an output stack: enqueue pushes left, dequeue
 * transfers the whole input stack once and then pops the output stack.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/two-stack-queue', {
    requires: ['core', 'ui', 'dsa-linear-stacks'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const S = Lab.dsa.stacks;
      const el = Lab.el;
      let frames = [];
      const panels = el('div', {class: 'dsa-lin-stage'});
      const inPanel = el('div', {class: 'dsa-lin-panel'});
      const outPanel = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const transfersOut = Lab.readout({label: 'Transfers', value: '0', tone: 'extra'});
      const dequeuedOut = Lab.readout({label: 'Dequeued', value: '0', tone: 'success'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: 'enqueue 1; enqueue 2; dequeue; enqueue 3; dequeue; dequeue', size: '38',
        'aria-label': 'Queue operations: enqueue N or dequeue',
        on: {change: function () { rebuild(); }}
      });

      function parseOps(text) {
        const parts = String(text).split(';').map((p) => p.trim()).filter(Boolean);
        if (!parts.length) return {ok: false, error: 'Enter at least one operation.'};
        if (parts.length > 20) return {ok: false, error: 'At most 20 operations.'};
        const ops = [];
        for (const part of parts) {
          const bits = part.split(/\s+/);
          if (bits[0] === 'enqueue' && bits.length === 2 && /^-?\d+$/.test(bits[1])) ops.push({type: 'enqueue', value: Number(bits[1])});
          else if (bits[0] === 'dequeue' && bits.length === 1) ops.push({type: 'dequeue'});
          else return {ok: false, error: 'Use "enqueue N" or "dequeue"; got "' + part + '".'};
        }
        return {ok: true, ops: ops};
      }

      function stackView(items, label, topAtEnd) {
        const wrap = el('div', {class: 'dsa-lin-stack'});
        items.forEach(function (value, index) {
          const isTop = topAtEnd ? index === items.length - 1 : index === 0;
          wrap.append(el('div', {class: 'dsa-lin-item role-' + (isTop ? 'active' : 'default')},
            String(value)));
        });
        if (!items.length) wrap.append(el('div', {class: 'dsa-lin-note', text: 'empty'}));
        return el('div', {}, el('h4', {text: label}), wrap,
          el('p', {class: 'dsa-lin-note', text: topAtEnd ? 'top = last item' : 'top = first item (queue front)'}));
      }

      function render(frame) {
        inPanel.replaceChildren(stackView(frame.inStack, 'Input stack (enqueue here)', true));
        outPanel.replaceChildren(stackView(frame.outStack.slice(), 'Output stack (dequeue here)', true));
        transfersOut.set(String(frame.transfers));
        dequeuedOut.set(String(frame.dequeued));
        formula.textContent = 'Each item is pushed once and transferred at most once, so m operations cost O(m) stack operations.';
      }

      function rebuild() {
        const parsed = parseOps(input.value);
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        frames = S.twoStackQueueTrace(parsed.ops);
        stepper.setFrames(frames);
        const last = frames[frames.length - 1];
        status.textContent = 'Queue drained: ' + last.dequeued + ' dequeues, ' + last.transfers + ' item transfers.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Queue presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Interleaved', on: {click: function () {
          input.value = 'enqueue 1; enqueue 2; dequeue; enqueue 3; dequeue; dequeue'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Block then drain', on: {click: function () {
          input.value = 'enqueue 1; enqueue 2; enqueue 3; dequeue; dequeue; dequeue'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Empty dequeue', on: {click: function () {
          input.value = 'dequeue; enqueue 5; dequeue; dequeue'; rebuild();
        }}})
      );

      const stepHost = el('div');
      panels.append(inPanel, outPanel);
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Operations ', input), presets),
        panels,
        el('div', {class: 'dsa-lin-row'}, transfersOut.root, dequeuedOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'top of a stack', glyph: '\u25b2'},
          {role: 'success', label: 'dequeued item', glyph: '\u2713'},
          {role: 'extra', label: 'transfer counter', glyph: '\u21c4'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 700,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
