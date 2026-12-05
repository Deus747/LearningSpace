/*!
 * Diagram: dsa/arrays-and-hashing/tombstone
 * One linear-probing sequence with and without tombstones: deleting 17 makes
 * the search for 24 either pass through the tombstone or stop at an empty slot.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/tombstone', {
    requires: ['core', 'ui', 'dsa-arrays-hash'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const H = Lab.dsa.hashing;
      const el = Lab.el;
      const OPS = [
        {type: 'put', key: 10, value: 10}, {type: 'put', key: 17, value: 17},
        {type: 'put', key: 24, value: 24}, {type: 'del', key: 17}, {type: 'get', key: 24}
      ];
      let useTombstones = true;
      let trace = H.tombstoneTrace({capacity: 7, useTombstones: useTombstones, ops: OPS});
      function allFrames(result) {
        return [{
          type: 'start', key: null, found: false, path: [], capacity: 7, size: 0,
          slots: new Array(7).fill(null), useTombstones: useTombstones,
          message: 'Empty table: seven slots, no keys and no tombstones.'
        }].concat(result.frames);
      }
      const stage = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row dsa-arr-readouts'});
      const probesOut = Lab.readout({label: 'Probes this step', value: '0', tone: 'candidate'});
      const foundOut = Lab.readout({label: 'Lookup result', value: '\u2014', tone: 'active'});
      const liveOut = Lab.readout({label: 'Live keys', value: '0', tone: 'success'});
      const tombOut = Lab.readout({label: 'Tombstones', value: '0', tone: 'extra'});
      const legendHost = el('div');
      const stepHost = el('div');
      const cells = el('div', {class: 'dsa-arr-cells'});
      let stepper = null;

      const modeSeg = Lab.ui.seg({
        label: 'Deletion', value: 'tomb',
        items: [{value: 'tomb', label: 'tombstone'}, {value: 'clear', label: 'clear the slot'}],
        onChange: function (value) { useTombstones = value === 'tomb'; rebuild(); }
      });

      function drawSlots() {
        cells.replaceChildren();
        for (let i = 0; i < 7; i += 1) {
          cells.append(el('div', {class: 'dsa-arr-cell', dataset: {i: String(i)}},
            el('b', {text: '\u2205'}), el('small', {text: String(i)})));
        }
      }

      function render(frame) {
        const path = new Set(frame.path);
        const last = frame.path.length ? frame.path[frame.path.length - 1] : -1;
        cells.querySelectorAll('.dsa-arr-cell').forEach(function (node, i) {
          const slot = frame.slots[i];
          let role = 'inactive';
          let label = '\u2205';
          if (slot && slot.tomb) { role = 'extra'; label = '\u2020'; }
          else if (slot) { role = path.has(i) ? 'candidate' : 'active'; label = String(slot.key); }
          if (path.has(i)) {
            if (i === last && !frame.found && frame.type === 'get') role = 'error';
            else if (i === last && frame.found && frame.type === 'get') role = 'success';
          }
          node.className = 'dsa-arr-cell role-' + role;
          node.setAttribute('aria-label', 'Slot ' + i + ': ' + (slot ? (slot.tomb ? 'tombstone' : 'key ' + slot.key) : 'empty'));
          node.querySelector('b').textContent = label;
          const small = node.querySelector('small');
          small.textContent = i + (path.has(i) ? ' \u2190' : '');
        });
        const tombstones = frame.slots.filter(function (s) { return s && s.tomb; }).length;
        probesOut.set(String(frame.path.length));
        foundOut.set(frame.type === 'get' ? (frame.found ? 'found ' + frame.key : 'absent') : '\u2014',
          frame.type === 'get' ? (frame.found ? 'success' : 'error') : 'active');
        liveOut.set(String(frame.size));
        tombOut.set(String(tombstones));
      }

      function rebuild() {
        trace = H.tombstoneTrace({capacity: 7, useTombstones: useTombstones, ops: OPS});
        drawSlots();
        stepper.setFrames(allFrames(trace));
        stepper.goTo(0);
      }

      legendHost.append(Lab.legend([
        {role: 'active', label: 'occupied', glyph: '\u25a0'},
        {role: 'candidate', label: 'probe path', glyph: '\u2190'},
        {role: 'extra', label: 'tombstone', glyph: '\u2020'},
        {role: 'error', label: 'empty: stop', glyph: '\u2715'},
        {role: 'success', label: 'match', glyph: '\u2713'}
      ]));
      stage.append(el('h4', {text: 'Slots 0\u20136 (linear probing, key mod 7)'}), cells);
      readouts.append(probesOut.root, foundOut.root, liveOut.root, tombOut.root);
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root),
        legendHost, stage, readouts, stepHost
      );
      stepper = Lab.Stepper(stepHost, {
        frames: allFrames(trace),
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Start'},
        render: render,
        explain: function (frame) { return frame.message; }
      });
      drawSlots();
      stepper.goTo(0);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
