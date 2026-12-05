/*!
 * Diagram: dsa/graphs/traversal-proof
 * Views: BFS layers, DFS parenthesis intervals, DFS edge classes, bipartite witness.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  const TRAVERSAL = [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5], [5, 6]];
  const CLASS_EDGES = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [1, 4], [4, 5], [5, 1]];
  const CLASS_POS = {0: {x: 55, y: 150}, 1: {x: 185, y: 55}, 2: {x: 185, y: 245}, 3: {x: 330, y: 150}, 4: {x: 465, y: 65}, 5: {x: 465, y: 235}};

  Lab.diagram.define('dsa/graphs/traversal-proof', {
    requires: ['ui', 'tree-viz', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const G = Lab.dsa.graphs;
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'layers';
      stage.classList.add('dsa-graphs-proofs-managed-legend');

      function readouts(items) {
        return el('div', {class: 'dsa-graphs-proofs-readouts'}, items.map(function (item) {
          return Lab.readout({label: item[0], value: item[1]}).root;
        }));
      }

      if (view === 'layers') {
        const data = M.bfsLayers(7, TRAVERSAL, 0, false);
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const top = readouts([['Layers', String(data.layers.length)], ['Farthest hop', String(data.maxLayer)], ['Tree edges', String(data.treeEdges.length)]]);
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const stepperHost = el('div');
        const legend = Lab.legend([
          {role: 'active', label: 'layer being read', glyph: '●'},
          {role: 'success', label: 'earlier layer', glyph: '✓'},
          {role: 'inactive', label: 'later layer', glyph: '○'},
          {role: 'extra', label: 'non-tree edge', glyph: '◆'}
        ]);
        let graphView = null;
        let stepper = null;
        const frames = data.layers.map(function (layer, d) {
          return {d: d, layer: layer, sizes: data.layerSizes};
        });
        function render(frame) {
          const nodes = [];
          for (let v = 0; v < 7; v += 1) {
            const pos = data.positions[v];
            nodes.push({id: v, label: String(v), x: pos.x, y: pos.y,
              badge: 'd=' + data.dist[v],
              role: data.dist[v] < frame.d ? 'success' : data.dist[v] === frame.d ? 'active' : 'inactive'});
          }
          const treeKeys = new Set(data.treeEdges.map(function (e) { return e[0] + '-' + e[1]; }));
          const edges = TRAVERSAL.map(function (e) {
            const key = e[0] + '-' + e[1];
            return {from: e[0], to: e[1], role: treeKeys.has(key) ? 'success' : 'extra'};
          });
          graphView.update({nodes: nodes, edges: edges, directed: false});
          const rows = [];
          for (let d = 0; d < data.layers.length; d += 1) {
            rows.push(el('tr', {class: d === frame.d ? 'role-active' : ''},
              el('td', {text: String(d)}),
              el('td', {text: data.layers[d].join(', ')}),
              el('td', {class: 'num', text: d === frame.d ? '←' : String(data.layers[d].length)})
            ));
          }
          side.replaceChildren(
            el('p', {class: 'dsa-graphs-proofs-title', text: 'Layer contents'}),
            el('table', {class: 'dsa-graphs-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'd'}), el('th', {text: 'vertices'}), el('th', {text: 'count'}))), el('tbody', {}, rows)),
            el('p', {class: 'dsa-graphs-proofs-note', text: 'Layer sizes ' + data.layerSizes.join(', ') + '. Non-tree edges join vertices in one layer or two (dashed).'})
          );
        }
        stage.append(top, panels, legend, stepperHost);
        graphView = new Lab.GraphView(graphHost, {width: 560, height: 270, directed: false, nodeRadius: 17});
        stepper = Lab.Stepper(stepperHost, {
          frames: frames,
          render: render,
          explain: function (frame) { return 'BFS layer ' + frame.d + ' holds ' + frame.layer.length + ' vertex/vertices: ' + frame.layer.join(', ') + '.'; }
        });
        return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); graphView.destroy(); }};
      }

      if (view === 'intervals') {
        const dfs = G.dfs(7, TRAVERSAL, false);
        const rows = M.intervalRows(dfs.disc, dfs.fin);
        const top = readouts([['Max nesting', String(rows.maxDepth)], ['Nested pairs', String(rows.nestedPairs)], ['Disjoint pairs', String(rows.disjointPairs)]]);
        const host = el('div', {class: 'dsa-graphs-proofs-interval'});
        const width = 620;
        const rowH = 30;
        const x0 = 96;
        const span = 480;
        const height = 34 + rowH * rows.rows.length;
        const svg = Lab.svg('svg', {viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'DFS discovery and finish intervals'});
        for (let t = 0; t <= 14; t += 2) {
          const x = x0 + (t / 14) * span;
          svg.append(Lab.svg('line', {x1: x, x2: x, y1: 20, y2: height - 8, stroke: 'var(--lab-border)', 'stroke-dasharray': t % 4 === 0 ? '' : '3 4'}));
          svg.append(Lab.svg('text', {x: x, y: 14, 'text-anchor': 'middle', fill: 'var(--lab-muted)', 'font-size': '10', text: String(t)}));
        }
        rows.rows.forEach(function (row, i) {
          const y = 26 + i * rowH;
          const ax = x0 + (row.disc / 14) * span;
          const bx = x0 + (row.fin / 14) * span;
          const g = Lab.svg('g', {class: 'role-active'});
          g.append(Lab.svg('text', {x: 8, y: y + 12, fill: 'var(--lab-fg)', 'font-size': '12', 'font-weight': '700', text: 'v' + row.v}));
          g.append(Lab.svg('rect', {x: ax, y: y, width: Math.max(3, bx - ax), height: 17, rx: 4,
            fill: 'var(--role-fill)', stroke: 'var(--role-color)', 'stroke-width': 1}));
          g.append(Lab.svg('title', {text: 'v' + row.v + ': [' + row.disc + ', ' + row.fin + '] at depth ' + row.depth}));
          g.append(Lab.svg('text', {x: bx + 6, y: y + 13, fill: 'var(--lab-muted)', 'font-size': '11', text: '[' + row.disc + ', ' + row.fin + '] d=' + row.depth}));
          svg.append(g);
        });
        host.append(svg);
        const legend = Lab.legend([
          {role: 'active', label: 'discovery–finish interval [d(v), f(v)]', glyph: '■'},
          {role: 'inactive', label: 'clock tick (two per vertex)', glyph: '·'}
        ]);
        stage.append(top, host, legend, el('p', {class: 'dsa-graphs-proofs-note', text: 'Every interval starts at the discovery time and ends at the finish time; nesting is read left to right, and the depth on the right counts enclosing intervals.'}));
        return {update: function () {}};
      }

      if (view === 'classes') {
        const data = M.edgeClasses(6, CLASS_EDGES, true);
        const graphHost = el('div');
        const side = el('div', {class: 'dsa-graphs-proofs-panel'});
        const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
        const roleOf = {tree: 'success', back: 'error', forward: 'candidate', cross: 'extra'};
        const glyph = {tree: '✓ tree', back: '✗ back', forward: '◐ forward', cross: '◆ cross'};
        const nodes = [];
        for (let v = 0; v < 6; v += 1) {
          nodes.push({id: v, label: String(v), x: CLASS_POS[v].x, y: CLASS_POS[v].y,
            badge: 'd' + data.disc[v] + '/f' + data.fin[v]});
        }
        const edges = data.list.map(function (e) {
          return {from: e.u, to: e.v, directed: true, role: roleOf[e.type], label: glyph[e.type].slice(2)};
        });
        let graphView = new Lab.GraphView(graphHost, {width: 560, height: 300, directed: true, nodeRadius: 17});
        graphView.update({nodes: nodes, edges: edges, directed: true});
        const rows = ['tree', 'back', 'forward', 'cross'].map(function (type) {
          return el('tr', {}, el('td', {class: 'role-' + roleOf[type], text: glyph[type]}), el('td', {text: edges.filter(function (e) { return e.role === roleOf[type]; }).map(function (e) { return e.from + '→' + e.to; }).join(', ')}), el('td', {class: 'num', text: String(data.counts[type])}));
        });
        side.append(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Edge classes (directed DFS)'}),
          el('table', {class: 'dsa-graphs-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'class'}), el('th', {text: 'edges'}), el('th', {text: 'count'}))), el('tbody', {}, rows)),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'One back edge 5→1 makes the graph cyclic; the cross edge 2→3 points into an earlier finished subtree.'})
        );
        const legend = Lab.legend([
          {role: 'success', label: 'tree edge', glyph: '✓'},
          {role: 'error', label: 'back edge (cycle witness)', glyph: '✗'},
          {role: 'candidate', label: 'forward edge', glyph: '◐'},
          {role: 'extra', label: 'cross edge', glyph: '◆'}
        ]);
        stage.append(panels, legend);
        return {update: function () {}, destroy: function () { graphView.destroy(); }};
      }

      // bipartite
      const controls = el('div', {class: 'lab-controls'});
      const box = el('input', {type: 'checkbox', id: 'dsa-graphs-bip-closed'});
      const label = el('label', {class: 'ui-check', for: 'dsa-graphs-bip-closed'}, box, ' Add chord 0–2');
      const graphHost = el('div');
      const side = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, el('div', {}, graphHost), side);
      const graphView = new Lab.GraphView(graphHost, {width: 500, height: 260, directed: false, nodeRadius: 17});
      const legend = Lab.legend([
        {role: 'active', label: 'part L', glyph: 'L'},
        {role: 'candidate', label: 'part R', glyph: 'R'},
        {role: 'error', label: 'conflict edge', glyph: '✗'}
      ]);
      function render2() {
        const data = M.bipartiteWitness(box.checked);
        const nodes = [];
        for (let v = 0; v < data.n; v += 1) {
          nodes.push({id: v, label: String(v), x: data.positions[v].x, y: data.positions[v].y,
            role: data.colors[v] === 0 ? 'active' : 'candidate', badge: data.colors[v] === 0 ? 'L' : 'R'});
        }
        const edges = data.edges.map(function (e) {
          return {from: e[0], to: e[1], role: 'default'};
        });
        if (box.checked) edges.push({from: 0, to: 2, role: 'error', label: 'odd'});
        graphView.update({nodes: nodes, edges: edges, directed: false});
        side.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: box.checked ? 'Conflict witness' : 'Bipartition'}),
          el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: data.ok
            ? 'Bipartite: parts {0,2,4} and {1,3,5}; every edge joins opposite parts.'
            : 'Not bipartite: conflict (' + data.conflict.join(', ') + '); the cycle ' + data.cycle.join(' → ') + ' has odd length.'}),
          el('p', {class: 'dsa-graphs-proofs-note', text: box.checked
            ? 'The added chord 0–2 closes the triangle 0–1–2–0, so no two-colouring can exist.'
            : 'The six-cycle is even; removing any one edge keeps it bipartite. Adding a chord between equal colours creates an odd cycle.'})
        );
      }
      box.addEventListener('change', render2);
      controls.append(label);
      stage.append(controls, panels, legend);
      render2();
      return {update: render2, destroy: function () { graphView.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
