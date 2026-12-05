/*!
 * Diagram: dsa/linear-structures/queue-circular
 * A fixed-capacity ring under three full/empty policies: explicit size, one
 * empty slot, and the ambiguous head == tail rule.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/queue-circular', {
    requires: ['core', 'ui', 'dsa-linear-queues-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const Q = Lab.dsa.queueModels;
      const el = Lab.el;
      const state = {strategy: 'size', capacity: 5};
      let frames = [];

      const slotsRow = el('div', {class: 'dsa-lin-ring'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const headOut = Lab.readout({label: 'Head', value: '0', tone: 'active'});
      const nextOut = Lab.readout({label: 'Next write', value: '0', tone: 'candidate'});
      const sizeOut = Lab.readout({label: 'Reported size', value: '0', tone: 'success'});
      const storedOut = Lab.readout({label: 'Stored items', value: '0', tone: 'extra'});
      let stepper = null;

      const opsInput = el('input', {type: 'text', value: 'push 1; push 2; push 3; push 4; push 5; pop; push 6', size: '44',
        'aria-label': 'Operations: push N or pop', on: {change: function () { rebuild(); }}});
      const capacitySlider = Lab.slider({
        label: 'Capacity c', min: 2, max: 8, step: 1, value: 5,
        onInput: function (value) { state.capacity = value; rebuild(); }
      });
      const strategySeg = Lab.ui.seg({
        label: 'Full/empty policy', value: 'size',
        items: [
          {value: 'size', label: 'Size field'},
          {value: 'gap', label: 'One empty slot'},
          {value: 'naive', label: 'head == tail'}
        ],
        onChange: function (value) { state.strategy = value; rebuild(); }
      });

      function parseOps(text) {
        const parts = String(text).split(';').map(function (p) { return p.trim(); }).filter(Boolean);
        if (!parts.length) return {error: 'Enter at least one operation.'};
        if (parts.length > 20) return {error: 'At most 20 operations.'};
        const ops = [];
        for (const part of parts) {
          const bits = part.split(/\s+/);
          if (bits[0] === 'push' && bits.length === 2 && /^-?\d+$/.test(bits[1])) ops.push({type: 'push', value: Number(bits[1])});
          else if (bits[0] === 'pop' && bits.length === 1) ops.push({type: 'pop'});
          else return {error: 'Use "push N" or "pop"; got "' + part + '".'};
        }
        return {ops: ops};
      }

      function render(frame) {
        slotsRow.replaceChildren();
        for (let i = 0; i < state.capacity; i += 1) {
          const isHead = i === frame.head;
          const isNext = i === frame.nextWrite;
          const occupied = frame.items[i] !== null;
          let role = occupied ? 'default' : 'inactive';
          if (isHead) role = 'active';
          if (isNext) role = isHead ? 'extra' : 'candidate';
          if (frame.error && (isHead || isNext)) role = 'error';
          const tags = [];
          if (isHead) tags.push('H');
          if (isNext) tags.push('T');
          slotsRow.append(el('div', {class: 'dsa-lin-slot dsa-lin-ring-slot role-' + role},
            el('small', {text: '[' + i + ']'}),
            el('b', {text: occupied ? String(frame.items[i]) : '\u2205'}),
            el('small', {text: tags.join(' ') || '\u00a0'})));
        }
        headOut.set(String(frame.head));
        nextOut.set(String(frame.nextWrite));
        sizeOut.set(String(frame.size) + (frame.ambiguous ? ' ?' : ''));
        storedOut.set(String(frame.actualSize));
        const c = state.capacity;
        if (state.strategy === 'size') {
          formula.textContent = 'size: item(k) = slots[(head + k) mod ' + c + ']; next = (head + size) mod ' + c +
            '; full when size == ' + c + '.';
        } else if (state.strategy === 'gap') {
          formula.textContent = 'gap: empty when head == tail; full when (tail + 1) mod ' + c + ' == head; capacity ' +
            (c - 1) + ' items.';
        } else {
          formula.textContent = 'naive: head == tail is read as empty; the same state is also full, so ' +
            c + ' stored items are reported as 0.';
        }
      }

      function rebuild() {
        const parsed = parseOps(opsInput.value);
        if (parsed.error) { status.textContent = parsed.error; return; }
        frames = Q.circularTrace(state.capacity, parsed.ops, state.strategy);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Circular presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Fill and pop', on: {click: function () {
          opsInput.value = 'push 1; push 2; push 3; push 4; push 5; pop; push 6'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Wrap twice', on: {click: function () {
          opsInput.value = 'push 1; push 2; push 3; push 4; pop; pop; push 5; push 6; pop; push 7'; rebuild();
        }}}),
        el('button', {type: 'button', text: 'Empty pop', on: {click: function () {
          opsInput.value = 'pop; push 1; pop; pop'; rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, strategySeg.root, capacitySlider.root),
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check dsa-lin-ops'}, 'Ops ', opsInput)),
        el('div', {class: 'ui-controls'}, presets),
        el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Slots (index, value, H head / T next write)'}), slotsRow, formula),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, headOut.root, nextOut.root, sizeOut.root, storedOut.root),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'head: next item read by pop', glyph: 'H'},
          {role: 'candidate', label: 'next write position', glyph: 'T'},
          {role: 'extra', label: 'head and next write coincide', glyph: 'H T'},
          {role: 'inactive', label: 'empty slot', glyph: '\u2205'},
          {role: 'error', label: 'policy error at this index', glyph: '!'}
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
