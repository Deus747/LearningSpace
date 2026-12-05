/*!
 * Diagram: dsa/trees/heap-index
 * The array-to-tree index map: select an index and see its parent and children
 * in both views, then switch to the 1-indexed formulas on a 0-indexed array and
 * watch the parent check fail.
 */
(function (root) {
  'use strict';
  const Lab = root.Lab;

  Lab.diagram.define('dsa/trees/heap-index', {
    requires: ['core', 'ui', 'tree-viz', 'dsa-trees-heaps'],
    styles: ['dsa/trees/shared', 'dsa/trees/heap-lab'],
    mount: function (stage) {
      const el = Lab.el;
      const H = Lab.dsa.heaps;
      const VALUES = [90, 70, 80, 50, 60, 65, 40];
      let index = 2;
      let convention = 'zero';

      const indexSelect = el('select', {class: 'dsa-tree-select', id: 'heap-index-i'},
        VALUES.map(function (value, i) { return el('option', {value: String(i), text: 'index ' + i + ' (value ' + value + ')'}); })
      );
      const convSeg = Lab.ui.seg({
        label: 'Formulas', value: convention,
        items: [{value: 'zero', label: '0-indexed (correct)'}, {value: 'one', label: '1-indexed (wrong)'}],
        onChange: function (value) { convention = value; render(); }
      });
      const arrayHost = el('div', {class: 'heap-lab-array'});
      const treeHost = el('div', {class: 'dsa-tree-canvas'});
      const tree = new Lab.TreeView(treeHost, {nodeRadius: 17, levelHeight: 58, minGap: 10});
      const formula = el('p', {class: 'heap-lab-formula'});
      const parentRead = Lab.readout({label: 'Parent value', value: '—', tone: 'candidate'});
      const leftRead = Lab.readout({label: 'Left child', value: '—', tone: 'extra'});
      const rightRead = Lab.readout({label: 'Right child', value: '—', tone: 'extra'});
      const checkedRead = Lab.readout({label: 'Parent ≥ node', value: 'yes', tone: 'success'});
      const status = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

      function cell(value, i, role) {
        return el('span', {class: 'dsa-tree-cell role-' + role},
          el('span', {class: 'dsa-tree-cell-value', text: String(value)}),
          el('span', {class: 'dsa-tree-cell-index', text: 'a[' + i + ']'})
        );
      }

      function render() {
        const info = H.indexInfo(VALUES, index, convention);
        const roles = {};
        roles[index] = 'active';
        if (index > 0) roles[info.parent] = info.parentOk ? 'candidate' : 'error';
        if (info.leftExists) roles[info.left] = 'extra';
        if (info.rightExists) roles[info.right] = 'extra';
        const cells = VALUES.map(function (value, i) {
          return cell(value, i, roles[i] || 'default');
        });
        arrayHost.replaceChildren.apply(arrayHost, cells);
        const treeRoles = {};
        Object.keys(roles).forEach(function (key) { treeRoles[key] = roles[key]; });
        tree.update({heap: VALUES, roles: treeRoles, caption: ''});
        const bad = !info.parentOk;
        formula.className = 'heap-lab-formula' + (bad ? ' is-bad' : '');
        formula.textContent = convention === 'zero'
          ? 'parent = ⌊(i − 1)/2⌋ = ' + info.parent + '; left = 2i + 1 = ' + info.left + '; right = 2i + 2 = ' + info.right + '.'
          : '1-indexed formulas on the 0-indexed array: parent = ⌊i/2⌋ = ' + info.parent + '; left = 2i = ' + info.left + '; right = 2i + 1 = ' + info.right + '.';
        parentRead.set(info.parentValue === null ? '—' : String(info.parentValue), bad ? 'error' : 'candidate');
        leftRead.set(info.leftValue === null ? 'absent' : String(info.leftValue));
        rightRead.set(info.rightValue === null ? 'absent' : String(info.rightValue));
        checkedRead.set(info.parentOk ? 'yes' : 'no', info.parentOk ? 'success' : 'error');
        status.textContent = info.parentOk
          ? 'At index ' + index + ', the parent check holds' + (info.parentValue === null ? ' because there is no parent.' : ': ' + info.parentValue + ' ≥ ' + VALUES[index] + '.')
          : 'At index ' + index + ', the computed parent index ' + info.parent + ' holds ' + info.parentValue + ', which is smaller than ' + VALUES[index] + ': the formula is wrong for this array.';
      }

      indexSelect.addEventListener('change', function () { index = Number(indexSelect.value); render(); });
      indexSelect.value = String(index);
      stage.append(
        el('div', {class: 'dsa-tree-form'},
          el('label', {class: 'dsa-tree-field', for: 'heap-index-i'}, el('span', {text: 'Index'}), indexSelect),
          convSeg.root
        ),
        arrayHost,
        treeHost,
        formula,
        el('div', {class: 'heap-lab-readouts'}, parentRead.root, leftRead.root, rightRead.root, checkedRead.root),
        status,
        Lab.legend([
          {role: 'active', label: 'selected index', glyph: '●'},
          {role: 'candidate', label: 'parent', glyph: '◐'},
          {role: 'extra', label: 'children', glyph: '◆'},
          {role: 'error', label: 'parent that fails the check', glyph: '✗'}
        ])
      );
      render();
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
