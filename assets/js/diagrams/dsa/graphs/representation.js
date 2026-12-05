/*!
 * Diagram: dsa/graphs/representation
 * One graph stored three ways: matrix cells, adjacency-list entries, edge-list rows.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/graphs/representation', {
    requires: ['ui', 'dsa-graphs', 'dsa-graphs-more'],
    styles: ['dsa/graphs/proofs'],
    mount: function (stage, ctx) {
      const M = Lab.dsa.graphsMore;
      const el = Lab.el;
      const presets = {
        towns: {name: 'Six towns, 9 edges', n: 6, edges: Lab.dsa.graphs.PRESETS.mst.edges.map(function (e) { return e.slice(); })},
        cycle: {name: 'Six-cycle, 6 edges', n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]}
      };
      let key = 'towns';
      let directed = false;

      const controls = el('div', {class: 'lab-controls'});
      const presetSelect = el('select', {'aria-label': 'Graph preset'});
      Object.keys(presets).forEach(function (k) { presetSelect.append(el('option', {value: k, text: presets[k].name})); });
      presetSelect.value = key;
      const directedBox = el('input', {type: 'checkbox', id: 'dsa-graphs-rep-directed'});
      const directedLabel = el('label', {class: 'ui-check', for: 'dsa-graphs-rep-directed'}, directedBox, ' Directed');
      const readouts = el('div', {class: 'dsa-graphs-proofs-readouts'});
      const matrixPanel = el('div', {class: 'dsa-graphs-proofs-panel'});
      const listPanel = el('div', {class: 'dsa-graphs-proofs-panel'});
      const panels = el('div', {class: 'dsa-graphs-proofs-panels'}, matrixPanel, listPanel);
      const legend = Lab.legend([
        {role: 'active', label: 'stored entry (shows its weight)', glyph: '■'},
        {role: 'inactive', label: 'absent entry / zero', glyph: '·'}
      ]);
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function render() {
        const p = presets[key];
        const data = M.representation(p.n, p.edges, directed);
        const cells = data.counts.matrixCells;
        const entries = data.counts.listEntries;
        readouts.replaceChildren(
          Lab.readout({label: 'Matrix cells', value: String(cells)}).root,
          Lab.readout({label: 'List entries', value: String(entries)}).root,
          Lab.readout({label: 'Edge-list rows', value: String(p.edges.length)}).root,
          Lab.readout({label: 'Max degree', value: String(data.counts.maxDegree)}).root
        );
        const grid = el('div', {class: 'dsa-graphs-proofs-matrix', role: 'table', 'aria-label': 'Adjacency matrix'});
        grid.style.gridTemplateColumns = 'repeat(' + (p.n + 1) + ', minmax(2.1rem, auto))';
        grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-head', text: '·'}));
        for (let v = 0; v < p.n; v += 1) grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-head', text: String(v)}));
        for (let u = 0; u < p.n; u += 1) {
          grid.append(el('div', {class: 'dsa-graphs-proofs-matrix-head', text: String(u)}));
          for (let v = 0; v < p.n; v += 1) {
            const value = data.matrix[u][v];
            grid.append(el('div', {
              class: 'dsa-graphs-proofs-matrix-cell' + (value ? ' on' : '') + (u === v ? ' diag' : ''),
              role: value ? 'cell' : undefined,
              title: 'A[' + u + '][' + v + '] = ' + value,
              text: String(value)
            }));
          }
        }
        matrixPanel.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Adjacency matrix · ' + p.n + '×' + p.n + ' cells'}),
          el('div', {class: 'ui-scroll'}, grid),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Row u, column v. A non-zero cell is one stored entry; an undirected graph repeats it.'})
        );
        const list = el('ul', {class: 'dsa-graphs-proofs-list'});
        for (const row of data.rows) {
          list.append(el('li', {},
            el('span', {class: 'key', text: String(row.v)}),
            el('span', {class: 'val', text: row.neighbours.length ? row.neighbours.map(function (nb) { return nb[0] + ' (' + nb[1] + ')'; }).join('  ') : '∅'}),
            el('span', {class: 'note', text: 'deg ' + row.neighbours.length})
          ));
        }
        listPanel.replaceChildren(
          el('p', {class: 'dsa-graphs-proofs-title', text: 'Adjacency list · ' + entries + ' entries'}),
          el('div', {class: 'ui-scroll'}, list),
          el('p', {class: 'dsa-graphs-proofs-note', text: 'Out-neighbours only when directed; the edge list keeps ' + p.edges.length + ' rows either way.'})
        );
        status.textContent = 'Stored cells ' + cells + ' (matrix) against ' + entries + ' (list) for ' + p.edges.length +
          ' edges; a matrix lookup reads one cell, a list lookup scans the row of length ' + data.counts.maxDegree + '.';
      }

      presetSelect.addEventListener('change', function () { key = presetSelect.value; render(); });
      directedBox.addEventListener('change', function () { directed = directedBox.checked; render(); });
      controls.append(el('label', {class: 'ui-check'}, 'Graph', presetSelect), directedLabel);
      stage.append(controls, readouts, panels, legend, status);
      render();

      return {update: render};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
