/*!
 * Diagram: dsa/advanced/expect-universal
 * Enumeration of the whole prime-field family h_{a,b}(x) = (a x + b) mod p.
 * Colliding (a, b) pairs are marked; for distinct x, y exactly the p pairs
 * with a = 0 collide, giving probability 1/p. Setting x = y shows that the
 * distinct-input precondition is required.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/advanced/expect-universal', {
    requires: ['core', 'ui', 'rng', 'dsa-advanced-random'],
    styles: ['dsa/advanced/advanced', 'dsa/advanced/expect-figures'],
    mount: function (host) {
      const R = Lab.dsa.random;
      const el = Lab.el;
      let p = 7, x = 0, y = 1;
      let model = R.universalTable(p, x, y);
      const gridHost = el('div', {class: 'dsa-adv-panel'});
      const status = el('p', {class: 'dsa-adv-note', role: 'status', 'aria-live': 'polite'});
      const collOut = Lab.readout({label: 'Colliding pairs', value: '', tone: 'candidate'});
      const totalOut = Lab.readout({label: 'Family size p^2', value: '', tone: 'default'});
      const probOut = Lab.readout({label: 'Probability', value: '', tone: 'error'});
      const boundOut = Lab.readout({label: '1 / p', value: '', tone: 'success'});
      const formula = el('p', {class: 'dsa-expect-formula'});

      const pSel = el('select', {'aria-label': 'Prime p', on: {change: rebuild}},
        ...[5, 7, 11].map(function (v) { return el('option', {value: String(v), text: 'p = ' + v, selected: v === p}); }));
      const xSel = el('select', {'aria-label': 'First key x', on: {change: rebuild}});
      const ySel = el('select', {'aria-label': 'Second key y', on: {change: rebuild}});

      function fillKeys() {
        [xSel, ySel].forEach(function (sel, idx) {
          const current = idx === 0 ? x : y;
          sel.replaceChildren();
          for (let v = 0; v < p; v += 1) sel.append(el('option', {value: String(v), text: String(v), selected: v === current}));
          sel.value = String(Math.min(current, p - 1));
        });
        if (x >= p) x = p - 1;
        if (y >= p) y = p - 1;
      }

      function rebuild() {
        p = Number(pSel.value);
        x = Math.min(Number(xSel.value), p - 1);
        y = Math.min(Number(ySel.value), p - 1);
        fillKeys();
        model = R.universalTable(p, x, y);
        render();
      }

      function render() {
        const style = {gridTemplateColumns: '1.2rem repeat(' + p + ', minmax(0, 1fr))'};
        const grid = el('div', {class: 'dsa-expect-family', style: style});
        grid.append(el('div', {class: 'dsa-expect-family-head', text: 'a \\ b'}));
        for (let b = 0; b < p; b += 1) grid.append(el('div', {class: 'dsa-expect-family-head', text: String(b)}));
        for (let a = 0; a < p; a += 1) {
          grid.append(el('div', {class: 'dsa-expect-family-rowhead', text: String(a)}));
          for (let b = 0; b < p; b += 1) {
            const hit = model.matrix[a][b];
            grid.append(el('div', {
              class: 'dsa-expect-family-cell ' + (hit ? 'dsa-expect-collide' : 'dsa-expect-nocollide'),
              title: 'a=' + a + ', b=' + b + ': h(x)=' + ((a * x + b) % p) + ', h(y)=' + ((a * y + b) % p),
              'aria-label': 'a ' + a + ', b ' + b + (hit ? ', collides' : ', distinct')
            }, hit ? '=' : '\u00b7'));
          }
        }
        gridHost.replaceChildren(el('h4', {text: 'All p x p pairs (a, b); = marks h(x) = h(y)'}), el('div', {class: 'dsa-expect-scroll'}, grid));
        collOut.set(String(model.collisions));
        totalOut.set(String(model.total));
        probOut.set(model.probability.toFixed(4));
        boundOut.set((1 / p).toFixed(4));
        if (!model.distinct) {
          formula.textContent = 'x = y = ' + x + ': every pair collides, ' + model.collisions + ' of ' + model.total + '.';
          status.textContent = 'The universal definition requires distinct x and y; with x = y the collision probability is 1, not 1/p.';
        } else {
          formula.textContent = 'x = ' + x + ', y = ' + y + ': a(x - y) = 0 mod ' + p + ' iff a = 0, so ' + p + ' of ' + (p * p) + ' pairs collide.';
          status.textContent = 'Exactly ' + model.collisions + ' of ' + model.total + ' pairs collide, probability ' + model.probability.toFixed(4) + ' = 1/' + p + '.';
        }
      }

      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'p ', pSel),
          el('label', {class: 'ui-check'}, 'x ', xSel), el('label', {class: 'ui-check'}, 'y ', ySel)),
        gridHost,
        el('div', {class: 'dsa-adv-readouts'}, collOut.root, totalOut.root, probOut.root, boundOut.root),
        formula, status,
        Lab.legend([
          {role: 'candidate', label: 'colliding (a, b)', glyph: '='},
          {role: 'inactive', label: 'distinct hashes', glyph: '\u00b7'},
          {role: 'success', label: '1/p bound', glyph: '\u2713'}
        ])
      );
      rebuild();
      return {destroy: function () {}};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
