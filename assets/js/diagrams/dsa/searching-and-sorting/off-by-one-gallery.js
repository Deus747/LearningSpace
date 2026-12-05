/*!
 * Diagram: dsa/searching-and-sorting/off-by-one-gallery
 * Three update conventions replayed on [1, 3] with x = 3. The correct update returns
 * index 1; discarding mid returns 0; replacing hi by lo makes no progress.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/off-by-one-gallery', {
    requires: ['core', 'ui', 'dsa-sorting-search'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.search;
      const VARIANTS = [
        {id: 'correct', title: 'Half-open, hi = mid', detail: 'If a[mid] ≥ x, keep mid as a candidate: hi = mid.', verdict: 'The candidate at mid survives. With [1, 3] and x = 3 the second comparison sets hi = 1 and the answer is 1.'},
        {id: 'discard-mid', title: 'Half-open loop, hi = mid − 1', detail: 'The closed-interval update is used with the half-open condition lo < hi.', verdict: 'Mid itself is discarded although it is the answer. The range collapses to [0, 0) and the search returns 0.'},
        {id: 'stall', title: 'Half-open, lo = mid after a[mid] ≥ x', detail: 'The lo move is applied in both branches.', verdict: 'lo and hi no longer change; the loop does not make progress. The cap stops it after two comparisons, but a real loop would not terminate.'}
      ];
      const targetInput = el('input', {type: 'number', id: 'dsa-oo-target', class: 'dsa-sort-input dsa-sort-small', value: 3, min: 0, max: 4, step: 1});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Replay'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const panels = el('div', {class: 'dsa-search-variants'});
      const selected = Lab.readout({label: 'Selected convention', value: 'hi = mid', tone: 'candidate'});
      const readTarget = Lab.readout({label: 'True lower bound', value: '1', tone: 'success'});
      const state = {target: 3};

      function replay() {
        Lab.clear(panels);
        const a = [1, 3];
        readTarget.set(String(S.lowerBound(a, state.target).index));
        VARIANTS.forEach(function (variant) {
          const result = S.runVariant(a, state.target, variant.id, 8);
          const ok = result.status === 'ok';
          const verdictText = result.status === 'ok'
            ? 'returns ' + result.index + ' after ' + result.steps + ' comparison' + (result.steps === 1 ? '' : 's')
            : (result.status === 'wrong' ? 'returns ' + result.index + ' after ' + result.steps + ' comparison' + (result.steps === 1 ? '' : 's') : 'no progress; stopped by the 8-step cap');
          const steps = el('div', {class: 'dsa-search-variant-steps'},
            result.trace.map(function (step) {
              return el('span', {class: 'dsa-search-variant-step', text: '[' + step.lo + ',' + step.hi + ') mid ' + step.mid + ' → [' + step.afterLo + ',' + step.afterHi + ')'});
            }));
          if (result.trace.length === 0) steps.append(el('span', {class: 'dsa-search-variant-step', text: 'empty range; no comparison'}));
          const badge = el('span', {class: 'dsa-search-verdict ' + (ok ? 'is-ok' : 'is-bad'), text: (ok ? '✓ correct' : (result.status === 'wrong' ? '✗ wrong' : '✗ does not terminate')) + ' — ' + verdictText});
          const panel = el('div', {class: 'dsa-search-variant' + (ok ? '' : ' is-broken')},
            el('h5', {text: variant.title}),
            el('p', {text: variant.detail + ' ' + variant.verdict}),
            steps,
            badge
          );
          function choose() {
            selected.set(variant.title);
            for (const other of panels.children) other.classList.remove('is-selected');
            panel.classList.add('is-selected');
          }
          if (variant.id === 'correct') panel.classList.add('is-selected');
          panel.addEventListener('click', choose);
          panel.addEventListener('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); panel.click(); } });
          panel.tabIndex = 0;
          panels.append(panel);
        });
      }

      apply.addEventListener('click', function () {
        const value = Number(targetInput.value);
        if (!Number.isInteger(value) || value < 0 || value > 4) {
          error.textContent = 'The array is [1, 3]; choose an integer target in [0, 4].';
          return;
        }
        error.textContent = '';
        state.target = value;
        replay();
      });
      targetInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') apply.click(); });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-oo-target'}, el('span', {text: 'Target x for [1, 3]'}), targetInput),
          apply
        ),
        error,
        el('div', {class: 'dsa-sort-readouts'}, readTarget.root, selected.root),
        panels,
        el('p', {class: 'dsa-sort-note', text: 'Every panel starts at lo = 0, hi = 2 and applies its own update until lo = hi or the range stops changing. The cap is a display device; a non-progressing loop has no iteration bound.'}),
        Lab.legend([
          {role: 'success', label: 'answer agrees with the oracle', glyph: '✓'},
          {role: 'error', label: 'discarded candidate or no progress', glyph: '✗'}
        ])
      );
      replay();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
