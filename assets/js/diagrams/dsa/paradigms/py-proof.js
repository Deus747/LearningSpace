/*!
 * Diagram: dsa/paradigms/py-proof
 * Views: recursion-limit model, rolling rows, generator yields.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/paradigms/py-proof', {
    requires: ['ui', 'array-viz', 'dsa-paradigms', 'dsa-paradigms-more'],
    styles: ['dsa/paradigms/proofs'],
    mount: function (stage, ctx) {
      const M = Lab.dsa.paradigmsMore;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'limit';

      if (view === 'limit') {
        let limit = 8;
        const controls = el('div', {class: 'lab-controls'});
        const slider = Lab.slider({id: 'dsa-py-limit', label: 'Model recursion limit', min: 3, max: 12, step: 1, value: limit, format: function (v) { return String(v); }});
        const host = el('div');
        const readouts = el('div', {class: 'dsa-paradigms-proofs-readouts'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const legend = Lab.legend([
          {role: 'success', label: 'frame pushed below the limit', glyph: '✓'},
          {role: 'error', label: 'limit reached (RecursionError)', glyph: '✗'},
          {role: 'inactive', label: 'iterative stack would continue', glyph: '○'}
        ]);
        function render() {
          const data = M.limitFrames(limit, 12);
          host.replaceChildren();
          const chain = el('div', {class: 'ui-scroll'});
          const row = el('div', {class: 'dsa-paradigms-proofs-chips'});
          data.frames.forEach(function (f) {
            row.append(el('span', {class: 'dsa-paradigms-proofs-chip ' + (f.ok ? 'success' : 'error'), text: 'd' + f.depth}));
          });
          chain.append(row);
          host.append(chain);
          readouts.replaceChildren(
            Lab.readout({label: 'Limit', value: String(limit)}).root,
            Lab.readout({label: 'Error at depth', value: String(data.errorAt)}).root,
            Lab.readout({label: 'Frames before error', value: String(data.errorAt)}).root
          );
          status.textContent = 'The recursive call chain reaches depth 12. With the model limit ' + limit + ', a RecursionError is raised at depth ' + data.errorAt +
            '; the explicit-stack version stores the same 12 frames in a list and continues.';
        }
        slider.input.addEventListener('input', function () { limit = Number(slider.input.value); render(); });
        controls.append(slider.root);
        stage.append(controls, readouts, host, legend, status);
        render();
        return {update: render};
      }

      if (view === 'rolling') {
        const data = M.rollingRows('kitten', 'sitting');
        const host = el('div');
        const matrix = new Lab.MatrixView(host, {cellWidth: 46, cellHeight: 32, gap: 6});
        const readouts = el('div', {class: 'dsa-paradigms-proofs-readouts'});
        const stepperHost = el('div');
        let stepper = null;
        const legend = Lab.legend([
          {role: 'candidate', label: 'previous row (kept)', glyph: '◐'},
          {role: 'active', label: 'current row being filled', glyph: '●'},
          {role: 'inactive', label: 'already discarded rows', glyph: '–'}
        ]);
        function render(frame) {
          const roles = {};
          if (frame.prev) for (let c = 0; c < frame.prev.length; c += 1) roles[(frame.i - 1) + ',' + c] = 'candidate';
          for (let c = 0; c < frame.current.length; c += 1) roles[frame.i + ',' + c] = 'active';
          matrix.update({
            cells: data.table,
            roles: roles,
            rowLabels: ['ε'].concat('kitten'.split('')),
            colLabels: ['ε'].concat('sitting'.split('')),
            caption: 'Rows above i are inactive; only rows i−1 and i are needed to fill row i.'
          });
          readouts.replaceChildren(
            Lab.readout({label: 'Full table cells', value: String(data.fullCells)}).root,
            Lab.readout({label: 'Two-row cells', value: String(data.twoRowCells)}).root,
            Lab.readout({label: 'Distance', value: String(data.distance)}).root
          );
        }
        stage.append(readouts, el('div', {class: 'ui-scroll'}, host), legend, stepperHost);
        stepper = Lab.Stepper(stepperHost, {
          frames: data.rows,
          render: render,
          explain: function (frame) { return 'Fill row ' + frame.i + ' from row ' + Math.max(0, frame.i - 1) + '; no older row is read.'; }
        });
        return {update: function () { render(data.rows[data.rows.length - 1]); }, destroy: function () { stepper.destroy(); matrix.destroy(); }};
      }

      const data = M.yieldFrames([1, 2, 3]);
      const frames = data.frames;
      const host = el('div');
      const readouts = el('div', {class: 'dsa-paradigms-proofs-readouts'});
      const stepperHost = el('div');
      let stepper = null;
      const legend = Lab.legend([
        {role: 'success', label: 'subset already yielded', glyph: '✓'},
        {role: 'active', label: 'subset yielded by this next()', glyph: '●'}
      ]);
      function render(frame) {
        host.replaceChildren();
        const row = el('div', {class: 'dsa-paradigms-proofs-chips'});
        frame.produced.forEach(function (set, i) {
          row.append(el('span', {class: 'dsa-paradigms-proofs-chip ' + (i === frame.index ? 'success' : ''), text: '[' + set.join(',') + ']'}));
        });
        host.append(el('p', {class: 'dsa-paradigms-proofs-title', text: 'Yielded so far'}), row);
        readouts.replaceChildren(
          Lab.readout({label: 'Yields', value: String(frame.index + (frame.index < frame.total ? 1 : 0))}).root,
          Lab.readout({label: 'Total subsets', value: String(frame.total)}).root
        );
      }
      stage.append(readouts, host, legend, stepperHost);
      stepper = Lab.Stepper(stepperHost, {
        frames: frames,
        render: render,
        explain: function (frame) { return frame.status; }
      });
      return {update: function () { render(frames[frames.length - 1]); }, destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
