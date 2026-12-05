/*!
 * Diagram: dsa/trees/bst-bounds
 * The global invariant as inherited intervals: select a node and read the
 * lower and upper bound that its ancestors impose, plus the decision taken at
 * each ancestor on the search path.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bst-bounds', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-bst'],
    styles: ['dsa/trees/shared', 'dsa/trees/bst-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.bst;
      const KEYS = [50, 30, 70, 20, 40, 60, 80, 35, 45, 65];
      const CHOICES = KEYS.concat([66]);
      let key = 35;

      const select = el('select', {class: 'dsa-tree-select bst-lab-select', id: 'bst-bounds-key'},
        CHOICES.map(function (value) {
          return el('option', {value: String(value), text: String(value) + (value === 66 ? ' — absent' : '')});
        })
      );
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 18, levelHeight: 62, minGap: 12});
      const panel = el('div', {class: 'bst-lab-panel'});
      const intervalText = el('p', {class: 'bst-lab-interval'});
      const pathTable = el('table', {class: 'bst-lab-path-table'});
      const note = el('p', {class: 'bst-lab-note'});
      const depthRead = Lab.readout({label: 'Depth', value: '0', tone: 'active'});
      const foundRead = Lab.readout({label: 'In the tree', value: 'yes', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function boundText(lo, hi) {
        return '(' + (lo === null ? '−∞' : lo) + ', ' + (hi === null ? '∞' : hi) + ')';
      }

      function render() {
        const info = B.boundsInfo(KEYS, key);
        const pathIds = info.path.map(function (step) { return step.id; });
        let loId = null;
        let hiId = null;
        info.path.forEach(function (step) {
          if (step.decision === 'right') loId = step.id;
          if (step.decision === 'left') hiId = step.id;
        });
        const current = info.found ? info.path[info.path.length - 1].id : (pathIds.length ? pathIds[pathIds.length - 1] : null);
        tree.update({
          nodes: info.nodes.map(function (node) {
            let role = 'default';
            let badge;
            if (pathIds.indexOf(node.id) >= 0) role = 'active';
            if (node.id === loId) { role = 'extra'; badge = 'lo'; }
            if (node.id === hiId) { role = 'extra'; badge = 'hi'; }
            if (node.id === current) role = info.found ? 'candidate' : 'candidate';
            return {id: node.id, label: node.label, parent: node.parent, side: node.side, role: role, badge: badge};
          }),
          highlightPath: pathIds
        });
        const last = info.path.length ? info.path[info.path.length - 1] : null;
        intervalText.textContent = boundText(info.interval[0], info.interval[1]);
        const rows = [el('tr', {}, el('th', {text: 'Node'}), el('th', {text: 'Allowed interval'}), el('th', {text: 'Decision'}))];
        info.path.forEach(function (step) {
          const decision = step.decision === 'found' ? '= key' : step.decision === 'left' ? '← left' : '→ right';
          rows.push(el('tr', {},
            el('td', {text: String(step.key)}),
            el('td', {text: boundText(step.lo, step.hi)}),
            el('td', {class: step.decision === 'found' ? 'is-found' : 'is-decision', text: decision})
          ));
        });
        pathTable.replaceChildren.apply(pathTable, rows);
        depthRead.set(String(info.path.length - (info.found ? 1 : 0)));
        foundRead.set(info.found ? 'yes' : 'no', info.found ? 'success' : 'error');
        note.textContent = info.found
          ? 'The key ' + key + ' is inside ' + boundText(info.interval[0], info.interval[1]) + '; the lower bound comes from the last right turn and the upper bound from the last left turn.'
          : 'The key ' + key + ' is absent. The search ends at the null link of ' + (last ? last.key : 'the empty tree') + ', so an insertion would place it in ' + boundText(info.interval[0], info.interval[1]) + '.';
        status.textContent = info.found
          ? 'Node ' + key + ' satisfies every inherited bound.'
          : 'Absent key; the empty interval ' + boundText(info.interval[0], info.interval[1]) + ' contains no stored key.';
      }

      select.addEventListener('change', function () { key = Number(select.value); render(); });
      select.value = String(key);
      panel.append(
        el('p', {class: 'bst-lab-kicker', text: 'Inherited interval'}),
        intervalText,
        el('div', {class: 'bst-lab-readouts'}, depthRead.root, foundRead.root),
        el('p', {class: 'bst-lab-kicker', text: 'Search path'}, el('span', {class: 'bst-lab-note', text: ''})),
        el('div', {class: 'dsa-tree-tablewrap'}, pathTable),
        note
      );
      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'bst-bounds-key'}, el('span', {text: 'Inspect key'}), select)
        ),
        el('div', {class: 'bst-lab-grid'}, treeHost, panel),
        status,
        Lab.legend([
          {role: 'active', label: 'ancestors on the search path', glyph: '●'},
          {role: 'candidate', label: 'node reached (or the last node before a null link)', glyph: '◐'},
          {role: 'extra', label: 'ancestor that sets the lower or upper bound', glyph: '◆'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
