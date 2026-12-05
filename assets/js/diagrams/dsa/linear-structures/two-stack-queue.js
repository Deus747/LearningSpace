/*!
 * Diagram: dsa/linear-structures/two-stack-queue
 * A queue from an input and an output stack: enqueue pushes left, dequeue
 * transfers the whole input stack once and then pops the output stack.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/two-stack-queue', {
    requires: ['core', 'ui', 'dsa-linear-stacks', 'dsa-linear-queues-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const Q = Lab.dsa.queueModels;
      const el = Lab.el;
      let frames = [];
      const panels = el('div', {class: 'dsa-lin-stage'});
      const inPanel = el('div', {class: 'dsa-lin-panel'});
      const outPanel = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const transfersOut = Lab.readout({label: 'Transfers', value: '0', tone: 'extra'});
      const dequeuedOut = Lab.readout({label: 'Dequeued', value: '0', tone: 'success'});
      const opsOut = Lab.readout({label: 'Stack ops', value: '0', tone: 'candidate'});
      const boundOut = Lab.readout({label: '3m bound', value: '0', tone: 'inactive'});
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
        opsOut.set(String(frame.stackOps));
        boundOut.set(String(frame.bound));
        formula.textContent = 'Stack operations = ' + frame.enqueues + ' enqueue pushes + 2 \u00d7 ' +
          frame.transfers + ' transfers + ' + frame.dequeued + ' dequeue pops = ' + frame.stackOps +
          ' \u2264 3m = ' + frame.bound + ' for m = ' + frame.processed + ' queue operations.';
      }

      function rebuild() {
        const parsed = parseOps(input.value);
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        frames = Q.twoStackBudgetTrace(parsed.ops);
        stepper.setFrames(frames);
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
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check dsa-lin-ops'}, 'Operations ', input)),
        el('div', {class: 'ui-controls'}, presets),
        panels,
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, transfersOut.root, dequeuedOut.root, opsOut.root, boundOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'top of a stack', glyph: '\u25b2'},
          {role: 'success', label: 'dequeued item', glyph: '\u2713'},
          {role: 'extra', label: 'item transfer', glyph: '\u21c4'},
          {role: 'candidate', label: 'stack-operation counter', glyph: '#'}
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
