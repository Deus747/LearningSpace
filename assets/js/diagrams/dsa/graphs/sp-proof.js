/*!
 * Diagram: dsa/graphs/sp-proof
 * Views: Dijkstra cut, one relaxation triangle, negative-edge and negative-cycle witnesses.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/sp-proof', {
    requires: ['ui', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'cut';
      stage.classList.add('dsa-graphs-proofs-managed-legend');

      function readouts(items) {
        return el('div', {class: 'dsa-graphs-proofs-readouts'}, items.map(function (item) {
          return Lab.readout({label: item[0], value: item[1]}).root;
        }));
      }

      if (view === 'cut') {
        const data = M.dijkstraCut(6, G.PRESETS.weighted.edges, 0);
        const frames = data.steps;
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const stepperHost = el('div');
        const legend = Lab.legend([
          {role: 'success', label: 'settled set S', glyph: '✓'},
          {role: 'active', label: 'vertex being settled', glyph: '●'},
          {role: 'candidate', label: 'tentative distance / crossing edge', glyph: '◐'},
          {role: 'inactive', label: 'unreached', glyph: '○'}
        ]);
        const graphView = new Lab.GraphView(graphHost, {width: 520, height: 280, directed: true, nodeRadius: 17});
        let stepper = null;
        function render(frame) {
          const settled = new Set(frame.settled);
          const nodes = [];
          for (let v = 0; v < 6; v += 1) {
            const pos = G.PRESETS.weighted.positions[v];
            nodes.push({id: v, label: String(v), x: pos.x, y: pos.y,
              badge: frame.dist[v] === null ? '∞' : String(frame.dist[v]),
              role: frame.current === v ? 'active' : settled.has(v) ? 'success' : frame.dist[v] === null ? 'inactive' : 'candidate'});
          }
          const crossing = new Set(frame.cross.map(function (c) { return c.u + '>' + c.v; }));
          const edges = G.PRESETS.weighted.edges.map(function (e) {
            let role = 'inactive';
            const key = e[0] + '>' + e[1];
            if (crossing.has(key)) role = 'candidate';
            if (frame.light && frame.light.u === e[0] && frame.light.v === e[1]) role = 'active';
            if (settled.has(e[0]) && settled.has(e[1])) role = 'success';
            return {from: e[0], to: e[1], weight: e[2], directed: true, role: role};
          });
          graphView.update({nodes: nodes, edges: edges, directed: true});
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Settled set and cut'}),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: frame.status}),
            el('table', {class: 'dsa-graphs-proofs-table'},
              el('thead', {}, el('tr', {}, el('th', {text: 'v'}), el('th', {text: 'dist'}))),
              el('tbody', {}, frame.dist.map(function (d, v) { return el('tr', {}, el('td', {text: String(v)}), el('td', {class: 'num', text: d === null ? '∞' : String(d)})); }))),
            el('p', {class: 'dsa-graphs-proofs-note', text: 'S = {' + frame.settled.join(', ') + '}; crossing edges ' + frame.cross.length + '; light crossing value ' + (frame.light ? frame.light.candidate : '–') + '.'})
          );
        }
        stage.append(panels, legend, stepperHost);
        stepper = Lab.Stepper(stepperHost, {
          frames: frames,
          render: render,
          explain: function (frame) { return frame.status; }
        });
        return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); graphView.destroy(); }};
      }

      if (view === 'triangle') {
        const data = M.triangleStep();
        let improved = false;
        const controls = el('div', {class: 'lab-controls'});
        const button = el('button', {type: 'button', text: 'Relax edge 2→1'});
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const graphView = new Lab.GraphView(graphHost, {width: 420, height: 240, directed: true, nodeRadius: 17});
        const legend = Lab.legend([
          {role: 'success', label: 'shortest prefix already known', glyph: '✓'},
          {role: 'candidate', label: 'edge under relaxation', glyph: '◐'},
          {role: 'active', label: 'improved target', glyph: '●'}
        ]);
        function render() {
          const before = data.before;
          const dist = improved ? data.after : before;
          const nodes = [0, 1, 2].map(function (v) {
            return {id: v, label: String(v), x: data.positions[v].x, y: data.positions[v].y,
              badge: String(dist[v]), role: v === 1 && improved ? 'active' : v === 2 ? 'success' : 'default'};
          });
          const edges = data.edges.map(function (e) {
            let role = 'inactive';
            if (e[0] === 0 && e[1] === 2) role = 'success';
            if (e[0] === 2 && e[1] === 1) role = improved ? 'active' : 'candidate';
            return {from: e[0], to: e[1], weight: e[2], directed: true, role: role};
          });
          graphView.update({nodes: nodes, edges: edges, directed: true});
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Relaxation 2→1'}),
            el('table', {class: 'dsa-graphs-proofs-table'},
              el('thead', {}, el('tr', {}, el('th', {text: 'step'}), el('th', {text: 'd[1]'}), el('th', {text: 'd[2]'}))),
              el('tbody', {},
                el('tr', {}, el('td', {text: 'before'}), el('td', {class: 'num', text: String(before[1])}), el('td', {class: 'num', text: String(before[2])})),
                el('tr', {}, el('td', {text: 'after'}), el('td', {class: 'num', text: String(dist[1])}), el('td', {class: 'num', text: String(dist[2])}))
              )),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: improved
              ? 'd[2] + w(2,1) = 1 + 2 = 3 < d[1] = 4, so d[1] becomes 3.'
              : 'Direct edge 0→1 gives d[1] = 4. The alternative through 2 is 1 + 2 = 3.'})
          );
        }
        button.addEventListener('click', function () { improved = !improved; button.textContent = improved ? 'Undo relaxation' : 'Relax edge 2→1'; render(); });
        controls.append(button);
        stage.append(controls, panels, legend);
        render();
        return {update: render, destroy: function () { graphView.destroy(); }};
      }

      // negative witnesses
      const data = M.negativeWitness();
      let mode = 'edge';
      const controls = el('div', {class: 'lab-controls'});
      const seg = Lab.ui.seg({label: 'Instance', value: 'edge', items: [{value: 'edge', label: 'Negative edge'}, {value: 'cycle', label: 'Negative cycle'}], onChange: function (v) { mode = v; render(); }});
      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
      const graphView = new Lab.GraphView(graphHost, {width: 460, height: 260, directed: true, nodeRadius: 17});
      const legend = Lab.legend([
        {role: 'error', label: 'negative weight / violating edge', glyph: '✗'},
        {role: 'success', label: 'correct Bellman–Ford distance', glyph: '✓'},
        {role: 'candidate', label: 'Dijkstra distance that is too large', glyph: '◐'}
      ]);
      function render() {
        if (mode === 'edge') {
          const nodes = [];
          for (let v = 0; v < 4; v += 1) {
            const pos = data.positions[v];
            const wrong = v === data.badVertex;
            nodes.push({id: v, label: String(v), x: pos.x, y: pos.y,
              badge: wrong ? data.dijkstra.dist[v] + ' / ' + data.bellman.dist[v] : String(data.bellman.dist[v]),
              role: wrong ? 'candidate' : 'success'});
          }
          const edges = data.edges.map(function (e) {
            return {from: e[0], to: e[1], weight: e[2], directed: true, role: e[2] < 0 ? 'error' : 'inactive'};
          });
          graphView.update({nodes: nodes, edges: edges, directed: true});
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Dijkstra against Bellman–Ford'}),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Vertex ' + data.badVertex + ': Dijkstra settles at ' + data.dijkstra.dist[data.badVertex] + ', Bellman–Ford gives ' + data.bellman.dist[data.badVertex] + '.'}),
            el('table', {class: 'dsa-graphs-proofs-table'},
              el('thead', {}, el('tr', {}, el('th', {text: 'v'}), el('th', {text: 'Dijkstra'}), el('th', {text: 'Bellman–Ford'}))),
              el('tbody', {}, [0, 1, 2, 3].map(function (v) { return el('tr', {}, el('td', {text: String(v)}), el('td', {class: 'num', text: String(data.dijkstra.dist[v])}), el('td', {class: 'num', text: String(data.bellman.dist[v])})); }))),
            el('p', {class: 'dsa-graphs-proofs-note', text: 'Vertex 1 is settled before the negative edge 2→1 can lower it; the settled set is not final.'})
          );
        } else {
          const pos = {0: {x: 90, y: 200}, 1: {x: 360, y: 80}, 2: {x: 360, y: 250}};
          const nodes = [0, 1, 2].map(function (v) {
            return {id: v, label: String(v), x: pos[v].x, y: pos[v].y, role: 'error', badge: String(data.cycle.dist[v])};
          });
          const edges = data.cycleGraph.edges.map(function (e) {
            return {from: e[0], to: e[1], weight: e[2], directed: true, role: 'error'};
          });
          graphView.update({nodes: nodes, edges: edges, directed: true});
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Negative cycle'}),
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: 'Bellman–Ford detects a negative cycle after round ' + data.cycle.rounds + ': ' + data.cycle.cycle.join(' → ') + ' with total weight −2.'}),
            el('p', {class: 'dsa-graphs-proofs-note', text: 'The distances shown are the values after the last completed round; one further relaxation still decreases a vertex, which is the detection test.'})
          );
        }
      }
      seg.root.addEventListener('change', render);
      controls.append(seg.root);
      stage.append(controls, panels, legend);
      render();
      return {update: render, destroy: function () { graphView.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
