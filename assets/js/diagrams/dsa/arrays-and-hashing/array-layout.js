/*!
 * Diagram: dsa/arrays-and-hashing/array-layout
 * Address arithmetic for a 1-D array and row-major 2-D indexing: change base,
 * stride and shape, then step through every cell to read its address.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/array-layout', {
    requires: ['core', 'ui', 'dsa-arrays'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const el = Lab.el;
      const state = {mode: '2d', base: 2000, stride: 4, rows: 3, cols: 4};
      const gridWrap = el('div', {class: 'dsa-arr-panel'});
      const info = el('div', {class: 'dsa-arr-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-arr-formula'});
      const readout = Lab.readout({label: 'Address', value: '', tone: 'active'});
      let grid = null;
      let stepper = null;

      const baseInput = el('input', {
        type: 'number', min: '0', max: '1000000', step: '1', value: String(state.base),
        'aria-label': 'Base address', on: {input: function () { setNumber('base', baseInput); }}
      });
      const strideInput = el('input', {
        type: 'number', min: '1', max: '64', step: '1', value: String(state.stride),
        'aria-label': 'Element stride in address units', on: {input: function () { setNumber('stride', strideInput); }}
      });
      const rowsInput = el('input', {
        type: 'number', min: '1', max: '6', step: '1', value: String(state.rows),
        'aria-label': 'Rows', on: {input: function () { setNumber('rows', rowsInput); }}
      });
      const colsInput = el('input', {
        type: 'number', min: '1', max: '6', step: '1', value: String(state.cols),
        'aria-label': 'Columns', on: {input: function () { setNumber('cols', colsInput); }}
      });
      const shapeWrap = el('label', {class: 'ui-check'}, 'Rows ', rowsInput, ' Columns ', colsInput);
      const modeSeg = Lab.ui.seg({
        label: 'Layout', value: '2d',
        items: [{value: '1d', label: '1-D'}, {value: '2d', label: '2-D row-major'}],
        onChange: function (value) { state.mode = value; rebuild(); }
      });

      function setNumber(key, input) {
        const value = Number(input.value);
        const limits = {base: [0, 1000000], stride: [1, 64], rows: [1, 6], cols: [1, 6]};
        if (input.value === '' || !Number.isInteger(value) || value < limits[key][0] || value > limits[key][1]) {
          status.textContent = 'Enter an integer in [' + limits[key][0] + ', ' + limits[key][1] + '] for ' + key + '.';
          return;
        }
        state[key] = value;
        rebuild();
      }

      function frames() {
        const out = [];
        if (state.mode === '1d') {
          for (let i = 0; i < 8; i += 1) {
            out.push({mode: '1d', r: null, c: null, index: i, address: A.address1D(state.base, i, state.stride)});
          }
        } else {
          for (let r = 0; r < state.rows; r += 1) {
            for (let c = 0; c < state.cols; c += 1) {
              out.push({
                mode: '2d', r: r, c: c, index: r * state.cols + c,
                address: A.address2D(state.base, r, c, state.rows, state.cols, state.stride)
              });
            }
          }
        }
        return out;
      }

      function drawGrid() {
        const rows = state.mode === '1d' ? 1 : state.rows;
        const cols = state.mode === '1d' ? 8 : state.cols;
        grid = Lab.ui.buildGrid(rows, cols, {
          className: 'dsa-arr-grid', role: 'grid',
          label: state.mode === '1d' ? 'Eight consecutive array cells' : 'Row-major grid of addresses'
        });
        gridWrap.replaceChildren(el('h4', {text: state.mode === '1d' ? 'Memory row' : 'Row-major grid'}), grid.root);
      }

      function render(frame, index, total) {
        const values = frames();
        values.forEach(function (item) {
          const row = state.mode === '1d' ? 0 : item.r;
          const col = state.mode === '1d' ? item.index : item.c;
          const cell = grid.cells[row][col];
          const active = item.index === frame.index;
          cell.className = 'ui-cell dsa-arr-cell' + (active ? ' role-active' : ' role-inactive');
          cell.textContent = '';
          cell.append(
            el('b', {text: String(item.index)}),
            el('small', {text: '@' + item.address})
          );
          cell.setAttribute('aria-label', 'Index ' + item.index + ', address ' + item.address);
        });
        readout.set(String(frame.address));
        formula.textContent = state.mode === '1d'
          ? 'address = ' + state.base + ' + ' + frame.index + ' x ' + state.stride + ' = ' + frame.address
          : 'address = ' + state.base + ' + (' + frame.r + ' x ' + state.cols + ' + ' + frame.c + ') x ' + state.stride + ' = ' + frame.address;
      }

      function rebuild() {
        const items = frames();
        if (items.length === 0) {
          status.textContent = 'The shape must contain at least one cell.';
          return;
        }
        drawGrid();
        stepper.setFrames(items);
        stepper.goTo(0);
        readout.set(String(items[0].address));
        formula.textContent = '';
        status.textContent = (state.mode === '1d' ? '1-D array with 8 cells' : state.rows + ' x ' + state.cols + ' row-major array') +
          '; base ' + state.base + ', stride ' + state.stride + '.';
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'Layout presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: '1-D base 1000, stride 8', on: {click: function () {
          state.mode = '1d'; state.base = 1000; state.stride = 8;
          baseInput.value = '1000'; strideInput.value = '8';
          modeSeg.set('1d'); rebuild();
        }}}),
        el('button', {type: 'button', text: '2-D 3x4 base 2000', on: {click: function () {
          state.mode = '2d'; state.base = 2000; state.stride = 4; state.rows = 3; state.cols = 4;
          baseInput.value = '2000'; strideInput.value = '4'; rowsInput.value = '3'; colsInput.value = '4';
          modeSeg.set('2d'); rebuild();
        }}})
      );

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, modeSeg.root, el('label', {class: 'ui-check'}, 'Base ', baseInput),
          el('label', {class: 'ui-check'}, 'Stride ', strideInput), shapeWrap, presets),
        el('div', {class: 'dsa-arr-stage'}, gridWrap, info),
        stepHost,
        status,
        Lab.legend([
          {role: 'active', label: 'cell whose address is shown', glyph: '\u25cf'},
          {role: 'inactive', label: 'other cells (dashed)', glyph: '\u25cb'}
        ])
      );
      info.append(readout.root, formula, el('p', {class: 'dsa-arr-legend-note', text: 'Row-major means the last index varies fastest: index = r x cols + c.'}));

      stepper = Lab.Stepper(stepHost, {
        frames: [],
        autoplayMs: 500,
        labels: {prev: 'Previous cell', next: 'Next cell', reset: 'First cell'},
        render: render,
        explain: function (frame) {
          return (state.mode === '1d' ? 'a[' + frame.index + ']' : 'a[' + frame.r + '][' + frame.c + ']') +
            ' is linear index ' + frame.index + ' at address ' + frame.address + '.';
        }
      });
      rebuild();
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
