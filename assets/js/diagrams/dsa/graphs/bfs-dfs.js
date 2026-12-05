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
    styles: ['dsa/graphs/proofs'],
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
      let stepper = null;

      stage.classList.add('dsa-graphs-proofs-managed-legend');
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
      const sourceSelect = el('select', {'aria-label': 'BFS source vertex'});
      for (let i = 0; i < N; i += 1) sourceSelect.append(el('option', {value: String(i), text: 'Source ' + i}));
      sourceSelect.addEventListener('change', function () { source = Number(sourceSelect.value); rebuild(); });

      const editor = el('textarea', {
        rows: '3', cols: '22', 'aria-label': 'Edge list, one "u v" pair per line',
        style: {width: '100%', fontFamily: 'inherit', fontSize: '0.8rem'}
      });
      const apply = el('button', {type: 'button', text: 'Apply edge list'});
      const error = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const editorBox = el('details', {}, el('summary', {text: 'Custom edges (u v per line)'}), editor, el('div', {}, apply), error);
      editorBox.style.flex = '1 1 100%';

      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {class: 'ui-scroll'}, graphHost), side);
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

      function table(frame) {
        const n = frame.dist ? frame.dist.length : frame.disc.length;
        const head = el('tr', {}, el('th', {text: 'v'}));
        const first = el('tr', {}, el('th', {text: algorithm === 'bfs' ? 'd' : 'disc'}));
        const second = el('tr', {}, el('th', {text: algorithm === 'bfs' ? 'queue' : 'fin'}));
        for (let i = 0; i < n; i += 1) {
          head.append(el('td', {class: 'num', text: String(i)}));
          if (algorithm === 'bfs') {
            const d = frame.dist[i];
            first.append(el('td', {class: 'num', text: d === null ? '∞' : String(d)}));
          } else {
            first.append(el('td', {class: 'num', text: frame.disc[i] < 0 ? '–' : String(frame.disc[i])}));
            second.append(el('td', {class: 'num', text: frame.fin[i] < 0 ? '…' : String(frame.fin[i])}));
          }
        }
        const rows = el('tbody', {}, head, first);
        if (algorithm === 'bfs') {
          rows.append(el('tr', {}, el('th', {text: 'Q'}), el('td', {colspan: String(n), text: frame.queue.length ? frame.queue.join('  ') : 'empty'})));
        } else {
          rows.append(second);
          rows.append(el('tr', {}, el('th', {text: 'stack'}), el('td', {colspan: String(n), text: frame.stack.length ? frame.stack.join('  ') : 'empty'})));
        }
        return el('table', {class: 'dsa-graphs-proofs-table'}, rows);
      }

      function render(frame) {
        graphView.update({nodes: frame.nodes, edges: frame.edges, directed: false});
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: algorithm === 'bfs' ? 'Queue and distances' : 'Timestamps and stack'}),
          el('div', {class: 'ui-scroll'}, table(frame)),
          el('p', {class: 'dsa-graphs-proofs-note', text: algorithm === 'bfs'
            ? 'The queue is listed front to back; a vertex enters it once and its distance is final on enqueue.'
            : 'Grey stack vertices are listed bottom to top; disc/fin are the two clock readings.'})
        );
      }

      function rebuild() {
        const p = presetKey === 'custom' ? {n: N} : G.PRESETS[presetKey];
        const n = p.n || N;
        if (algorithm === 'bfs') {
          frames = G.bfsFrames(n, edges, Math.min(source, n - 1), {positions: positions, directed: false, title: 'BFS'});
        } else {
          frames = G.dfsFrames(n, edges, {positions: positions, directed: false, title: 'DFS'});
        }
        sourceSelect.disabled = algorithm !== 'bfs';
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
        positions = G.circlePositions(N, {width: 520, height: 240});
        presetKey = 'custom';
        presetSelect.value = 'custom';
        rebuild();
      });

      presetSelect.addEventListener('change', function () {
        presetKey = presetSelect.value;
        if (presetKey === 'custom') { editor.focus(); return; }
        const p = G.PRESETS[presetKey];
        edges = p.edges.map(function (e) { return e.slice(); });
        positions = p.positions;
        source = Math.min(source, p.n - 1);
        editor.value = edgeText();
        rebuild();
      });

      editor.value = edgeText();
      controls.append(algoSeg.root, el('label', {class: 'ui-check'}, 'Graph', presetSelect), el('label', {class: 'ui-check'}, 'BFS source', sourceSelect));
      const stepperHost = el('div', {class: 'dsa-graphs-bfs-stepper'});
      stage.append(controls, editorBox, panels, legend, stepperHost);
      graphView = new Lab.GraphView(graphHost, {width: 520, height: 240, directed: false, nodeRadius: 16});
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (graphView) graphView.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
