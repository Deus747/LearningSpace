/*!
 * Diagram: dsa/trees/bal-blackheight
 * Every root-to-nil path of a red-black tree, with its black count; a toggle
 * recolours a black leaf red and breaks property 5 on exactly the paths through it.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bal-blackheight', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-balanced'],
    styles: ['dsa/trees/shared', 'dsa/trees/bal-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.balanced;
      const KEYS = [20, 10, 30, 5, 15];
      let broken = false;

      const toggle = el('input', {type: 'checkbox', id: 'bal-rb-break'});
      const svgHost = el('div', {class: 'bal-lab-rb-wrap'});
      const pathPanel = el('div', {class: 'bal-lab-paths'});
      const blackRead = Lab.readout({label: 'Black-height', value: '3', tone: 'extra'});
      const equalRead = Lab.readout({label: 'Equal on all paths', value: 'yes', tone: 'success'});
      const validRead = Lab.readout({label: 'Five properties', value: 'hold', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function draw(nodes) {
        const layout = Lab.layoutTree(nodes, {nodeRadius: 18, levelHeight: 58, minGap: 12});
        const width = Math.max(300, layout.width);
        const height = Math.max(180, layout.height + 10);
        const svg = Lab.svg('svg', {
          viewBox: '0 0 ' + width + ' ' + height, class: 'bal-lab-rb-svg', role: 'img',
          'aria-label': 'Red-black tree with ' + nodes.length + ' internal nodes; black nodes are solid circles, red nodes are dashed circles'
        });
        const pos = layout.positions;
        for (const node of nodes) {
          if (node.parent === null) continue;
          const from = pos[node.parent];
          const to = pos[node.id];
          svg.append(Lab.svg('line', {
            x1: from.x, y1: from.y + 18, x2: to.x, y2: to.y - 18,
            class: 'bal-lab-rb-edge'
          }));
        }
        for (const node of nodes) {
          const p = pos[node.id];
          const group = Lab.svg('g', {class: 'bal-lab-rb-node ' + (node.color === 'black' ? 'is-black' : 'is-red'),
            transform: 'translate(' + p.x + ' ' + p.y + ')'});
          group.append(Lab.svg('circle', {cx: 0, cy: 0, r: 18}));
          group.append(Lab.svg('text', {x: 0, y: 4, class: 'bal-lab-rb-key', text: node.label}));
          svg.append(group);
        }
        svgHost.replaceChildren(svg);
      }

      function render() {
        const info = B.rbPaths(KEYS, {breakProperty: broken});
        draw(info.nodes);
        const rows = info.paths.map(function (path) {
          const bad = path.blacks !== info.blackHeight;
          return el('div', {class: 'bal-lab-path' + (bad ? ' is-bad' : '')},
            el('span', {text: path.nodes.join(' → ') + ' → nil (' + path.side + ')'}),
            el('span', {class: 'bal-lab-path-count', text: 'black ' + path.blacks})
          );
        });
        pathPanel.replaceChildren.apply(pathPanel, rows);
        blackRead.set(String(info.blackHeight));
        equalRead.set(info.equal ? 'yes' : 'no', info.equal ? 'success' : 'error');
        validRead.set(info.valid ? 'hold' : 'broken', info.valid ? 'success' : 'error');
        status.textContent = info.equal
          ? 'Every root-to-nil path contains ' + info.blackHeight + ' black nodes including the null leaf; the five properties hold.'
          : 'Recolouring node ' + info.broken + ' red removes one black node from the paths through it: the counts differ and property 5 fails.';
      }

      toggle.addEventListener('change', function () { broken = toggle.checked; render(); });
      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'bal-rb-break'},
            el('span', {text: 'Property 5'}),
            el('span', {class: 'bal-lab-note', text: 'Recolour a black leaf red (breaks the invariant)'}),
            toggle)
        ),
        el('div', {class: 'bal-lab-grid2'},
          svgHost,
          el('div', {class: 'bal-lab-panel'},
            el('p', {class: 'bal-lab-kicker', text: 'Root-to-nil paths'}),
            pathPanel,
            el('div', {class: 'bal-lab-readouts'}, blackRead.root, equalRead.root, validRead.root)
          )
        ),
        status,
        Lab.legend([
          {role: 'default', label: 'black node (solid circle)', glyph: '●'},
          {role: 'error', label: 'red node (dashed circle)', glyph: '◌'},
          {role: 'error', label: 'path whose black count differs', glyph: '✗'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
