/*!
 * Diagram: dsa/linear-structures/linpy-iterator
 * The iterator protocol over a linked list: iter() creates a cursor at the
 * head, each next() yields one value and advances, and exhaustion raises
 * StopIteration.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/linpy-iterator', {
    requires: ['core', 'ui', 'dsa-linear-python'],
    styles: ['dsa/linear-structures/linpy'],
    mount: function (host) {
      const Q = Lab.dsa.linearPython;
      const el = Lab.el;
      let values = [3, 1, 4, 1, 5];
      let frames = Q.iteratorFrames(values);
      const chain = el('div', {class: 'linpy-chain'});
      const yieldedRow = el('div', {class: 'linpy-order'});
      const call = el('p', {class: 'linpy-call'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const stepOut = Lab.readout({label: 'Call', value: 'iter', tone: 'active'});
      const cursorOut = Lab.readout({label: 'Cursor node', value: '0', tone: 'candidate'});
      const countOut = Lab.readout({label: 'Values yielded', value: '0', tone: 'success'});
      const doneOut = Lab.readout({label: 'Exhausted', value: 'no', tone: 'inactive'});
      let stepper = null;

      const input = el('input', {
        type: 'text', value: values.join(', '), size: '20',
        'aria-label': 'Node values, at most 8 integers', on: {change: function () { rebuild(); }}
      });

      function render(frame) {
        chain.replaceChildren();
        values.forEach(function (value, i) {
          if (i > 0) chain.append(el('span', {class: 'linpy-link', text: '\u2192'}));
          let cls = 'linpy-nodecell';
          if (i === frame.cursor && !frame.done) cls += ' cursor';
          if (i < frame.yielded.length) cls += ' yielded';
          chain.append(el('div', {class: cls}, el('b', {text: String(value)}), el('small', {text: 'node ' + i})));
        });
        if (frame.done) {
          chain.append(el('span', {class: 'linpy-link', text: '\u2192'}));
          chain.append(el('span', {class: 'linpy-nodecell'}, el('b', {text: 'None'}), el('small', {text: 'cursor'})));
        }
        yieldedRow.replaceChildren();
        if (!frame.yielded.length) yieldedRow.append(el('span', {class: 'dsa-lin-note', text: 'no value yielded yet'}));
        frame.yielded.forEach(function (value, i) {
          yieldedRow.append(el('span', {text: 'next() ' + (i + 1) + ' \u2192 ' + value}));
        });
        call.textContent = frame.action === 'iter' ? 'it = iter(obj)'
          : frame.action === 'next' ? 'next(it) \u2192 ' + frame.value
            : 'next(it) \u2192 StopIteration';
        stepOut.set(frame.action === 'iter' ? 'iter' : String(frame.step));
        cursorOut.set(frame.done ? 'None' : String(frame.cursor));
        countOut.set(String(frame.yielded.length));
        doneOut.set(frame.done ? 'yes' : 'no');
      }

      function rebuild() {
        const raw = input.value.trim();
        if (raw === '') {
          values = [];
          frames = Q.iteratorFrames(values);
          stepper.setFrames(frames);
          call.textContent = 'Empty list: iter() succeeds, the first next() raises StopIteration.';
          return;
        }
        const text = raw.split(',').map(function (part) { return part.trim(); });
        if (text.some(function (part) { return !/^-?\d+$/.test(part); })) {
          call.textContent = 'Values must be integers separated by commas.';
          return;
        }
        values = text.slice(0, 8).map(Number);
        frames = Q.iteratorFrames(values);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Iterator presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '5 nodes', on: {click: function () { input.value = '3, 1, 4, 1, 5'; rebuild(); }}}),
        el('button', {type: 'button', text: '1 node', on: {click: function () { input.value = '7'; rebuild(); }}}),
        el('button', {type: 'button', text: 'empty', on: {click: function () { input.value = ''; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'Values ', input), presets),
        el('div', {class: 'linpy-panel'},
          el('h4', {text: 'Linked chain and cursor'}), chain,
          el('h4', {text: 'Protocol call'}), call,
          el('h4', {text: 'Yielded values'}), yieldedRow,
          el('div', {class: 'linpy-readouts'}, stepOut.root, cursorOut.root, countOut.root, doneOut.root)),
        stepHost,
        Lab.legend([
          {role: 'active', label: 'cursor of the iterator', glyph: '\u25cf'},
          {role: 'candidate', label: 'node about to yield', glyph: '\u25a4'},
          {role: 'success', label: 'already yielded', glyph: '\u2713'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 650,
        labels: {prev: 'Previous call', next: 'Next call', reset: 'iter(obj)'},
        render: render, explain: function (frame) { return frame.message; }
      });
      render(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
