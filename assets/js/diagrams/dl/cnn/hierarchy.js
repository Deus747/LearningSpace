/*!
 * Diagram: dl/cnn/hierarchy
 * Hand-drawn schematic of strokes -> joints -> shape (not extracted from a trained network).
 *
 * Requires: ui, motion, cnn. Shared store "cnn-image" holds the 10x10 drawing used by several CNN figures.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dl/cnn/hierarchy', {
    requires: ['ui', 'motion', 'cnn'],
    mount: function (host, ctx) {
      const C = Lab.CNN;
      const M = Lab.motion;
      const el = Lab.el;
      const {buildGrid, setInk} = Lab.ui;

      const P = function (rows) { return C.parseBitmap(rows); };
      const level1 = [
        {name: 'horizontal bar', bits: P(['.....', '.....', '#####', '.....', '.....'])},
        {name: 'vertical bar', bits: P(['..#..', '..#..', '..#..', '..#..', '..#..'])},
        {name: 'rising diagonal ╱', bits: P(['....#', '...#.', '..#..', '.#...', '#....'])},
        {name: 'falling diagonal ╲', bits: P(['#....', '.#...', '..#..', '...#.', '....#'])}
      ];
      const level2 = [
        {name: 'top-right corner', recipe: 'bar + vertical', bits: P(['####.', '...#.', '...#.', '...#.', '.....'])},
        {name: 'bar meets diagonal', recipe: 'bar + ╱', bits: P(['#####', '...#.', '..#..', '.#...', '#....'])},
        {name: 'long diagonal run', recipe: '╱ + ╱', bits: P(['...##', '..##.', '.##..', '##...', '#....'])}
      ];
      const level3 = [{name: 'the digit 7', recipe: 'bar meets diagonal + long run', bits: C.IMAGES.seven.matrix}];

      function icon(item, dim) {
        const grid = buildGrid(item.bits.length, item.bits[0].length, {className: 'cnn-icon', role: 'img', label: item.name + (item.recipe ? ', made of ' + item.recipe : '')});
        item.bits.forEach(function (row, r) { row.forEach(function (v, c) { setInk(grid.cells[r][c], v); }); });
        return el('figure', {class: 'cnn-icon-card'}, grid.root,
          el('figcaption', {}, el('strong', {text: item.name}), item.recipe ? el('span', {text: item.recipe}) : null));
      }
      function level(title, hint, items, role) {
        return el('div', {class: 'cnn-level ' + role},
          el('h4', {class: 'ui-col-title'}, title, el('small', {text: ' ' + hint})),
          el('div', {class: 'cnn-level-items'}, items.map(icon)));
      }
      const arrow = function () { return el('div', {class: 'cnn-level-arrow', 'aria-hidden': 'true', text: '→'}); };
      const cols = [
        level('Layer 1', 'strokes', level1, 'role-active'),
        level('Layer 2', 'joints', level2, 'role-extra'),
        level('Layer 3', 'whole shape', level3, 'role-success')
      ];
      const arrows = [arrow(), arrow()];
      host.append(
        el('div', {class: 'cnn-hierarchy'}, cols[0], arrows[0], cols[1], arrows[1], cols[2]),
        Lab.legend([
          {role: 'active', label: 'early layers: short strokes', glyph: '▮'},
          {role: 'extra', label: 'middle layers: combinations of strokes', glyph: '▮'},
          {role: 'success', label: 'late layers: whole shapes', glyph: '▮'}
        ]));
      const groupsToReveal = [cols[0].querySelectorAll('.cnn-icon-card'), [arrows[0]], cols[1].querySelectorAll('.cnn-icon-card'), [arrows[1]], cols[2].querySelectorAll('.cnn-icon-card')]
        .map(function (g) { return Array.from(g); });
      groupsToReveal.forEach(function (g) { M.hide(g); });
      M.whenVisible(host, function () { M.sequence(groupsToReveal, {each: 70, gap: 120, duration: 420}); });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
