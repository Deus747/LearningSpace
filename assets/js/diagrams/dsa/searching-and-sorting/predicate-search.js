/*!
 * Diagram: dsa/searching-and-sorting/predicate-search
 * Binary search on a monotone predicate over an integer answer space: square threshold
 * and first prefix index reaching a target. Shows the evaluated midpoint and the bracket.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/searching-and-sorting/predicate-search', {
    requires: ['core', 'ui', 'dsa-sorting-search'],
    styles: ['dsa/searching-and-sorting/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const S = Lab.dsa.search;
      const {chip} = Lab.ui;

      const PREFIX = [4, 7, 2, 9, 5, 1];
      const prefixSums = PREFIX.map(function (_, i) {
        return PREFIX.slice(0, i + 1).reduce(function (sum, v) { return sum + v; }, 0);
      });
      const state = {preset: 'square', target: 50};
      let stepper = null;
      let stepperHost = null;
      let currentCfg = null;

      const preset = el('select', {class: 'dsa-sort-select', id: 'dsa-pred-preset'},
        el('option', {value: 'square', text: 'smallest n with n² ≥ target'}),
        el('option', {value: 'prefix', text: 'first prefix sum ≥ target'})
      );
      const targetInput = el('input', {type: 'number', id: 'dsa-pred-target', class: 'dsa-sort-input dsa-sort-small', value: 50, min: 1, max: 400, step: 1});
      const apply = el('button', {type: 'button', class: 'dsa-sort-button', text: 'Apply target'});
      const error = el('p', {class: 'dsa-sort-error', role: 'status', 'aria-live': 'polite'});
      const strip = el('div', {class: 'dsa-sort-row', 'aria-label': 'Answer space'});
      const evaluations = Lab.readout({label: 'Predicate evaluations', value: '0', tone: 'active'});
      const answer = chip('Answer', '—');

      function config() {
        if (state.preset === 'prefix') {
          const hi = PREFIX.length - 1;
          return {
            lo: 0, hi: hi, label: 'P', target: state.target,
            heading: 'P(i) = prefix sum through index i ≥ ' + state.target + '; prefix = [' + prefixSums.join(', ') + ']',
            predicate: function (i) { return prefixSums[i] >= state.target; },
            format: function (i) { return 'prefix[' + i + '] = ' + prefixSums[i]; },
            answerText: function (i) { return 'index ' + i; }
          };
        }
        return {
          lo: 0, hi: 20, label: 'P', target: state.target,
          heading: 'P(n) = n² ≥ ' + state.target + ' over n = 0 … 20',
          predicate: function (n) { return n * n >= state.target; },
          format: function (n) { return n + '² = ' + n * n; },
          answerText: function (n) { return 'n = ' + n; }
        };
      }

      function renderFrame(frame, cfg) {
        Lab.clear(strip);
        strip.setAttribute('aria-label', 'Answer space from 0 to ' + cfg.hi + ' with bracket [' + frame.lo + ', ' + frame.hi + ']');
        for (let i = 0; i <= cfg.hi; i += 1) {
          let role;
          let glyph;
          let truth;
          if (frame.done) {
            role = i < frame.result ? 'inactive' : 'success';
            glyph = i < frame.result ? '–' : '✓';
            truth = i < frame.result ? 'false' : 'true';
          } else if (i === frame.mid) {
            role = 'candidate';
            glyph = '◐';
            truth = frame.value ? 'true' : 'false';
          } else if (i < frame.lo || i > frame.hi) {
            role = 'inactive';
            glyph = '–';
            truth = 'not in range';
          } else {
            role = 'active';
            glyph = '?';
            truth = 'not evaluated';
          }
          const marks = [];
          if (!frame.done && i === frame.lo) marks.push('lo');
          if (!frame.done && i === frame.hi) marks.push('hi');
          if (!frame.done && i === frame.mid) marks.push('mid');
          if (frame.done && i === frame.result) marks.push('answer');
          strip.append(el('div', {class: 'dsa-sort-cell role-' + role, 'data-index': String(i)},
            el('span', {class: 'dsa-sort-marker', text: marks.join(' · ')}),
            el('span', {class: 'dsa-sort-glyph', 'aria-hidden': 'true', text: glyph}),
            el('span', {class: 'dsa-sort-value', text: String(i)}),
            el('span', {class: 'dsa-sort-index', text: truth})
          ));
        }
        evaluations.set(String(frame.evaluations));
        if (frame.done) answer.set(cfg.answerText(frame.result));
        else answer.set('—');
      }

      function build() {
        const cfg = config();
        return {cfg: cfg, frames: S.traceFirstTrue(cfg.lo, cfg.hi, cfg.predicate, {label: cfg.label, format: cfg.format})};
      }

      function recompute() {
        const built = build();
        currentCfg = built.cfg;
        if (!stepperHost) stepperHost = el('div', {class: 'dsa-sort-stepper'});
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: built.frames,
            autoplayMs: 850,
            render: function (frame) { renderFrame(frame, currentCfg); },
            explain: function (frame) { return frame.message; }
          });
        } else {
          stepper.setFrames(built.frames);
          renderFrame(built.frames[0], currentCfg);
        }
        const heading = stage.querySelector('.dsa-pred-heading');
        if (heading) heading.textContent = built.cfg.heading;
      }

      function applyTarget() {
        const value = Number(targetInput.value);
        if (!Number.isInteger(value) || value < 1) {
          error.textContent = 'Target must be a positive integer.';
          return;
        }
        if (state.preset === 'square' && value > 400) {
          error.textContent = 'For the square preset the target must be at most 400 (20²).';
          return;
        }
        if (state.preset === 'prefix' && value > prefixSums[prefixSums.length - 1]) {
          error.textContent = 'The target cannot exceed the total prefix sum ' + prefixSums[prefixSums.length - 1] + '.';
          return;
        }
        error.textContent = '';
        state.target = value;
        recompute();
      }

      preset.addEventListener('change', function () {
        state.preset = preset.value;
        targetInput.max = state.preset === 'prefix' ? String(prefixSums[prefixSums.length - 1]) : '400';
        if (state.preset === 'prefix' && state.target > prefixSums[prefixSums.length - 1]) state.target = 15;
        targetInput.value = String(state.target);
        error.textContent = '';
        recompute();
      });
      apply.addEventListener('click', applyTarget);
      targetInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') applyTarget(); });

      stage.append(
        el('div', {class: 'dsa-sort-form'},
          el('label', {class: 'dsa-sort-field', for: 'dsa-pred-preset'}, el('span', {text: 'Predicate'}), preset),
          el('label', {class: 'dsa-sort-field', for: 'dsa-pred-target'}, el('span', {text: 'Target'}), targetInput),
          apply
        ),
        error,
        el('p', {class: 'dsa-pred-heading dsa-sort-note', text: ''}),
        el('div', {class: 'dsa-sort-stage'},
          el('div', {class: 'dsa-sort-rowwrap'}, strip),
          el('div', {class: 'dsa-sort-readouts'}, evaluations.root, answer.root)
        ),
        stepperHost = el('div', {class: 'dsa-sort-stepper'}),
        Lab.legend([
          {role: 'candidate', label: 'midpoint whose predicate was just evaluated', glyph: '◐'},
          {role: 'active', label: 'inside the current bracket, not evaluated', glyph: '●'},
          {role: 'success', label: 'predicate true (all of these, once done)', glyph: '✓'},
          {role: 'inactive', label: 'predicate false or outside the bracket', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
