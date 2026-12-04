/*!
 * Diagram: dsa/searching-and-sorting/sort-race
 * Two comparison sorts run on the same seeded input in lockstep; comparison and write
 * counters are shown side by side, and the final frame reports the lower count.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/sort-race', {
    requires: ['core', 'ui', 'rng', 'dsa-sorting-sorts'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.sorts;
      const {chip} = Lab.ui;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};
      const PRESETS = {
        mixed: [5, 2, 9, 1, 5, 6, 3, 8],
        sorted: [1, 2, 3, 4, 5, 6, 7, 8],
        reversed: [8, 7, 6, 5, 4, 3, 2, 1],
        duplicates: [4, 4, 1, 4, 2, 2, 3, 1]
      };
      const state = {values: PRESETS.mixed.slice(), left: 'insertion', right: 'merge'};
      let seedIndex = 0;
      let stepper = null;

      function algorithmSelect(id, value) {
        const select = el('select', {class: 'dsa-sort-select', id: id},
          S.KINDS.map(function (kind) { return el('option', {value: kind.id, text: kind.label}); }));
        select.value = value;
        return select;
      }

      const leftSelect = algorithmSelect('dsa-race-left', state.left);
      const rightSelect = algorithmSelect('dsa-race-right', state.right);
      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-race-preset'},
        el('option', {value: 'mixed', text: 'Mixed values'}),
        el('option', {value: 'sorted', text: 'Already sorted'}),
        el('option', {value: 'reversed', text: 'Reversed'}),
        el('option', {value: 'duplicates', text: 'Many duplicates'})
      );
      const arrayInput = el('input', {type: 'text', id: 'dsa-race-array', class: 'dsa-sort-input', value: state.values.join(', '), spellcheck: 'false'});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply array'});
      const random = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Seeded random'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const leftBody = el('div', {class: 'dsa-sort-rowwrap'});
      const rightBody = el('div', {class: 'dsa-sort-rowwrap'});
      const leftRead = Lab.readout({label: 'Comparisons / writes', value: '0 / 0', tone: 'active'});
      const rightRead = Lab.readout({label: 'Comparisons / writes', value: '0 / 0', tone: 'candidate'});
      const verdict = chip('Fewer comparisons', '—');
      const leftTitle = el('h4', {text: 'Left: ' + labelOf(state.left)});
      const rightTitle = el('h4', {text: 'Right: ' + labelOf(state.right)});
      const stepperHost = el('div', {class: 'dsa-sort-stepper'});

      function renderSide(host, frame, title) {
        Lab.clear(host);
        const row = el('div', {class: 'dsa-sort-row', 'aria-label': title + ' array of ' + frame.array.length + ' cells'});
        frame.array.forEach(function (value, index) {
          const role = frame.roles[index] || 'default';
          row.append(el('div', {class: 'dsa-sort-cell role-' + role, 'data-index': String(index)},
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-sort-value', text: String(value)}),
            el('span', {class: 'dsa-sort-index', text: String(index)})
          ));
        });
        if (frame.array.length === 0) row.append(el('p', {class: 'dsa-sort-empty', text: 'empty array'}));
        host.append(row);
      }

      function combine(leftFrames, rightFrames) {
        const total = Math.max(leftFrames.length, rightFrames.length);
        const out = [];
        for (let i = 0; i < total; i += 1) {
          const left = leftFrames[Math.min(i, leftFrames.length - 1)];
          const right = rightFrames[Math.min(i, rightFrames.length - 1)];
          const leftDone = i >= leftFrames.length - 1;
          const rightDone = i >= rightFrames.length - 1;
          let message;
          if (leftDone && rightDone) {
            const lc = left.comparisons;
            const rc = right.comparisons;
            message = 'Both finished. ' + labelOf(state.left) + ': ' + lc + ' comparisons, ' + left.moves + ' writes. ' +
              labelOf(state.right) + ': ' + rc + ' comparisons, ' + right.moves + ' writes. ' +
              (lc === rc ? 'Equal comparison counts.' : (lc < rc ? labelOf(state.left) : labelOf(state.right)) + ' uses fewer comparisons.');
          } else if (leftDone) {
            message = labelOf(state.left) + ' has finished; ' + labelOf(state.right) + ' is still running.';
          } else if (rightDone) {
            message = labelOf(state.right) + ' has finished; ' + labelOf(state.left) + ' is still running.';
          } else {
            message = 'Left: ' + left.message + ' Right: ' + right.message;
          }
          out.push({left: left, right: right, leftDone: leftDone, rightDone: rightDone, message: message});
        }
        return out;
      }

      function labelOf(id) {
        const found = S.KINDS.filter(function (kind) { return kind.id === id; })[0];
        return found ? found.label : id;
      }

      function render(frame) {
        renderSide(leftBody, frame.left, labelOf(state.left));
        renderSide(rightBody, frame.right, labelOf(state.right));
        leftRead.set(frame.left.comparisons + ' / ' + frame.left.moves, 'active');
        rightRead.set(frame.right.comparisons + ' / ' + frame.right.moves, 'candidate');
        if (frame.leftDone && frame.rightDone) {
          const lc = frame.left.comparisons;
          const rc = frame.right.comparisons;
          verdict.set(lc === rc ? 'tie' : (lc < rc ? labelOf(state.left) : labelOf(state.right)));
        } else {
          verdict.set('—');
        }
      }

      function recompute() {
        leftTitle.textContent = 'Left: ' + labelOf(state.left);
        rightTitle.textContent = 'Right: ' + labelOf(state.right);
        const leftFrames = S.trace(state.left, state.values);
        const rightFrames = S.trace(state.right, state.values);
        const frames = combine(leftFrames, rightFrames);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 800,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(frames);
          render(frames[0]);
        }
      }

      function applyInput() {
        const parsed = S.parseValues(arrayInput.value, {maxLength: 12, min: -99, max: 999});
        if (parsed.error) { error.textContent = parsed.error; return; }
        error.textContent = '';
        state.values = parsed.values;
        preset.value = '';
        recompute();
      }

      preset.addEventListener('change', function () {
        const values = PRESETS[preset.value];
        if (!values) return;
        state.values = values.slice();
        arrayInput.value = state.values.join(', ');
        error.textContent = '';
        recompute();
      });
      leftSelect.addEventListener('change', function () { state.left = leftSelect.value; recompute(); });
      rightSelect.addEventListener('change', function () { state.right = rightSelect.value; recompute(); });
      apply.addEventListener('click', applyInput);
      arrayInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyInput(); });
      random.addEventListener('click', function () {
        const seeds = [11, 23, 37, 41, 59, 67];
        const rng = Lab.rng(seeds[seedIndex % seeds.length]);
        seedIndex += 1;
        const n = rng.int(6, 12);
        state.values = Array.from({length: n}, function () { return rng.int(-20, 41); });
        arrayInput.value = state.values.join(', ');
        preset.value = '';
        error.textContent = '';
        recompute();
      });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-race-left'}, el('span', {text: 'Left algorithm'}), leftSelect),
          el('label', {class: 'dsa-sort-field', for: 'dsa-race-right'}, el('span', {text: 'Right algorithm'}), rightSelect),
          el('label', {class: 'dsa-sort-field', for: 'dsa-race-preset'}, el('span', {text: 'Preset'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-race-array'}, el('span', {text: 'Input (≤ 12 integers)'}), arrayInput),
          apply,
          random
        ),
        error,
        el('div', {class: 'dsa-sort-columns'},
          el('div', {class: 'dsa-sort-side'}, leftTitle, leftBody, leftRead.root),
          el('div', {class: 'dsa-sort-side'}, rightTitle, rightBody, rightRead.root)
        ),
        el('div', {class: 'dsa-sort-readouts'}, verdict.root),
        stepperHost,
        Lab.legend([
          {role: 'active', label: 'part of the current subproblem', glyph: '●'},
          {role: 'candidate', label: 'element compared or written', glyph: '◐'},
          {role: 'success', label: 'final position', glyph: '✓'},
          {role: 'extra', label: 'pivot', glyph: '◆'},
          {role: 'inactive', label: 'outside the current subproblem', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
