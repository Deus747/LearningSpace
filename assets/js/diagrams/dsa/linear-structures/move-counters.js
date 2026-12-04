/*!
 * Diagram: dsa/linear-structures/move-counters
 * Element moves for a FIFO workload as n doubles: list.pop(0) is quadratic,
 * while collections.deque and a linked list with head/tail move no elements.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/linear-structures/move-counters', {
    requires: ['core', 'ui', 'dsa-linear-python'],
    styles: ['dsa/linear-structures/linear'],
    mount: function (host) {
      const Q = Lab.dsa.linearPython;
      const el = Lab.el;
      const frames = Q.scalingFrames(64);
      let selected = 'list';
      const bars = el('div', {class: 'dsa-lin-panel'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});
      const formula = el('p', {class: 'dsa-lin-formula'});
      const movesOut = Lab.readout({label: 'Moves', value: '', tone: 'active'});
      const opsOut = Lab.readout({label: 'Queue operations', value: '', tone: 'inactive'});
      let stepper = null;

      const implSeg = Lab.ui.seg({
        label: 'Implementation', value: 'list',
        items: [{value: 'list', label: 'list + pop(0)'}, {value: 'deque', label: 'collections.deque'}, {value: 'linked', label: 'linked list'}],
        onChange: function (value) { selected = value; draw(lastFrame); }
      });
      let lastFrame = frames[0];

      function draw(frame) {
        lastFrame = frame;
        bars.replaceChildren(el('h4', {text: 'Element moves at n = ' + frame.n}));
        const max = Math.max(1, frame.list);
        [['list', frame.list], ['deque', frame.deque], ['linked', frame.linked]].forEach(function (pair) {
          const value = pair[1];
          const role = pair[0] === selected ? 'active' : 'extra';
          bars.append(el('div', {class: 'dsa-lin-bar'},
            el('span', {class: 'dsa-lin-bar-label', text: pair[0]}),
            el('i', {class: 'role-' + role, style: {width: Math.max(0.5, 100 * value / max) + '%'}}),
            el('span', {text: String(value)})));
        });
        const result = Q.queueWorkload(frame.n, selected);
        movesOut.set(String(result.moves));
        opsOut.set(String(result.ops));
        formula.textContent = selected === 'list'
          ? 'sum of remaining elements over n pops = n(n - 1)/2 = ' + frame.n + ' x ' + (frame.n - 1) + ' / 2 = ' + frame.list
          : selected === 'deque'
            ? 'a block-based ring buffer moves 0 elements; indexing in the middle is the expensive operation.'
            : 'head and tail pointers give O(1) at both ends; each node is a separate allocation.';
        status.textContent = 'n = ' + frame.n + ': list moves ' + frame.list + ', deque ' + frame.deque + ', linked list ' + frame.linked + '.';
      }

      const stepHost = el('div');
      host.append(
        el('div', {class: 'ui-controls'}, implSeg.root),
        bars,
        el('div', {class: 'dsa-lin-row'}, movesOut.root, opsOut.root),
        formula, stepHost, status,
        Lab.legend([
          {role: 'active', label: 'selected implementation', glyph: '\u25cf'},
          {role: 'extra', label: 'other implementations', glyph: '\u25cb'}
        ])
      );

      stepper = Lab.Stepper(stepHost, {
        frames: frames, autoplayMs: 900,
        labels: {prev: 'Previous n', next: 'Next n', reset: 'n = 4'},
        render: draw,
        explain: function (frame) {
          return 'n = ' + frame.n + ': ' + frame.list + ' moves for list.pop(0), ' + frame.deque + ' for deque, ' +
            frame.linked + ' for the linked list.';
        }
      });
      draw(frames[0]);
      return {destroy: function () { stepper.destroy(); }};
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
