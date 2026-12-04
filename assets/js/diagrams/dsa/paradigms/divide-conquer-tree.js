/*!
 * Diagram: dsa/paradigms/divide-conquer-tree
 * Recursion trees for merge sort and Karatsuba, with the per-level cost.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/divide-conquer-tree', {
    requires: ['ui', 'plots', 'tree-viz', 'dsa-paradigms'],
    mount: function (stage, ctx) {
      const P = Lab.dsa.paradigms;
      const el = Lab.el;
      let mode = 'merge';
      let size = 8;
      let frames = [];
      let tree = null;
      let chart = null;
      let stepper = null;

      const controls = el('div', {class: 'lab-controls'});
      const modeSeg = Lab.ui.seg({
        label: 'Recurrence', value: 'merge',
        items: [{value: 'merge', label: 'Merge sort'}, {value: 'karatsuba', label: 'Karatsuba'}],
        onChange: function (value) { mode = value; fillSizes(); rebuild(); }
      });
      const sizeSelect = el('select', {'aria-label': 'Input size'});
      sizeSelect.addEventListener('change', function () { size = Number(sizeSelect.value); rebuild(); });
      const treeHost = el('div', {class: 'ui-scroll'});
      const chartHost = el('div');
      const readout = el('p', {class: 'ui-formula'});
      const legend = Lab.legend([
        {role: 'active', label: 'current recursion level', glyph: '●'},
        {role: 'success', label: 'levels already expanded', glyph: '✓'},
        {role: 'inactive', label: 'not reached yet', glyph: '○'}
      ]);

      function fillSizes() {
        sizeSelect.replaceChildren();
        if (mode === 'merge') {
          for (const n of [4, 8, 16]) sizeSelect.append(el('option', {value: String(n), text: n + ' elements'}));
          size = [4, 8, 16].includes(size) ? size : 8;
        } else {
          for (const n of [2, 4, 8]) sizeSelect.append(el('option', {value: String(n), text: n + ' digits'}));
          size = [2, 4, 8].includes(size) ? size : 4;
        }
        sizeSelect.value = String(size);
      }

      function mergeFrames() {
        const built = P.mergeTree(size);
        const rows = built.levels;
        return rows.map(function (row, level) {
          const nodes = built.nodes.map(function (node) {
            const copy = {id: node.id, parent: node.parent, label: node.label, depth: node.depth, badge: node.badge};
            copy.role = node.depth < level ? 'success' : node.depth === level ? 'active' : 'inactive';
            return copy;
          });
          return {
            nodes: nodes, level: level,
            status: 'Level ' + level + ': ' + row.subproblems + ' subproblem' + (row.subproblems === 1 ? '' : 's') +
              ' of size ' + row.size + '; the merge work at this level is at most ' + row.cost + ' comparisons.',
            counts: rows.map(function (r) { return r.cost; })
          };
        });
      }

      function karatsubaTree(digits, levels) {
        const nodes = [];
        let next = 0;
        function add(parent, level) {
          const id = 'k' + next;
          next += 1;
          const row = levels[level];
          nodes.push({id: id, parent: parent, label: 'n=' + row.size, depth: level, badge: '3^' + level});
          if (level + 1 < levels.length) {
            for (let c = 0; c < 3; c += 1) add(id, level + 1);
          }
          return id;
        }
        add(null, 0);
        return nodes;
      }

      function karatsubaFrames() {
        const rows = P.karatsubaLevels(size);
        const nodes = karatsubaTree(size, rows);
        return rows.map(function (row, level) {
          return {
            nodes: nodes.map(function (node) {
              const copy = {id: node.id, parent: node.parent, label: node.label, depth: node.depth, badge: node.badge};
              copy.role = node.depth < level ? 'success' : node.depth === level ? 'active' : 'inactive';
              return copy;
            }),
            level: level,
            status: 'Level ' + level + ' of the recurrence: ' + row.subproblems + ' subproblems of size ' + row.size + '; ' + row.multiplications + ' base multiplications if this level were the leaves.',
            counts: rows.map(function (r) { return r.multiplications; })
          };
        });
      }

      function render(frame) {
        tree.update({nodes: frame.nodes, caption: frame.status});
        readout.textContent = 'Level ' + frame.level + ' highlighted; per-level counts plotted on the right.';
        if (chart) {
          chart.update({
            categories: frame.counts.map(function (_, i) { return 'L' + i; }),
            values: frame.counts,
            tones: frame.counts.map(function (_, i) { return i === frame.level ? 'active' : i < frame.level ? 'success' : 'inactive'; }),
            valueDigits: 0,
            caption: mode === 'merge' ? 'Merge work per level (≤ n)' : 'Base multiplications if the level were leaves (3^d)',
            legend: [{role: 'active', label: 'current level', glyph: '●'}, {role: 'success', label: 'expanded', glyph: '✓'}, {role: 'inactive', label: 'not reached', glyph: '○'}]
          });
        }
      }

      function rebuild() {
        frames = mode === 'merge' ? mergeFrames() : karatsubaFrames();
        if (!stepper) {
          stepper = Lab.Stepper(stage.querySelector('.dsa-paradigms-dc-stepper'), {
            frames: function () { return frames; },
            render: render,
            explain: function (frame) { return frame.status; }
          });
        } else {
          stepper.setFrames(frames);
        }
      }

      controls.append(modeSeg.root, el('label', {class: 'ui-check'}, 'Size', sizeSelect));
      const stepperHost = el('div', {class: 'dsa-paradigms-dc-stepper'});
      const lower = el('div', {class: 'lab-grid'}, el('div', {}, treeHost), el('div', {}, chartHost));
      stage.append(controls, lower, readout, legend, stepperHost);
      tree = new Lab.TreeView(treeHost, {nodeRadius: 13, levelHeight: 46, minGap: 6, width: 760});
      chart = new Lab.BarChart(chartHost, {width: 420, height: 240});
      fillSizes();
      rebuild();

      return {
        update: function () { if (frames.length) render(frames[frames.length - 1]); },
        destroy: function () { if (stepper) stepper.destroy(); if (tree) tree.destroy(); if (chart) chart.destroy(); }
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
