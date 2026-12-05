/*!
 * Diagram: dsa/linear-structures/linpy-ring
 * Circular queue indices: head and size select the logical queue inside a
 * fixed buffer; enqueue writes at (head + size) mod capacity, dequeue advances
 * head, and wraparound changes no stored element.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/linpy-ring', {
    requires: ['core', 'ui', 'dsa-linear-python'],
    styles: ['dsa/linear-structures/linpy'],
    mount: function (host) {
      const Q = Lab.dsa.linearPython;
      const el = Lab.el;
      let capacity = 5;
      let ops = [
        {op: 'enqueue', value: 1}, {op: 'enqueue', value: 2}, {op: 'enqueue', value: 3},
        {op: 'enqueue', value: 4}, {op: 'enqueue', value: 5},
        {op: 'dequeue'}, {op: 'dequeue'},
        {op: 'enqueue', value: 6}, {op: 'enqueue', value: 7}
      ];
      let frames = Q.ringTrace(capacity, ops);
      const bufferRow = el('div', {class: 'linpy-buffer'});
      const orderRow = el('div', {class: 'linpy-order'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const headOut = Lab.readout({label: 'head', value: '0', tone: 'active'});
      const sizeOut = Lab.readout({label: 'size', value: '0', tone: 'candidate'});
      const frontOut = Lab.readout({label: 'Front', value: '\u2013', tone: 'success'});
      const opOut = Lab.readout({label: 'Operation', value: 'start', tone: 'extra'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const capInput = el('input', {
        type: 'number', min: '1', max: '8', step: '1', value: String(capacity),
        'aria-label': 'Capacity, 1 to 8', on: {change: function () { rebuild(); }}
      });

      function logicalOrder(frame) {
        const out = [];
        for (let k = 0; k < frame.size; k += 1) out.push(frame.buffer[(frame.head + k) % capacity]);
        return out;
      }

      function render(frame) {
        bufferRow.replaceChildren();
        frame.buffer.forEach(function (value, index) {
          let cls = 'linpy-cell' + (index === frame.head ? ' head' : '') + (value === null ? ' empty' : '');
          bufferRow.append(el('div', {class: cls},
            el('b', {text: value === null ? '\u2013' : String(value)}),
            el('small', {text: 'buf[' + index + ']' + (index === frame.head ? ' \u2190 head' : '')})));
        });
        const order = logicalOrder(frame);
        orderRow.replaceChildren();
        orderRow.append(el('span', {class: 'linpy-link', text: 'front \u2192'}));
        if (!order.length) orderRow.append(el('span', {class: 'linpy-link', text: '(empty)'}));
        order.forEach(function (value) { orderRow.append(el('span', {text: String(value)})); });
        orderRow.append(el('span', {class: 'linpy-link', text: '\u2190 back'}));
        headOut.set(String(frame.head));
        sizeOut.set(String(frame.size));
        frontOut.set(order.length ? String(order[0]) : '\u2013');
        opOut.set(frame.op + (frame.value === null ? '' : ' ' + frame.value));
        formula.textContent = frame.action === 'enqueue'
          ? 'Write at (' + frame.head + ' + ' + (frame.size - 1) + ') mod ' + capacity + ' = ' +
            ((frame.head + frame.size - 1) % capacity) + '; size ' + frame.size + '.'
          : frame.action === 'dequeue'
            ? 'Read at head ' + ((frame.head - 1 + capacity) % capacity) + ', clear it, and advance head to ' + frame.head + '; size ' + frame.size + '.'
            : frame.action === 'overflow' ? 'size = capacity, so enqueue raises OverflowError before writing.'
              : frame.action === 'underflow' ? 'size = 0, so dequeue raises IndexError before reading.'
                : 'head 0, size 0: the queue is empty and every cell is None.';
      }

      function rebuild() {
        const cap = Math.floor(Number(capInput.value));
        if (!(cap >= 1 && cap <= 8)) { formula.textContent = 'Capacity must be an integer in [1, 8].'; return; }
        capacity = cap;
        frames = Q.ringTrace(capacity, ops);
        stepper.setFrames(frames);
      }

      function setOps(next, cap, label) {
        ops = next;
        capacity = cap;
        capInput.value = String(cap);
        frames = Q.ringTrace(capacity, ops);
        stepper.setFrames(frames);
      }

      const fullOps = [];
      for (let value = 1; value <= 5; value += 1) fullOps.push({op: 'enqueue', value: value});
      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Circular-queue presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'wrap', on: {click: function () {
          setOps([{op: 'enqueue', value: 1}, {op: 'enqueue', value: 2}, {op: 'enqueue', value: 3},
            {op: 'enqueue', value: 4}, {op: 'enqueue', value: 5}, {op: 'dequeue'}, {op: 'dequeue'},
            {op: 'enqueue', value: 6}, {op: 'enqueue', value: 7}], 5, 'wrap: capacity 5 after two dequeues and two enqueues');
        }}}),
        el('button', {type: 'button', text: 'overflow', on: {click: function () {
          setOps(fullOps.concat([{op: 'enqueue', value: 6}]), 5, 'overflow: the sixth enqueue into capacity 5 raises OverflowError');
        }}}),
        el('button', {type: 'button', text: 'underflow', on: {click: function () {
          setOps([{op: 'dequeue'}], 5, 'underflow: a dequeue from size 0 raises IndexError');
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Capacity ', capInput), presets),
        el('div', {class: 'linpy-panel'},
          el('h4', {text: 'Buffer in index order (head marked)'}), bufferRow,
          el('h4', {text: 'Logical queue, front to back'}), orderRow,
          el('div', {class: 'linpy-readouts'}, headOut.root, sizeOut.root, frontOut.root, opOut.root),
          formula),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'head cell', glyph: '\u25b2'},
          {role: 'candidate', label: 'occupied cells', glyph: '\u25a0'},
          {role: 'success', label: 'front value', glyph: '\u2713'},
          {role: 'inactive', label: 'None cell', glyph: '\u2013'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 700,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
