/*!
 * Diagram: dsa/advanced/numtheory-miller-rabin
 * The witness table for one composite n: every base 2..37 is marked as a
 * strong probable prime (the test passes) or a witness (the test rejects).
 * Selecting a base shows the sequence a^d, a^2d, ..., a^(2^(s-1)d) mod n.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/numtheory-miller-rabin', {
    requires: ['core', 'ui', 'dsa-advanced-numbers', 'dsa-advanced-numtheory-more'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/numtheory-figures'],
    mount: function (host) {
      const T = Lab.dsa.numtheory;
      const el = Lab.el;
      const BASES = Array.from({length: 36}, function (_, i) { return i + 2; });
      let n = 49, selected = 18;
      let model = T.mrWitnessTable(n, BASES);

      const basesHost = el('div', {class: 'dsa-adv-panel'});
      const seqHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const nOut = Lab.readout({label: 'n', value: '', tone: 'default'});
      const dOut = Lab.readout({label: 'd', value: '', tone: 'active'});
      const sOut = Lab.readout({label: 's', value: '', tone: 'active'});
      const countOut = Lab.readout({label: 'Pass / witness', value: '', tone: 'candidate'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Composite presets'},
        el('span', {class: 'ui-seg-label', text: 'Composite n'}),
        el('button', {type: 'button', text: '49', on: {click: function () { set(49); }}}),
        el('button', {type: 'button', text: '91', on: {click: function () { set(91); }}}),
        el('button', {type: 'button', text: '341', on: {click: function () { set(341); }}}),
        el('button', {type: 'button', text: '481', on: {click: function () { set(481); }}})
      );

      function set(value) {
        n = value;
        model = T.mrWitnessTable(n, BASES);
        selected = (model.rows.find(function (r) { return r.pass; }) || model.rows[0]).base;
        nOut.set(String(n));
        dOut.set(String(model.d));
        sOut.set(String(model.s));
        countOut.set(model.liars + ' / ' + model.witnesses);
        formula.textContent = 'n - 1 = ' + (n - 1) + ' = 2^' + model.s + ' x ' + model.d +
          '; a base passes when a^d = 1 or some square reaches -1.';
        render();
      }

      function render() {
        const grid = el('div', {class: 'dsa-numtheory-bases', role: 'group', 'aria-label': 'Bases 2 to 37'});
        model.rows.forEach(function (row) {
          const selectedHere = row.base === selected;
          const cls = 'dsa-numtheory-base role-' + (row.pass ? 'candidate' : 'error') + (selectedHere ? ' dsa-numtheory-base-selected' : '');
          grid.append(el('button', {
            type: 'button', class: cls, 'aria-pressed': String(selectedHere),
            'aria-label': 'Base ' + row.base + ': ' + (row.pass ? 'passes' : 'witness'),
            on: {click: function () { selected = row.base; render(); }}
          }, el('span', {text: String(row.base)}), el('small', {text: row.pass ? '\u2248' : '\u00d7'})));
        });
        const row = model.rows.find(function (r) { return r.base === selected; });
        const seq = el('div', {class: 'dsa-numtheory-seq'});
        row.seq.forEach(function (value, r) {
          const hit = value === 1 || value === n - 1;
          seq.append(el('div', {class: 'dsa-numtheory-term ' + (hit ? 'dsa-numtheory-hit' : 'dsa-numtheory-miss')},
            el('span', {text: 'a^(2^' + r + ' d) = ' + value}),
            hit ? null : el('span', {class: 'dsa-numtheory-pill', text: 'neither'})));
        });
        basesHost.replaceChildren(el('h4', {text: 'Bases 2 .. 37 (\u2248 passes, \u00d7 witness)'}), grid);
        seqHost.replaceChildren(
          el('h4', {text: 'Sequence for base ' + selected}), seq,
          el('p', {class: 'dsa-adv-note', text: row.pass
            ? 'The test stops at a term equal to 1 or -1, so base ' + selected + ' passes even though n is composite.'
            : 'No term is 1 or -1: base ' + selected + ' is a witness and the test declares n composite.'}));
        status.textContent = 'n = ' + n + ' is composite; base ' + selected + (row.pass ? ' passes the strong test' : ' is a witness') +
          '. ' + model.liars + ' of ' + model.rows.length + ' bases pass, so this table alone never certifies a composite.';
        formula.textContent = 'n - 1 = ' + (n - 1) + ' = 2^' + model.s + ' x ' + model.d +
          '; base ' + selected + ' gives ' + row.seq.join(', ') + ' mod ' + n + '.';
      }

      host.append(
        el('div', {class: 'ui-controls'}, presets),
        el('div', {class: 'dsa-adv-stage'}, basesHost, seqHost),
        el('div', {class: 'dsa-adv-readouts'}, nOut.root, dOut.root, sOut.root, countOut.root),
        formula, status,
        Lab.legend([
          {role: 'candidate', label: 'strong probable prime (passes)', glyph: '\u2248'},
          {role: 'error', label: 'witness (rejects)', glyph: '\u00d7'},
          {role: 'success', label: 'term equal to 1 or -1', glyph: '\u2713'},
          {role: 'active', label: 'selected base', glyph: '\u25b6'}
        ])
      );
      set(49);
      return {destroy: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
