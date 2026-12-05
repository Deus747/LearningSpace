/*!
 * Diagram: dsa/trees/bst-traversal
 * The four traversals as walks: the call path, the output built one node per
 * step, and the stack (or queue) of nodes still waiting.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bst-traversal', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-bst'],
    styles: ['dsa/trees/shared', 'dsa/trees/bst-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.bst;
      const PRESETS = {
        textbook: [50, 30, 70, 20, 40, 60, 80, 35, 45, 65],
        chain: [10, 20, 30, 40, 50, 60, 70],
        balanced: [40, 20, 60, 10, 30, 50, 70, 5, 15, 25, 35]
      };
      const KINDS = [
        {value: 'in', label: 'In-order'},
        {value: 'pre', label: 'Pre-order'},
        {value: 'post', label: 'Post-order'},
        {value: 'level', label: 'Level-order'}
      ];
      let keys = PRESETS.textbook.slice();
      let kind = 'in';
      let frames = B.traceTraversalWalk(keys, kind);
      let order = frames[frames.length - 1].visited.slice();
      let stepper = null;

      const preset = el('select', {class: 'dsa-tree-select bst-lab-select', id: 'bst-trav-preset'},
        el('option', {value: 'textbook', text: 'Textbook tree (10 nodes)'}),
        el('option', {value: 'chain', text: 'Right chain (7 nodes)'}),
        el('option', {value: 'balanced', text: 'Balanced tree (11 nodes)'})
      );
      let kindControl = null;
      const kindHost = el('div');
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 64, minGap: 12});
      const outStrip = el('div', {class: 'bst-lab-output', 'aria-label': 'Traversal output'});
      const outRead = Lab.readout({label: 'Emitted', value: '0 / 10', tone: 'success'});
      const frontierRead = Lab.readout({label: 'Waiting', value: '1', tone: 'extra'});
      const frontierKicker = el('p', {class: 'bst-lab-kicker'});
      const frontierStrip = el('div', {class: 'bst-lab-frontier'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function frontierName() {
        return kind === 'level' ? 'Queue (front first)' : kind === 'in' ? 'Stack below the current node (top last)' : kind === 'pre' ? 'Stack of nodes to visit (top last)' : 'Stack of open calls (top last)';
      }

      function render(frame) {
        if (!frame) return;
        const visited = new Set(frame.visited);
        const onPath = new Set(frame.path);
        tree.update({
          nodes: frame.nodes.map(function (node) {
            let role = 'default';
            if (visited.has(node.id)) role = 'success';
            if (onPath.has(node.id)) role = 'active';
            if (node.id === frame.current) role = 'candidate';
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role};
          }),
          highlightPath: frame.path.slice(),
          caption: ''
        });
        outStrip.replaceChildren.apply(outStrip, order.map(function (key, index) {
          const emitted = index < frame.visited.length;
          const next = index === frame.visited.length;
          return el('span', {
            class: 'bst-lab-chip ' + (emitted ? 'role-success' : next ? 'role-candidate' : 'role-inactive'),
            text: emitted ? key : '·'
          });
        }));
        outRead.set(frame.visited.length + ' / ' + order.length);
        frontierKicker.textContent = frontierName();
        frontierStrip.replaceChildren.apply(frontierStrip, frame.frontier.length === 0
          ? [el('span', {class: 'bst-lab-chip role-inactive', text: 'empty'})]
          : frame.frontier.map(function (key) { return el('span', {class: 'bst-lab-chip role-extra', text: key}); }));
        frontierRead.set(String(frame.frontier.length));
      }

      function recalc(reset) {
        frames = B.traceTraversalWalk(keys, kind);
        order = frames[frames.length - 1].visited.slice();
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 650,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(frames);
        }
        if (reset) stepper.goTo(0);
        else render(frames[stepper.index] || frames[0]);
      }

      kindControl = Lab.ui.seg({
        label: 'Traversal', value: kind, items: KINDS,
        onChange: function (value) { kind = value; recalc(true); }
      });
      kindHost.append(kindControl.root);

      preset.addEventListener('change', function () {
        keys = (PRESETS[preset.value] || PRESETS.textbook).slice();
        recalc(true);
      });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'bst-trav-preset'}, el('span', {text: 'Tree'}), preset),
          kindHost
        ),
        treeHost,
        el('div', {class: 'bst-lab-strip-label'}, el('span', {class: 'bst-lab-kicker', text: 'Output sequence'})),
        outStrip,
        el('div', {class: 'bst-lab-readouts'}, outRead.root, frontierRead.root),
        frontierKicker,
        frontierStrip,
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node visited now', glyph: '◐'},
          {role: 'active', label: 'call path to the current node', glyph: '●'},
          {role: 'success', label: 'already emitted', glyph: '✓'},
          {role: 'extra', label: 'waiting in the stack or queue', glyph: '◆'}
        ])
      );
      recalc(false);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
