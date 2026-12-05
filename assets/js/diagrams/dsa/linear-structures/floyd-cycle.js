/*!
 * Diagram: dsa/linear-structures/floyd-cycle
 * Tortoise and hare on a rho list, parameterised by mu (tail length) and
 * lambda (cycle length). The node row shows the pointers; the residue table
 * shows why the first meeting is a multiple of lambda.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/floyd-cycle', {
    requires: ['core', 'ui', 'dsa-linear-lists-models'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const M = Lab.dsa.listModels;
      const el = Lab.el;
      const state = {mu: 2, lambda: 4};
      let frames = [];

      const row = el('div', {class: 'dsa-lin-row'});
      const tableHost = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const muOut = Lab.readout({label: 'mu (tail)', value: '2', tone: 'active'});
      const lambdaOut = Lab.readout({label: 'lambda (cycle)', value: '4', tone: 'extra'});
      const tStarOut = Lab.readout({label: 'First meeting t*', value: '4', tone: 'candidate'});
      const meetOut = Lab.readout({label: 'Meeting node', value: '4', tone: 'success'});
      const entryOut = Lab.readout({label: 'Entry node', value: '2', tone: 'default'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      let stepper = null;

      const muSlider = Lab.slider({
        label: 'Tail length mu', min: 0, max: 5, step: 1, value: 2,
        onInput: function (value) { state.mu = value; rebuild(); }
      });
      const lambdaSlider = Lab.slider({
        label: 'Cycle length lambda', min: 1, max: 7, step: 1, value: 4,
        onInput: function (value) { state.lambda = value; rebuild(); }
      });

      function pointerBadge(frame, id) {
        const tags = [];
        if (frame.slow === id) tags.push('S');
        if (frame.fast === id) tags.push('F');
        return tags.join('');
      }

      function render(frame) {
        row.replaceChildren();
        const n = state.mu + state.lambda;
        for (let id = 0; id < n; id += 1) {
          const tags = pointerBadge(frame, id);
          let role = 'default';
          if (tags === 'SF') role = 'success';
          else if (tags.indexOf('S') >= 0) role = 'active';
          else if (tags.indexOf('F') >= 0) role = 'candidate';
          row.append(el('div', {class: 'dsa-lin-node role-' + role},
            el('b', {text: String(id)}),
            el('small', {text: '#' + id + ' \u2192 ' + (id + 1 < n ? String(id + 1) : state.mu)}),
            tags ? el('span', {class: 'dsa-lin-ptr', text: tags}) : null));
          row.append(el('span', {class: 'dsa-lin-arrow', text: '\u2192'}));
        }
        row.append(el('div', {class: 'dsa-lin-node role-extra'},
          el('b', {text: '\u21ba'}), el('small', {text: 'to #' + state.mu})));
        renderTable(frame);
        const meet = frames.find(function (f) { return f.meeting; });
        muOut.set(String(state.mu));
        lambdaOut.set(String(state.lambda));
        tStarOut.set(String(meet.t));
        meetOut.set(String(meet.slow));
        entryOut.set(String(meet.entry));
        formula.textContent = 'Meeting condition: t \u2261 0 (mod ' + state.lambda + ') and t \u2265 ' +
          state.mu + '; the first positive such t is ' + meet.t + '.';
      }

      function renderTable(frame) {
        const rows = frames.filter(function (f) { return f.phase === 'detect' || f.phase === 'done'; });
        const table = el('table', {class: 'dsa-lin-residue'},
          el('thead', {}, el('tr', {},
            el('th', {text: 't'}),
            el('th', {text: 'slow node'}),
            el('th', {text: 'slow mod \u03bb'}),
            el('th', {text: 'fast node'}),
            el('th', {text: 'fast mod \u03bb'}),
            el('th', {text: 'state'}))),
          el('tbody', ...rows.map(function (f) {
            const current = f.t === frame.t;
            const isMeeting = f.meeting;
            const slow = f.slowResidue === null ? 'tail' : String(f.slowResidue);
            const fast = f.fastResidue === null ? 'tail' : String(f.fastResidue);
            return el('tr', {class: (current ? 'is-current ' : '') + (isMeeting ? 'is-meeting' : '')},
              el('td', {text: String(f.t)}),
              el('td', {text: '#' + f.slow}),
              el('td', {text: slow}),
              el('td', {text: '#' + f.fast}),
              el('td', {text: fast}),
              el('td', {text: isMeeting ? '\u2713 meet' : (f.t === 0 ? 'start' : '\u2013')}));
          }))
        );
        tableHost.replaceChildren(el('h4', {text: 'Positions modulo the cycle length'}), table);
      }

      function rebuild() {
        frames = M.floydModTrace(state.mu, state.lambda);
        stepper.setFrames(frames);
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Rho presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'rho 2 + 4', on: {click: function () {
          state.mu = 2; state.lambda = 4; muSlider.setValue(2, {silent: true}); lambdaSlider.setValue(4, {silent: true}); rebuild();
        }}}),
        el('button', {type: 'button', text: 'mu 3, lambda 5', on: {click: function () {
          state.mu = 3; state.lambda = 5; muSlider.setValue(3, {silent: true}); lambdaSlider.setValue(5, {silent: true}); rebuild();
        }}}),
        el('button', {type: 'button', text: 'pure cycle', on: {click: function () {
          state.mu = 0; state.lambda = 3; muSlider.setValue(0, {silent: true}); lambdaSlider.setValue(3, {silent: true}); rebuild();
        }}}),
        el('button', {type: 'button', text: 'lambda 1', on: {click: function () {
          state.mu = 5; state.lambda = 1; muSlider.setValue(5, {silent: true}); lambdaSlider.setValue(1, {silent: true}); rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, muSlider.root, lambdaSlider.root, presets),
        el('div', {class: 'dsa-lin-panel'}, el('h4', {text: 'Rho list (node id, next)'}), row, formula),
        el('div', {class: 'dsa-lin-row dsa-lin-readouts'}, muOut.root, lambdaOut.root, tStarOut.root, meetOut.root, entryOut.root),
        el('div', {class: 'dsa-lin-stage'}, tableHost),
        stepHost, status,
        Lab.legend([
          {role: 'active', label: 'slow pointer S (one step)', glyph: 'S'},
          {role: 'candidate', label: 'fast pointer F (two steps)', glyph: 'F'},
          {role: 'success', label: 'both pointers on the same node', glyph: 'SF'},
          {role: 'extra', label: 'cycle-closing edge', glyph: '\u21ba'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: [], autoplayMs: 800,
        labels: {prev: 'Previous t', next: 'Next t', reset: 't = 0'},
        render: render, explain: function (frame) { return frame.message; }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
