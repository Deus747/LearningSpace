/*!
 * Diagram: dsa/analysis/amortized-array
 * Steps through m appends of a doubling array or m increments of a binary
 * counter, plotting the actual cost per operation against the amortised charge.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/amortized-array', {
    requires: ['plots', 'ui', 'dsa-analysis'],
    styles: ['dsa/analysis/analysis-panels'],
    mount: function (host) {
      const A = Lab.dsa.analysis;
      const el = Lab.el;
      const state = {model: 'array', steps: 8};
      let trace = null;
      let plot = null;

      const modelSelect = el('select', {
        id: 'dsa-amort-model', 'aria-label': 'Structure',
        on: {change: function () { state.model = modelSelect.value; rebuild(); }}
      },
        el('option', {value: 'array', text: 'doubling dynamic array'}),
        el('option', {value: 'counter', text: 'binary counter'})
      );
      const stepsSlider = Lab.slider({
        id: 'dsa-amort-steps', label: 'Number of operations m', min: 4, max: 32, step: 1, value: state.steps,
        onInput: function (value) { state.steps = value; rebuild(); }
      });
      const presets = el('div', {class: 'ui-controls'},
        [8, 16, 32].map(function (value) {
          return el('button', {
            type: 'button', text: 'm = ' + value,
            on: {click: function () { state.steps = value; stepsSlider.setValue(value, {silent: true}); rebuild(); }}
          });
        }));
      const plotHost = el('div');
      const bitsHost = el('div', {class: 'ui-chips'});
      const stepHost = el('div');
      const costRead = Lab.readout({label: 'Actual cost this step', value: '—', tone: 'active'});
      const amortRead = Lab.readout({label: 'Amortised cost', value: '—', tone: 'success'});
      const potentialRead = Lab.readout({label: 'Potential Φ', value: '—', tone: 'extra'});
      const totalRead = Lab.readout({label: 'Cumulative / bound', value: '—', tone: 'candidate'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-amort-model', text: 'Structure'}), modelSelect),
          stepsSlider.root),
        presets,
        el('div', {class: 'dsa-analysis-readouts'}, costRead.root, amortRead.root, potentialRead.root, totalRead.root),
        plotHost,
        bitsHost,
        stepHost,
        status,
        Lab.legend([
          {role: 'active', label: 'operation being executed', glyph: '▶'},
          {role: 'candidate', label: 'other operations', glyph: '·'},
          {role: 'success', label: 'amortised charge', glyph: 'Σ'},
          {role: 'extra', label: 'potential or saved credit', glyph: 'Φ'}
        ])
      );

      function rebuild() {
        trace = state.model === 'array' ? A.dynamicArrayFrames(state.steps) : A.binaryCounterFrames(state.steps);
        if (!plot) plot = new Lab.BarChart(plotHost, {height: 210});
        const frames = trace.frames.slice(1);
        plot.update({
          categories: frames.map(function (frame) { return '#' + frame.step; }),
          values: frames.map(function (frame) { return state.model === 'array' ? frame.cost : frame.flipped; }),
          tones: frames.map(function (frame, index) { return index === frames.length - 1 ? 'active' : 'candidate'; }),
          valueDigits: 0,
          legend: [],
          caption: state.model === 'array'
            ? 'Bars are actual append costs: one write plus a copy of the old contents when the capacity doubles.'
            : 'Bars are the number of bits flipped by each increment.'
        });
        stepper.setFrames(frames);
        stepper.goTo(frames.length - 1);
      }

      function render(frame, index, total) {
        if (!plot) return;
        const frames = trace.frames.slice(1);
        plot.update({
          categories: frames.map(function (entry) { return '#' + entry.step; }),
          values: frames.map(function (entry) { return state.model === 'array' ? entry.cost : entry.flipped; }),
          tones: frames.map(function (entry, i) { return i === index ? 'active' : 'candidate'; }),
          valueDigits: 0,
          legend: [],
          caption: state.model === 'array'
            ? 'Step #' + frame.step + ': size ' + frame.size + ', capacity ' + frame.capacity + ', copied ' + frame.copies + '.'
            : 'Step #' + frame.step + ': ' + frame.flipped + ' bit(s) flip; counter value ' + frame.step + '.'
        });
        costRead.set(String(state.model === 'array' ? frame.cost : frame.flipped), 'active');
        amortRead.set(String(frame.amortized), 'success');
        potentialRead.set(state.model === 'array' ? frame.potential + ' (credit ' + frame.credit + ')' : String(frame.potential), 'extra');
        totalRead.set((state.model === 'array' ? frame.total : frame.cumulative) + ' / ' + trace.bound, 'candidate');
        if (state.model === 'counter') {
          bitsHost.replaceChildren.apply(bitsHost, frame.bits.map(function (bit, i) {
            return el('span', {class: 'ui-chip role-' + (bit ? 'active' : 'inactive')}, 'b' + i + ' = ' + bit);
          }).reverse());
        } else {
          bitsHost.replaceChildren.apply(bitsHost, [
            el('span', {class: 'ui-chip role-active'}, 'size = ' + frame.size),
            el('span', {class: 'ui-chip role-candidate'}, 'capacity = ' + frame.capacity),
            el('span', {class: 'ui-chip role-extra'}, 'potential = 2·size − capacity = ' + frame.potential)
          ]);
        }
        status.textContent = frame.message;
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 900,
        labels: {prev: 'Previous operation', next: 'Next operation', reset: 'Back to start'},
        render: render,
        explain: function (frame) { return frame.message; }
      });

      modelSelect.value = state.model;
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
