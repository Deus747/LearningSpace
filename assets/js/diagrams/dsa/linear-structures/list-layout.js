/*!
 * Diagram: dsa/linear-structures/list-layout
 * The three list representations side by side: singly linked, doubly linked,
 * and circular with a header sentinel. Static structure picture (kind a).
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/list-layout', {
    requires: ['core', 'ui', 'dsa-linear'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const el = Lab.el;

      function arrow(text) {
        return el('span', {class: 'dsa-lin-arrow', text: text === undefined ? '\u2192' : text});
      }

      function node(id, value, fields, role) {
        return el('div', {class: 'dsa-lin-dnode role-' + (role || 'default')},
          el('small', {text: id === -1 ? 'H sentinel' : '#' + id}),
          el('b', {text: String(value)}),
          fields ? el('small', {class: 'dsa-lin-dfields', text: fields}) : null);
      }

      function singly() {
        const row = el('div', {class: 'dsa-lin-row'});
        row.append(el('span', {class: 'dsa-lin-tag', text: 'head'}));
        row.append(node(0, 10, 'next #1'));
        row.append(arrow());
        row.append(node(1, 20, 'next #2'));
        row.append(arrow());
        row.append(node(2, 30, 'next \u2205'));
        row.append(arrow('\u2205'));
        return el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Singly linked'}), row,
          el('p', {class: 'dsa-lin-note', text: 'One next field per node. Position i costs i + 1 node visits from the head.'}));
      }

      function doubly() {
        const row = el('div', {class: 'dsa-lin-row'});
        row.append(arrow('\u2205'));
        row.append(node(0, 10, '\u2190 prev \u2205 | next \u2192 #1'));
        row.append(arrow('\u21c4'));
        row.append(node(1, 20, '\u2190 prev #0 | next \u2192 #2'));
        row.append(arrow('\u21c4'));
        row.append(node(2, 30, '\u2190 prev #1 | next \u2192 \u2205'));
        row.append(arrow('\u2205'));
        return el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Doubly linked'}), row,
          el('p', {class: 'dsa-lin-note', text: 'Two references per node. Deleting a known node rewrites its two neighbours and clears its own two fields.'}));
      }

      function circular() {
        const row = el('div', {class: 'dsa-lin-row'});
        row.append(node(-1, 'H', 'next #0 | prev #2', 'extra'));
        row.append(arrow('\u21c4'));
        row.append(node(0, 10, 'prev H | next #1'));
        row.append(arrow('\u21c4'));
        row.append(node(1, 20, 'prev #0 | next #2'));
        row.append(arrow('\u21c4'));
        row.append(node(2, 30, 'prev #1 | next H'));
        row.append(arrow('\u21ba back to H'));
        return el('div', {class: 'dsa-lin-panel'},
          el('h4', {text: 'Circular with header sentinel'}),
          el('p', {class: 'dsa-lin-note', text: 'H is not an element. H.next is the first element and H.prev the last; both are H when the list is empty.'}),
          row,
          el('p', {class: 'dsa-lin-formula', text: 'head = H.next = #0, tail = H.prev = #2; following next from H four times returns H.'}));
      }

      host.append(
        el('div', {class: 'dsa-lin-stage dsa-lin-layout'}, singly(), doubly(), circular()),
        Lab.legend([
          {role: 'default', label: 'element node (value, id, links)', glyph: '\u25a1'},
          {role: 'extra', label: 'header sentinel H, not an element', glyph: 'H'}
        ])
      );
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
