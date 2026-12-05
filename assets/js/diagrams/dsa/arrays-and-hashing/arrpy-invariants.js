/*!
 * Diagram: dsa/arrays-and-hashing/arrpy-invariants
 * A DynamicArray timeline. Every frame shows the live values, capacity, move
 * counter and the four invariants; the stepper runs through growth, shifts and
 * pops. All checks are computed by the library, not by the drawing.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/arrpy-invariants', {
    requires: ['core', 'ui', 'dsa-arrays-python-lab'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/arrpy-figures'],
    mount: function (host) {
      const L = Lab.dsa.arraysLab;
      const el = Lab.el;
      let seed = 3;
      let run = L.invariantFrames(seed, 12);
      let frames = run.frames;
      const cells = el('div', {class: 'dsa-arr-cells'});
      const checkHost = el('div', {class: 'arrpy-checks'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const sizeOut = Lab.readout({label: 'Size', value: '', tone: 'active'});
      const capOut = Lab.readout({label: 'Capacity', value: '', tone: 'extra'});
      const movesOut = Lab.readout({label: 'Element moves', value: '', tone: 'candidate'});
      const resizesOut = Lab.readout({label: 'Resizes', value: '', tone: 'inactive'});
      const passedOut = Lab.readout({label: 'Checks passed', value: '', tone: 'success'});
      let stepper = null;

      const seedSeg = Lab.ui.seg({
        label: 'Seed', value: 3,
        items: [{value: 1, label: '1'}, {value: 2, label: '2'}, {value: 3, label: '3'}, {value: 4, label: '4'}, {value: 5, label: '5'}],
        onChange: function (value) { seed = Number(value); rebuild(); }
      });

      function render(frame) {
        cells.replaceChildren();
        for (let i = 0; i < frame.capacity; i += 1) {
          const live = i < frame.size;
          cells.append(el('div', {class: 'dsa-arr-cell role-' + (live ? 'active' : 'inactive') + (live ? '' : ' is-empty')},
            el('b', {text: live ? String(frame.values[i]) : '\u2205'}), el('small', {text: String(i)})));
        }
        checkHost.replaceChildren();
        frame.checks.forEach(function (check) {
          checkHost.append(el('div', {class: 'arrpy-check role-' + (check.pass ? 'success' : 'error')},
            el('span', {class: 'arrpy-check-glyph', text: check.pass ? '\u2713' : '\u2715'}),
            el('span', {class: 'arrpy-check-label', text: check.label}),
            el('span', {class: 'arrpy-check-detail', text: check.detail})));
        });
        sizeOut.set(String(frame.size));
        capOut.set(String(frame.capacity));
        movesOut.set(String(frame.moves));
        resizesOut.set(String(frame.resizes));
        const passed = run.frames.reduce(function (acc, f) {
          return acc + f.checks.filter(function (c) { return c.pass; }).length;
        }, 0);
        const total = run.frames.length * 4;
        passedOut.set(passed + ' / ' + total);
        const opText = frame.op ? (frame.op.type === 'append' ? 'append ' + frame.op.value
          : frame.op.type === 'insert' ? 'insert ' + frame.op.index + ' ' + frame.op.value : 'pop') : 'start';
        status.textContent = 'Operation ' + (frame.opIndex + 1) + ' (' + opText + '): ' + frame.message;
      }

      function rebuild() {
        run = L.invariantFrames(seed, 12);
        frames = run.frames;
        stepper.setFrames(frames);
        status.textContent = 'Seed ' + seed + ': ' + run.summary.pass + ' of ' + run.summary.total +
          ' invariant checks pass across ' + frames.length + ' frames.';
        render(frames[0]);
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, seedSeg.root),
        el('div', {class: 'dsa-arr-stage'},
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Values and capacity'}), cells,
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, sizeOut.root, capOut.root, movesOut.root, resizesOut.root)),
          el('div', {class: 'dsa-arr-panel'}, el('h4', {text: 'Invariants after this operation'}), checkHost,
            el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, passedOut.root), stepHost)),
        status,
        Lab.legend([
          {role: 'active', label: 'live value', glyph: '\u25ac'},
          {role: 'inactive', label: 'unused capacity', glyph: '\u2205'},
          {role: 'success', label: 'invariant holds', glyph: '\u2713'},
          {role: 'error', label: 'invariant fails', glyph: '\u2715'}
        ])
      );
      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 500,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Empty array'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
