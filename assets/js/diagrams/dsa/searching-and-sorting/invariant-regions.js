/*!
 * Diagram: dsa/searching-and-sorting/invariant-regions
 * The two invariant regions of a half-open lower-bound search, with the unexamined
 * interval and the length after each comparison. A step slider replays the trace.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/invariant-regions', {
    requires: ['core', 'ui', 'dsa-sorting-search'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const svg = Lab.svg;
      const S = Lab.dsa.search;
      const ARRAY = [1, 3, 3, 5, 8, 8, 8, 10, 12, 15];
      const TARGETS = {8: {label: '8 (present, first at index 4)'}, 9: {label: '9 (absent, insertion point 7)'}, 1: {label: '1 (first element)'}};
      const state = {target: 8};
      let frames = [];
      let index = 0;

      const targetSelect = el('select', {class: 'dsa-sort-select', id: 'dsa-regions-target'},
        Object.keys(TARGETS).map(function (key) {
          return el('option', {value: key, text: 'x = ' + TARGETS[key].label});
        }));
      targetSelect.value = '8';
      const strip = el('div', {class: 'dsa-search-strip', role: 'img', 'aria-label': 'Array with invariant regions for the current comparison step'});
      const bands = el('div', {class: 'dsa-search-bands', 'aria-hidden': 'true'});
      const prev = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Previous comparison'});
      const next = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Next comparison'});
      const range = el('input', {type: 'range', id: 'dsa-regions-step', class: 'dsa-search-range', min: '0', max: '4', step: '1', value: '0', 'aria-label': 'Comparison step'});
      const status = el('p', {class: 'dsa-sort-note', role: 'status', 'aria-live': 'polite'});
      const readRemaining = Lab.readout({label: 'Remaining [lo, hi)', value: '10', tone: 'active'});
      const readComparisons = Lab.readout({label: 'Comparisons', value: '0', tone: 'candidate'});
      const readAnswer = Lab.readout({label: 'Answer when lo = hi', value: '—', tone: 'success'});
      const bars = svg('svg', {class: 'dsa-search-bars', viewBox: '0 0 620 132', role: 'img', 'aria-label': 'Remaining interval length after each comparison'});

      function drawBars() {
        Lab.clear(bars);
        const comparisons = Math.max(0, frames.length - 2);
        const widths = [frames[0].hi - frames[0].lo];
        for (let k = 1; k <= comparisons; k += 1) {
          const next = frames[k + 1];
          widths.push(next ? next.hi - next.lo : 0);
        }
        const max = Math.max.apply(null, widths.concat([1]));
        const slot = 620 / Math.max(1, widths.length);
        const baseY = 104;
        const barW = Math.min(58, slot * 0.52);
        widths.forEach(function (length, i) {
          const h = max === 0 ? 0 : (length / max) * 72;
          const x = slot * i + slot / 2;
          const isCurrent = i === (index === 0 ? 0 : Math.min(comparisons, index));
          const bar = svg('rect', {
            x: x - barW / 2, y: baseY - h, width: barW, height: Math.max(1, h),
            rx: 3, class: 'dsa-search-bar' + (isCurrent ? ' is-current' : '')
          });
          const label = svg('text', {x: x, y: baseY - h - 5, class: 'dsa-search-bar-value', 'text-anchor': 'middle'}, String(length));
          const tick = svg('text', {x: x, y: baseY + 16, class: 'dsa-search-bar-label', 'text-anchor': 'middle'},
            i === 0 ? 'start' : 'after ' + i);
          bars.append(bar, label, tick);
        });
      }

      function render() {
        const f = frames[index];
        const next = frames[index + 1];
        const dLo = index > 0 && !f.done && next ? next.lo : f.lo;
        const dHi = index > 0 && !f.done && next ? next.hi : f.hi;
        Lab.clear(strip);
        Lab.clear(bands);
        const n = f.array.length;
        f.array.forEach(function (value, i) {
          let role = 'inactive';
          let glyph = '–';
          if (i >= dLo && i < dHi) { role = 'candidate'; glyph = '?'; }
          if (i === f.mid) { role = 'active'; glyph = '◐'; }
          if (f.done && i === f.result) { role = 'success'; glyph = '✓'; }
          const marks = [];
          if (i === dLo) marks.push('lo');
          if (i === dHi) marks.push('hi');
          if (i === f.mid) marks.push('mid');
          strip.append(el('div', {class: 'dsa-search-cell role-' + role, 'data-index': String(i)},
            el('span', {class: 'dsa-search-marker', text: marks.join(' ')}),
            el('span', {class: 'dsa-search-glyph', 'aria-hidden': 'true', text: glyph}),
            el('span', {class: 'dsa-search-value', text: String(value)}),
            el('span', {class: 'dsa-search-index', text: String(i)})
          ));
        });
        const left = dLo;
        const middle = Math.max(0, dHi - dLo);
        const right = Math.max(0, n - dHi);
        const total = Math.max(1, n);
        [{count: left, role: 'inactive', label: 'all a[j] < x'}, {count: middle, role: 'candidate', label: 'unexamined'}, {count: right, role: 'inactive', label: 'all a[j] ≥ x'}].forEach(function (band) {
          if (band.count === 0) return;
          bands.append(el('div', {class: 'dsa-search-band role-' + band.role, style: {width: (100 * band.count / total).toFixed(2) + '%'}}, String(band.count)));
        });
        readRemaining.set(String(middle));
        readComparisons.set(String(f.comparisons));
        readAnswer.set(f.done ? String(f.result) : '—');
        if (f.done) {
          status.textContent = 'lo = hi = ' + f.result + ': the yellow mid cells are gone, and every index is in one of the two excluded bands. Answer ' + f.result + ' after ' + f.comparisons + ' comparisons.';
        } else if (f.mid === null) {
          status.textContent = 'Start: [lo, hi) = [' + f.lo + ', ' + f.hi + '), so no index is excluded yet. One comparison is about to split the ' + middle + ' unexamined cells.';
        } else {
          status.textContent = 'Compare a[' + f.mid + '] = ' + f.value + ' with x = ' + state.target + '. The cell at mid is the comparison; after the update the unexamined range is [' + dLo + ', ' + dHi + ').';
        }
        range.value = String(index);
        prev.disabled = index === 0;
        next.disabled = index === frames.length - 1;
        drawBars();
      }

      function recompute() {
        frames = S.traceLowerBound(ARRAY, state.target);
        index = 0;
        range.max = String(frames.length - 1);
        render();
      }

      range.addEventListener('input', function () {
        index = Math.max(0, Math.min(frames.length - 1, Number(range.value)));
        render();
      });
      prev.addEventListener('click', function () { index = Math.max(0, index - 1); render(); });
      next.addEventListener('click', function () { index = Math.min(frames.length - 1, index + 1); render(); });
      targetSelect.addEventListener('change', function () {
        state.target = Number(targetSelect.value);
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-regions-target'}, el('span', {text: 'Query'}), targetSelect)
        ),
        el('div', {class: 'dsa-search-figure'},
          el('div', {class: 'dsa-search-bandrow'}, bands),
          el('div', {class: 'ui-scroll'}, strip),
          el('p', {class: 'dsa-search-key', text: 'Left band: every index below lo is < x. Middle band: [lo, hi), the only place the answer can be. Right band: every index at or above hi is ≥ x.'}),
          el('div', {class: 'dsa-sort-readouts'}, readRemaining.root, readComparisons.root, readAnswer.root)
        ),
        el('div', {class: 'dsa-search-bars-wrap'}, bars),
        el('div', {class: 'dsa-sort-form dsa-search-controls'},
          prev, next,
          el('label', {class: 'dsa-sort-field dsa-search-range-field', for: 'dsa-regions-step'}, el('span', {text: 'Comparison step'}), range)
        ),
        status,
        Lab.legend([
          {role: 'inactive', label: 'excluded from the search (dashed)', glyph: '–'},
          {role: 'candidate', label: 'inside [lo, hi), not yet compared', glyph: '?'},
          {role: 'active', label: 'midpoint of this comparison', glyph: '◐'},
          {role: 'success', label: 'final answer at lo = hi', glyph: '✓'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
