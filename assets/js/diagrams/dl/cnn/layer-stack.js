/*!
 * Diagram: dl/cnn/layer-stack
 * Layer volumes, tensor shapes, parameter counts and the exact receptive-field region of a selected unit.
 *
 * Requires: ui, motion, cnn. Shared store "cnn-image" holds the 10x10 drawing used by several CNN figures.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab;

  Lab.diagram.define('dl/cnn/layer-stack', {
    requires: ['ui', 'motion', 'cnn'],
    mount: function (host, ctx) {
      const C = Lab.CNN;
      const M = Lab.motion;
      const el = Lab.el;
      const svg = Lab.svg;
      const {seg, buildGrid, setInk, chip, column, raf, clone} = Lab.ui;
      const {regionRect, volumeGeometry, upscale} = C;
      const shared = ctx.store('cnn-image', clone(C.IMAGES.seven.matrix));

      const SIDE = 28;
      const VB_W = 720;
      const VB_H = 240;
      const TOP = 22;
      const BOTTOM = 58;
      let config = {k: 3, pad: 'same', f1: 8, f2: 16};
      let analysis = null;
      let geometry = [];
      let selectedRow = 3;
      let pixel = {r: 13, c: 13};
      let geoTween = null;
      let rectTween = null;
      let shownRf = null;

      function layers() {
        return [
          {type: 'conv', k: config.k, filters: config.f1, pad: config.pad},
          {type: 'pool', size: 2},
          {type: 'conv', k: config.k, filters: config.f2, pad: config.pad},
          {type: 'pool', size: 2},
          {type: 'flatten'},
          {type: 'dense', units: 10}
        ];
      }
      const ROLE = {input: 'role-active', conv: 'role-extra', pool: 'role-extra is-dashed', flatten: 'role-inactive is-dashed', dense: 'role-success'};
      const SUB = {input: 'image', conv: '+ ReLU', pool: 'stride 2', flatten: 'reshape', dense: '+ softmax'};

      const diagram = svg('svg', {class: 'cnn-diagram cnn-stack', viewBox: '0 0 ' + VB_W + ' ' + VB_H, role: 'group', 'aria-label': 'Layer stack. Each block is one layer; activate a block to inspect its receptive field.'},
        svg('defs', {}, svg('marker', {id: 'cnn-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse'}, svg('path', {d: 'M 0 0 L 10 5 L 0 10 z', class: 'cnn-arrow-head'}))));
      const groups = [];
      for (let i = 0; i < 7; i += 1) {
        const slices = [];
        for (let s = 0; s < 5; s += 1) slices.push(svg('rect', {class: 'cnn-vol-slice', rx: 3}));
        const front = svg('rect', {class: 'cnn-vol-front', rx: 4});
        const pointer = svg('text', {class: 'cnn-vol-pointer', 'text-anchor': 'middle'}, '▼');
        const name = svg('text', {class: 'cnn-vol-name', 'text-anchor': 'middle'});
        const sub = svg('text', {class: 'cnn-vol-sub', 'text-anchor': 'middle'});
        const shape = svg('text', {class: 'cnn-vol-shape', 'text-anchor': 'middle'});
        const params = svg('text', {class: 'cnn-vol-params', 'text-anchor': 'middle'});
        const hit = svg('rect', {class: 'cnn-vol-hit', y: 0, height: VB_H});
        const group = svg('g', {class: 'cnn-vol', tabindex: '0', role: 'button', 'aria-pressed': 'false'}, hit, slices, front, pointer, name, sub, shape, params);
        group.addEventListener('click', function () { select(i); });
        group.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(i); }
        });
        diagram.append(group);
        groups.push({root: group, hit: hit, slices: slices, front: front, pointer: pointer, name: name, sub: sub, shape: shape, params: params});
      }
      const links = [];
      for (let i = 0; i < 6; i += 1) {
        const line = svg('line', {class: 'cnn-link', 'marker-end': 'url(#cnn-arrow)'});
        diagram.append(line);
        links.push(line);
      }

      const thumb = buildGrid(SIDE, SIDE, {className: 'cnn-thumb-grid', role: 'img', label: 'Your drawing scaled to 28 by 28 pixels, with the receptive field outlined'});
      const rfBox = el('div', {class: 'cnn-rf', 'aria-hidden': 'true'}, el('span', {class: 'cnn-window-tag', text: 'sees'}));
      const thumbWrap = el('div', {class: 'ui-gridwrap cnn-thumb', tabindex: '0', role: 'group', 'aria-label': 'Pick a position in the image with the pointer or the arrow keys'}, thumb.root, rfBox);
      const info = el('p', {class: 'ui-formula', role: 'status', 'aria-live': 'polite'});
      const totals = chip('Total parameters:', '');
      const shapes = chip('Output of the selected layer:', '');

      function paintThumb() {
        const image = upscale(shared.get(), SIDE);
        image.forEach(function (rowValues, r) { rowValues.forEach(function (v, c) { setInk(thumb.cells[r][c], v); }); });
      }

      function rfTarget() {
        const row = analysis.rows[selectedRow];
        if (row.shape.n !== undefined) return {left: 0, top: 0, width: 100, height: 100, region: {top: 0, left: 0, bottom: SIDE - 1, right: SIDE - 1}, unit: null};
        const ur = Math.min(row.shape.h - 1, Math.floor(pixel.r * row.shape.h / SIDE));
        const uc = Math.min(row.shape.w - 1, Math.floor(pixel.c * row.shape.w / SIDE));
        const region = C.receptiveRegion(analysis.rows, selectedRow, ur, uc);
        return Object.assign(regionRect(region, SIDE), {region: region, unit: [ur, uc]});
      }

      function applyRf(rect) {
        shownRf = rect;
        rfBox.style.left = rect.left + '%';
        rfBox.style.top = rect.top + '%';
        rfBox.style.width = rect.width + '%';
        rfBox.style.height = rect.height + '%';
      }

      function paintRf(animated) {
        const target = rfTarget();
        if (rectTween) rectTween.cancel();
        const from = shownRf;
        if (!animated || !from) applyRf(target);
        else rectTween = M.tween({duration: 260, onUpdate: function (t) {
          applyRf({left: M.lerp(from.left, target.left, t), top: M.lerp(from.top, target.top, t), width: M.lerp(from.width, target.width, t), height: M.lerp(from.height, target.height, t)});
        }});
        const row = analysis.rows[selectedRow];
        const pixels = (target.region.bottom - target.region.top + 1) * (target.region.right - target.region.left + 1);
        const share = Math.round(pixels / (SIDE * SIDE) * 1000) / 10;
        rfBox.firstChild.textContent = row.rf.size + '×' + row.rf.size;
        if (selectedRow === 0) {
          info.textContent = 'Input: each unit is one pixel.';
        } else if (row.shape.n !== undefined) {
          info.textContent = row.name + ': every unit depends on all ' + SIDE + '×' + SIDE + ' pixels. The spatial layers fed it only local patches.';
        } else {
          const clipped = pixels !== row.rf.size * row.rf.size;
          info.textContent = row.name + ': the unit at (' + (target.unit[0] + 1) + ', ' + (target.unit[1] + 1) + ') sees a ' + row.rf.size + '×' + row.rf.size + ' patch of the image' +
            (clipped ? ' (clipped to ' + pixels + ' pixels at the border)' : '') + ' — ' + share + '% of the pixels. Receptive field = 1 + Σ (k − 1) × jump, where jump multiplies by every stride so far.';
        }
        thumbWrap.setAttribute('aria-label', 'Image position ' + (pixel.r + 1) + ', ' + (pixel.c + 1) + '. ' + info.textContent);
      }

      function layout(rows) {
        return {geo: volumeGeometry(rows, {width: VB_W, height: VB_H, top: TOP, bottom: BOTTOM}), rows: rows};
      }

      function applyGeometry(geo, rows) {
        groups.forEach(function (g, i) {
          const row = rows[i];
          const visible = !!row;
          g.root.style.display = visible ? '' : 'none';
          if (i < links.length) links[i].style.display = rows[i + 1] ? '' : 'none';
          if (!visible) return;
          const b = geo[i];
          const kind = row.spec.type;
          g.root.setAttribute('class', 'cnn-vol ' + ROLE[kind] + (i === selectedRow ? ' is-selected' : ''));
          g.root.setAttribute('aria-pressed', String(i === selectedRow));
          g.root.setAttribute('aria-label', row.name + ', output ' + row.label + (row.params ? ', ' + row.params.toLocaleString('en-US') + ' parameters' : ', no parameters'));
          g.slices.forEach(function (rect, s) {
            const show = s < b.slices - 1;
            rect.style.display = show ? '' : 'none';
            const off = (b.slices - 1 - s) * 5;
            rect.setAttribute('x', b.x + off); rect.setAttribute('y', b.y - off);
            rect.setAttribute('width', b.w); rect.setAttribute('height', b.h);
          });
          g.front.setAttribute('x', b.x); g.front.setAttribute('y', b.y);
          g.front.setAttribute('width', b.w); g.front.setAttribute('height', b.h);
          const cx = b.x + b.w / 2;
          g.hit.setAttribute('x', cx - VB_W / 14); g.hit.setAttribute('width', VB_W / 7);
          [g.pointer, g.name, g.sub, g.shape, g.params].forEach(function (t) { t.setAttribute('x', cx); });
          g.pointer.setAttribute('y', 14);
          g.pointer.style.display = i === selectedRow ? '' : 'none';
          g.name.setAttribute('y', VB_H - 46); g.name.textContent = row.name;
          g.sub.setAttribute('y', VB_H - 34); g.sub.textContent = SUB[kind];
          g.shape.setAttribute('y', VB_H - 21); g.shape.textContent = row.label;
          g.params.setAttribute('y', VB_H - 8); g.params.textContent = row.params ? row.params.toLocaleString('en-US') + ' params' : '—';
          if (i > 0) {
            const prev = geo[i - 1];
            const line = links[i - 1];
            const y = TOP + (VB_H - TOP - BOTTOM) / 2;
            line.setAttribute('x1', prev.x + prev.w + 8); line.setAttribute('x2', b.x - 8);
            line.setAttribute('y1', y); line.setAttribute('y2', y);
          }
        });
      }

      function analyse(animated) {
        const next = C.layerShapes({h: SIDE, w: SIDE, c: 1}, layers());
        const fresh = layout(next.rows);
        if (selectedRow >= next.rows.length) selectedRow = next.rows.length - 1;
        analysis = next;
        if (geoTween) geoTween.cancel();
        const from = geometry.length === fresh.geo.length ? geometry : null;
        const draw = function (t) {
          const geo = from ? fresh.geo.map(function (b, i) {
            const a = from[i];
            return {x: M.lerp(a.x, b.x, t), y: M.lerp(a.y, b.y, t), w: M.lerp(a.w, b.w, t), h: M.lerp(a.h, b.h, t), slices: b.slices};
          }) : fresh.geo;
          applyGeometry(geo, next.rows);
        };
        geoTween = animated && from ? M.tween({duration: 380, onUpdate: draw}) : (draw(1), null);
        geometry = fresh.geo;
        totals.set(next.total.toLocaleString('en-US'));
        shapes.set(next.rows[selectedRow].label);
        paintRf(animated);
      }

      function select(i) {
        if (!analysis.rows[i]) return;
        selectedRow = i;
        analyse(true);
        shapes.set(analysis.rows[i].label);
      }

      function pick(event) {
        const rect = thumb.root.getBoundingClientRect();
        pixel = {
          r: Math.max(0, Math.min(SIDE - 1, Math.floor((event.clientY - rect.top) / rect.height * SIDE))),
          c: Math.max(0, Math.min(SIDE - 1, Math.floor((event.clientX - rect.left) / rect.width * SIDE)))
        };
        paintRf(true);
      }
      let dragging = false;
      thumbWrap.addEventListener('pointerdown', function (event) { dragging = true; thumbWrap.setPointerCapture(event.pointerId); pick(event); });
      thumbWrap.addEventListener('pointermove', function (event) { if (dragging) pick(event); });
      ['pointerup', 'pointercancel'].forEach(function (type) { thumbWrap.addEventListener(type, function () { dragging = false; }); });
      thumbWrap.addEventListener('keydown', function (event) {
        const step = {ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0]}[event.key];
        if (!step) return;
        event.preventDefault();
        pixel = {r: Math.max(0, Math.min(SIDE - 1, pixel.r + step[0])), c: Math.max(0, Math.min(SIDE - 1, pixel.c + step[1]))};
        paintRf(true);
      });

      const controls = el('div', {class: 'ui-controls'},
        seg({label: 'Filter size', value: config.k, items: [3, 5].map(function (k) { return {value: k, label: k + '×' + k}; }), onChange: function (v) { config.k = v; analyse(true); }}).root,
        seg({label: 'Padding', value: config.pad, items: [{value: 'same', label: 'same (keep size)'}, {value: 'valid', label: 'valid (shrink)'}], onChange: function (v) { config.pad = v; analyse(true); }}).root,
        seg({label: 'Conv 1 filters', value: config.f1, items: [4, 8, 16].map(function (n) { return {value: n, label: String(n)}; }), onChange: function (v) { config.f1 = v; analyse(true); }}).root,
        seg({label: 'Conv 2 filters', value: config.f2, items: [8, 16, 32].map(function (n) { return {value: n, label: String(n)}; }), onChange: function (v) { config.f2 = v; analyse(true); }}).root);

      host.append(
        controls,
        el('div', {class: 'ui-scroll'}, diagram),
        el('div', {class: 'ui-chips'}, totals.root, shapes.root),
        Lab.legend([
          {role: 'active', label: 'input image', glyph: '▮'},
          {role: 'extra', label: 'conv (solid) / pool (dashed): taller = larger map, wider = more channels', glyph: '▮'},
          {role: 'inactive', label: 'flatten (dashed)', glyph: '▯'},
          {role: 'success', label: 'dense output: 10 classes', glyph: '▮'}
        ]),
        el('div', {class: 'cnn-rf-panel'},
          column('Receptive field', 'click a block above, then pick a pixel', thumbWrap),
          el('div', {class: 'cnn-rf-text'}, info)));

      paintThumb();
      shared.subscribe(raf(paintThumb));
      analyse(false);
      const volEls = groups.map(function (g) { return g.root; });
      M.hide(volEls);
      M.whenVisible(host, function () { M.enter(volEls, {from: 'rise', each: 90, duration: 480}); });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
