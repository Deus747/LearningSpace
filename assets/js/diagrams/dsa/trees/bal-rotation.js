/*!
 * Diagram: dsa/trees/bal-rotation
 * Rotation anatomy for the four AVL insertion cases: the balance factors and
 * node heights before and after, and the single-rotation repair that fails for
 * the double cases.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/bal-rotation', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-balanced'],
    styles: ['dsa/trees/shared', 'dsa/trees/bal-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const B = Lab.dsa.balanced;
      let kind = 'LL';
      let single = false;

      const seg = Lab.ui.seg({
        label: 'Case', value: kind,
        items: [{value: 'LL', label: 'LL'}, {value: 'RR', label: 'RR'}, {value: 'LR', label: 'LR'}, {value: 'RL', label: 'RL'}],
        onChange: function (value) { kind = value; render(); }
      });
      const singleBox = el('input', {type: 'checkbox', id: 'bal-single'});
      const beforeHost = el('div', {class: 'dsa-tree-canvas'});
      const afterHost = el('div', {class: 'dsa-tree-canvas'});
      const afterKicker = el('p', {class: 'bal-lab-kicker', text: 'After'});
      const beforeTree = new Lab.TreeView(beforeHost, {nodeRadius: 18, levelHeight: 58, minGap: 12});
      const afterTree = new Lab.TreeView(afterHost, {nodeRadius: 18, levelHeight: 58, minGap: 12});
      const caseLabel = el('p', {class: 'bal-lab-case-label'});
      const table = el('table', {class: 'bal-lab-table'});
      const beforeRead = Lab.readout({label: 'Height before', value: '2', tone: 'candidate'});
      const afterRead = Lab.readout({label: 'Height after', value: '1', tone: 'success'});
      const badRead = Lab.readout({label: 'Worst balance after', value: '0', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function bfText(value) {
        return value > 0 ? '+' + value : String(value);
      }

      function nodesFor(nodes, badId) {
        return nodes.map(function (node) {
          return {
            id: node.id, label: node.label, parent: node.parent, side: node.side, badge: bfText(node.bf),
            role: String(node.id) === String(badId) ? 'error' : Math.abs(node.bf) === 2 ? 'candidate' : 'default'
          };
        });
      }

      function render() {
        const anatomy = B.rotationAnatomy(kind);
        const showBroken = single && anatomy.broken !== null;
        const after = showBroken ? anatomy.broken : anatomy.after;
        beforeTree.update({nodes: nodesFor(anatomy.before.nodes, null)});
        afterTree.update({nodes: nodesFor(after.nodes, showBroken ? after.badId : null)});
        caseLabel.textContent = anatomy.label;
        const rows = [el('tr', {}, el('th', {text: 'Node'}),
          el('th', {text: 'Before h'}), el('th', {text: 'Before bf'}),
          el('th', {text: 'After h'}), el('th', {text: 'After bf'}))];
        const afterById = new Map(after.nodes.map(function (node) { return [node.id, node]; }));
        for (const node of anatomy.before.nodes) {
          const changed = afterById.get(node.id);
          rows.push(el('tr', {class: showBroken && String(node.id) === after.badId ? 'is-bad' : ''},
            el('td', {text: node.label}),
            el('td', {text: String(node.height)}),
            el('td', {text: bfText(node.bf)}),
            el('td', {text: changed ? String(changed.height) : '—'}),
            el('td', {text: changed ? bfText(changed.bf) : '—'})
          ));
        }
        table.replaceChildren.apply(table, rows);
        beforeRead.set(String(anatomy.before.height));
        afterRead.set(String(after.height));
        const worstNode = after.nodes.reduce(function (best, node) { return Math.abs(node.bf) > Math.abs(best.bf) ? node : best; }, after.nodes[0]);
        badRead.set(bfText(worstNode.bf), Math.abs(worstNode.bf) > 1 ? 'error' : 'success');
        afterKicker.textContent = showBroken ? 'After one rotation' : 'After';
        status.textContent = showBroken
          ? 'A single rotation leaves the node ' + after.badId + ' with balance factor ' + bfText(after.badBf) + '; the double case needs the second rotation.'
          : 'Every balance factor after the repair lies in {−1, 0, 1}; the in-order sequence is unchanged.';
      }

      singleBox.addEventListener('change', function () { single = singleBox.checked; render(); });
      const singleField = el('label', {class: 'dsa-tree-field', for: 'bal-single'},
        el('span', {text: 'Repair'}), el('span', {class: 'bal-lab-note', text: 'Single rotation only (fails LR/RL)'}));
      singleField.insertBefore(singleBox, singleField.lastChild);
      stage.append(
        el('div', {class: 'dsa-tree-form'}, seg.root, singleField),
        el('div', {class: 'bal-lab-grid2'},
          el('div', {}, el('p', {class: 'bal-lab-kicker', text: 'Before'}), beforeHost),
          el('div', {}, afterKicker, afterHost)
        ),
        caseLabel,
        el('div', {class: 'bal-lab-readouts'}, beforeRead.root, afterRead.root, badRead.root),
        el('div', {class: 'dsa-tree-tablewrap'}, table),
        status,
        Lab.legend([
          {role: 'candidate', label: 'node with balance factor ±2 before the repair', glyph: '◐'},
          {role: 'error', label: 'unbalanced after a single rotation', glyph: '✗'},
          {role: 'default', label: 'balanced node', glyph: '○'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
