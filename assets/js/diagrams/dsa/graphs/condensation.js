/*!
 * Diagram: dsa/graphs/condensation
 * The condensation DAG of the SCC example, built one component at a time.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/condensation', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const preset = G.PRESETS.scc;
      const result = G.kosaraju(preset.n, preset.edges);
      const k = result.components.length;
      const positions = G.circlePositions(k, {width: 460, height: 260});
      const compEdges = [];
      const seen = new Set();
      for (const e of preset.edges) {
        const a = result.comp[e[0]];
        const b = result.comp[e[1]];
        if (a !== b && !seen.has(a + ',' + b)) {
          seen.add(a + ',' + b);
          compEdges.push({from: a, to: b, directed: true});
        }
      }
      const frames = [];
      for (let upto = 0; upto <= k; upto += 1) {
        const nodes = [];
        for (let c = 0; c < k; c += 1) {
          const node = {id: c, label: 'C' + c, x: positions[c].x, y: positions[c].y, badge: '{' + result.components[c].join(',') + '}'};
          if (c < upto) node.role = c === upto - 1 ? 'active' : 'success';
          else node.role = 'inactive';
          nodes.push(node);
        }
        const edges = compEdges.filter(function (e) { return e.from < upto && e.to < upto; });
        frames.push({
          nodes: nodes,
          edges: edges,
          status: upto === 0 ? 'No component placed yet.' : 'Component C' + (upto - 1) + ' placed; every edge between placed components points from a lower to a higher index.',
          components: result.components.slice(0, upto)
        });
      }
      let stepper = null;
      const graphHost = el('div');
      const readout = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'component just placed', glyph: '●'},
        {role: 'success', label: 'component already placed', glyph: '✓'},
        {role: 'inactive', label: 'component not shown yet', glyph: '○'}
      ]);

      function render(frame) {
        graph.update({nodes: frame.nodes, edges: frame.edges, directed: true, caption: frame.status});
        readout.textContent = frame.components.length ? 'Placed: ' + frame.components.map(function (g, i) { return 'C' + i + '={' + g.join(',') + '}'; }).join('  ') : 'No component placed.';
      }

      const stepperHost = el('div', {class: 'dsa-graphs-condensation-stepper'});
      stage.append(graphHost, readout, legend, stepperHost);
      const graph = new Lab.GraphView(graphHost, {width: 460, height: 260, directed: true, nodeRadius: 26});
      stepper = Lab.Stepper(stepperHost, {
        frames: frames,
        render: render,
        explain: function (frame) { return frame.status; }
      });

      return {
        update: function () { render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graph) graph.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
