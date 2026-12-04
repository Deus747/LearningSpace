/*!
 * Diagram: dsa/advanced/reservoir
 * Reservoir sampling step by step for one seeded run, beside the inclusion
 * frequency over many seeded runs compared with k/n. No timing is involved.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/reservoir', {
    requires: ['core', 'ui', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let n = 6, k = 2, trials = 2000, seed = 7;
      let run = null, experiment = null;
      const streamCells = el('div', {class: 'dsa-adv-cells'});
      const reservoirRow = el('div', {class: 'dsa-adv-row'});
      const table = el('table', {class: 'dsa-adv-table'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const replOut = Lab.readout({label: 'Replacements', value: '0', tone: 'candidate'});
      const expectedOut = Lab.readout({label: 'k / n', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-adv-formula'});
      let stepper = null;

      const nInput = el('input', {type: 'number', min: '2', max: '10', step: '1', value: String(n), 'aria-label': 'Stream length n', on: {input: function () { rebuild(); }}});
      const kInput = el('input', {type: 'number', min: '1', max: '10', step: '1', value: String(k), 'aria-label': 'Reservoir size k', on: {input: function () { rebuild(); }}});
      const trialsInput = el('input', {type: 'number', min: '200', max: '4000', step: '100', value: String(trials), 'aria-label': 'Number of seeded trials', on: {input: function () { rebuild(); }}});
      const seedSeg = Lab.ui.seg({
        label: 'Trace seed', value: 7,
        items: [{value: 1, label: '1'}, {value: 7, label: '7'}, {value: 13, label: '13'}],
        onChange: function (value) { seed = Number(value); rebuild(); }
      });

      function drawTable() {
        table.replaceChildren();
        const head = el('tr', {}, el('th', {text: 'item'}), el('th', {text: 'included'}), el('th', {text: 'frequency'}), el('th', {text: 'bar'}));
        table.append(el('thead', {}, head));
        const body = el('tbody');
        for (let i = 0; i < n; i += 1) {
          const freq = experiment.counts[i] / experiment.trials;
          const role = Math.abs(freq - k / n) < 0.05 ? 'success' : 'candidate';
          body.append(el('tr', {class: 'role-' + role},
            el('td', {text: String(i)}),
            el('td', {text: String(experiment.counts[i])}),
            el('td', {text: freq.toFixed(3)}),
            el('td', {}, el('i', {class: 'dsa-adv-bar-fill', style: {display: 'block', width: Math.min(100, 100 * freq) + '%', height: '0.55rem', background: 'var(--lab-active-fill)', border: '1px solid var(--lab-active)'}}))));
        }
        table.append(body);
      }

      function rebuild() {
        const nn = Number(nInput.value), kk = Number(kInput.value), tt = Number(trialsInput.value);
        if (!Number.isInteger(nn) || nn < 2 || nn > 10) { status.textContent = 'n must be an integer in [2, 10].'; return; }
        if (!Number.isInteger(kk) || kk < 1 || kk > nn) { status.textContent = 'k must be an integer in [1, n].'; return; }
        if (!Number.isInteger(tt) || tt < 200 || tt > 4000) { status.textContent = 'trials must be an integer in [200, 4000].'; return; }
        n = nn; k = kk; trials = tt;
        const stream = Array.from({length: n}, (_, i) => i);
        run = R.reservoirSample(stream, k, seed);
        experiment = R.reservoirExperiment(n, k, trials, 1000 + seed);
        stepper.setFrames(run.frames);
        expectedOut.set((k / n).toFixed(3));
        formula.textContent = 'After i items, each item is in the reservoir with probability k/i; after n items this is k/n = ' +
          k + '/' + n + '.';
        drawTable();
        streamCells.replaceChildren();
        status.textContent = 'Seed ' + seed + ': ' + trials + ' trials, expected inclusion ' + (k / n).toFixed(3) + '.';
      }

      function render(frame) {
        streamCells.replaceChildren();
        for (let i = 0; i < n; i += 1) {
          let role = 'default';
          if (i === frame.i) role = 'active';
          else if (i > frame.i) role = 'inactive';
          if (frame.sample.includes(i)) role = 'success';
          streamCells.append(el('div', {class: 'dsa-adv-cell role-' + role},
            el('b', {text: String(i)}), el('small', {text: i <= frame.i ? 'seen' : 'later'})));
        }
        reservoirRow.replaceChildren();
        frame.sample.forEach(function (value, slot) {
          reservoirRow.append(el('div', {class: 'dsa-adv-node role-success'},
            el('small', {text: 'slot ' + slot}), el('b', {text: String(value)})));
        });
        replOut.set(String(frame.replacements));
        formula.textContent = frame.action === 'replace'
          ? 'j = ' + frame.j + ' < ' + k + ': replace slot ' + frame.j + ' with item ' + frame.item + '.'
          : frame.action === 'fill'
            ? 'Fill slot ' + frame.i + ' with item ' + frame.item + '.'
            : 'j = ' + frame.j + ' >= ' + k + ': keep item ' + frame.item + ' out.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Reservoir presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'n=6, k=2', on: {click: function () { nInput.value = '6'; kInput.value = '2'; trialsInput.value = '2000'; rebuild(); }}}),
        el('button', {type: 'button', text: 'n=10, k=3', on: {click: function () { nInput.value = '10'; kInput.value = '3'; trialsInput.value = '3000'; rebuild(); }}}),
        el('button', {type: 'button', text: 'k = 1', on: {click: function () { nInput.value = '5'; kInput.value = '1'; trialsInput.value = '3000'; rebuild(); }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'},
          el('label', {class: 'ui-check'}, 'n ', nInput), el('label', {class: 'ui-check'}, 'k ', kInput),
          el('label', {class: 'ui-check'}, 'trials ', trialsInput), seedSeg.root, presets),
        el('div', {class: 'dsa-adv-stage'},
          el('div', {class: 'dsa-adv-panel'}, el('h4', {text: 'Stream'}), streamCells,
            el('h4', {text: 'Reservoir'}), reservoirRow, replOut.root),
          el('div', {class: 'dsa-adv-panel'}, el('h4', {text: 'Inclusion frequency'}), table, expectedOut.root)),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'item just processed', glyph: '\u25cf'},
          {role: 'success', label: 'in the reservoir / near k/n', glyph: '\u2713'},
          {role: 'inactive', label: 'not yet seen', glyph: '\u00b7'},
          {role: 'candidate', label: 'frequency away from k/n', glyph: '\u2248'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 600,
        labels: {prev: 'Previous item', next: 'Next item', reset: 'Start'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
