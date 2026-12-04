/*!
 * Diagram: dsa/linear-structures/stack-queue
 * One operations language for stack, queue and deque, plus the circular buffer
 * with its head and size. The storage order and the end operated on are shown
 * explicitly so the index arithmetic is checkable.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/stack-queue', {
    requires: ['core', 'ui', 'dsa-linear-stacks'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const S = Lab.dsa.stacks;
      const el = Lab.el;
      const state = {mode: 'stack', capacity: 5};
      let frames = [];
      const viz = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const sizeOut = Lab.readout({label: 'Size', value: '0', tone: 'active'});
      const headOut = Lab.readout({label: 'Head', value: '\u2013', tone: 'candidate'});
      const capacityOut = Lab.readout({label: 'Capacity', value: '5', tone: 'inactive'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const opsInput = el('input', {
        type: 'text', value: 'push 1; push 2; push 3; pop; push 4', size: '36',
        'aria-label': 'Operations separated by semicolons',
        on: {change: function () { rebuild(); }}
      });
      const capacityInput = el('input', {
        type: 'number', min: '2', max: '8', step: '1', value: '5',
        'aria-label': 'Circular-buffer capacity', on: {input: function () { rebuild(); }}
      });
      const capacityWrap = el('span', {class: 'ui-check'}, 'capacity ', capacityInput);

      const modeSeg = Lab.ui.seg({
        label: 'Structure', value: 'stack',
        items: [
          {value: 'stack', label: 'Stack'},
          {value: 'queue', label: 'Queue'},
          {value: 'deque', label: 'Deque'},
          {value: 'circular', label: 'Circular buffer'}
        ],
        onChange: function (value) { state.mode = value; syncControls(); rebuild(); }
      });

      function syncControls() {
        capacityWrap.hidden = state.mode !== 'circular';
        if (state.mode === 'deque') opsInput.value = 'pushleft 1; pushright 2; pushleft 0; popleft; popright';
        else if (state.mode === 'circular') opsInput.value = 'push 1; push 2; push 3; pop; push 4; push 5; push 6';
        else if (state.mode === 'queue') opsInput.value = 'push 1; push 2; push 3; pop; push 4; pop';
        else opsInput.value = 'push 1; push 2; push 3; pop; push 4';
      }

      function parseOps(text, kind) {
        const parts = String(text).split(';').map((p) => p.trim()).filter(Boolean);
        if (!parts.length) return {ok: false, error: 'Enter at least one operation.'};
        if (parts.length > 20) return {ok: false, error: 'At most 20 operations.'};
        const ops = [];
        for (const part of parts) {
          const bits = part.split(/\s+/);
          const verb = bits[0];
          const allowed = kind === 'deque'
            ? ['pushleft', 'pushright', 'popleft', 'popright']
            : ['push', 'pop'];
          if (!allowed.includes(verb)) {
            return {ok: false, error: 'Operation "' + verb + '" is not available for ' + kind + '; use ' + allowed.join(', ') + '.'};
          }
          if ((verb === 'push' || verb === 'pushleft' || verb === 'pushright') && bits.length === 2 && /^-?\d+$/.test(bits[1])) {
            ops.push({type: verb, value: Number(bits[1])});
          } else if (['pop', 'popleft', 'popright'].includes(verb) && bits.length === 1) {
            ops.push({type: verb});
          } else {
            return {ok: false, error: 'Malformed operation "' + part + '".'};
          }
        }
        return {ok: true, ops: ops};
      }

      function render(frame) {
        viz.replaceChildren(el('h4', {text: state.mode === 'circular' ? 'Capacity slots' : state.mode + ' storage'}));
        if (state.mode === 'circular') {
          const row = el('div', {class: 'dsa-lin-grid'});
          frame.items.forEach(function (value, index) {
            const role = index === frame.head && frame.size > 0 ? 'candidate' : value === null ? 'inactive' : 'default';
            row.append(el('div', {class: 'dsa-lin-slot' + (value === null ? ' role-inactive' : ' role-' + role)},
              el('small', {text: String(index)}), value === null ? '\u2205' : String(value)));
          });
          viz.append(row);
          sizeOut.set(String(frame.size));
          headOut.set(String(frame.head));
          capacityOut.set(String(frame.capacity));
          formula.textContent = 'head = ' + frame.head + ', size = ' + frame.size + ', capacity = ' + frame.capacity +
            '; back index = (head + size) mod capacity = ' + ((frame.head + frame.size) % frame.capacity) + '.';
        } else {
          const wrap = el('div', {class: state.mode === 'stack' ? 'dsa-lin-stack' : 'dsa-lin-row'});
          if (state.mode === 'stack') {
            frame.items.forEach(function (value, index) {
              wrap.append(el('div', {class: 'dsa-lin-item role-' + (index === frame.items.length - 1 ? 'active' : 'default')}, String(value)));
            });
          } else {
            frame.items.forEach(function (value, index) {
              wrap.append(el('div', {class: 'dsa-lin-item role-' + (index === 0 ? 'active' : 'default')}, String(value)));
            });
          }
          if (!frame.items.length) wrap.append(el('div', {class: 'dsa-lin-note', text: 'empty'}));
          viz.append(wrap);
          sizeOut.set(String(frame.items.length));
          capacityOut.set('\u2013');
          headOut.set(frame.items.length ? (state.mode === 'stack' ? 'top = last' : 'front = first') : '\u2013');
          formula.textContent = state.mode === 'stack'
            ? 'top is the end of the list: push/pop there, O(1) for a dynamic array.'
            : state.mode === 'queue'
              ? 'front is the start: dequeuing with list.pop(0) shifts every remaining item.'
              : 'left and right ends are both O(1) for collections.deque, not for a plain list.';
        }
      }

      function rebuild() {
        const parsed = parseOps(opsInput.value, state.mode);
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        if (state.mode === 'circular') {
          const cap = Number(capacityInput.value);
          if (!Number.isInteger(cap) || cap < 2 || cap > 8) { status.textContent = 'Capacity must be an integer in [2, 8].'; return; }
          state.capacity = cap;
          frames = S.circularBufferTrace(cap, parsed.ops);
        } else {
          frames = S.linearTrace(state.mode, parsed.ops);
        }
        stepper.setFrames(frames);
        status.textContent = state.mode + ' with ' + parsed.ops.length + ' operation' + (parsed.ops.length === 1 ? '' : 's') + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Structure presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Stack', on: {click: function () { state.mode = 'stack'; modeSeg.set('stack'); syncControls(); rebuild(); }}}),
        el('button', {type: 'button', text: 'Queue', on: {click: function () { state.mode = 'queue'; modeSeg.set('queue'); syncControls(); rebuild(); }}}),
        el('button', {type: 'button', text: 'Deque', on: {click: function () { state.mode = 'deque'; modeSeg.set('deque'); syncControls(); rebuild(); }}}),
        el('button', {type: 'button', text: 'Wrap buffer', on: {click: function () { state.mode = 'circular'; modeSeg.set('circular'); syncControls(); rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root,
          el('label', {class: 'ui-check'}, 'Ops ', opsInput), capacityWrap, presets),
        viz,
        el('div', {class: 'dsa-lin-row'}, sizeOut.root, headOut.root, capacityOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'end just operated on', glyph: '\u25cf'},
          {role: 'candidate', label: 'circular-buffer head', glyph: 'H'},
          {role: 'inactive', label: 'empty slot', glyph: '\u2205'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 700,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      syncControls();
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
