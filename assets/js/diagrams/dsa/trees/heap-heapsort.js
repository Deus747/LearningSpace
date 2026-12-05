/*!
 * Diagram: dsa/trees/heap-heapsort
 * Heapsort: the maximum moves from the root to the sorted suffix, the heap
 * shrinks by one, and the new root sifts down.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/heap-heapsort', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-heaps'],
    styles: ['dsa/trees/shared', 'dsa/trees/heap-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const H = Lab.dsa.heaps;
      const PRESETS = {
        heap: [90, 70, 80, 50, 60, 65, 40],
        reversed: [7, 6, 5, 4, 3, 2, 1],
        sorted: [1, 2, 3, 4, 5, 6, 7],
        random: [4, 10, 3, 5, 1, 2]
      };
      let values = PRESETS.heap.slice();
      let frames = H.traceHeapsort(values);
      let stepper = null;

      const preset = el('select', {class: 'dsa-tree-select', id: 'heap-sort-preset'},
        el('option', {value: 'heap', text: 'Max-heap 90,70,80,50,60,65,40'}),
        el('option', {value: 'reversed', text: 'Reversed 7…1'}),
        el('option', {value: 'sorted', text: 'Sorted 1…7'}),
        el('option', {value: 'random', text: 'Mixed 4,10,3,5,1,2'})
      );
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 17, levelHeight: 58, minGap: 10});
      const arrayHost = el('div', {class: 'heap-lab-array'});
      const compRead = Lab.readout({label: 'Comparisons', value: '0', tone: 'active'});
      const swapRead = Lab.readout({label: 'Swaps', value: '0', tone: 'candidate'});
      const suffixRead = Lab.readout({label: 'Sorted suffix', value: '0', tone: 'success'});
      const maxRead = Lab.readout({label: 'Prefix root', value: '—', tone: 'extra'});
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
        const suffix = Object.keys(frame.roles).filter(function (key) { return frame.roles[key] === 'success'; }).length;
        suffixRead.set(String(suffix));
        maxRead.set(frame.array.length > 0 ? String(frame.array[0]) : '—');
      }

      function recalc() {
        frames = H.traceHeapsort(values);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames, autoplayMs: 750, render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(frames);
        }
        stepper.goTo(0);
      }

      preset.addEventListener('change', function () {
        values = (PRESETS[preset.value] || PRESETS.heap).slice();
        recalc();
      });
      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'heap-sort-preset'}, el('span', {text: 'Input array'}), preset)
        ),
        treeHost,
        arrayHost,
        el('div', {class: 'heap-lab-readouts'}, compRead.root, swapRead.root, suffixRead.root, maxRead.root),
        stepperHost,
        Lab.legend([
          {role: 'success', label: 'final position in the sorted suffix', glyph: '✓'},
          {role: 'candidate', label: 'root moved to the suffix or the new root', glyph: '◐'},
          {role: 'active', label: 'heap prefix still to sort', glyph: '●'}
        ])
      );
      recalc();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
