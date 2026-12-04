/*!
 * Diagram: dsa/python-foundations/iterator-protocol
 * Steps through iter(values) and repeated next() calls. Each frame records
 * the position, the returned value and the StopIteration boundary.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/iterator-protocol', {
    requires: ['ui', 'dsa-foundations'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      let values = [10, 20, 30];
      let trace = F.iteratorFrames(values);

      const presetSelect = el('select', {
        id: 'dsa-iter-preset', 'aria-label': 'Values preset',
        on: {change: function () {
          const presets = {empty: [], one: [7], three: [10, 20, 30], five: [2, 4, 6, 8, 10]};
          values = presets[presetSelect.value].slice();
          valueInput.value = values.join(', ');
          rebuild('Preset loaded.');
        }}
      },
        el('option', {value: 'three', text: '[10, 20, 30]'}),
        el('option', {value: 'one', text: '[7]'}),
        el('option', {value: 'empty', text: '[] (empty)'}),
        el('option', {value: 'five', text: '[2, 4, 6, 8, 10]'})
      );
      const valueInput = el('input', {
        type: 'text', id: 'dsa-iter-values', value: '10, 20, 30',
        'aria-label': 'Comma-separated integer values, at most 8',
        style: {minWidth: '12rem'}
      });
      const applyButton = el('button', {
        type: 'button', text: 'Apply values',
        on: {click: function () {
          const parts = valueInput.value.split(',').map(function (part) { return part.trim(); }).filter(function (part) { return part.length; });
          if (parts.length > 8) { message.textContent = 'At most 8 values are supported.'; message.className = 'lab-status tone-error'; return; }
          const parsed = [];
          for (const part of parts) {
            if (!/^-?\d+$/.test(part)) { message.textContent = 'Each value must be an integer; "' + part + '" is not.'; message.className = 'lab-status tone-error'; return; }
            const number = Number(part);
            if (!Number.isSafeInteger(number)) { message.textContent = 'Value out of range: ' + part + '.'; message.className = 'lab-status tone-error'; return; }
            parsed.push(number);
          }
          values = parsed;
          rebuild('Values accepted.');
        }}
      });
      const message = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const cellsHost = el('div', {class: 'ui-chips'});
      const stepHost = el('div');
      const callRead = Lab.readout({label: 'next() calls', value: '0', tone: 'active'});
      const stateRead = Lab.readout({label: 'Iterator state', value: 'fresh', tone: 'candidate'});
      const remainingRead = Lab.readout({label: 'Elements remaining', value: '3', tone: 'extra'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-iter-preset', text: 'Preset'}), presetSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-iter-values', text: 'Values'}), valueInput),
          applyButton),
        cellsHost,
        el('div', {class: 'lab-grid'}, callRead.root, stateRead.root, remainingRead.root),
        stepHost,
        message,
        Lab.legend([
          {role: 'active', label: 'element returned by this next() call', glyph: '▶'},
          {role: 'success', label: 'element already consumed', glyph: '✓'},
          {role: 'inactive', label: 'element not reached', glyph: '·'},
          {role: 'error', label: 'exhausted iterator raises StopIteration', glyph: '⨯'}
        ])
      );

      function render(frame) {
        const cells = values.map(function (value, index) {
          let role = 'inactive';
          let glyph = '·';
          if (frame.state === 'exhausted' || index < frame.index) { role = 'success'; glyph = '✓'; }
          if (frame.state === 'running' && index === frame.index - 1) { role = 'active'; glyph = '▶'; }
          return el('span', {class: 'ui-chip role-' + role}, glyph + ' [' + index + '] ' + value);
        });
        if (!cells.length) cells.push(el('span', {class: 'ui-chip role-inactive'}, '∅ empty sequence'));
        if (frame.state === 'exhausted') cells.push(el('span', {class: 'ui-chip role-error'}, '⨯ StopIteration'));
        cellsHost.replaceChildren.apply(cellsHost, cells);
        callRead.set(String(frame.call), 'active');
        stateRead.set(frame.state, frame.state === 'exhausted' ? 'error' : frame.state === 'running' ? 'active' : 'candidate');
        remainingRead.set(String(frame.remaining), frame.remaining ? 'extra' : 'success');
        message.textContent = frame.message + (frame.exception ? ' The exception is ' + frame.exception + '.' : '');
        message.className = 'lab-status';
      }

      function rebuild(note) {
        trace = F.iteratorFrames(values);
        stepper.setFrames(trace.frames);
        stepper.reset();
        if (note) message.textContent = note + ' ' + values.length + ' element(s).';
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: trace.frames,
        autoplayMs: 800,
        labels: {prev: 'Previous next() call', next: 'Next call', reset: 'Reset iterator'},
        render: render,
        explain: function (frame) { return frame.message; }
      });

      stepper.reset();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
