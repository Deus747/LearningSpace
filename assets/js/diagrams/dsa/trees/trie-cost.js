/*!
 * Diagram: dsa/trees/trie-cost
 * Nodes against total characters as words are inserted into a trie. The compressed
 * node count stays below the uncompressed count when prefixes are shared.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/trie-cost', {
    requires: ['core', 'ui', 'plots', 'dsa-trees-trie'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const T = Lab.dsa.trie;
      const PRESETS = {
        stems: ['car', 'cart', 'cat', 'care', 'cargo', 'dog', 'do', 'dot'],
        worked: ['car', 'cart', 'cat', 'dog', 'do'],
        disjoint: ['ant', 'bee', 'cow', 'dog', 'eel', 'fox', 'gnu', 'hen']
      };
      const state = {preset: 'stems', k: 6};
      let series = T.costSeries(PRESETS[state.preset]);
      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-cost-preset'},
        el('option', {value: 'stems', text: 'Shared stems (8 words)'}),
        el('option', {value: 'worked', text: 'Worked list (5 words)'}),
        el('option', {value: 'disjoint', text: 'Disjoint words (8 words)'})
      );
      const plotHost = el('div', {});
      const plot = new Lab.LinePlot(plotHost, {width: 620, height: 300});
      const slider = Lab.slider({
        id: 'dsa-cost-k', label: 'Words inserted k', min: 1, max: 8, step: 1, value: state.k,
        ticks: [1, 2, 3, 4, 5, 6, 7, 8],
        onInput: function (value) { state.k = Math.min(Number(value), series.length); draw(); }
      });
      const nodeRead = Lab.readout({label: 'Trie nodes', value: '0', tone: 'active'});
      const charRead = Lab.readout({label: 'Total characters', value: '0', tone: 'extra'});
      const compressRead = Lab.readout({label: 'Compressed nodes', value: '0', tone: 'success'});
      const ratioRead = Lab.readout({label: 'Nodes / characters', value: '0', tone: 'candidate'});

      function draw() {
        const point = series[state.k - 1];
        const roleOf = function (name) { return name === 'characters' ? 'extra' : (name === 'compressed' ? 'success' : 'active'); };
        plot.update({
          series: [
            {name: 'trie nodes', points: series.map(function (row) { return [row.k, row.trieNodes]; }), role: 'active'},
            {name: 'characters stored', points: series.map(function (row) { return [row.k, row.characters]; }), role: 'extra'},
            {name: 'compressed nodes', points: series.map(function (row) { return [row.k, row.compressedNodes]; }), role: 'success'}
          ],
          xLabel: 'words inserted k',
          yLabel: 'count',
          xDomain: [0.8, series.length + 0.2],
          yDomain: [0, Math.max(4, Math.max.apply(null, series.map(function (row) { return row.characters; })) + 2)],
          vlines: [{x: state.k, label: 'k=' + state.k, role: 'candidate'}],
          legend: [
            {role: 'active', label: 'trie nodes'},
            {role: 'extra', label: 'characters stored'},
            {role: 'success', label: 'compressed nodes'}
          ]
        });
        nodeRead.set(String(point.trieNodes), 'active');
        charRead.set(String(point.characters), 'extra');
        compressRead.set(String(point.compressedNodes), 'success');
        ratioRead.set((point.trieNodes / point.characters).toFixed(2), 'candidate');
      }

      preset.addEventListener('change', function () {
        series = T.costSeries(PRESETS[preset.value]);
        slider.input.max = String(series.length);
        if (state.k > series.length) {
          state.k = series.length;
          slider.setValue(state.k, {silent: true});
        }
        draw();
      });
      slider.input.addEventListener('input', function () { draw(); });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-cost-preset'}, el('span', {text: 'Word family'}), preset),
          slider.root
        ),
        plotHost,
        el('div', {class: 'dsa-tree-readouts'}, nodeRead.root, charRead.root, compressRead.root, ratioRead.root),
        el('p', {class: 'dsa-tree-note', role: 'status', 'aria-live': 'polite', text: 'The trie pays one node per new character; shared prefixes stop the count from rising at that rate, and compression merges the single-child runs.'})
      );
      draw();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
