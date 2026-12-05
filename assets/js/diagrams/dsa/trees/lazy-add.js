/*!
 * Diagram: dsa/trees/lazy-add
 * Range addition with pending tags. Fully covered nodes take the whole increment and
 * keep a tag; a later point query pushes the tags down the visited path.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/lazy-add', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-range'],
    styles: ['dsa/trees/shared', 'dsa/trees/range-labels'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const R = Lab.dsa.range;
      const VALUES = [1, 2, 3, 4];
      const state = {l: 1, r: 3, delta: 5, index: 2};
      let frames = [];
      let stepper = null;
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 20, levelHeight: 64, minGap: 14});
      const leftInput = el('input', {type: 'number', id: 'dsa-lazy-l', class: 'dsa-tree-input', value: state.l, min: 0, max: 4, step: 1});
      const rightInput = el('input', {type: 'number', id: 'dsa-lazy-r', class: 'dsa-tree-input', value: state.r, min: 0, max: 4, step: 1});
      const deltaInput = el('input', {type: 'number', id: 'dsa-lazy-d', class: 'dsa-tree-input', value: state.delta, min: -9, max: 9, step: 1});
      const indexInput = el('input', {type: 'number', id: 'dsa-lazy-i', class: 'dsa-tree-input', value: state.index, min: 0, max: 3, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Apply and read'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const arrayRow = el('div', {class: 'dsa-tree-array'});
      const tagNote = el('p', {class: 'dsa-tree-note'});
      const rootRead = Lab.readout({label: 'Root sum', value: '0', tone: 'success'});
      const tagRead = Lab.readout({label: 'Pending tags', value: '0', tone: 'candidate'});
      const valueRead = Lab.readout({label: 'a[index] after query', value: '–', tone: 'active'});
      const naiveRead = Lab.readout({label: 'Naive read (no push)', value: '–', tone: 'error'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            let badge = '[' + node.lo + ',' + node.hi + ')';
            if (node.lazy !== 0 && frame.phase === 'update') { role = 'candidate'; badge = (node.lazy > 0 ? '+' : '') + node.lazy + ' tag'; }
            if (node.id === frame.current) { role = node.lazy !== 0 ? 'candidate' : 'active'; }
            return {id: node.id, label: node.label, parent: node.parent, role: role, badge: badge};
          }),
          caption: frame.message
        });
        Lab.clear(arrayRow);
        frame.values.forEach(function (value, index) {
          let role = 'inactive';
          if (frame.phase === 'update' && index >= state.l && index < state.r) role = 'candidate';
          if (frame.phase === 'query' && index === state.index) role = 'active';
          if (frame.done && frame.phase === 'query' && index === state.index) role = 'success';
          arrayRow.append(el('div', {class: 'dsa-tree-cell role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: role === 'success' ? '✓' : (role === 'inactive' ? '–' : '◐')}),
            el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
            el('span', {class: 'dsa-tree-cell-index', text: 'a[' + index + ']'})
          ));
        });
        const root = frame.nodes.filter(function (node) { return node.id === 'root'; })[0];
        rootRead.set(root ? String(root.sum) : '0', 'success');
        tagRead.set(String(frame.tags), 'candidate');
        valueRead.set(frame.value === null || frame.value === undefined ? '–' : String(frame.value), frame.done ? 'success' : 'active');
        const tags = frame.nodes.filter(function (node) { return node.lazy !== 0; })
          .map(function (node) { return '[' + node.lo + ',' + node.hi + ') ' + (node.lazy > 0 ? '+' : '') + node.lazy; });
        tagNote.textContent = tags.length ? 'Pending tags: ' + tags.join(', ') + '.' : 'No pending tags: every stored sum includes its updates.';
      }

      function apply() {
        const l = Number(leftInput.value);
        const r = Number(rightInput.value);
        const delta = Number(deltaInput.value);
        const index = Number(indexInput.value);
        if (![l, r, delta, index].every(Number.isInteger)) { error.textContent = 'All four fields need integers.'; return; }
        if (l < 0 || l >= r || r > VALUES.length) { error.textContent = 'Need 0 ≤ l < r ≤ ' + VALUES.length + '.'; return; }
        if (index < 0 || index >= VALUES.length) { error.textContent = 'The query index must be in [0, ' + (VALUES.length - 1) + '].'; return; }
        error.textContent = '';
        state.l = l; state.r = r; state.delta = delta; state.index = index;
        frames = R.traceLazy(VALUES, l, r, delta, index);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 900,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
        const beforeQuery = frames.find(function (frame) { return frame.phase === 'query'; });
        const leaf = beforeQuery ? beforeQuery.nodes.find(function (node) { return node.lo === index && node.hi === index + 1; }) : null;
        const correct = frames[frames.length - 1].value;
        const naive = leaf ? leaf.sum : null;
        naiveRead.set(naive === null ? '–' : String(naive), naive !== null && naive !== correct ? 'error' : 'success');
      }

      run.addEventListener('click', apply);
      [leftInput, rightInput, deltaInput, indexInput].forEach(function (input) {
        input.addEventListener('keydown', function (event) { if (event.key === 'Enter') apply(); });
      });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-lazy-l'}, el('span', {text: 'Range l'}), leftInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-lazy-r'}, el('span', {text: 'Range r (exclusive)'}), rightInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-lazy-d'}, el('span', {text: 'Add delta'}), deltaInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-lazy-i'}, el('span', {text: 'Read index'}), indexInput),
          run
        ),
        error,
        treeHost,
        el('p', {class: 'dsa-tree-note', text: 'array after the update — amber: updated range; blue: queried cell'}),
        arrayRow,
        tagNote,
        el('div', {class: 'dsa-tree-readouts'}, rootRead.root, tagRead.root, valueRead.root, naiveRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node with a pending tag / updated range', glyph: '◐'},
          {role: 'active', label: 'queried leaf', glyph: '●'},
          {role: 'success', label: 'final value', glyph: '✓'},
          {role: 'inactive', label: 'outside the update range', glyph: '–'}
        ])
      );
      apply();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
