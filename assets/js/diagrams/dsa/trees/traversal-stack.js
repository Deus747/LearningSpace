/*!
 * Diagram: dsa/trees/traversal-stack
 * Recursive versus explicit-stack pre-order on a right chain. The recursive view shows
 * the call stack growing with the chain; the iterative view shows a constant-size stack.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/traversal-stack', {
    requires: ['core', 'ui', 'dsa-trees-python'],
    styles: ['dsa/trees/shared'],
    mount: function (stage, ctx) {
      const el = Lab.el;
      const P = Lab.dsa.pytrees;
      const GLYPH = {active: '●', candidate: '◐', success: '✓', error: '✗', inactive: '–', extra: '◆', default: '○'};

      const state = {mode: 'recursive', n: 12, limit: 6};
      let stepper = null;
      const mode = el('select', {class: 'dsa-tree-select', id: 'dsa-stack-mode'},
        el('option', {value: 'recursive', text: 'Recursive pre-order'}),
        el('option', {value: 'iterative', text: 'Explicit-stack pre-order'})
      );
      const nInput = el('input', {type: 'number', id: 'dsa-stack-n', class: 'dsa-tree-input', value: state.n, min: 3, max: 12, step: 1});
      const limitInput = el('input', {type: 'number', id: 'dsa-stack-limit', class: 'dsa-tree-input', value: state.limit, min: 2, max: 12, step: 1});
      const run = el('button', {type: 'button', class: 'dsa-tree-button', text: 'Run traversal'});
      const error = el('p', {class: 'dsa-tree-error', role: 'status', 'aria-live': 'polite'});
      const nodesRow = el('div', {class: 'dsa-tree-array'});
      const stackRow = el('div', {class: 'dsa-tree-bits'});
      const depthRead = Lab.readout({label: 'Call / stack depth', value: '0', tone: 'active'});
      const maxRead = Lab.readout({label: 'Maximum depth', value: '0', tone: 'candidate'});
      const stepperHost = el('div', {class: 'dsa-tree-stepper'});

      function render(frame) {
        Lab.clear(nodesRow);
        const visited = new Set(frame.visited);
        frame.nodes.forEach(function (node, index) {
          let role = 'inactive';
          if (visited.has(index)) role = 'success';
          if (node.id === frame.current) role = frame.error ? 'error' : 'candidate';
          nodesRow.append(el('div', {class: 'dsa-tree-cell role-' + role},
            el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
            el('span', {class: 'dsa-tree-cell-value', text: node.label}),
            el('span', {class: 'dsa-tree-cell-index', text: 'node ' + index})
          ));
        });
        Lab.clear(stackRow);
        if (frame.stack.length === 0) {
          stackRow.append(el('p', {class: 'dsa-tree-note', text: 'stack empty'}));
        } else {
          frame.stack.forEach(function (id, index) {
            const role = frame.error && index === frame.stack.length - 1 ? 'error' : 'extra';
            stackRow.append(el('div', {class: 'dsa-tree-bit role-' + role},
              el('span', {class: 'dsa-tree-cell-glyph', 'aria-hidden': 'true', text: GLYPH[role]}),
              el('span', {class: 'dsa-tree-bit-value', text: id}),
              el('span', {class: 'dsa-tree-bit-label', text: index === 0 ? 'bottom' : (index === frame.stack.length - 1 ? 'top' : 'frame')})
            ));
          });
        }
        depthRead.set(String(frame.depth));
        maxRead.set(String(frame.maxDepth));
        if (frame.error) error.textContent = 'RecursionError: call depth ' + frame.depth + ' exceeds the limit ' + state.limit + '.';
        else error.textContent = '';
      }

      function recompute() {
        const frames = state.mode === 'recursive' ? P.traceRecursive(state.n, state.limit) : P.traceIterative(state.n);
        if (!stepper) {
          stepper = Lab.Stepper(stepperHost, {
            frames: frames,
            autoplayMs: 700,
            render: render,
            explain: function (frame) { return frame.message; }
          });
        } else stepper.setFrames(frames);
      }

      function runTraversal() {
        const n = Number(nInput.value);
        const limit = Number(limitInput.value);
        if (!Number.isInteger(n) || n < 3 || n > 12) { error.textContent = 'n must be an integer in [3, 12].'; return; }
        if (!Number.isInteger(limit) || limit < 2 || limit > 12) { error.textContent = 'The limit must be an integer in [2, 12].'; return; }
        error.textContent = '';
        state.n = n;
        state.limit = limit;
        recompute();
      }

      mode.addEventListener('change', function () {
        state.mode = mode.value;
        limitInput.disabled = state.mode !== 'recursive';
        recompute();
      });
      run.addEventListener('click', runTraversal);
      nInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runTraversal(); });
      limitInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') runTraversal(); });

      mode.value = state.mode;
      limitInput.disabled = state.mode !== 'recursive';

      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'dsa-stack-mode'}, el('span', {text: 'Traversal'}), mode),
          el('label', {class: 'dsa-tree-field', for: 'dsa-stack-n'}, el('span', {text: 'Chain length n'}), nInput),
          el('label', {class: 'dsa-tree-field', for: 'dsa-stack-limit'}, el('span', {text: 'Recursion limit'}), limitInput),
          run
        ),
        error,
        el('div', {class: 'dsa-count-label'}, el('span', {text: 'right chain'}), el('span', {text: 'visited nodes'})),
        nodesRow,
        el('div', {class: 'dsa-count-label'}, el('span', {text: 'call / explicit stack'}), el('span', {text: 'bottom → top'})),
        stackRow,
        el('div', {class: 'dsa-tree-readouts'}, depthRead.root, maxRead.root),
        stepperHost,
        Lab.legend([
          {role: 'candidate', label: 'node handled now', glyph: '◐'},
          {role: 'success', label: 'already visited', glyph: '✓'},
          {role: 'extra', label: 'stack / call frame', glyph: '◆'},
          {role: 'error', label: 'depth limit exceeded', glyph: '✗'},
          {role: 'inactive', label: 'not yet visited', glyph: '–'}
        ])
      );
      recompute();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
