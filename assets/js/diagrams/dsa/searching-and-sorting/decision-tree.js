/*!
 * Diagram: dsa/searching-and-sorting/decision-tree
 * The decision tree of a three-element comparison sort. Each permutation reaches one of
 * six leaves; the highlighted path shows the comparisons made for the chosen order.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/decision-tree', {
    requires: ['core', 'ui', 'dsa-sorting-sorts'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const svg = Lab.svg;
      const S = Lab.dsa.sorts;

      const NODES = [
        {key: '', x: 430, y: 44, label: 'a < b'},
        {key: 'y', x: 215, y: 136, label: 'b < c'},
        {key: 'n', x: 645, y: 136, label: 'a < c'},
        {key: 'yy', x: 110, y: 228, label: 'abc', leaf: true},
        {key: 'yn', x: 320, y: 228, label: 'a < c'},
        {key: 'yny', x: 230, y: 320, label: 'acb', leaf: true},
        {key: 'ynn', x: 410, y: 320, label: 'cab', leaf: true},
        {key: 'ny', x: 540, y: 228, label: 'bac', leaf: true},
        {key: 'nn', x: 750, y: 228, label: 'b < c'},
        {key: 'nny', x: 660, y: 320, label: 'bca', leaf: true},
        {key: 'nnn', x: 840, y: 320, label: 'cba', leaf: true}
      ];
      const PERMS = ['abc', 'acb', 'bac', 'bca', 'cab', 'cba'];
      const state = {perm: 'cba'};
      let stepper = null;
      let currentFrames = [];

      const drawing = svg('svg', {
        class: 'dsa-sort-svg', viewBox: '0 0 900 380', role: 'img',
        'aria-label': 'Decision tree for sorting three values. Internal nodes compare two positions; leaves are the six possible sorted orders.'
      });
      const edges = [];
      const nodeGroups = {};

      for (const node of NODES) {
        if (node.key === '') continue;
        const parentKey = node.key.slice(0, -1);
        const parent = NODES.filter(function (n) { return n.key === parentKey; })[0];
        const edge = svg('line', {
          class: 'dsa-sort-edge', x1: parent.x, y1: parent.y + 25, x2: node.x, y2: node.y - 25
        });
        const edgeLabel = svg('text', {
          class: 'dsa-sort-label', x: (parent.x + node.x) / 2 + (node.key.slice(-1) === 'y' ? -12 : 12),
          y: (parent.y + node.y) / 2, 'text-anchor': 'middle'
        }, node.key.slice(-1) === 'y' ? 'yes' : 'no');
        drawing.append(edge, edgeLabel);
        edges.push({key: node.key, line: edge, label: edgeLabel});
      }

      for (const node of NODES) {
        const circle = svg('circle', {cx: node.x, cy: node.y, r: node.leaf ? 27 : 25});
        const text = svg('text', {x: node.x, y: node.y + 4, 'text-anchor': 'middle'}, node.label);
        const group = svg('g', {class: 'dsa-sort-node role-default'}, circle, text);
        drawing.append(group);
        nodeGroups[node.key] = group;
      }

      const permSelect = el('select', {class: 'dsa-sort-select', id: 'dsa-tree-perm'},
        PERMS.map(function (perm) { return el('option', {value: perm, text: 'a, b, c = ' + perm.split('').join(', ')}); }));
      permSelect.value = state.perm;
      const comparisons = Lab.readout({label: 'Comparisons on this path', value: '0', tone: 'active'});
      const pathText = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function framesFor(perm) {
        const tree = S.decisionTree3();
        const result = S.decisionPath(tree, perm);
        const frames = [];
        let node = tree;
        let key = '';
        let index = 0;
        frames.push({key: key, comparisons: 0, leaf: null, message: 'Start at the root: compare a and b for the order ' + perm + '.'});
        while (node.kind === 'compare') {
          const step = result.path[index];
          key += step.yes ? 'y' : 'n';
          node = step.yes ? node.yes : node.no;
          index += 1;
          frames.push({
            key: key, comparisons: index, leaf: node.kind === 'leaf' ? node.perm : null,
            message: step.label + ' is ' + (step.yes ? 'true' : 'false') + ', so follow the ' + (step.yes ? 'yes' : 'no') + ' edge' +
              (node.kind === 'leaf' ? ' to leaf ' + node.perm + ' after ' + index + ' comparisons.' : ' to the next comparison.')
          });
        }
        return frames;
      }

      function render(frame) {
        const visited = {};
        for (const f of currentFrames) {
          if (f.comparisons <= frame.comparisons) visited[f.key] = true;
        }
        for (const node of NODES) {
          const group = nodeGroups[node.key];
          let role = 'default';
          if (node.key === frame.key) role = frame.leaf ? 'success' : 'candidate';
          else if (visited[node.key]) role = 'active';
          group.setAttribute('class', 'dsa-sort-node role-' + role);
        }
        for (const edge of edges) {
          const active = visited[edge.key] && edge.key.length <= frame.key.length;
          edge.line.setAttribute('class', 'dsa-sort-edge' + (active ? ' role-active' : ''));
          edge.label.setAttribute('class', 'dsa-sort-label' + (active ? ' role-active' : ''));
        }
        comparisons.set(String(frame.comparisons));
        pathText.textContent = frame.message;
      }

      function recompute() {
        currentFrames = framesFor(state.perm);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: currentFrames,
            autoplayMs: 900,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(currentFrames);
          render(currentFrames[0]);
        }
      }

      permSelect.addEventListener('change', function () {
        state.perm = permSelect.value;
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-tree-perm'}, el('span', {text: 'Input order a, b, c'}), permSelect)
        ),
        el('div', {class: 'ui-scroll'}, drawing),
        comparisons.root,
        pathText,
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'comparison being made', glyph: '◐'},
          {role: 'active', label: 'comparison already made on this path', glyph: '●'},
          {role: 'success', label: 'leaf reached (sorted order)', glyph: '✓'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
