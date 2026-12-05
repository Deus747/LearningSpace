/*!
 * Diagram: dsa/arrays-and-hashing/dynamic-trace
 * A seeded sequence drives two hand-written structures side by side: the
 * DynamicArray's capacity and copies, and the open-addressing HashMap's slots,
 * tombstones and probes. Each panel has its own step control.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/dynamic-trace', {
    requires: ['core', 'ui', 'dsa-arrays-hash', 'dsa-arrays-python'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/arrpy-figures'],
    mount: function (host) {
      const H = Lab.dsa.hashing;
      const D = Lab.dsa.arraysPython;
      const el = Lab.el;
      let seed = 3;
      let arrayFrames = [];
      const arrayCells = el('div', {class: 'dsa-arr-cells'});
      const mapCells = el('div', {class: 'dsa-arr-row'});
      const arrSize = Lab.readout({label: 'Size / capacity', value: '', tone: 'active'});
      const arrMoves = Lab.readout({label: 'Element moves', value: '', tone: 'candidate'});
      const mapSize = Lab.readout({label: 'Keys / slots', value: '', tone: 'active'});
      const mapProbes = Lab.readout({label: 'Probes', value: '', tone: 'candidate'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const opsLine = el('p', {class: 'dsa-arr-formula'});
      const arrStepHost = el('div');
      const mapStepHost = el('div');
      let arrStepper = null;
      let mapStepper = null;

      const seedSeg = Lab.ui.seg({
        label: 'Seed', value: 3,
        items: [{value: 1, label: '1'}, {value: 2, label: '2'}, {value: 3, label: '3'}, {value: 4, label: '4'}],
        onChange: function (value) { seed = Number(value); rebuild(); }
      });

      function hashOpsFor(ops) {
        const values = [];
        const out = [];
        ops.forEach(function (op) {
          if (op.type === 'append') {
            values.push(op.value);
            out.push({type: 'put', key: op.value, value: op.value});
          } else if (op.type === 'insert') {
            const index = Math.max(0, Math.min(values.length, op.index));
            values.splice(index, 0, op.value);
            out.push({type: 'put', key: op.value, value: op.value});
          } else if (values.length) {
            const value = values.pop();
            out.push({type: 'del', key: value});
          }
        });
        return out;
      }

      function renderArray(frame) {
        arrayCells.replaceChildren();
        for (let i = 0; i < frame.capacity; i += 1) {
          const value = i < frame.size ? frame.values[i] : null;
          const role = value === null ? 'inactive' : (frame.op && (frame.op.type === 'append' || frame.op.type === 'insert') && i === (frame.op.type === 'append' ? frame.size - 1 : Math.min(frame.op.index, frame.size - 1)) ? 'active' : 'default');
          arrayCells.append(el('div', {class: 'dsa-arr-cell' + (value === null ? ' is-empty' : '') + ' role-' + role},
            el('b', {text: value === null ? '\u2205' : String(value)}), el('small', {text: String(i)})));
        }
        arrSize.set(frame.size + ' / ' + frame.capacity);
        arrMoves.set(String(frame.moves));
      }

      function renderMap(frame) {
        mapCells.replaceChildren();
        const path = new Set(frame.probePath || []);
        frame.slots.forEach(function (slot, index) {
          let role = path.has(index) ? 'candidate' : 'default';
          let text;
          if (slot === null) { text = '\u2205'; role = path.has(index) ? 'candidate' : 'inactive'; }
          else if (slot.tomb) { text = '\u2020'; role = path.has(index) ? 'error' : 'inactive'; }
          else { text = slot.key + ':' + slot.value; if (slot.key === frame.key) role = 'success'; }
          mapCells.append(el('div', {class: 'dsa-arr-slot role-' + role + (slot && slot.tomb ? ' is-tomb' : '')},
            el('small', {text: String(index)}), el('span', {class: 'arrpy-slot-value', text: text})));
        });
        mapSize.set(frame.size + ' / ' + frame.capacity);
        mapProbes.set(String(frame.probes));
      }

      function rebuild() {
        const ops = D.seededOps(seed, 16, 50);
        arrayFrames = D.dynamicTrace(ops, {startCapacity: 4});
        const mapOps = hashOpsFor(ops);
        const mapRun = H.run('linear', 4, mapOps, {maxLoad: 0.5});
        arrStepper.setFrames(arrayFrames);
        mapStepper.setFrames(mapRun.frames);
        opsLine.textContent = 'Seed ' + seed + ': ' + ops.map(function (op) {
          if (op.type === 'append') return 'append ' + op.value;
          if (op.type === 'insert') return 'insert ' + op.index + ' ' + op.value;
          return 'pop';
        }).join('; ');
        status.textContent = 'Seed ' + seed + ': ' + arrayFrames[arrayFrames.length - 1].capacity + ' array slots after ' +
          arrayFrames[arrayFrames.length - 1].moves + ' moves; map capacity ' + mapRun.capacity + ' with ' +
          mapRun.result.length + ' live keys.';
      }

      host.append(
        el('div', {class: 'ui-controls'}, seedSeg.root, opsLine),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'},
            el('h4', {text: 'DynamicArray'}), arrayCells,
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, arrSize.root, arrMoves.root), arrStepHost),
          el('div', {class: 'dsa-arr-panel'},
            el('h4', {text: 'HashMap (linear probing)'}), mapCells,
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, mapSize.root, mapProbes.root), mapStepHost)),
        status,
        Lab.legend([
          {role: 'active', label: 'new element / inserted key', glyph: '+'},
          {role: 'candidate', label: 'probe path', glyph: '\u25b8'},
          {role: 'success', label: 'key present', glyph: '\u2713'},
          {role: 'error', label: 'tombstone', glyph: '\u2020'},
          {role: 'inactive', label: 'free slot', glyph: '\u2205'}
        ])
      );

      arrStepper = Lab.Stepper(arrStepHost, {
        frames: [], autoplayMs: 450,
        labels: {prev: 'Array: previous', next: 'Array: next', reset: 'Array: start'},
        render: renderArray, explain: function (f) { return f.message; }
      });
      mapStepper = Lab.Stepper(mapStepHost, {
        frames: [], autoplayMs: 450,
        labels: {prev: 'Map: previous', next: 'Map: next', reset: 'Map: start'},
        render: renderMap, explain: function (f) { return f.message; }
      });
      rebuild();
      return {destroy: function () { arrStepper.destroy(); mapStepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
