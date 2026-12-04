/*!
 * Diagram: dsa/arrays-and-hashing/hash-probe
 * Separate chaining versus linear probing on the same operation sequence,
 * with the probe path, load factor, tombstones and resize events.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/hash-probe', {
    requires: ['core', 'ui', 'dsa-arrays-hash'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const H = Lab.dsa.hashing;
      const el = Lab.el;
      const DEFAULT_OPS = 'put 10 10; put 22 22; put 31 31; put 4 4; put 15 15; put 28 28; put 17 17; get 17; del 31; get 31; get 17';
      let mode = 'chain';
      let capacity = 7;
      let result = null;
      const tablePanel = el('div', {class: 'dsa-arr-panel'});
      const readoutRow = el('div', {class: 'dsa-arr-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const meta = el('p', {class: 'dsa-arr-formula'});
      const sizeOut = Lab.readout({label: 'Size', value: '0', tone: 'active'});
      const loadOut = Lab.readout({label: 'Load factor', value: '0', tone: 'candidate'});
      const probesOut = Lab.readout({label: 'Probes this step', value: '0', tone: 'extra'});
      const capacityOut = Lab.readout({label: 'Capacity', value: String(capacity), tone: 'inactive'});
      let stepper = null;

      const opsInput = el('input', {
        type: 'text', value: DEFAULT_OPS, size: '52',
        'aria-label': 'Operations: put key value; get key; del key',
        on: {change: function () { rebuild(); }}
      });
      const capSeg = Lab.ui.seg({
        label: 'Capacity', value: 7,
        items: [{value: 5, label: '5'}, {value: 7, label: '7'}, {value: 11, label: '11'}],
        onChange: function (value) { capacity = Number(value); rebuild(); }
      });
      const modeSeg = Lab.ui.seg({
        label: 'Collision policy', value: 'chain',
        items: [{value: 'chain', label: 'Chaining'}, {value: 'linear', label: 'Linear probing'}],
        onChange: function (value) { mode = value; rebuild(); }
      });

      function parseOps(text) {
        const parts = String(text).split(';').map(function (p) { return p.trim(); }).filter(Boolean);
        if (parts.length === 0) return {ok: false, error: 'Enter at least one operation.'};
        if (parts.length > 24) return {ok: false, error: 'At most 24 operations.'};
        const ops = [];
        for (const part of parts) {
          const bits = part.split(/\s+/);
          if (bits[0] === 'put' && bits.length === 3 && /^-?\d+$/.test(bits[1]) && /^-?\d+$/.test(bits[2])) {
            ops.push({type: 'put', key: Number(bits[1]), value: Number(bits[2])});
          } else if (bits[0] === 'get' && bits.length === 2 && /^-?\d+$/.test(bits[1])) {
            ops.push({type: 'get', key: Number(bits[1])});
          } else if ((bits[0] === 'del' || bits[0] === 'delete') && bits.length === 2 && /^-?\d+$/.test(bits[1])) {
            ops.push({type: 'del', key: Number(bits[1])});
          } else {
            return {ok: false, error: 'Unrecognised operation "' + part + '". Use put K V, get K or del K.'};
          }
        }
        return {ok: true, ops: ops};
      }

      function cell(text, role, extra) {
        return el('div', {class: 'dsa-arr-slot' + (extra ? ' ' + extra : '') + (role ? ' role-' + role : '')}, text);
      }

      function render(frame) {
        tablePanel.replaceChildren(el('h4', {text: mode === 'chain' ? 'Buckets' : 'Slots (index: key -> value)'}));
        const path = new Set(frame.probePath || []);
        if (mode === 'chain') {
          const wrap = el('div', {class: 'dsa-arr-buckets'});
          frame.buckets.forEach(function (bucket, index) {
            const row = el('div', {class: 'dsa-arr-bucket'},
              el('span', {class: 'dsa-arr-bucket-label', text: String(index)}));
            const list = el('div', {class: 'dsa-arr-row'});
            if (!bucket.length) list.append(cell('\u2205', path.has(index) ? 'candidate' : 'inactive', 'is-empty'));
            bucket.forEach(function (e) {
              const role = path.has(index) && e.key === frame.key ? 'success' : path.has(index) ? 'candidate' : 'default';
              list.append(el('div', {class: 'dsa-arr-slot role-' + role, text: e.key + ' \u2192 ' + e.value}));
            });
            row.append(list);
            wrap.append(row);
          });
          tablePanel.append(wrap);
        } else {
          const row = el('div', {class: 'dsa-arr-row'});
          frame.slots.forEach(function (slot, index) {
            let role = path.has(index) ? 'candidate' : 'default';
            let text;
            if (slot === null) { text = '\u2205'; role = path.has(index) ? 'candidate' : 'inactive'; }
            else if (slot.tomb) { text = '\u2020'; role = path.has(index) ? 'error' : 'inactive'; }
            else { text = slot.key + ':' + slot.value; if (slot.key === frame.key) role = 'success'; }
            row.append(el('div', {class: 'dsa-arr-slot role-' + role + (slot && slot.tomb ? ' is-tomb' : '')},
              el('small', {text: String(index)}), text));
          });
          tablePanel.append(row);
        }
        sizeOut.set(String(frame.size));
        loadOut.set(frame.load.toFixed(3));
        probesOut.set(String(frame.probes));
        capacityOut.set(String(frame.capacity));
        meta.textContent = 'Operation ' + (frame.opIndex + 1) + ': ' + (frame.type === 'resize' ? 'resize' : frame.type + ' ' + frame.key) +
          (frame.type === 'resize' ? ' to ' + frame.capacity : '') + '.';
      }

      function rebuild() {
        const parsed = parseOps(opsInput.value);
        if (!parsed.ok) { status.textContent = parsed.error; return; }
        result = H.run(mode, capacity, parsed.ops, {maxLoad: 1});
        if (!result.frames.length) {
          status.textContent = 'The operation sequence produced no frames.';
          return;
        }
        stepper.setFrames(result.frames);
        status.textContent = (mode === 'chain' ? 'Chaining' : 'Linear probing') + ' with capacity ' + capacity +
          ': ' + result.result.length + ' live keys after ' + parsed.ops.length + ' operations.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Operation presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'Worked example', on: {click: function () {
          opsInput.value = DEFAULT_OPS; capacity = 7; capSeg.set(7); rebuild();
        }}}),
        el('button', {type: 'button', text: 'Grow from 4', on: {click: function () {
          opsInput.value = 'put 1 1; put 9 2; put 2 3; put 17 4; put 25 5; put 33 6; put 41 7; put 49 8'; capacity = 4; capSeg.set(4); rebuild();
        }}}),
        el('button', {type: 'button', text: 'Delete and reinsert', on: {click: function () {
          opsInput.value = 'put 10 1; put 17 2; del 10; put 24 3; get 24; get 10'; capacity = 7; capSeg.set(7); rebuild();
        }}})
      );

      const stepHost = el('div');
      readoutRow.append(sizeOut.root, loadOut.root, probesOut.root, capacityOut.root);
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root, capSeg.root,
          el('label', {class: 'ui-check'}, 'Operations ', opsInput), presets),
        el('div', {class: 'dsa-arr-stage'}, tablePanel, el('div', {class: 'dsa-arr-panel'}, readoutRow, meta)),
        stepHost, status,
        Lab.legend([
          {role: 'candidate', label: 'slot/bucket on the probe path', glyph: '\u25b8'},
          {role: 'success', label: 'key matched', glyph: '\u2713'},
          {role: 'error', label: 'tombstone (linear probing)', glyph: '\u2020'},
          {role: 'inactive', label: 'empty or untouched', glyph: '\u2205'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 600,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'First operation'},
        render: render,
        explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
