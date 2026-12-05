/*!
 * Diagram: dsa/trees/trie-vs-hash
 * A prefix count on a trie against a hash-set startswith scan, counted in character
 * comparisons. The trie follows the prefix once; the set probes every stored word.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/trie-vs-hash', {
    requires: ['core', 'ui', 'dsa-trees-trie'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const T = Lab.dsa.trie;
      const PRESETS = {
        worked: ['car', 'cart', 'cat', 'dog', 'do'],
        shared: ['car', 'cart', 'cat', 'care', 'cargo', 'dog', 'do', 'dot'],
        disjoint: ['ant', 'bee', 'cow', 'dog']
      };
      const state = {words: PRESETS.worked.slice(), prefix: 'ca'};
      const preset = el('select', {class: 'dsa-tree-select', id: 'dsa-tvh-preset'},
        el('option', {value: 'worked', text: 'car / cart / cat / dog / do'}),
        el('option', {value: 'shared', text: 'Eight sharing words'}),
        el('option', {value: 'disjoint', text: 'Four disjoint words'})
      );
      const prefixInput = el('input', {type: 'text', id: 'dsa-tvh-prefix', class: 'dsa-tree-input', value: state.prefix, spellcheck: 'false'});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Count prefix'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const trieRead = Lab.readout({label: 'Trie char comparisons', value: '0', tone: 'success'});
      const hashRead = Lab.readout({label: 'Hash-set char comparisons', value: '0', tone: 'candidate'});
      const matchRead = Lab.readout({label: 'Words matched', value: '0', tone: 'active'});
      const triePath = el('div', {class: 'dsa-tree-bits'});
      const trieNote = el('p', {class: 'dsa-tree-note'});
      const hashRows = el('div', {class: 'dsa-tree-bars'});
      const totals = el('div', {class: 'dsa-tree-bars'});
      const trieSide = el('div', {class: 'dsa-tree-side'},
        el('h4', {text: 'Trie: follow the prefix once'}),
        triePath,
        trieNote
      );
      const hashSide = el('div', {class: 'dsa-tree-side'},
        el('h4', {text: 'Hash set: startswith on every word'}),
        hashRows
      );

      function barRow(label, value, max, role, suffix) {
        const percent = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
        return el('div', {class: 'dsa-tree-bar-row'},
          el('span', {class: 'dsa-tree-bar-label', text: label}),
          el('span', {class: 'dsa-tree-bar-track'},
            el('span', {class: 'dsa-tree-bar-fill role-' + role, style: 'width:' + percent + '%'})),
          el('span', {class: 'dsa-tree-bar-value', text: suffix})
        );
      }

      function render() {
        const scan = T.prefixScanCost(state.words, state.prefix);
        Lab.clear(triePath);
        let path = '';
        triePath.append(el('div', {class: 'dsa-tree-bit role-extra'},
          el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: '◆'}),
          el('span', {class: 'dsa-tree-bit-value', text: '•'}),
          el('span', {class: 'dsa-tree-bit-label', text: 'root'})
        ));
        for (const ch of state.prefix) {
          path += ch;
          const role = path.length === state.prefix.length ? 'success' : 'active';
          triePath.append(el('div', {class: 'dsa-tree-bit role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: role === 'success' ? '✓' : '●'}),
            el('span', {class: 'dsa-tree-bit-value', text: path}),
            el('span', {class: 'dsa-tree-bit-label', text: 'edge ' + ch})
          ));
        }
        trieNote.textContent = 'One edge per prefix character: ' + scan.trieComparisons + ' character comparisons, ' +
          scan.trieVisits + ' nodes touched (the path plus the ' + (scan.trieVisits - state.prefix.length) + '-node subtree). The subtree reports ' + scan.matched + ' words.';
        Lab.clear(hashRows);
        const maxComparisons = Math.max(1, Math.max.apply(null, scan.perWord.map(function (row) { return row.comparisons; })));
        for (const row of scan.perWord) {
          const role = row.matched ? 'success' : 'error';
          const glyph = row.matched ? '✓' : '✗';
          hashRows.append(el('div', {class: 'dsa-tree-bar-row'},
            el('span', {class: 'dsa-tree-bar-label', text: glyph + ' ' + row.word}),
            el('span', {class: 'dsa-tree-bar-track'},
              el('span', {class: 'dsa-tree-bar-fill role-' + role,
                style: 'width:' + Math.max(2, Math.round((row.comparisons / maxComparisons) * 100)) + '%'})),
            el('span', {class: 'dsa-tree-bar-value', text: String(row.comparisons)})
          ));
        }
        Lab.clear(totals);
        const maxTotal = Math.max(scan.trieComparisons, scan.hashComparisons, 1);
        totals.append(
          barRow('trie total', scan.trieComparisons, maxTotal, 'success', String(scan.trieComparisons)),
          barRow('hash total', scan.hashComparisons, maxTotal, 'candidate', String(scan.hashComparisons))
        );
        trieRead.set(String(scan.trieComparisons), 'success');
        hashRead.set(String(scan.hashComparisons), 'candidate');
        matchRead.set(String(scan.matched), 'active');
      }

      function apply() {
        const text = prefixInput.value.trim();
        if (!/^[a-z]{1,5}$/.test(text)) {
          error.textContent = 'The prefix must be 1 to 5 lowercase letters.';
          return;
        }
        if (state.words.some(function (word) { return /[^a-z]/.test(word); })) {
          error.textContent = 'The word list must use lowercase letters only.';
          return;
        }
        error.textContent = '';
        state.prefix = text;
        render();
      }

      preset.addEventListener('change', function () {
        state.words = PRESETS[preset.value].slice();
        render();
      });
      run.addEventListener('click', apply);
      prefixInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') apply(); });

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-tvh-preset'}, el('span', {text: 'Word set'}), preset),
          el('label', {class: 'dsa-tree-field', for: 'dsa-tvh-prefix'}, el('span', {text: 'Prefix'}), prefixInput),
          run
        ),
        error,
        el('div', {class: 'dsa-tree-columns'}, trieSide, hashSide),
        totals,
        el('div', {class: 'dsa-tree-readouts'}, trieRead.root, hashRead.root, matchRead.root),
        Lab.legend([
          {role: 'active', label: 'prefix edge followed', glyph: '●'},
          {role: 'success', label: 'matched word', glyph: '✓'},
          {role: 'error', label: 'mismatch in the scan', glyph: '✗'},
          {role: 'extra', label: 'root', glyph: '◆'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
