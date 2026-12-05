/*!
 * Diagram: dsa/linear-structures/stack-queue
 * One operations language for stack, queue and deque. The storage order and
 * the end operated on are shown explicitly so the LIFO/FIFO/deque semantics
 * are checkable; the circular buffer has its own figure.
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
      const state = {mode: 'stack'};
      let frames = [];
      const viz = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const sizeOut = Lab.readout({label: 'Size', value: '0', tone: 'active'});
      const headOut = Lab.readout({label: 'Front / top', value: '\u2013', tone: 'candidate'});
      const orderOut = Lab.readout({label: 'Order', value: 'LIFO', tone: 'extra'});
      const popOut = Lab.readout({label: 'Next pop', value: '\u2013', tone: 'success'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const opsInput = el('input', {
        type: 'text', value: 'push 1; push 2; push 3; pop; push 4', size: '36',
        'aria-label': 'Operations separated by semicolons',
        on: {change: function () { rebuild(); }}
      });
      const modeSeg = Lab.ui.seg({
        label: 'Structure', value: 'stack',
        items: [
          {value: 'stack', label: 'Stack'},
          {value: 'queue', label: 'Queue'},
          {value: 'deque', label: 'Deque'}
        ],
        onChange: function (value) { state.mode = value; syncControls(); rebuild(); }
      });

      function syncControls() {
        if (state.mode === 'deque') opsInput.value = 'pushleft 1; pushright 2; pushleft 0; popleft; popright';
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
        viz.replaceChildren(el('h4', {text: state.mode + ' storage'}));
        const wrap = el('div', {class: state.mode === 'stack' ? 'dsa-lin-stack' : 'dsa-lin-row'});
        const last = frame.items.length - 1;
        frame.items.forEach(function (value, index) {
          let role = 'default';
          let label = '';
          if (state.mode === 'stack' && index === last) { role = 'active'; label = 'top'; }
          else if (state.mode === 'queue' && index === 0) { role = 'active'; label = 'front'; }
          else if (state.mode === 'queue' && index === last) { role = 'candidate'; label = 'back'; }
          else if (state.mode === 'deque' && index === 0) { role = 'active'; label = 'left'; }
          else if (state.mode === 'deque' && index === last) { role = 'candidate'; label = 'right'; }
          wrap.append(el('div', {class: 'dsa-lin-item role-' + role},
            el('b', {text: String(value)}),
            label ? el('small', {text: ' ' + label}) : null));
        });
        if (!frame.items.length) wrap.append(el('div', {class: 'dsa-lin-note', text: 'empty'}));
        viz.append(wrap);
        sizeOut.set(String(frame.items.length));
        orderOut.set(state.mode === 'stack' ? 'LIFO' : state.mode === 'queue' ? 'FIFO' : 'both ends');
        const front = frame.items.length ? frame.items[0] : null;
        const top = frame.items.length ? frame.items[last] : null;
        headOut.set(frame.items.length
          ? (state.mode === 'stack' ? 'top = ' + top
            : state.mode === 'queue' ? 'front = ' + front + ', back = ' + top
              : 'left = ' + front + ', right = ' + top)
          : '\u2013');
        popOut.set(frame.items.length
          ? String(state.mode === 'stack' ? top : front)
          : '\u2013 (underflow)');
        formula.textContent = state.mode === 'stack'
          ? 'Push and pop at the top (the array end); pop returns the most recent push.'
          : state.mode === 'queue'
            ? 'Enqueue at the back, dequeue at the front; list.pop(0) shifts every remaining item.'
            : 'Push and pop at either end; collections.deque is O(1) at both, a plain list O(n) at the left.';
      }

      function rebuild() {
        const parsed = parseOps(opsInput.value, state.mode);
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        frames = S.linearTrace(state.mode, parsed.ops);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Structure presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Stack', on: {click: function () { state.mode = 'stack'; modeSeg.set('stack'); syncControls(); rebuild(); }}}),
        el('button', {type: 'button', text: 'Queue', on: {click: function () { state.mode = 'queue'; modeSeg.set('queue'); syncControls(); rebuild(); }}}),
        el('button', {type: 'button', text: 'Deque', on: {click: function () { state.mode = 'deque'; modeSeg.set('deque'); syncControls(); rebuild(); }}}),
        el('button', {type: 'button', text: 'Underflow', on: {click: function () {
          if (state.mode === 'deque') { opsInput.value = 'popleft; pushright 8; popright; popleft'; }
          else { opsInput.value = 'pop; push 8; pop; pop'; }
          rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root),
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check dsa-lin-ops'}, 'Ops ', opsInput)),
        el('div', {class: 'ui-controls'}, presets),
        viz,
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, sizeOut.root, headOut.root, orderOut.root, popOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'front/top', glyph: '\u25cf'},
          {role: 'candidate', label: 'back/right', glyph: '\u25cb'},
          {role: 'default', label: 'item', glyph: '\u00b7'}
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
