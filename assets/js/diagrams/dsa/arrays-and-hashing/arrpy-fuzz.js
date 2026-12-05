/*!
 * Diagram: dsa/arrays-and-hashing/arrpy-fuzz
 * Seeded fuzz run of the page's open-addressing model against a dict oracle.
 * The default run has no divergence. The collision preset plus the broken
 * delete mode shows the first divergence: a live key becomes unreachable.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/arrpy-fuzz', {
    requires: ['core', 'ui', 'dsa-arrays-python-lab'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/arrpy-figures'],
    mount: function (host) {
      const L = Lab.dsa.arraysLab;
      const el = Lab.el;
      let seed = 5, steps = 24, broken = false, preset = false;
      let run = build();
      let frames = run.frames;
      const opsHost = el('div', {class: 'arrpy-ops'});
      const mineHost = el('div', {class: 'arrpy-entries'});
      const oracleHost = el('div', {class: 'arrpy-entries'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const probeOut = Lab.readout({label: 'Probes', value: '', tone: 'candidate'});
      const sizeOut = Lab.readout({label: 'Size / capacity', value: '', tone: 'active'});
      const tombOut = Lab.readout({label: 'Tombstones', value: '', tone: 'error'});
      const mapOut = Lab.readout({label: 'Map lookup', value: '', tone: 'extra'});
      const dictOut = Lab.readout({label: 'dict lookup', value: '', tone: 'success'});
      const verdictOut = Lab.readout({label: 'Verdict', value: '', tone: 'success'});
      let stepper = null;

      const seedSeg = Lab.ui.seg({
        label: 'Seed', value: 5,
        items: [{value: 1, label: '1'}, {value: 2, label: '2'}, {value: 3, label: '3'}, {value: 4, label: '4'}, {value: 5, label: '5'}],
        onChange: function (value) { seed = Number(value); preset = false; rebuild(); }
      });
      const brokenBox = el('input', {type: 'checkbox', checked: false,
        on: {change: function (event) { broken = event.target.checked; rebuild(); }}});

      function build() {
        if (preset) return L.fuzzFrames(1, 4, {ops: L.collisionOps(), brokenDelete: broken});
        return L.fuzzFrames(seed, steps, {brokenDelete: broken});
      }

      function opLabel(op) {
        if (!op) return 'start';
        if (op.type === 'put') return 'put ' + op.key + ' = ' + op.value;
        if (op.type === 'get') return 'get ' + op.key;
        return 'del ' + op.key;
      }

      function entryChips(entries, other) {
        const host = el('div', {class: 'arrpy-entry-chips'});
        if (!entries.length) host.append(el('span', {class: 'arrpy-empty', text: 'empty'}));
        entries.forEach(function (entry) {
          const inOther = other.some(function (e) { return e[0] === entry[0] && e[1] === entry[1]; });
          host.append(el('span', {class: 'arrpy-entry role-' + (inOther ? 'success' : 'error')},
            el('b', {text: String(entry[0])}), el('small', {text: ':' + entry[1]})));
        });
        return host;
      }

      function render(frame) {
        opsHost.replaceChildren();
        run.ops.forEach(function (op, i) {
          const current = frame && i === frame.step;
          opsHost.append(el('span', {class: 'arrpy-op role-' + (current ? 'active' : 'default')},
            el('small', {text: String(i + 1)}), opLabel(op)));
        });
        mineHost.replaceChildren(entryChips(frame.mapEntries, frame.oracleEntries));
        oracleHost.replaceChildren(entryChips(frame.oracleEntries, frame.mapEntries));
        probeOut.set(String(frame.probes));
        sizeOut.set(frame.size + ' / ' + frame.capacity);
        tombOut.set(String(frame.tombstones));
        const oracleHas = frame.oracleEntries.some(function (entry) { return entry[0] === frame.op.key; });
        const mapHas = frame.mapEntries.some(function (entry) { return entry[0] === frame.op.key; });
        if (frame.op.type === 'get') {
          mapOut.set(frame.found ? 'found' : 'missing');
          dictOut.set(oracleHas ? 'found' : 'missing');
        } else if (frame.op.type === 'del') {
          mapOut.set(frame.found ? 'removed' : 'absent');
          dictOut.set(oracleHas ? 'removed' : 'absent');
        } else {
          mapOut.set('stored');
          dictOut.set('stored');
        }
        verdictOut.set(frame.match ? 'match' : 'diverges', frame.match ? 'success' : 'error');
      }

      function rebuild() {
        run = build();
        frames = run.frames;
        stepper.setFrames(frames);
        status.textContent = (preset ? 'Collision preset' : 'Seed ' + seed + ', ' + steps + ' operations') +
          (broken ? ', delete writes EMPTY' : ', delete writes a tombstone') + ': ' +
          (run.firstDivergence === null ? 'no divergence in ' + frames.length + ' operations.' :
            'first divergence at step ' + (run.firstDivergence + 1) + ' (' + opLabel(run.ops[run.firstDivergence]) + ').');
        render(frames[0]);
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          seedSeg.root,
          el('label', {class: 'ui-check'}, brokenBox, ' delete writes EMPTY (broken)'),
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Fuzz presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: 'Seeded 24', on: {click: function () { preset = false; rebuild(); }}}),
            el('button', {type: 'button', text: 'Collision sequence', on: {click: function () { preset = true; rebuild(); }}})
          )),
        el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Operations'}), opsHost),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Custom map'}), mineHost),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'dict oracle'}), oracleHost)),
        el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, probeOut.root, sizeOut.root, tombOut.root, mapOut.root, dictOut.root, verdictOut.root),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current operation', glyph: '\u25b8'},
          {role: 'success', label: 'entry and outcome agree', glyph: '\u2713'},
          {role: 'error', label: 'divergence / tombstone', glyph: '\u2715'},
          {role: 'default', label: 'queued operation', glyph: '\u00b7'}
        ])
      );
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 400,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
