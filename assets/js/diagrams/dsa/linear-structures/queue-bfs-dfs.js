/*!
 * Diagram: dsa/linear-structures/queue-bfs-dfs
 * The same seven-node tree traversed with a BFS queue and a DFS stack. The
 * visited order, the frontier contents and the drawing update together.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/queue-bfs-dfs', {
    requires: ['core', 'ui', 'dsa-linear-queues-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const Q = Lab.dsa.queueModels;
      const el = Lab.el;
      const tree = [[1, 2], [3, 4], [5, 6], [], [], [], []];
      const state = {mode: 'bfs'};
      let frames = [];

      const treeHost = el('div', {class: 'dsa-lin-panel dsa-lin-tree'});
      const frontierRow = el('div', {class: 'dsa-lin-row'});
      const orderRow = el('div', {class: 'dsa-lin-row'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const visitedOut = Lab.readout({label: 'Order length', value: '0', tone: 'success'});
      const frontierOut = Lab.readout({label: 'Frontier', value: '1', tone: 'candidate'});
      const nextOut = Lab.readout({label: 'Next', value: '\u2013', tone: 'active'});
      let stepper = null;

      const modeSeg = Lab.ui.seg({
        label: 'Traversal', value: 'bfs',
        items: [{value: 'bfs', label: 'BFS queue'}, {value: 'dfs', label: 'DFS stack'}],
        onChange: function (value) { state.mode = value; rebuild(); }
      });

      const position = {
        0: [180, 28], 1: [90, 92], 2: [270, 92],
        3: [45, 162], 4: [135, 162], 5: [225, 162], 6: [315, 162]
      };
      const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];

      function fillFor(role) {
        if (role === 'active') return 'var(--lab-active-fill)';
        if (role === 'candidate') return 'var(--lab-candidate-fill)';
        if (role === 'success') return 'var(--lab-success-fill)';
        return 'var(--lab-surface)';
      }
      function strokeFor(role) {
        if (role === 'active') return 'var(--lab-active)';
        if (role === 'candidate') return 'var(--lab-candidate)';
        if (role === 'success') return 'var(--lab-success)';
        return 'var(--lab-border)';
      }

      function renderTree(frame) {
        const svg = Lab.svg('svg', {
          viewBox: '0 0 360 200', role: 'img',
          'aria-label': 'Seven-node tree; the current node, visited nodes and frontier nodes are marked'
        });
        edges.forEach(function (pair) {
          const a = position[pair[0]];
          const b = position[pair[1]];
          svg.append(Lab.svg('line', {
            x1: a[0], y1: a[1], x2: b[0], y2: b[1],
            stroke: 'var(--lab-border)', 'stroke-width': '1.5'
          }));
        });
        for (let id = 0; id < 7; id += 1) {
          let role = 'default';
          if (frame.current === id) role = 'active';
          else if (frame.frontier.indexOf(id) >= 0) role = 'candidate';
          else if (frame.visited.indexOf(id) >= 0) role = 'success';
          const xy = position[id];
          svg.append(Lab.svg('g', {class: 'dsa-lin-tree-node'},
            Lab.svg('circle', {cx: xy[0], cy: xy[1], r: 16, fill: fillFor(role), stroke: strokeFor(role), 'stroke-width': '2'}),
            Lab.svg('text', {
              x: xy[0], y: xy[1] + 4, 'text-anchor': 'middle',
              fill: 'var(--lab-fg)', 'font-size': '12', 'font-weight': '700', text: String(id)
            })));
        }
        treeHost.replaceChildren(el('h4', {text: 'Tree (current blue, visited green, frontier amber)'}), svg);
      }

      function render(frame) {
        renderTree(frame);
        frontierRow.replaceChildren(el('span', {class: 'dsa-lin-tag', text: state.mode === 'bfs' ? 'queue front \u2192 back' : 'stack bottom \u2192 top'}));
        if (!frame.frontier.length) frontierRow.append(el('span', {class: 'dsa-lin-note', text: 'empty frontier'}));
        frame.frontier.forEach(function (id) {
          frontierRow.append(el('span', {class: 'dsa-lin-item role-candidate', text: String(id)}));
        });
        orderRow.replaceChildren(el('span', {class: 'dsa-lin-tag', text: 'visited order'}));
        if (!frame.order.length) orderRow.append(el('span', {class: 'dsa-lin-note', text: 'none yet'}));
        frame.order.forEach(function (id, i) {
          orderRow.append(el('span', {class: 'dsa-lin-item role-' + (i === frame.order.length - 1 ? 'success' : 'default'), text: String(id)}));
          if (i + 1 < frame.order.length) orderRow.append(el('span', {class: 'dsa-lin-arrow', text: '\u2192'}));
        });
        visitedOut.set(String(frame.order.length));
        frontierOut.set(String(frame.frontier.length));
        nextOut.set(frame.frontier.length ? String(state.mode === 'bfs' ? frame.frontier[0] : frame.frontier[frame.frontier.length - 1]) : '\u2013');
      }

      function rebuild() {
        frames = Q.traversalTrace(tree, 0, state.mode);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Traversal presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'BFS', on: {click: function () { state.mode = 'bfs'; modeSeg.set('bfs'); rebuild(); }}}),
        el('button', {type: 'button', text: 'DFS', on: {click: function () { state.mode = 'dfs'; modeSeg.set('dfs'); rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root, presets),
        el('div', {class: 'dsa-lin-stage'}, treeHost,
          el('div', {class: 'dsa-lin-panel'},
            el('h4', {text: 'Frontier and output'}), frontierRow,
            el('div', {class: 'dsa-lin-divider'}),
            orderRow)),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, visitedOut.root, frontierOut.root, nextOut.root),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'current node', glyph: '\u25cf'},
          {role: 'success', label: 'visited node', glyph: '\u2713'},
          {role: 'candidate', label: 'frontier node', glyph: '\u25cb'},
          {role: 'default', label: 'unseen node', glyph: '\u00b7'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 750,
        labels: {prev: 'Previous node', next: 'Next node', reset: 'Start at root'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
