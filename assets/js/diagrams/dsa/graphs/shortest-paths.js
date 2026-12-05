/*!
 * Diagram: dsa/graphs/shortest-paths
 * Dijkstra's settled set and heap against Bellman-Ford's rounds; a negative-edge preset
 * shows Dijkstra finalising a vertex too early.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/shortest-paths', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      stage.classList.add('dsa-graphs-proofs-managed-legend');
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const presets = {
        weighted: {name: 'Non-negative network', n: 6, edges: G.PRESETS.weighted.edges, positions: G.PRESETS.weighted.positions},
        negative: {name: 'Graph with a negative edge', n: 4, edges: G.PRESETS.negative.edges, positions: G.PRESETS.negative.positions}
      };
      let presetKey = 'weighted';
      let algorithm = 'dijkstra';
      let source = 0;
      let frames = [];
      let graphView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const algoSeg = Lab.ui.seg({
        label: 'Algorithm', value: 'dijkstra',
        items: [{value: 'dijkstra', label: 'Dijkstra'}, {value: 'bellman', label: 'Bellman–Ford'}],
        onChange: function (value) { algorithm = value; rebuild(); }
      });
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (key) { presetSelect.append(el('option', {value: key, text: presets[key].name})); });
      presetSelect.addEventListener('change', function () { presetKey = presetSelect.value; fillSources(); rebuild(); });
      const sourceSelect = el('select', {'aria-label': 'Source vertex'});
      const graphHost = el('div');
      const distHost = el('div', {class: 'ui-scroll'});
      const heapHost = el('div');
      const table = el('table', {class: 'dsa-graphs-proofs-table'});
      const heapList = el('ol', {class: 'dsa-graphs-heap-list'});
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, el('h3', {text: 'Distance table'}), distHost), el('div', {}, el('h3', {text: 'Heap / rounds'}), heapHost));
      const legend = Lab.legend([
        {role: 'active', label: 'vertex being settled / relaxed', glyph: '●'},
        {role: 'candidate', label: 'relaxation target', glyph: '◐'},
        {role: 'success', label: 'final distance', glyph: '✓'},
        {role: 'error', label: 'stale heap entry', glyph: '✗'},
        {role: 'inactive', label: 'tentative only', glyph: '○'}
      ]);

      function fillSources() {
        const p = presets[presetKey];
        sourceSelect.replaceChildren();
        for (let i = 0; i < p.n; i += 1) sourceSelect.append(el('option', {value: String(i), text: 'Source ' + i}));
        if (source >= p.n) source = 0;
        sourceSelect.value = String(source);
      }

      function distTable(frame) {
        const head = el('tr', {}, el('th', {text: 'vertex'}));
        const dist = el('tr', {}, el('th', {text: 'distance'}));
        const parent = el('tr', {}, el('th', {text: 'parent'}));
        for (let i = 0; i < frame.dist.length; i += 1) {
          head.append(el('td', {text: String(i)}));
          dist.append(el('td', {text: frame.dist[i] === null ? '∞' : String(frame.dist[i])}));
          parent.append(el('td', {text: frame.parent[i] < 0 ? '–' : String(frame.parent[i])}));
        }
        const out = [head, dist, parent];
        if (frame.round !== undefined) out.push(el('tr', {}, el('th', {text: 'round'}), el('td', {colspan: String(frame.dist.length), text: String(frame.round) + (frame.changed.length ? '; updated ' + frame.changed.join(', ') : '; no update')})));
        return el('tbody', {}, out);
      }

      function heapRows(frame) {
        heapList.replaceChildren();
        if (frame.history) {
          const recent = frame.history.slice(-10);
          for (const item of recent) {
            heapList.append(el('li', {
              class: 'role-' + (item.state === 'stale' ? 'error' : item.state === 'settled' ? 'success' : 'candidate'),
              text: '(' + item.d + ', v' + item.v + ') ' + (item.state === 'stale' ? 'stale — discarded' : item.state === 'settled' ? 'settled' : 'queued')
            }));
          }
        } else if (frame.heap) {
          for (const item of frame.heap) heapList.append(el('li', {class: 'role-candidate', text: '(' + item.d + ', v' + item.v + ')'}));
        }
        if (!heapList.childNodes.length) heapList.append(el('li', {text: 'empty'}));
        heapHost.replaceChildren(heapList);
        if (frame.round !== undefined) {
          heapHost.append(el('p', {class: 'lab-status', text: 'Rounds completed: ' + frame.round + ' of ' + Math.max(0, frame.dist.length - 1) + '.'}));
        }
      }

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: true});
        table.replaceChildren(distTable(frame));
        distHost.replaceChildren(table);
        heapRows(frame);
      }

      function rebuild() {
        const p = presets[presetKey];
        if (algorithm === 'dijkstra') {
          frames = G.dijkstraFrames(p.n, p.edges, source, {positions: p.positions, title: 'Dijkstra'});
          if (presetKey === 'negative') {
            const truth = G.bellmanFord(p.n, p.edges, source);
            const last = frames[frames.length - 1];
            let diff = -1;
            for (let i = 0; i < last.dist.length; i += 1) {
              if (last.dist[i] !== (truth.dist[i] === Infinity ? null : truth.dist[i])) { diff = i; break; }
            }
            if (diff >= 0) {
              last.status = 'Dijkstra ends with distance ' + last.dist[diff] + ' at vertex ' + diff +
                ', but Bellman–Ford gives ' + truth.dist[diff] + '. The settled set is not a shortest-path tree.';
            }
            last.negativeNote = true;
          }
        } else {
          frames = G.bellmanFrames(p.n, p.edges, source, {positions: p.positions, title: 'Bellman–Ford'});
        }
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-sp-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
        sourceSelect.disabled = false;
      }

      sourceSelect.addEventListener('change', function () { source = Number(sourceSelect.value); rebuild(); });
      controls.append(algoSeg.root, el('label', {class: 'ui-check'}, 'Graph', presetSelect), el('label', {class: 'ui-check'}, 'Source', sourceSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-sp-stepper'});
      stage.append(controls, graphHost, lower, legend, stepperHost);
      fillSources();
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 330, directed: true, nodeRadius: 18});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
