/*!
 * Diagram: dsa/graphs/strongly-connected-components
 * Kosaraju's two passes with finish times, and Tarjan's final low-link partition.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/strongly-connected-components', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        scc: G.PRESETS.scc,
        cycle: {
          name: 'One cycle and a sink',
          n: 4,
          edges: [[0, 1], [1, 2], [2, 0], [2, 3]],
          positions: G.circlePositions(4, {width: 500, height: 300})
        }
      };
      let presetKey = 'scc';
      let preset = presets.scc;
      let algorithm = 'kosaraju';
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const algoSeg = Lab.ui.seg({
        label: 'Algorithm', value: 'kosaraju',
        items: [{value: 'kosaraju', label: 'Kosaraju (two passes)'}, {value: 'tarjan', label: 'Tarjan (low-link)'}],
        onChange: function (value) { algorithm = value; rebuild(); }
      });
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () {
        presetKey = presetSelect.value;
        preset = presets[presetKey];
        rebuild();
      });
      const graphHost = el('div');
      const statusOut = el('p', {class: 'ui-formula'});
      const compOut = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'vertex / component being assigned', glyph: '●'},
        {role: 'success', label: 'assigned component', glyph: '✓'},
        {role: 'extra', label: 'finished in the first pass', glyph: '◆'},
        {role: 'inactive', label: 'not yet reached', glyph: '○'}
      ]);

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true, caption: frame.status});
        statusOut.textContent = frame.order && frame.order.length ? 'Reverse finish order: ' + frame.order.join(', ') : (frame.finish ? 'Low-link discovery times: ' + frame.finish.join(', ') : '');
        compOut.textContent = frame.components && frame.components.length ? 'Components: ' + frame.components.map(function (g, i) { return 'C' + i + '={' + g.join(',') + '}'; }).join('  ') : 'No component assigned yet.';
      }

      function buildTarjan() {
        const t = G.tarjan(preset.n, preset.edges);
        const nodes = [];
        for (let i = 0; i < preset.n; i += 1) {
          const pos = preset.positions[i];
          nodes.push({id: i, label: String(i), x: pos.x, y: pos.y, role: 'success', badge: 'C' + t.comp[i]});
        }
        return [{
          nodes: nodes,
          edges: preset.edges.map(function (e) { return {from: e[0], to: e[1], directed: true}; }),
          components: t.components,
          finish: t.disc,
          order: [],
          status: 'Tarjan pops a component when low[v] = disc[v]; the partition is ' + t.components.map(function (g) { return '{' + g.join(',') + '}'; }).join(', ') + '.',
          title: 'Tarjan low-link'
        }];
      }

      function rebuild() {
        frames = algorithm === 'kosaraju'
          ? G.kosarajuFrames(preset.n, preset.edges, {positions: preset.positions, title: 'Kosaraju'})
          : buildTarjan();
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-scc-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(algoSeg.root, el('label', {class: 'ui-check'}, 'Graph', presetSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-scc-stepper'});
      stage.append(controls, graphHost, statusOut, compOut, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 330, directed: true, nodeRadius: 18});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
