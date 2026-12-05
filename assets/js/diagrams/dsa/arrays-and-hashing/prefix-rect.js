/*!
 * Diagram: dsa/arrays-and-hashing/prefix-rect
 * 2-D inclusion-exclusion as four labelled areas. Four corner handles move the
 * query rectangle; the four prefix corners A, B, C, D update with it.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/prefix-rect', {
    requires: ['core', 'ui', 'dsa-arrays-prefix'],
    styles: ['dsa/arrays-and-hashing/arrays', 'dsa/arrays-and-hashing/prefix-figures'],
    mount: function (host) {
      const P = Lab.dsa.prefix;
      const el = Lab.el;
      const svg = Lab.svg;
      const grid = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
      const rows = grid.length, cols = grid[0].length;
      const cell = 48, left = 54, top = 40, viewW = 300, viewH = 220;
      let r1 = 1, c1 = 1, r2 = 3, c2 = 3;
      const stage = el('div', {class: 'dsa-arr-stage'});
      const leftPanel = el('div', {class: 'dsa-arr-panel'});
      const rightPanel = el('div', {class: 'dsa-arr-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const drawing = svg('svg', {class: 'prefix-fig-rect-svg', viewBox: '0 0 ' + viewW + ' ' + viewH,
        role: 'img', 'aria-label': 'Grid with draggable rectangle corners and prefix regions A, B, C, D'});
      const sumOut = Lab.readout({label: 'Rectangle sum', value: '', tone: 'success'});
      const directOut = Lab.readout({label: 'Direct sum', value: '', tone: 'candidate'});
      const areaOut = Lab.readout({label: 'Cells', value: '', tone: 'active'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const cornerTable = el('div', {class: 'prefix-fig-corners'});
      const inputs = [];
      let drag = null;

      function x(c) { return left + c * cell; }
      function y(r) { return top + r * cell; }

      function readInputs() {
        const nr1 = Math.max(0, Math.min(rows, Number(inputs[0].value)));
        const nc1 = Math.max(0, Math.min(cols, Number(inputs[1].value)));
        const nr2 = Math.max(0, Math.min(rows, Number(inputs[2].value)));
        const nc2 = Math.max(0, Math.min(cols, Number(inputs[3].value)));
        r1 = Math.min(nr1, nr2); c1 = Math.min(nc1, nc2);
        r2 = Math.max(nr1, nr2); c2 = Math.max(nc1, nc2);
        syncInputs();
        draw();
      }

      function syncInputs() {
        const values = [r1, c1, r2, c2];
        inputs.forEach(function (input, i) { if (Number(input.value) !== values[i]) input.value = String(values[i]); });
      }

      function draw() {
        const model = P.rectModel(grid, r1, c1, r2, c2);
        Lab.clear(drawing);
        const defs = svg('defs');
        [['candidate', 'prefix-fig-hatch-a'], ['extra', 'prefix-fig-hatch-b']].forEach(function (pair) {
          const pattern = svg('pattern', {id: pair[1], width: 6, height: 6, patternUnits: 'userSpaceOnUse',
            patternTransform: pair[0] === 'extra' ? 'rotate(45)' : 'rotate(0)'});
          pattern.append(svg('line', {x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'var(--lab-' + pair[0] + ')', 'stroke-width': 1.4}));
          defs.append(pattern);
        });
        drawing.append(defs);
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const tag = model.region[r][c];
            let fill = 'var(--lab-surface)';
            if (tag === 'target') fill = 'var(--lab-active-fill)';
            else if (tag === 'top' || tag === 'left') fill = 'url(#prefix-fig-hatch-a)';
            else if (tag === 'corner') fill = 'url(#prefix-fig-hatch-b)';
            else if (r >= r2 || c >= c2) fill = 'var(--lab-inactive-fill)';
            drawing.append(svg('rect', {x: x(c), y: y(r), width: cell, height: cell, fill: fill,
              stroke: 'var(--lab-border)', 'stroke-width': 1}));
            drawing.append(svg('text', {x: x(c) + cell / 2, y: y(r) + cell / 2 + 4, 'text-anchor': 'middle',
              class: 'prefix-fig-cell-text', text: String(grid[r][c])}));
          }
        }
        // Four draggable corner handles, labelled with the prefix corner they move.
        const handles = [
          {r: r1, c: c1, hr: 'r1', hc: 'c1', name: 'A'},
          {r: r1, c: c2, hr: 'r1', hc: 'c2', name: 'B'},
          {r: r2, c: c1, hr: 'r2', hc: 'c1', name: 'C'},
          {r: r2, c: c2, hr: 'r2', hc: 'c2', name: 'D'}
        ];
        handles.forEach(function (handle) {
          const role = handle.name === 'A' ? 'extra' : handle.name === 'D' ? 'success' : 'candidate';
          drawing.append(svg('circle', {cx: x(handle.c), cy: y(handle.r), r: 9,
            class: 'prefix-fig-handle role-' + role, 'data-hr': handle.hr, 'data-hc': handle.hc, tabindex: '-1'}));
          drawing.append(svg('text', {x: x(handle.c), y: y(handle.r) + 3.5, 'text-anchor': 'middle',
            class: 'prefix-fig-corner-label', text: handle.name}));
        });
        // Axis labels.
        for (let c = 0; c <= cols; c += 1) {
          drawing.append(svg('text', {x: x(c), y: top - 14, 'text-anchor': 'middle', class: 'prefix-fig-axis', text: 'c' + c}));
        }
        for (let r = 0; r <= rows; r += 1) {
          drawing.append(svg('text', {x: left - 20, y: y(r) + 4, 'text-anchor': 'end', class: 'prefix-fig-axis', text: 'r' + r}));
        }
        sumOut.set(String(model.sum));
        directOut.set(String(model.direct));
        areaOut.set(String(model.area));
        cornerTable.replaceChildren();
        model.corners.forEach(function (corner) {
          cornerTable.append(el('div', {class: 'prefix-fig-corner-row role-' + (corner.name === 'A' ? 'extra' : corner.name === 'D' ? 'success' : 'candidate')},
            el('b', {text: corner.name}),
            el('span', {text: 'S[' + corner.r + '][' + corner.c + ']'}),
            el('span', {text: String(corner.value)}),
            el('span', {text: corner.sign > 0 ? '+' : '\u2212'})));
        });
        formula.textContent = 'D ' + model.corners[3].value + ' \u2212 B ' + model.corners[1].value +
          ' \u2212 C ' + model.corners[2].value + ' + A ' + model.corners[0].value + ' = ' + model.sum;
        status.textContent = 'Rectangle [' + r1 + ', ' + r2 + ') \u00d7 [' + c1 + ', ' + c2 + ') has ' +
          model.area + ' cells; D \u2212 B \u2212 C + A = ' + model.sum + ', direct sum ' + model.direct + '.';
      }

      function addInput(label, value, min, max) {
        const input = el('input', {type: 'number', min: min, max: max, step: '1', value: String(value),
          'aria-label': label, on: {input: readInputs, change: readInputs}});
        inputs.push(input);
        return el('label', {class: 'ui-check'}, label + ' ', input);
      }

      function pointerDown(event) {
        const target = event.target;
        if (!target.classList || !target.classList.contains('prefix-fig-handle')) return;
        event.preventDefault();
        drag = {hr: target.getAttribute('data-hr'), hc: target.getAttribute('data-hc')};
        target.setPointerCapture && target.setPointerCapture(event.pointerId);
      }
      function pointerMove(event) {
        if (!drag) return;
        const box = drawing.getBoundingClientRect();
        const px = (event.clientX - box.left) / box.width * viewW;
        const py = (event.clientY - box.top) / box.height * viewH;
        const cc = Math.max(0, Math.min(cols, Math.round((px - left) / cell)));
        const rr = Math.max(0, Math.min(rows, Math.round((py - top) / cell)));
        if (drag.hr === 'r1') r1 = Math.min(rr, r2); else r2 = Math.max(rr, r1);
        if (drag.hc === 'c1') c1 = Math.min(cc, c2); else c2 = Math.max(cc, c1);
        syncInputs();
        draw();
      }
      function pointerUp() { drag = null; }
      drawing.addEventListener('pointerdown', pointerDown);
      drawing.addEventListener('pointermove', pointerMove);
      drawing.addEventListener('pointerup', pointerUp);
      drawing.addEventListener('pointercancel', pointerUp);

      function preset(nr1, nc1, nr2, nc2) {
        r1 = nr1; c1 = nc1; r2 = nr2; c2 = nc2; syncInputs(); draw();
      }

      leftPanel.append(el('h4', {text: 'Prefix regions over the grid'}), drawing,
        el('p', {class: 'dsa-arr-legend-note', text: 'Drag a corner handle, or edit r1, c1, r2, c2. Hatched strips are subtracted; the dotted corner A is added back.'}));
      rightPanel.append(el('h4', {text: 'D \u2212 B \u2212 C + A'}), formula,
        el('div', {class: 'dsa-arr-row dsa-arr-readouts'}, sumOut.root, directOut.root, areaOut.root),
        cornerTable,
        el('p', {class: 'dsa-arr-note', text: 'A is the overlap of the two subtracted strips, so inclusion\u2013exclusion adds it once.'}));
      stage.append(leftPanel, rightPanel);
      host.append(
        el('div', {class: 'ui-controls prefix-fig-controls'},
          addInput('r\u2081', r1, 0, rows), addInput('c\u2081', c1, 0, cols),
          addInput('r\u2082', r2, 0, rows), addInput('c\u2082', c2, 0, cols),
          el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Rectangle presets'},
            el('span', {class: 'ui-seg-label', text: 'Presets'}),
            el('button', {type: 'button', text: '2\u00d72', on: {click: function () { preset(1, 1, 3, 3); }}}),
            el('button', {type: 'button', text: 'Top row', on: {click: function () { preset(0, 0, 1, 3); }}}),
            el('button', {type: 'button', text: 'One cell', on: {click: function () { preset(1, 2, 2, 3); }}}),
            el('button', {type: 'button', text: 'Full grid', on: {click: function () { preset(0, 0, 3, 3); }}})
          )),
        stage, status,
        Lab.legend([
          {role: 'active', label: 'target rectangle T', glyph: '\u25ac'},
          {role: 'candidate', label: 'B and C, subtracted strips', glyph: '\u2212'},
          {role: 'extra', label: 'A, the added overlap', glyph: '+'},
          {role: 'success', label: 'D, the largest prefix corner', glyph: '\u2713'},
          {role: 'inactive', label: 'outside D', glyph: '\u2205'}
        ])
      );
      syncInputs();
      draw();
      return {destroy: function () {
        drawing.removeEventListener('pointerdown', pointerDown);
        drawing.removeEventListener('pointermove', pointerMove);
        drawing.removeEventListener('pointerup', pointerUp);
        drawing.removeEventListener('pointercancel', pointerUp);
      }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
