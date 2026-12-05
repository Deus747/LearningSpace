/*!
 * Diagram: dsa/analysis/recursion-tree
 * Splits T(n) = aT(n/b) + f(n) into levels, plots the cost of each level and
 * classifies the recurrence against the master theorem.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/recursion-tree', {
    requires: ['plots', 'ui', 'dsa-analysis'],
    styles: ['dsa/analysis/analysis-panels'],
    mount: function (host) {
      const A = Lab.dsa.analysis;
      const el = Lab.el;
      const presets = [
        {id: 'merge', label: 'merge sort: 2T(n/2) + n', a: 2, b: 2, q: 1, logPower: 0},
        {id: 'binary', label: 'binary search: T(n/2) + 1', a: 1, b: 2, q: 0, logPower: 0},
        {id: 'karatsuba', label: 'Karatsuba: 3T(n/2) + n', a: 3, b: 2, q: 1, logPower: 0},
        {id: 'strassen', label: 'Strassen: 7T(n/2) + n²', a: 7, b: 2, q: 2, logPower: 0},
        {id: 'root', label: 'root dominates: 2T(n/2) + n^1.5', a: 2, b: 2, q: 1.5, logPower: 0},
        {id: 'four', label: 'leaves dominate: 4T(n/2) + n', a: 4, b: 2, q: 1, logPower: 0},
        {id: 'logcase', label: 'balanced with log: 2T(n/2) + n log n', a: 2, b: 2, q: 1, logPower: 1}
      ];
      const state = {preset: 'merge', level: 3};
      let spec = presets[0];
      let trace = null;
      let plot = null;

      const presetSelect = el('select', {
        id: 'dsa-tree-preset', 'aria-label': 'Recurrence preset',
        on: {change: function () {
          state.preset = presetSelect.value;
          spec = presets.filter(function (entry) { return entry.id === state.preset; })[0];
          rebuild();
        }}
      }, presets.map(function (entry) { return el('option', {value: entry.id, text: entry.label}); }));
      const levelSlider = Lab.slider({
        id: 'dsa-tree-level', label: 'Tree depth L (n = bᴸ)', min: 1, max: 5, step: 1, value: state.level,
        onInput: function (value) { state.level = value; rebuild(); }
      });
      const plotHost = el('div');
      const tableHost = el('div', {class: 'ui-scroll'});
      const stepHost = el('div');
      const caseRead = Lab.readout({label: 'Master case', value: '—', tone: 'active'});
      const totalRead = Lab.readout({label: 'Total tree cost', value: '—', tone: 'success'});
      const pRead = Lab.readout({label: 'p = log_b a', value: '—', tone: 'candidate'});
      const levelRead = Lab.readout({label: 'Level cost', value: '—', tone: 'extra'});

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-tree-preset', text: 'Recurrence'}), presetSelect),
          levelSlider.root),
        el('div', {class: 'dsa-analysis-readouts'}, caseRead.root, pRead.root, totalRead.root, levelRead.root),
        plotHost,
        tableHost,
        stepHost,
        Lab.legend([
          {role: 'active', label: 'level currently expanded', glyph: '▶'},
          {role: 'candidate', label: 'other levels', glyph: '·'},
          {role: 'success', label: 'total over all levels', glyph: 'Σ'}
        ])
      );

      function rebuild() {
        const n = Math.pow(spec.b, state.level);
        trace = A.masterLevels(spec.a, spec.b, spec.q, spec.logPower, n);
        if (!plot) plot = new Lab.BarChart(plotHost, {height: 190});
        plot.update({
          categories: trace.levels.map(function (level) { return 'L' + level.level + ' (n=' + level.size + ')'; }),
          values: trace.levels.map(function (level) { return level.cost; }),
          tones: trace.levels.map(function (level) { return level.level === state.level - 1 ? 'active' : 'candidate'; }),
          valueDigits: 2,
          legend: [],
          caption: 'Each bar is the total cost at one depth: nodes × cost per node.'
        });
        const rows = trace.levels.map(function (level) {
          return el('tr', null,
            el('td', {text: String(level.level)}),
            el('td', {text: String(level.nodes)}),
            el('td', {text: String(level.size)}),
            el('td', {text: Lab.fmt(level.perNode, 3)}),
            el('td', {text: Lab.fmt(level.cost, 3)}),
            el('td', {text: Lab.fmt(level.cumulative, 3)}));
        });
        tableHost.replaceChildren(
          el('table', {class: 'dsa-analysis-table'},
            el('thead', null, el('tr', null,
              el('th', {text: 'level'}), el('th', {text: 'nodes aⁱ'}), el('th', {text: 'size n/bⁱ'}),
              el('th', {text: 'cost per node'}), el('th', {text: 'level cost'}), el('th', {text: 'cumulative'}))),
            el('tbody', null, rows))
        );
        caseRead.set('Case ' + trace.classify.case, trace.classify.case === 2 ? 'success' : 'active');
        pRead.set(Lab.fmt(trace.classify.p, 4), 'candidate');
        totalRead.set(Lab.fmt(trace.total, 2), 'success');
        const frames = trace.levels.map(function (level) {
          return {level: level.level, nodes: level.nodes, size: level.size, perNode: level.perNode, cost: level.cost, cumulative: level.cumulative};
        });
        stepper.setFrames(frames);
        stepper.goTo(Math.min(state.level - 1, frames.length - 1));
      }

      function render(frame) {
        levelRead.set(Lab.fmt(frame.cost, 2), 'extra');
        if (!plot) return;
        plot.update({
          categories: trace.levels.map(function (level) { return 'L' + level.level + ' (n=' + level.size + ')'; }),
          values: trace.levels.map(function (level) { return level.cost; }),
          tones: trace.levels.map(function (level) { return level.level === frame.level ? 'active' : 'candidate'; }),
          valueDigits: 2,
          legend: [],
          caption: 'Level ' + frame.level + ': ' + frame.nodes + ' node(s) × ' + Lab.fmt(frame.perNode, 3) + ' = ' + Lab.fmt(frame.cost, 2) + '; cumulative ' + Lab.fmt(frame.cumulative, 2) + '.'
        });
      }

      const stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 900,
        labels: {prev: 'Previous level', next: 'Next level', reset: 'Back to root'},
        render: render,
        explain: function (frame) {
          return 'Level ' + frame.level + ': ' + frame.nodes + ' subproblem(s) of size ' + frame.size +
            ', cost per subproblem ' + Lab.fmt(frame.perNode, 3) + ', level total ' + Lab.fmt(frame.cost, 2) +
            '. Cumulative so far ' + Lab.fmt(frame.cumulative, 2) + '; whole tree ' + Lab.fmt(trace.total, 2) +
            '; ' + trace.classify.label + ', ' + trace.classify.solution + '.';
        }
      });

      presetSelect.value = state.preset;
      rebuild();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
