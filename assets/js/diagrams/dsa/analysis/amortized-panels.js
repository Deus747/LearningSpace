/*!
 * Diagram: dsa/analysis/amortized-panels
 * Views: ledgers | potential | counter | thrash  (prop view)
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dsa/analysis/amortized-panels', {
    requires: ['plots', 'ui', 'dsa-analysis-amortized'],
    styles: ['dsa/analysis/analysis-panels'],
    mount: function (host, ctx) {
      const A = Lab.dsa.amortized;
      const el = Lab.el;
      const view = (ctx.props && ctx.props.view) || 'ledgers';

      function signed(value) {
        if (value === 0) return '0';
        return value < 0 ? '−' + Math.abs(value) : '+' + value;
      }

      function kindSelect(id, value, onChange) {
        return el('select', {id: id, 'aria-label': 'Model', on: {change: onChange}},
          el('option', {value: 'array', text: 'doubling dynamic array'}),
          el('option', {value: 'counter', text: 'binary counter'})
        );
      }

      if (view === 'ledgers') {
        const state = {kind: 'array', m: 8};
        const select = kindSelect('dsa-amort-ledger-kind', state.kind, function () {
          state.kind = select.value;
          update();
        });
        const mSlider = Lab.slider({
          id: 'dsa-amort-ledger-m', label: 'Operations m', min: 4, max: 32, step: 1, value: state.m,
          onInput: function (value) { state.m = value; update(); }
        });
        const readActual = Lab.readout({label: 'Actual total Σc', value: '—', tone: 'active'});
        const readCharge = Lab.readout({label: 'Total charge', value: '—', tone: 'candidate'});
        const readCredit = Lab.readout({label: 'Final credit', value: '—', tone: 'candidate'});
        const readPotential = Lab.readout({label: 'Final potential Φ', value: '—', tone: 'extra'});
        const grid = el('div', {class: 'dsa-analysis-ledgers'});
        const cards = [];
        ['Aggregate', 'Accounting', 'Potential'].forEach(function (name) {
          const running = el('span', {text: '—'});
          const adjustment = el('span', {text: '—'});
          const total = el('strong', {text: '—'});
          const formula = el('p', {class: 'dsa-analysis-ledger-formula', text: '—'});
          const note = el('p', {class: 'dsa-analysis-ledger-note', text: '—'});
          grid.append(el('section', {class: 'dsa-analysis-ledger'},
            el('h4', {text: name}),
            formula,
            el('div', {class: 'dsa-analysis-ledger-line'}, el('span', {text: 'Running total'}), running),
            el('div', {class: 'dsa-analysis-ledger-line'}, el('span', {text: 'Adjustment'}), adjustment),
            el('div', {class: 'dsa-analysis-ledger-total'}, el('span', {text: 'Derived Σc'}), total),
            note
          ));
          cards.push({running: running, adjustment: adjustment, total: total, formula: formula, note: note});
        });
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

        function update() {
          const books = A.ledger(state.kind, state.m);
          readActual.set(String(books.actual), 'active');
          readCharge.set((state.kind === 'array' ? '3m = ' : '2m = ') + books.charge, 'candidate');
          readCredit.set(String(books.credit), 'candidate');
          readPotential.set(String(books.finalPotential), 'extra');
          books.rows.forEach(function (row, index) {
            cards[index].formula.textContent = row.formula;
            cards[index].running.textContent = String(row.running);
            cards[index].adjustment.textContent = signed(row.adjustment);
            cards[index].total.textContent = String(row.derived);
            cards[index].note.textContent = row.note;
          });
          status.textContent = 'm = ' + state.m + ', ' + state.kind + ': actual ' + books.actual +
            '; aggregate, accounting and potential books all derive ' + books.rows[0].derived + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-amort-ledger-kind', text: 'Model'}), select),
            mSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readActual.root, readCharge.root, readCredit.root, readPotential.root),
          grid,
          status,
          Lab.legend([
            {role: 'active', label: 'actual costs', glyph: '●'},
            {role: 'candidate', label: 'charges and credit', glyph: '◆'},
            {role: 'extra', label: 'potential Φ', glyph: 'Φ'}
          ])
        );
        update();
        return;
      }

      if (view === 'potential') {
        const state = {kind: 'array', m: 8, k: 5};
        const select = kindSelect('dsa-amort-pot-kind', state.kind, function () {
          state.kind = select.value;
          update();
        });
        const mSlider = Lab.slider({
          id: 'dsa-amort-pot-m', label: 'Operations m', min: 4, max: 32, step: 1, value: state.m,
          onInput: function (value) { state.m = value; update(); }
        });
        const kSlider = Lab.slider({
          id: 'dsa-amort-pot-k', label: 'Selected operation k', min: 1, max: 32, step: 1, value: state.k,
          onInput: function (value) { state.k = value; update(); }
        });
        const plotHost = el('div');
        const readActual = Lab.readout({label: 'Actual cost cₖ', value: '—', tone: 'active'});
        const readDelta = Lab.readout({label: 'Potential change ΔΦ', value: '—', tone: 'candidate'});
        const readAmort = Lab.readout({label: 'Amortised cₖ + ΔΦ', value: '—', tone: 'success'});
        const readPhi = Lab.readout({label: 'Potential Φₖ', value: '—', tone: 'extra'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 220, legend: false});

        function update() {
          const trace = A.potentialFrames(state.kind, state.m);
          const k = Math.min(state.k, state.m);
          if (kSlider.getValue() !== k) kSlider.setValue(k, {silent: true});
          const frame = trace.frames[k];
          plot.update({
            series: [
              {name: 'Φ after each operation', points: trace.frames.map(function (row) { return [row.step, row.potential]; }), role: 'extra', markers: true}
            ],
            vlines: [{x: k, label: 'k = ' + k, role: 'active'}],
            xLabel: 'operation k', yLabel: 'potential Φ',
            legend: [],
            caption: state.kind === 'array'
              ? 'Φ = 2·size − capacity; a resize lowers Φ, so the copy is paid by stored potential.'
              : 'Φ = number of 1 bits; a carry lowers Φ by the number of reset bits minus one.'
          });
          readActual.set(String(frame.cost === undefined ? frame.cost : frame.cost), 'active');
          if (state.kind === 'array') {
            readActual.set(String(frame.cost), 'active');
          } else {
            readActual.set(String(frame.flipped), 'active');
          }
          readDelta.set(signed(frame.delta), 'candidate');
          readAmort.set(String(frame.amortized), 'success');
          readPhi.set(String(frame.potential), 'extra');
          status.textContent = 'k = ' + k + ': actual ' + (state.kind === 'array' ? frame.cost : frame.flipped) +
            ', ΔΦ = ' + signed(frame.delta) + ', amortised ' + frame.amortized + ', Φ = ' + frame.potential + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-amort-pot-kind', text: 'Model'}), select),
            mSlider.root, kSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readActual.root, readDelta.root, readAmort.root, readPhi.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'extra', label: 'potential Φ over time', glyph: '●'},
            {role: 'active', label: 'selected operation k', glyph: '│'}
          ])
        );
        update();
        return;
      }

      if (view === 'credit') {
        const state = {kind: 'array', m: 8};
        const select = kindSelect('dsa-amort-credit-kind', state.kind, function () {
          state.kind = select.value;
          update();
        });
        const mSlider = Lab.slider({
          id: 'dsa-amort-credit-m', label: 'Operations m', min: 4, max: 32, step: 1, value: state.m,
          onInput: function (value) { state.m = value; update(); }
        });
        const plotHost = el('div');
        const readFinal = Lab.readout({label: 'Final credit B_m', value: '—', tone: 'success'});
        const readMin = Lab.readout({label: 'Smallest credit', value: '—', tone: 'candidate'});
        const readBasis = Lab.readout({label: 'Charge basis', value: '—', tone: 'active'});
        const readPotential = Lab.readout({label: 'Final potential Φ', value: '—', tone: 'extra'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 210, legend: false});

        function update() {
          const trace = state.kind === 'array' ? A.arrayFrames(state.m) : A.counterFrames(state.m);
          const basis = state.kind === 'array' ? 3 : 2;
          const points = trace.frames.slice(1).map(function (frame) {
            return [frame.step, basis * frame.step - frame.total];
          });
          const credits = points.map(function (point) { return point[1]; });
          const minCredit = Math.min.apply(null, credits);
          const finalCredit = credits[credits.length - 1];
          plot.update({
            series: [
              {name: 'credit balance B_i', points: points, role: 'success', markers: true}
            ],
            hlines: [{y: 0, label: 'B = 0', role: 'error'}],
            xLabel: 'operation i', yLabel: 'credit balance B_i',
            caption: state.kind === 'array'
              ? 'B_i = 3i − (writes + copies); the balance never returns below zero.'
              : 'B_i = 2i − cumulative flips; the balance is the number of 1 bits.'
          });
          readFinal.set(String(finalCredit), 'success');
          readMin.set(String(minCredit), 'candidate');
          readBasis.set((state.kind === 'array' ? '3m = ' : '2m = ') + (basis * state.m), 'active');
          readPotential.set(String(trace.finalPotential), 'extra');
          status.textContent = 'm = ' + state.m + ', ' + state.kind + ': B_m = ' + finalCredit +
            ', smallest balance ' + minCredit + ', charge basis ' + (basis * state.m) + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-amort-credit-kind', text: 'Model'}), select),
            mSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readFinal.root, readMin.root, readBasis.root, readPotential.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'success', label: 'credit balance B_i', glyph: '●'},
            {role: 'error', label: 'zero, the invariant floor', glyph: '┈'}
          ])
        );
        update();
        return;
      }

      if (view === 'counter') {
        const state = {m: 8, k: 8};
        const mSlider = Lab.slider({
          id: 'dsa-amort-counter-m', label: 'Increments m', min: 4, max: 64, step: 1, value: state.m,
          onInput: function (value) { state.m = value; update(); }
        });
        const kSlider = Lab.slider({
          id: 'dsa-amort-counter-k', label: 'Increment k', min: 1, max: 64, step: 1, value: state.k,
          onInput: function (value) { state.k = value; update(); }
        });
        const plotHost = el('div');
        const bitsHost = el('div', {class: 'ui-chips'});
        const readTotal = Lab.readout({label: 'Total flips', value: '—', tone: 'success'});
        const readBound = Lab.readout({label: '2m bound', value: '—', tone: 'candidate'});
        const readMax = Lab.readout({label: 'Largest single increment', value: '—', tone: 'error'});
        const readK = Lab.readout({label: 'Flips at k', value: '—', tone: 'active'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 230, legend: false});

        function update() {
          const series = A.counterSeries(state.m);
          const k = Math.min(state.k, state.m);
          if (kSlider.getValue() !== k) kSlider.setValue(k, {silent: true});
          const frame = A.counterFrames(state.m).frames[k];
          plot.update({
            series: [
              {name: 'cumulative flips', points: series.points.map(function (point) { return [point.step, point.cumulative]; }), role: 'success', markers: false},
              {name: '2m bound', points: series.points.map(function (point) { return [point.step, point.bound]; }), role: 'candidate', dashed: true},
              {name: 'increment k', points: [[k, frame.cumulative]], role: 'active', markers: true}
            ],
            xLabel: 'increment', yLabel: 'cumulative bit flips',
            legend: [],
            caption: 'The counter total stays below 2m; the gap is the number of 1 bits at m.'
          });
          readTotal.set(String(series.total), 'success');
          readBound.set(String(series.bound), 'candidate');
          readMax.set(String(series.maxFlips), 'error');
          readK.set(String(frame.flipped), 'active');
          bitsHost.replaceChildren.apply(bitsHost, frame.bits.map(function (bit, index) {
            return el('span', {class: 'ui-chip role-' + (bit ? 'active' : 'inactive')}, 'b' + index + ' = ' + bit);
          }).reverse());
          status.textContent = 'm = ' + state.m + ': total ' + series.total + ' = 2m − popcount(m) = ' + series.bound +
            ' − ' + (series.bound - series.total) + '; increment ' + k + ' flips ' + frame.flipped + ' bit(s).';
        }

        host.append(
          el('div', {class: 'ui-controls'}, mSlider.root, kSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readTotal.root, readBound.root, readMax.root, readK.root),
          plotHost,
          bitsHost,
          status,
          Lab.legend([
            {role: 'success', label: 'cumulative flips', glyph: '●'},
            {role: 'candidate', label: '2m bound', glyph: '┈'},
            {role: 'active', label: 'selected increment and 1-bits', glyph: '◆'},
            {role: 'inactive', label: 'zero bit', glyph: '0'}
          ])
        );
        update();
        return;
      }

      if (view === 'thrash') {
        const state = {policy: 'half', pairs: 10};
        const select = el('select', {id: 'dsa-amort-thrash-policy', 'aria-label': 'Shrink policy', on: {change: function () {
          state.policy = select.value; update();
        }}},
          el('option', {value: 'half', text: 'shrink at half full (naive)'}),
          el('option', {value: 'quarter', text: 'shrink at quarter full'})
        );
        const pairsSlider = Lab.slider({
          id: 'dsa-amort-thrash-pairs', label: 'Append/pop pairs at the boundary', min: 0, max: 20, step: 1, value: state.pairs,
          onInput: function (value) { state.pairs = value; update(); }
        });
        const plotHost = el('div');
        const readTotal = Lab.readout({label: 'Total actual cost', value: '—', tone: 'active'});
        const readBound = Lab.readout({label: '3m reference', value: '—', tone: 'candidate'});
        const readMax = Lab.readout({label: 'Largest amortised step', value: '—', tone: 'error'});
        const readVerdict = Lab.readout({label: 'Verdict', value: '—', tone: 'error'});
        const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
        const plot = new Lab.LinePlot(plotHost, {height: 230, legend: false});

        function update() {
          const trace = A.thrashTrace(state.policy, state.pairs);
          const cumulative = [];
          let total = 0;
          trace.frames.forEach(function (frame) {
            total += frame.cost;
            cumulative.push([frame.step, total]);
          });
          const bound = trace.frames.map(function (frame) { return [frame.step, 3 * frame.step]; });
          plot.update({
            series: [
              {name: 'cumulative actual cost', points: cumulative, role: trace.withinBound ? 'success' : 'error'},
              {name: '3 per operation', points: bound, role: 'candidate', dashed: true}
            ],
            xLabel: 'operation', yLabel: 'cumulative element writes',
            legend: [],
            caption: 'The boundary workload alternates append and pop after reaching the half-full state.'
          });
          readTotal.set(String(trace.total), 'active');
          readBound.set(String(trace.bound), 'candidate');
          readMax.set(String(trace.maxAmortized), 'error');
          readVerdict.set(trace.withinBound ? 'within bound' : 'bound exceeded', trace.withinBound ? 'success' : 'error');
          status.textContent = (state.policy === 'half' ? 'Half-full shrink' : 'Quarter-full shrink') +
            ', ' + trace.pairs + ' pair(s), ' + trace.ops + ' operations: total ' + trace.total +
            ' against 3m = ' + trace.bound + '; largest amortised step ' + trace.maxAmortized + '.';
        }

        host.append(
          el('div', {class: 'ui-controls'},
            el('div', {class: 'lab-slider'}, el('label', {class: 'lab-slider-label', for: 'dsa-amort-thrash-policy', text: 'Shrink policy'}), select),
            pairsSlider.root),
          el('div', {class: 'dsa-analysis-readouts'}, readTotal.root, readBound.root, readMax.root, readVerdict.root),
          plotHost,
          status,
          Lab.legend([
            {role: 'error', label: 'cumulative cost, bound exceeded', glyph: '●'},
            {role: 'candidate', label: 'linear 3m reference', glyph: '┈'},
            {role: 'success', label: 'cumulative cost, bound respected', glyph: '●'}
          ])
        );
        update();
        return;
      }

      host.append(el('p', {class: 'lab-status', text: 'Unknown view "' + view + '".'}));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
