/*!
 * Diagram: dsa/graphs/bfs-dfs
 * One graph, two traversals: BFS with shortest-hop distances, DFS with discovery/finish times.
 * Computation lives in Lab.dsa.graphs; this module only draws and wires.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/bfs-dfs', {
    requires: ['ui', 'tree-viz', 'dsa-graphs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const el = Lab.el;
      const N = 7;
      let presetKey = 'traversal';
      let edges = G.PRESETS.traversal.edges.map(function (e) { return e.slice(); });
      let positions = G.PRESETS.traversal.positions;
      let algorithm = 'bfs';
      let source = 0;
      let frames = [];
      let graphView = null;
      let queueView = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const algoSeg = Lab.ui.seg({
        label: 'Traversal', value: 'bfs',
        items: [{value: 'bfs', label: 'BFS'}, {value: 'dfs', label: 'DFS'}],
        onChange: function (value) { algorithm = value; rebuild(); }
      });
      const presetSelect = el('select', {'aria-label': 'Graph preset'},
        el('option', {value: 'traversal', text: 'Connected graph (7 vertices)'}),
        el('option', {value: 'custom', text: 'Custom edge list'})
      );
      presetSelect.value = 'traversal';
      presetSelect.addEventListener('change', function () {
        presetKey = presetSelect.value;
        if (presetKey === 'custom') return;
        const p = G.PRESETS[presetKey];
        edges = p.edges.map(function (e) { return e.slice(); });
        positions = p.positions;
        source = Math.min(source, p.n - 1);
        rebuildSourceOptions(p.n);
        editor.value = edgeText();
        rebuild();
      });
      const sourceSelect = el('select', {'aria-label': 'BFS source vertex'});
      for (let i = 0; i < N; i += 1) sourceSelect.append(el('option', {value: String(i), text: 'Source ' + i}));
      sourceSelect.addEventListener('change', function () { source = Number(sourceSelect.value); rebuild(); });
      const editor = el('textarea', {
        class: 'ui-scroll', rows: '4', cols: '22',
        'aria-label': 'Edge list, one "u v" pair per line',
        style: {width: '100%', fontFamily: 'inherit'}
      });
      const apply = el('button', {type: 'button', text: 'Apply edge list'});
      const error = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const editorWrap = el('label', {class: 'ui-check'}, 'Edges (u v per line)');
      const editorBox = el('div', {style: {flex: '1 1 18rem', minWidth: '0'}}, editor, apply, error);

      const graphHost = el('div');
      const queueHost = el('div');
      const table = el('table', {class: 'lab-table'});
      const readoutHost = el('div', {class: 'ui-scroll'});
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, el('h3', {text: 'Frontier'}), queueHost), el('div', {}, el('h3', {text: 'Recorded values'}), readoutHost));
      const legend = Lab.legend([
        {role: 'active', label: 'vertex being processed', glyph: '●'},
        {role: 'candidate', label: 'neighbour just examined', glyph: '◐'},
        {role: 'success', label: 'finished', glyph: '✓'},
        {role: 'extra', label: 'in the frontier', glyph: '◆'},
        {role: 'inactive', label: 'undiscovered', glyph: '○'}
      ]);

      function edgeText() {
        return edges.map(function (e) { return e.join(' '); }).join('\n');
      }
      function rebuildSourceOptions(n) {
        sourceSelect.replaceChildren();
        for (let i = 0; i < n; i += 1) sourceSelect.append(el('option', {value: String(i), text: 'Source ' + i}));
        if (source >= n) source = n - 1;
        sourceSelect.value = String(source);
      }

      function tableRows(frame) {
        const rows = [];
        if (algorithm === 'bfs') {
          const row = el('tr', {}, el('th', {text: 'distance'}), frame.dist.map(function (d) {
            return el('td', {text: d === null ? '∞' : String(d)});
          }));
          rows.push(row);
          const queueRow = el('tr', {}, el('th', {text: 'queue'}), el('td', {colspan: String(N), text: frame.queue.length ? frame.queue.join(', ') : 'empty'}));
          rows.push(queueRow);
        } else {
          rows.push(el('tr', {}, el('th', {text: 'discovered'}), frame.disc.map(function (d) { return el('td', {text: d < 0 ? '–' : String(d)}); })));
          rows.push(el('tr', {}, el('th', {text: 'finished'}), frame.fin.map(function (d) { return el('td', {text: d < 0 ? '…' : String(d)}); })));
          rows.push(el('tr', {}, el('th', {text: 'stack'}), el('td', {colspan: String(N), text: frame.stack.length ? frame.stack.join(', ') : 'empty'})));
        }
        return rows;
      }

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: false, caption: frame.status});
        if (algorithm === 'bfs') {
          queueView.update({
            items: frame.queue.map(function (v) { return String(v); }),
            roles: frame.queue.length ? {0: 'active'} : {},
            caption: 'Queue: front at the left.'
          });
        } else {
          queueView.update({
            items: frame.stack.map(function (v) { return String(v); }),
            roles: frame.stack.length ? {[frame.stack.length - 1]: 'active'} : {},
            caption: 'Stack: top at the right.'
          });
        }
        table.replaceChildren(el('tbody', {}, tableRows(frame)));
        readoutHost.replaceChildren(table);
      }

      function rebuild() {
        const p = presetKey === 'custom' ? {n: N} : G.PRESETS[presetKey];
        const n = p.n || N;
        if (algorithm === 'bfs') {
          frames = G.bfsFrames(n, edges, Math.min(source, n - 1), {positions: positions, directed: false, title: 'BFS'});
        } else {
          frames = G.dfsFrames(n, edges, {positions: positions, directed: false, title: 'DFS'});
        }
        if (algorithm === 'bfs') sourceSelect.disabled = false;
        else sourceSelect.disabled = true;
        if (queueView) queueView.destroy();
        queueHost.replaceChildren();
        queueView = new Lab.QueueStackView(queueHost, {kind: algorithm === 'bfs' ? 'queue' : 'stack', label: algorithm === 'bfs' ? 'BFS queue' : 'DFS stack'});
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-graphs-bfs-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      apply.addEventListener('click', function () {
        const parsed = G.parseEdgeList(editor.value, N);
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        edges = parsed.edges;
        positions = G.circlePositions(N, {width: 520, height: 330});
        presetKey = 'custom';
        presetSelect.value = 'custom';
        rebuild();
      });

      editor.value = edgeText();
      controls.append(algoSeg.root, el('label', {class: 'ui-check'}, 'Graph', presetSelect), el('label', {class: 'ui-check'}, 'BFS source', sourceSelect), editorWrap);
      controls.append(editorBox);
      const stepperHost = el('div', {class: 'dsa-graphs-bfs-stepper'});
      stage.append(controls, graphHost, lower, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 560, height: 330, directed: false, nodeRadius: 18});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () {
          if (stepper) stepper.destroy();
          if (graphView) graphView.destroy();
          if (queueView) queueView.destroy();
        }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
