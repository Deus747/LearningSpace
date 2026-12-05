/*!
 * Diagram: dsa/advanced/expect-pair-heatmap
 * The matrix of pair-comparison probabilities 2/(j-i+1) for randomised
 * quicksort. Cell (i,j) with i<j is the indicator probability; the row sums
 * are the expected comparisons involving one key and the total is E[C_n].
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/expect-pair-heatmap', {
    requires: ['core', 'ui', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/expect-figures'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let n = 5, pair = [0, 4];
      let model = R.pairMatrix(n);
      const gridHost = el('div', {class: 'dsa-adv-panel'});
      const intervalHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const nOut = Lab.readout({label: 'n', value: '', tone: 'default'});
      const totalOut = Lab.readout({label: 'E[C_n]', value: '', tone: 'success'});
      const pairOut = Lab.readout({label: 'Pair (i, j)', value: '', tone: 'candidate'});
      const probOut = Lab.readout({label: '2 / (j - i + 1)', value: '', tone: 'active'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const nInput = el('input', {type: 'number', min: '2', max: '10', step: '1', value: String(n), 'aria-label': 'Number of keys n', on: {change: rebuild}});

      function rebuild() {
        const size = Number(nInput.value);
        if (!Number.isInteger(size) || size < 2 || size > 10) {
          status.textContent = 'n must be an integer in [2, 10].';
          return;
        }
        n = size;
        model = R.pairMatrix(n);
        if (pair[1] >= n) pair = [0, n - 1];
        render();
      }

      function render() {
        const style = {gridTemplateColumns: '1.3rem repeat(' + n + ', minmax(0, 1fr)) 2.2rem'};
        const grid = el('div', {class: 'dsa-expect-heat', style: style});
        grid.append(el('div', {class: 'dsa-expect-heat-head', text: 'i \\ j'}));
        for (let j = 0; j < n; j += 1) grid.append(el('div', {class: 'dsa-expect-heat-head', text: String(j)}));
        grid.append(el('div', {class: 'dsa-expect-heat-head', text: 'E row'}));
        for (let i = 0; i < n; i += 1) {
          grid.append(el('div', {class: 'dsa-expect-heat-rowhead', text: String(i)}));
          for (let j = 0; j < n; j += 1) {
            if (i >= j) {
              grid.append(el('div', {class: 'dsa-expect-heat-cell dsa-expect-empty', text: '\u00b7'}));
              continue;
            }
            const v = model.values[i][j];
            const selected = pair[0] === i && pair[1] === j;
            const cell = el('button', {
              type: 'button', class: 'dsa-expect-heat-cell' + (selected ? ' dsa-expect-selected' : ''),
              'aria-pressed': String(selected),
              'aria-label': 'Pair ' + i + ', ' + j + ': probability ' + v.toFixed(3),
              on: {click: function () { pair = [i, j]; render(); }}
            }, el('span', {text: v.toFixed(2)}), el('i', {style: {width: Math.round(v * 100) + '%'}}));
            grid.append(cell);
          }
          grid.append(el('div', {class: 'dsa-expect-heat-sum', text: model.rowSums[i].toFixed(2)}));
        }
        gridHost.replaceChildren(el('h4', {text: 'Probability that keys i < j are compared'}), el('div', {class: 'dsa-expect-scroll'}, grid),
          el('p', {class: 'dsa-expect-heat-note', text: 'Upper triangle: 2/(j-i+1). Lower triangle: no entry. Right column: the row sum, the expected contributions involving key i.'}));

        const keyRow = el('div', {class: 'dsa-expect-interval'});
        for (let k = pair[0]; k <= pair[1]; k += 1) {
          const endpoint = k === pair[0] || k === pair[1];
          keyRow.append(el('div', {class: 'dsa-expect-key' + (endpoint ? ' dsa-expect-endpoint' : '')},
            el('b', {text: String(k)}), el('small', {text: endpoint ? 'endpoint' : 'inside'})));
        }
        const length = pair[1] - pair[0] + 1;
        intervalHost.replaceChildren(el('h4', {text: 'First pivot in the interval [' + pair[0] + ', ' + pair[1] + ']'}), keyRow,
          el('p', {class: 'dsa-expect-heat-note', text: 'The first pivot is uniform over these ' + length + ' keys. A pair compares exactly when that pivot is an endpoint, so the probability is 2/' + length + ' = ' + (2 / length).toFixed(3) + '.'}));

        nOut.set(String(n));
        totalOut.set(model.total.toFixed(3));
        pairOut.set('(' + pair[0] + ', ' + pair[1] + ')');
        probOut.set((2 / length).toFixed(3));
        formula.textContent = 'E[C_' + n + '] = sum of the upper-triangle cells = ' + model.total.toFixed(4) + '; the selected pair contributes ' + (2 / length).toFixed(4) + '.';
        status.textContent = 'With n = ' + n + ' keys the matrix has ' + (n * (n - 1) / 2) + ' pair entries and their total is ' + model.total.toFixed(4) + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Key-count presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'n = 5', on: {click: function () { nInput.value = '5'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 8', on: {click: function () { nInput.value = '8'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n = 10', on: {click: function () { nInput.value = '10'; rebuild(); }}})
      );

      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'n ', nInput), presets),
        el('div', {class: 'dsa-adv-stage'}, gridHost, intervalHost),
        el('div', {class: 'dsa-adv-readouts'}, nOut.root, totalOut.root, pairOut.root, probOut.root),
        formula, status,
        Lab.legend([
          {role: 'candidate', label: 'selected pair', glyph: '\u25b6'},
          {role: 'active', label: 'row element / probability bar', glyph: '\u25a0'},
          {role: 'success', label: 'expected total', glyph: '\u2713'},
          {role: 'inactive', label: 'no entry (i \u2265 j)', glyph: '\u00b7'}
        ])
      );
      rebuild();
      return {destroy: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
