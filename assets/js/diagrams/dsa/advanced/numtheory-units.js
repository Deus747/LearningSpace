/*!
 * Diagram: dsa/advanced/numtheory-units
 * The multiplication table modulo m. A row a contains 1 exactly when a is a
 * unit; the column of 1s marks the inverses. Selecting a non-unit row shows
 * that no inverse exists, which is the failure the pitfall warns about.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/numtheory-units', {
    requires: ['core', 'ui', 'dsa-advanced-numbers', 'dsa-advanced-numtheory-more'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/numtheory-figures'],
    mount: function (host) {
      const T = Lab.dsa.numtheory;
      const el = Lab.el;
      let m = 8, selected = 2;
      let model = T.mulTable(m);
      const tableHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const mOut = Lab.readout({label: 'Modulus m', value: '', tone: 'default'});
      const unitsOut = Lab.readout({label: 'Units', value: '', tone: 'success'});
      const aOut = Lab.readout({label: 'Selected a', value: '', tone: 'candidate'});
      const invOut = Lab.readout({label: 'Inverse of a', value: '', tone: 'active'});
      const formula = el('p', {class: 'dsa-adv-formula'});

      const mSelect = el('select', {'aria-label': 'Modulus m', on: {change: rebuild}},
        ...[7, 8, 9, 10, 12].map(function (value) { return el('option', {value: String(value), text: 'm = ' + value, selected: value === m}); }));
      const aSelect = el('select', {'aria-label': 'Selected residue a', on: {change: function () { selected = Number(aSelect.value); render(); }}});

      function fillResidues() {
        aSelect.replaceChildren();
        for (let a = 1; a < m; a += 1) aSelect.append(el('option', {value: String(a), text: 'a = ' + a, selected: a === selected}));
        if (selected >= m) selected = m - 1;
        aSelect.value = String(selected);
      }

      function rebuild() {
        m = Number(mSelect.value);
        model = T.mulTable(m);
        fillResidues();
        render();
      }

      function render() {
        const table = el('table', {class: 'dsa-numtheory-units', 'aria-label': 'Multiplication table modulo ' + m});
        const head = el('tr', {}, el('th', {text: 'a x'}), el('th', {text: 'units'}));
        for (let x = 1; x < m; x += 1) head.append(el('th', {text: String(x)}));
        table.append(el('thead', {}, head));
        const body = el('tbody');
        model.rows.forEach(function (row) {
          const tr = el('tr', {class: row.a === selected ? 'dsa-numtheory-selected' : ''});
          const headButton = el('button', {
            type: 'button', class: 'dsa-numtheory-rowbutton', text: String(row.a),
            'aria-pressed': String(row.a === selected), 'aria-label': 'Select row a = ' + row.a,
            on: {click: function () { selected = row.a; aSelect.value = String(selected); render(); }}
          });
          tr.append(el('th', {class: row.isUnit ? 'dsa-numtheory-unit-row' : ''}, headButton));
          tr.append(el('th', {class: row.isUnit ? 'dsa-numtheory-unit-row' : '', text: row.isUnit ? '\u2713' : '\u2013'}));
          row.values.slice(1).forEach(function (value, idx) {
            const x = idx + 1;
            const one = value === 1;
            tr.append(el('td', {
              class: one ? 'dsa-numtheory-cell-one' : (row.isUnit ? '' : 'dsa-numtheory-rejected'),
              title: row.a + ' x ' + x + ' = ' + (row.a * x) + ' = ' + value + ' mod ' + m
            }, String(value)));
          });
          body.append(tr);
        });
        table.append(body);
        tableHost.replaceChildren(el('h4', {text: 'Products a\u00b7x mod ' + m + ' (rows with \u2713 are units)'}), el('div', {class: 'dsa-numtheory-scroll'}, table));
        const row = model.rows[selected - 1];
        mOut.set(String(m));
        unitsOut.set(String(model.units.length) + ' of ' + (m - 1));
        aOut.set(String(selected));
        invOut.set(row && row.isUnit ? String(row.inverse) : 'none');
        invOut.root.classList.toggle('tone-error', !(row && row.isUnit));
        formula.textContent = 'gcd(' + selected + ', ' + m + ') = ' + gcd(selected, m) + (row && row.isUnit ? '; the row reaches 1 at column ' + row.inverse + '.' : '; the row never reaches 1.');
        status.textContent = row && row.isUnit
          ? 'a = ' + selected + ' is a unit modulo ' + m + '; its inverse is ' + row.inverse + '.'
          : 'a = ' + selected + ' is not a unit modulo ' + m + ': every product a x is divisible by gcd(a, m) = ' + gcd(selected, m) + '.';
      }

      function gcd(a, b) {
        let x = a, y = b;
        while (y) { const t = x % y; x = y; y = t; }
        return x;
      }

      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'modulus ', mSelect), el('label', {class: 'ui-check'}, 'row ', aSelect)),
        tableHost,
        el('div', {class: 'dsa-adv-readouts'}, mOut.root, unitsOut.root, aOut.root, invOut.root),
        formula, status,
        Lab.legend([
          {role: 'success', label: 'unit row / product 1 (inverse)', glyph: '\u2713'},
          {role: 'candidate', label: 'selected row', glyph: '\u25b6'},
          {role: 'error', label: 'no inverse in this row', glyph: '\u2013'}
        ])
      );
      rebuild();
      return {destroy: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
