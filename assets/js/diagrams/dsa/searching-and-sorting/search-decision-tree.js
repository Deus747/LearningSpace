/*!
 * Diagram: dsa/searching-and-sorting/search-decision-tree
 * The leaf count of the comparison decision tree: n + 1 possible lower-bound answers
 * must occupy distinct leaves, so a tree of height h needs 2^h >= n + 1.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/search-decision-tree', {
    requires: ['core', 'ui'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const state = {n: 10};
      const nSlider = Lab.slider({
        id: 'dsa-decision-n', label: 'Array length n', min: 1, max: 15, step: 1, value: 10,
        format: function (v) { return 'n = ' + v; }
      });
      const answers = Lab.readout({label: 'Possible answers n + 1', value: '11', tone: 'candidate'});
      const height = Lab.readout({label: 'Comparisons h = ceil(log2(n+1))', value: '4', tone: 'active'});
      const leaves = Lab.readout({label: 'Leaves in a complete tree 2^h', value: '16', tone: 'extra'});
      const unused = Lab.readout({label: 'Unused leaves', value: '5', tone: 'inactive'});
      const leafRow = el('div', {class: 'dsa-search-leaves', role: 'img', 'aria-label': 'Leaf slots of the comparison decision tree'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});

      function recompute() {
        const n = Number(nSlider.getValue());
        state.n = n;
        const count = n + 1;
        const h = Math.ceil(Math.log2(count));
        const total = Math.pow(2, h);
        Lab.clear(leafRow);
        leafRow.setAttribute('aria-label', 'Decision-tree leaves: ' + count + ' answers in ' + total + ' slots at height ' + h);
        for (let i = 0; i < total; i += 1) {
          const used = i < count;
          leafRow.append(el('div', {class: 'dsa-search-leaf ' + (used ? 'is-answer' : 'is-unused'), title: used ? 'answer ' + i : 'unused leaf'},
            el('span', {class: 'dsa-search-leaf-glyph', 'aria-hidden': 'true', text: used ? '✓' : '–'}),
            el('span', {class: 'dsa-search-leaf-label', text: used ? String(i) : '—'})
          ));
        }
        answers.set(String(count));
        height.set(String(h));
        leaves.set(String(total));
        unused.set(String(total - count));
        status.textContent = 'With n = ' + n + ' there are ' + count + ' possible answers. A height-' + h + ' binary tree has ' + total + ' leaves, so ' + (total - count) + ' are unused. No height-' + (h - 1) + ' tree has enough leaves, so at least ' + h + ' comparisons are necessary in the worst case.';
      }

      nSlider.input.addEventListener('input', recompute);
      stage.append(
        el('div', {class: 'dsa-sort-form'}, nSlider.root),
        el('div', {class: 'dsa-search-leafwrap'}, leafRow),
        el('div', {class: 'dsa-sort-readouts'}, answers.root, height.root, leaves.root, unused.root),
        status,
        Lab.legend([
          {role: 'success', label: 'leaf labelled by one of the n + 1 answers', glyph: '✓'},
          {role: 'inactive', label: 'unused leaf of the complete tree', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
