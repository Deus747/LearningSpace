/*!
 * Diagram: dsa/trees/heap-decrease
 * decrease-key with an index map: the entry is lowered in place and sifts down;
 * the number input rejects an increase and an out-of-range position.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/heap-decrease', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-heaps'],
    styles: ['dsa/trees/shared', 'dsa/trees/heap-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const H = Lab.dsa.heaps;
      const VALUES = [90, 70, 80, 50, 60, 65, 40];
      let index = 0;
      let newValue = 5;
      let frames = H.traceDecreaseKey(VALUES, index, newValue);
      let stepper = null;

      const indexSelect = el('select', {class: 'dsa-tree-select', id: 'heap-dec-index'},
        VALUES.map(function (value, i) { return el('option', {value: String(i), text: 'index ' + i + ' (old ' + value + ')'}); })
      );
      const valueInput = el('input', {type: 'number', class: 'dsa-tree-input', id: 'heap-dec-value', value: '5', min: '-99', max: '999', step: '1'});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Decrease'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 17, levelHeight: 58, minGap: 10});
      const arrayHost = el('div', {class: 'heap-lab-array'});
      const compRead = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const swapRead = Lab.readout({label: 'Swaps', value: '0', tone: 'candidate'});
      const indexRead = Lab.readout({label: 'Position (index map)', value: '0', tone: 'extra'});
      const valueRead = Lab.readout({label: 'New key', value: '5', tone: 'success'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        if (!frame) return;
        tree.update({heap: frame.array, roles: frame.roles, caption: ''});
        arrayHost.replaceChildren.apply(arrayHost, frame.array.map(function (value, i) {
          return el('span', {class: 'dsa-tree-cell role-' + (frame.roles[i] || 'default')},
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: String(i)})
          );
        }));
        compRead.set(String(frame.comparisons));
        swapRead.set(String(frame.swaps));
        indexRead.set(String(index));
        valueRead.set(String(newValue));
      }

      function rebuild() {
        frames = H.traceDecreaseKey(VALUES, index, newValue);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames, autoplayMs: 800, render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(frames);
        }
        stepper.goTo(0);
      }

      function apply() {
        const candidate = Number(valueInput.value);
        if (!Number.isInteger(candidate)) { error.textContent = 'The new key must be an integer.'; return; }
        if (candidate >= VALUES[index]) { error.textContent = 'The new key must be smaller than the old key ' + VALUES[index] + '; decrease-key never increases a key.'; return; }
        newValue = candidate;
        error.textContent = '';
        rebuild();
      }

      indexSelect.addEventListener('change', function () {
        index = Number(indexSelect.value);
        valueInput.value = String(Math.max(-99, Math.min(Number(valueInput.value), VALUES[index] - 1)));
        apply();
      });
      valueInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') apply(); });
      run.addEventListener('click', apply);
      indexSelect.value = String(index);
      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'heap-dec-index'}, el('span', {text: 'Index in the map'}), indexSelect),
          el('label', {class: 'dsa-tree-field', for: 'heap-dec-value'}, el('span', {text: 'New key'}), valueInput),
          run
        ),
        error,
        treeHost,
        arrayHost,
        el('div', {class: 'heap-lab-readouts'}, compRead.root, swapRead.root, indexRead.root, valueRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'entry being moved down', glyph: '◐'},
          {role: 'active', label: 'index-map position', glyph: '●'},
          {role: 'default', label: 'unchanged heap entry', glyph: '○'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
