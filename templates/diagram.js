/*!
 * Diagram: <track>/<name>
 * One sentence: the object this diagram models and what the reader can vary.
 *
 * Copy to assets/js/diagrams/<track>/<name>.js and reference it with
 *   ::: {.diagram module="<track>/<name>" title="..." height="520"}
 * Computation belongs in a library under assets/js/lib/ with a node:test file; this file only draws and wires.
 * See docs/DIAGRAMS.md for the contract and the checklist.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('track/name', {
    // Toolkit libraries to load first (names from LIBS in assets/js/runtime/boot.js).
    requires: ['ui', 'plots'],

    mount: function (stage, ctx) {
      const el = Lab.el;

      // 1. Plain-data state. Never keep state in the DOM.
      const state = {value: 1};

      // 2. Controls: real buttons and inputs with labels.
      const control = Lab.slider({
        label: 'Parameter', min: 0, max: 10, step: 1, value: state.value,
        onInput: function (value) { state.value = value; update(); }
      });

      // 3. Output: semantic role classes and a text cue besides colour; live status for results.
      const readout = Lab.readout({label: 'Result', value: '', tone: 'active'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      stage.append(
        control.root,
        readout.root,
        status,
        Lab.legend([{role: 'active', label: 'the quantity computed from the parameter', glyph: '●'}])
      );

      // 4. Idempotent redraw from state.
      function update() {
        readout.set(String(state.value * state.value));
        status.textContent = 'Parameter ' + state.value + ' gives ' + state.value * state.value + '.';
      }
      update();

      return {update: update, destroy: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
