/*!
 * Diagram: dsa/trees/heapq-trace
 * heapq on negated priorities against a hand-written max-heap on the same operation
 * sequence. The two arrays stay mirror images; the extracted order is decreasing.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/heapq-trace', {
    requires: ['core', 'ui', 'dsa-trees-python'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const P = Lab.dsa.pytrees;
      const PRESETS = {
        mixed: [
          {op: 'push', value: 5}, {op: 'push', value: 3}, {op: 'push', value: 8}, {op: 'pop'},
          {op: 'push', value: 1}, {op: 'pop'}, {op: 'pop'}, {op: 'push', value: 7}, {op: 'pop'}
        ],
        ascending: [
          {op: 'push', value: 1}, {op: 'push', value: 2}, {op: 'push', value: 3}, {op: 'push', value: 4},
          {op: 'pop'}, {op: 'pop'}, {op: 'push', value: 5}, {op: 'pop'}
        ],
        descending: [
          {op: 'push', value: 9}, {op: 'push', value: 7}, {op: 'push', value: 5}, {op: 'push', value: 3},
          {op: 'pop'}, {op: 'push', value: 8}, {op: 'pop'}, {op: 'pop'}
        ]
      };
      let frames = P.traceHeapOps(PRESETS.mixed);
      let stepper = null;
      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-heapq-preset'},
        el('option', {value: 'mixed', text: 'Mixed pushes and pops'}),
        el('option', {value: 'ascending', text: 'Ascending pushes'}),
        el('option', {value: 'descending', text: 'Descending pushes'})
      );
      const handRow = el('div', {class: 'dsa-tree-array'});
      const heapqRow = el('div', {class: 'dsa-tree-array'});
      const outRow = el('div', {class: 'dsa-tree-bits'});
      const sizeRead = Lab.readout({label: 'Size', value: '0', tone: 'active'});
      const topRead = Lab.readout({label: 'Current maximum', value: '–', tone: 'success'});
      const popsRead = Lab.readout({label: 'Popped so far', value: '0', tone: 'extra'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function arrayRow(host, values, role, tooltip) {
        Lab.clear(host);
        if (values.length === 0) {
          host.append(el('p', {class: 'dsa-tree-note', text: 'empty heap'}));
          return;
        }
        values.forEach(function (value, index) {
          host.append(el('div', {class: 'dsa-tree-cell role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: index === 0 ? '●' : '○'}),
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: tooltip + '[' + index + ']'})
          ));
        });
      }

      function render(frame) {
        arrayRow(handRow, frame.hand, 'active', 'a');
        arrayRow(heapqRow, frame.heap, 'success', 'heap');
        Lab.clear(outRow);
        if (frame.extracted.length === 0) outRow.append(el('p', {class: 'dsa-tree-note', text: 'nothing popped yet'}));
        frame.extracted.forEach(function (value) {
          outRow.append(el('div', {class: 'dsa-tree-bit role-extra'},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: '◆'}),
            el('span', {class: 'dsa-tree-bit-value', text: String(value)}),
            el('span', {class: 'dsa-tree-bit-label', text: 'pop'})
          ));
        });
        sizeRead.set(String(frame.hand.length), 'active');
        topRead.set(frame.top === null ? '–' : String(frame.top), 'success');
        popsRead.set(String(frame.extracted.length), 'extra');
      }

      function rebuild() {
        frames = P.traceHeapOps(PRESETS[preset.value]);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      preset.addEventListener('change', rebuild);

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-heapq-preset'}, el('span', {text: 'Operation sequence'}), preset)
        ),
        el('p', {class: 'dsa-tree-note', text: 'hand-written max-heap — array indices'}),
        handRow,
        el('p', {class: 'dsa-tree-note', text: 'heapq on negated priorities (shown restored) — array indices'}),
        heapqRow,
        el('p', {class: 'dsa-tree-note', text: 'extracted — largest first'}),
        outRow,
        el('div', {class: 'dsa-tree-readouts'}, sizeRead.root, topRead.root, popsRead.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'hand-written heap cell', glyph: '●'},
          {role: 'success', label: 'heapq cell (negation restored)', glyph: '✓'},
          {role: 'extra', label: 'popped value', glyph: '◆'}
        ])
      );
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
