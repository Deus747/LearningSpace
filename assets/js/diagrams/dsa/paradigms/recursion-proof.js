/*!
 * Diagram: dsa/paradigms/recursion-proof
 * Views: shared subproblems in the Fibonacci call tree, N-Queens board stepper, subset-sum pruning.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/recursion-proof', {
    requires: ['ui', 'tree-viz', 'array-viz', 'dsa-paradigms', 'dsa-paradigms-more'],
    styles: ['dsa/paradigms/proofs'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const M = Lab.dsa.paradigmsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'fib';
      stage.classList.add('dsa-paradigms-proofs-managed-legend');

      function readouts(items) {
        return el('div', {class: 'dsa-paradigms-proofs-readouts'}, items.map(function (item) {
          return Lab.readout({label: item[0], value: item[1]}).root;
        }));
      }

      if (view === 'fib') {
        const data = M.fibView(6);
        const treeHost = el('div');
        const side = el('div', {class: 'dsa-paradigms-proofs-panel'});
        const panels = el('div', {class: 'dsa-paradigms-proofs-panels'}, el('div', {}, treeHost), side);
        const tree = new Lab.TreeView(treeHost, {nodeRadius: 17, levelHeight: 58, minGap: 10, width: 600});
        tree.update({nodes: data.memo.nodes, caption: 'Memoised call tree for F(6): amber nodes are cache hits, green nodes are base cases.'});
        const rows = [
          el('tr', {}, el('td', {text: 'naive calls'}), el('td', {class: 'num', text: String(data.counts.naive)})),
          el('tr', {}, el('td', {text: 'memo calls'}), el('td', {class: 'num', text: String(data.counts.memo)})),
          el('tr', {}, el('td', {text: 'cache hits'}), el('td', {class: 'num', text: String(data.counts.hits)})),
          el('tr', {}, el('td', {text: 'calls saved'}), el('td', {class: 'num', text: String(data.counts.saved)}))
        ];
        side.append(
          el('p', {class: 'dsa-paradigms-proofs-title', text: 'Naive against memoised'}),
          el('table', {class: 'dsa-paradigms-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'count'}), el('th', {text: 'value'}))), el('tbody', {}, rows)),
          el('p', {class: 'dsa-paradigms-proofs-note', text: 'The memoised tree has one node per distinct subproblem F(0..6); the naive recursion expands F(4), F(3) and F(2) again in the other subtrees, for 25 calls against 11.'})
        );
        const legend = Lab.legend([
          {role: 'active', label: 'root F(6)', glyph: '●'},
          {role: 'candidate', label: 'cache hit (subproblem already solved)', glyph: '◐'},
          {role: 'success', label: 'base case F(0) or F(1)', glyph: '✓'}
        ]);
        stage.append(panels, legend);
        return {update: function () {}, destroy: function () { tree.destroy(); }};
      }

      if (view === 'queens') {
        const frames = M.queensBoardFrames(4);
        const boardHost = el('div');
        const side = el('div', {class: 'dsa-paradigms-proofs-panel'});
        const panels = el('div', {class: 'dsa-paradigms-proofs-panels'}, boardHost, side);
        const stepperHost = el('div');
        const jump = el('button', {type: 'button', text: 'Jump to first solution'});
        const controls = el('div', {class: 'lab-controls'}, jump);
        let stepper = null;
        const legend = Lab.legend([
          {role: 'success', label: 'queen on the board', glyph: '♛'},
          {role: 'error', label: 'attacked cell', glyph: '×'},
          {role: 'candidate', label: 'cell being tried', glyph: '◐'}
        ]);
        function render(frame) {
          const grid = el('div', {class: 'dsa-paradigms-proofs-board'});
          grid.style.gridTemplateColumns = 'repeat(4, 2.6rem)';
          const queens = new Map();
          frame.placed.forEach(function (c, r) { if (c >= 0) queens.set(r + ',' + c, true); });
          const attacks = new Set(frame.attacks.map(function (p) { return p[0] + ',' + p[1]; }));
          for (let r = 0; r < 4; r += 1) {
            for (let c = 0; c < 4; c += 1) {
              const key = r + ',' + c;
              let cls = 'dsa-paradigms-proofs-cell';
              let text = '';
              if ((r + c) % 2 === 0) cls += ' light';
              if (queens.has(key)) { cls += ' queen'; text = '♛'; }
              else if (attacks.has(key)) { cls += ' attack'; text = '×'; }
              if (frame.row === r && frame.col === c) cls += ' try';
              grid.append(el('div', {class: cls, title: 'row ' + r + ', column ' + c, text: text}));
            }
          }
          boardHost.replaceChildren(
            el('p', {class: 'dsa-paradigms-proofs-title', text: '4-Queens board'}),
            el('div', {class: 'ui-scroll'}, grid),
            el('p', {class: 'dsa-paradigms-proofs-note', text: 'Rows top to bottom, columns left to right; attacked cells are marked × even when no queen stands there yet.'})
          );
          side.replaceChildren(
            el('p', {class: 'dsa-paradigms-proofs-title', text: 'Search state'}),
            Lab.readout({label: 'Solutions found', value: String(frame.solutions)}).root,
            el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite', text: frame.status}),
            el('p', {class: 'dsa-paradigms-proofs-note', text: 'Placements tried: ' + frame.attempts + '; current row ' + (frame.row < 0 ? 'none' : frame.row) + '.'})
          );
        }
        jump.addEventListener('click', function () {
          const target = frames.findIndex(function (f) { return f.row === -1 && f.solutions > 0 && f.placed.every(function (c) { return c >= 0; }); });
          if (target >= 0) stepper.goTo(target);
        });
        stage.append(controls, panels, legend, stepperHost);
        stepper = Lab.Stepper(stepperHost, {
          frames: frames,
          render: render,
          explain: function (frame) { return frame.status; }
        });
        return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); }};
      }

      const data = M.pruningSeries();
      const pruneReadouts = el('div', {class: 'dsa-paradigms-proofs-readouts'}, [
        Lab.readout({label: 'Full tree nodes', value: String(data.full)}).root,
        Lab.readout({label: 'Numbers', value: data.nums.join(', ')}).root
      ]);
      const bars = el('div', {class: 'dsa-paradigms-proofs-bars'});
      data.rows.forEach(function (row) {
        bars.append(el('div', {class: 'dsa-paradigms-proofs-bar-row'},
          el('span', {text: 'target ' + row.target}),
          el('span', {class: 'dsa-paradigms-proofs-track'}, el('span', {class: 'dsa-paradigms-proofs-fill', style: {width: (100 * row.nodes / data.full) + '%'}})),
          el('span', {class: 'dsa-paradigms-proofs-bar-val', text: String(row.nodes)})
        ));
      });
      const rows = data.rows.map(function (row) {
        return el('tr', {}, el('td', {text: String(row.target)}), el('td', {class: 'num', text: String(row.nodes)}), el('td', {class: 'num', text: String(row.pruned)}), el('td', {class: 'num', text: String(row.solutions)}));
      });
      stage.append(pruneReadouts, bars, el('table', {class: 'dsa-paradigms-proofs-table'}, el('thead', {}, el('tr', {}, el('th', {text: 'target'}), el('th', {text: 'nodes'}), el('th', {text: 'pruned'}), el('th', {text: 'solutions'}))), el('tbody', {}, rows)), el('p', {class: 'dsa-paradigms-proofs-note', text: 'A prune removes an entire subtree when the running sum already exceeds the target; a target equal to the full sum admits no prune at all.'}));
      return {update: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
