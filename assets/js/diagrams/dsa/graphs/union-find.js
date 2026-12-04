/*!
 * Diagram: dsa/graphs/union-find
 * The parent forest after each union in Kruskal's example, with ranks and component count.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/union-find', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const n = 6;
      const pairs = [[1, 2], [1, 3], [3, 4], [0, 2], [4, 5]];
      let frames = [];
      let tree = null;
      let stepper = null;

      const host = el('div', {class: 'ui-scroll'});
      const tableHost = el('div');
      const readout = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'first endpoint of the union', glyph: '●'},
        {role: 'candidate', label: 'second endpoint of the union', glyph: '◐'},
        {role: 'inactive', label: 'other vertices', glyph: '○'}
      ]);

      function render(frame) {
        const nodes = [];
        for (let i = 0; i < n; i += 1) {
          const node = {
            id: i,
            parent: frame.parent[i] === i ? null : frame.parent[i],
            label: String(i),
            badge: 'p=' + frame.parent[i] + ' r=' + frame.rank[i]
          };
          if (frame.nodes[i].role) node.role = frame.nodes[i].role;
          nodes.push(node);
        }
        tree.update({nodes: nodes, caption: frame.status});
        const head = el('tr', {}, el('th', {text: 'vertex'}), el('th', {text: 'parent'}), el('th', {text: 'rank'}));
        const body = el('tbody', {}, head);
        for (let i = 0; i < n; i += 1) {
          body.append(el('tr', {}, el('td', {text: String(i)}), el('td', {text: String(frame.parent[i])}), el('td', {text: String(frame.rank[i])})));
        }
        tableHost.replaceChildren(el('table', {class: 'lab-table'}, body));
        readout.textContent = 'Components: ' + frame.components;
      }

      function rebuild() {
        frames = G.unionFindFrames(n, pairs, {labels: null});
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-uf-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      const stepperHost = el('div', {class: 'dsa-graphs-uf-stepper'});
      stage.append(host, tableHost, readout, legend, stepperHost);
      tree = new Lab.TreeView(host, {nodeRadius: 18, levelHeight: 60, minGap: 12, width: 520});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (tree) tree.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
