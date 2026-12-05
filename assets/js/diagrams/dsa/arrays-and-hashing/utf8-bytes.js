/*!
 * Diagram: dsa/arrays-and-hashing/utf8-bytes
 * Code points against UTF-8 bytes for a chosen string: each code point owns a
 * byte group, boundaries mark safe slice points, and one byte offset is probed.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/arrays-and-hashing/utf8-bytes', {
    requires: ['core', 'ui', 'dsa-arrays'],
    styles: ['dsa/arrays-and-hashing/arrays'],
    mount: function (host) {
      const A = Lab.dsa.arrays;
      const el = Lab.el;
      let text = 'a\u00e9\u6570';
      let offset = 2;
      const pointsHost = el('div', {class: 'dsa-arr-panel'});
      const bytesHost = el('div', {class: 'dsa-arr-panel'});
      const readouts = el('div', {class: 'dsa-arr-row'});
      const cpOut = Lab.readout({label: 'Code points', value: '3', tone: 'active'});
      const byteOut = Lab.readout({label: 'UTF-8 bytes', value: '6', tone: 'extra'});
      const offsetOut = Lab.readout({label: 'Byte offset', value: '2', tone: 'candidate'});
      const boundaryOut = Lab.readout({label: 'Boundary?', value: 'no', tone: 'error'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const slider = Lab.slider({
        label: 'Slice at byte offset', min: 0, max: 12, step: 1, value: offset,
        onInput: function (value) { offset = value; show(); }
      });
      const input = el('input', {
        type: 'text', value: text, size: '16', maxlength: '10',
        'aria-label': 'String, at most 10 characters',
        on: {input: function () { setText(input.value); }}
      });

      function setText(next) {
        if (next.length === 0) { status.textContent = 'Enter at least one character.'; return; }
        text = next;
        const u = A.utf8Units(text);
        slider.input.max = String(u.bytes);
        if (offset > u.bytes) { offset = u.bytes; slider.setValue(offset, {silent: true}); }
        show();
      }

      function show() {
        const u = A.utf8Units(text);
        pointsHost.replaceChildren(el('h4', {text: 'Code points (len = ' + u.codePoints + ')'}));
        const points = el('div', {class: 'dsa-arr-cells'});
        u.units.forEach(function (unit) {
          points.append(el('div', {class: 'dsa-arr-cell role-active'},
            el('b', {text: unit.ch}), el('small', {text: '#' + unit.index}),
            el('span', {class: 'dsa-arr-note', text: 'U+' + unit.cp.toString(16).toUpperCase().padStart(4, '0')})));
        });
        pointsHost.append(points);

        bytesHost.replaceChildren(el('h4', {text: 'UTF-8 bytes (len = ' + u.bytes + ')'}));
        const groups = el('div', {class: 'dsa-arr-bytes'});
        u.units.forEach(function (unit) {
          const group = el('div', {class: 'dsa-arr-bytegroup'});
          group.append(el('span', {class: 'dsa-arr-bucket-label', text: unit.ch}));
          const row = el('div', {class: 'dsa-arr-row'});
          unit.bytes.forEach(function (byte, k) {
            const at = unit.byteStart + k;
            row.append(el('div', {
              class: 'dsa-arr-slot' + (at === offset ? ' role-candidate' : ''),
              text: byte.toString(16).toUpperCase().padStart(2, '0')
            }));
          });
          group.append(row);
          groups.append(group);
        });
        bytesHost.append(groups);
        const safe = el('div', {class: 'dsa-arr-row'});
        u.boundaries.forEach(function (b) {
          safe.append(el('span', {
            class: 'dsa-arr-boundary' + (b === offset ? ' is-current' : ''),
            text: String(b)
          }));
        });
        bytesHost.append(el('p', {class: 'dsa-arr-note', text: 'Boundaries at which a slice never splits a code point:'}), safe);

        const isBoundary = u.boundaries.indexOf(offset) >= 0;
        const prefix = isBoundary
          ? Array.from(text).slice(0, u.boundaries.indexOf(offset)).join('')
          : null;
        cpOut.set(String(u.codePoints));
        byteOut.set(String(u.bytes));
        offsetOut.set(String(offset));
        boundaryOut.set(isBoundary ? 'yes' : 'no', isBoundary ? 'success' : 'error');
        if (offset === 0) {
          status.textContent = 'Offset 0 is the start: the empty prefix is a valid slice.';
        } else if (isBoundary) {
          status.textContent = 'Offset ' + offset + ' is a boundary: the prefix "' + prefix + '" is valid.';
        } else {
          const owner = u.units.find(function (unit) { return offset > unit.byteStart && offset < unit.byteEnd; });
          status.textContent = 'Offset ' + offset + ' falls inside "' + owner.ch + '" (bytes ' + owner.byteStart +
            '\u2013' + (owner.byteEnd - 1) + '): slicing here splits a code point.';
        }
      }

      const presets = el('div', {class: 'ui-seg', role: 'group', 'aria-label': 'String presets'},
        el('span', {class: 'ui-seg-label', text: 'Presets'}),
        el('button', {type: 'button', text: 'a\u00e9\u6570', on: {click: function () {
          input.value = 'a\u00e9\u6570'; offset = 2; slider.setValue(2, {silent: true}); setText(input.value);
        }}}),
        el('button', {type: 'button', text: 'caf\u00e9', on: {click: function () {
          input.value = 'caf\u00e9'; offset = 3; slider.setValue(3, {silent: true}); setText(input.value);
        }}}),
        el('button', {type: 'button', text: 'ASCII only', on: {click: function () {
          input.value = 'array'; offset = 3; slider.setValue(3, {silent: true}); setText(input.value);
        }}})
      );
      host.append(
        el('div', {class: 'ui-controls'}, el('label', {class: 'ui-check'}, 'String ', input), presets),
        el('div', {class: 'dsa-arr-stage'}, pointsHost, bytesHost),
        Lab.legend([
          {role: 'active', label: 'code point', glyph: '\u25cf'},
          {role: 'candidate', label: 'byte at the chosen offset', glyph: '\u25c7'},
          {role: 'default', label: 'UTF-8 byte of a code point', glyph: '\u25ab'}
        ]),
        el('div', {class: 'ui-controls dsa-arr-sliderbar'}, slider.root),
        readouts,
        status
      );
      readouts.className = 'dsa-arr-row dsa-arr-readouts';
      readouts.append(cpOut.root, byteOut.root, offsetOut.root, boundaryOut.root);
      show();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
