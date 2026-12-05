/*!
 * Diagram: dsa/python-foundations/collection-costs
 * Counts element moves for list and deque workloads by simulation, plots the
 * counts on linear or log-log axes, and reports the fitted exponent.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/python-foundations/collection-costs', {
    requires: ['plots', 'ui', 'dsa-foundations'],
    mount: function (host) {
      const F = Lab.dsa.foundations;
      const el = Lab.el;
      const state = {kind: 'list', workload: 'queue', n: 256, log: false};

      const kindSelect = el('select', {
        id: 'dsa-cost-kind', 'aria-label': 'Container',
        on: {change: function () { state.kind = kindSelect.value; update(); }}
      },
        el('option', {value: 'list', text: 'list (dynamic array)'}),
        el('option', {value: 'deque', text: 'collections.deque (ring buffer)'})
      );
      const workSelect = el('select', {
        id: 'dsa-cost-workload', 'aria-label': 'Workload',
        on: {change: function () { state.workload = workSelect.value; update(); }}
      },
        el('option', {value: 'append', text: 'n appends at the end'}),
        el('option', {value: 'queue', text: 'n appends then n popleft'}),
        el('option', {value: 'insert-front', text: 'n inserts at the front'})
      );
      workSelect.value = state.workload;
      const nSlider = Lab.slider({
        id: 'dsa-cost-n', label: 'n', min: 16, max: 512, step: 16, value: state.n,
        ticks: [16, 128, 256, 512],
        onInput: function (value) { state.n = value; update(); }
      });
      const logBox = el('input', {
        type: 'checkbox', id: 'dsa-cost-log',
        on: {change: function () { state.log = logBox.checked; update(); }}
      });
      const logLabel = el('label', {class: 'ui-check', for: 'dsa-cost-log'}, logBox, ' Log-log axes');

      const plotHost = el('div');
      const stripHost = el('div', {class: 'ui-chips'});
      const readMoves = Lab.readout({label: 'Moves at n', value: '—', tone: 'active'});
      const readListSlope = Lab.readout({label: 'Fitted list exponent', value: '—', tone: 'candidate'});
      const readDequeSlope = Lab.readout({label: 'Fitted deque exponent', value: '—', tone: 'extra'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const plot = new Lab.LinePlot(plotHost, {height: 260, legend: true});

      const presetButtons = el('div', {class: 'ui-controls'},
        [64, 128, 256, 512].map(function (value) {
          return el('button', {
            type: 'button', text: 'n = ' + value,
            on: {click: function () { nSlider.setValue(value, {silent: true}); state.n = value; update(); }}
          });
        }));

      host.append(
        el('div', {class: 'ui-controls'},
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-cost-kind', text: 'Container'}), kindSelect),
          el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-cost-workload', text: 'Workload'}), workSelect),
          nSlider.root, logLabel),
        presetButtons,
        el('div', {class: 'lab-grid', style: {gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))'}}, readMoves.root, readListSlope.root, readDequeSlope.root),
        plotHost,
        el('h4', {class: 'ui-col-title', text: 'Capacity changes (list append model)'}),
        stripHost,
        status,
        Lab.legend([
          {role: 'active', label: 'list element moves', glyph: '●'},
          {role: 'candidate', label: 'deque element moves', glyph: '○'},
          {role: 'extra', label: 'reallocation event in the strip', glyph: '↻'}
        ])
      );

      function fit(points) {
        const usable = points
          .filter(function (p) { return p.y > 0; })
          .map(function (p) { return {x: p.n, y: p.y}; });
        return usable.length >= 2 ? F.logLogFit(usable) : {slope: 0};
      }

      function seriesFor(kind, extend) {
        const points = F.collectionSeries(kind, state.workload, extend).map(function (p) {
          return {n: p.n, y: p.y};
        });
        if (state.log) return points.map(function (p) { return [Math.log10(p.n), Math.log10(Math.max(1, p.y))]; });
        return points.map(function (p) { return [p.n, p.y]; });
      }

      function update() {
        const extend = Math.max(16, Math.ceil(state.n / 16) * 16);
        const listPoints = seriesFor('list', extend);
        const dequePoints = seriesFor('deque', extend);
        const listFit = fit(F.collectionSeries('list', state.workload, extend));
        const dequeFit = fit(F.collectionSeries('deque', state.workload, extend));
        plot.update({
          series: [
            {name: 'list', points: listPoints, role: 'active', markers: true},
            {name: 'deque', points: dequePoints, role: 'candidate', dashed: true, markers: true}
          ],
          xLabel: state.log ? 'log₁₀ n' : 'n',
          yLabel: state.log ? 'log₁₀ element moves' : 'element moves',
          caption: 'Counts come from the doubling model in dsa-foundations.js; they are not timings.'
        });
        const current = F.collectionCost(state.kind, state.workload, state.n);
        readMoves.set(Lab.fmt(current.moves, 0), 'active');
        readListSlope.set(Lab.fmt(listFit.slope, 3), 'candidate');
        readDequeSlope.set(Lab.fmt(dequeFit.slope, 3), 'extra');

        const timeline = state.kind === 'list'
          ? F.resizeTimeline(state.n).slice(-10)
          : [];
        stripHost.replaceChildren.apply(stripHost, timeline.length
          ? timeline.map(function (entry) {
            return el('span', {class: 'ui-chip role-extra'}, '#' + entry.append + ' → cap ' + entry.capacity + ', copy ' + entry.copied);
          })
          : [el('span', {class: 'ui-chip'}, 'deque: no capacity reallocation; blocks are allocated on demand')]);

        status.textContent = state.kind + ' with ' + state.workload + ' at n = ' + state.n + ': ' +
          current.moves + ' element moves, ' + current.copies + ' copied during reallocation, ' +
          'largest single operation ' + current.maxSingle + '. Fitted exponents: list ' + listFit.slope.toFixed(3) +
          ', deque ' + dequeFit.slope.toFixed(3) + '.';
      }

      update();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
