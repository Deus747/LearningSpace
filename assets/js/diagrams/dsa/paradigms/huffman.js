/*!
 * Diagram: dsa/paradigms/huffman
 * Repeatedly merge the two lightest trees; the final forest is a prefix-code tree.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/huffman', {
    requires: ['ui', 'tree-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      const presets = {
        classic: {name: 'Six symbols', freqs: [{label: 'a', weight: 45}, {label: 'b', weight: 13}, {label: 'c', weight: 12}, {label: 'd', weight: 16}, {label: 'e', weight: 9}, {label: 'f', weight: 5}]},
        four: {name: 'Four symbols', freqs: [{label: 'w', weight: 7}, {label: 'x', weight: 5}, {label: 'y', weight: 2}, {label: 'z', weight: 1}]},
        eight: {name: 'Eight symbols', freqs: [{label: 'a', weight: 1}, {label: 'b', weight: 1}, {label: 'c', weight: 2}, {label: 'd', weight: 3}, {label: 'e', weight: 5}, {label: 'f', weight: 8}, {label: 'g', weight: 13}, {label: 'h', weight: 21}]}
      };
      let presetKey = 'classic';
      let frames = [];
      let tree = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Frequency preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; rebuild(); });
      const treeHost = el('div', {class: 'ui-scroll'});
      const tableHost = el('div');
      const costOut = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'candidate', label: 'two lightest trees merged now', glyph: '◐'},
        {role: 'inactive', label: 'waiting in the forest', glyph: '○'}
      ]);

      function codeTable(freqs) {
        const out = P.huffman(freqs);
        const body = el('tbody');
        body.append(el('tr', {}, el('th', {text: 'symbol'}), el('th', {text: 'weight'}), el('th', {text: 'code'}), el('th', {text: 'length'})));
        for (const f of freqs) {
          body.append(el('tr', {}, el('td', {text: f.label}), el('td', {text: String(f.weight)}), el('td', {text: out.codes[f.label]}), el('td', {text: String(out.codes[f.label].length)})));
        }
        return el('table', {class: 'lab-table'}, body);
      }

      function render(frame) {
        tree.update({nodes: frame.nodes, caption: frame.status});
        const freqs = presets[presetKey].freqs;
        costOut.textContent = 'Merges ' + frame.merges + '; final weighted path length ' + P.huffman(freqs).cost + '.';
      }

      function rebuild() {
        frames = P.huffmanFrames(presets[presetKey].freqs);
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-huffman-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
        tableHost.replaceChildren(codeTable(presets[presetKey].freqs));
      }

      controls.append(el('label', {class: 'ui-check'}, 'Frequencies', presetSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-huffman-stepper'});
      stage.append(controls, treeHost, tableHost, costOut, legend, stepperHost);
      tree = new Lab.TreeView(treeHost, {nodeRadius: 14, levelHeight: 52, minGap: 8, width: 780});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (tree) tree.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
