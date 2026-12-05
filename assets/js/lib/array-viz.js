/*!
 * LearningSpace visual library — arrays, memory layouts and matrices.
 *
 * UMD-lite module: pure helpers and DOM components live on the global `Lab`
 * namespace. `core.js` must be loaded first in the browser; the DOM helpers
 * (`Lab.svg`, `Lab.el`, `Lab.clear`, `Lab.legend`) are looked up lazily so this
 * file can also be required in Node for its pure helpers.
 *
 * For the rounded-card look of the visual reference, pass the component's
 * container as the `body` of `Lab.card({title, caption, body})`.
 *
 * Responsive behaviour: every component measures its own rendered width
 * (ResizeObserver, with a window-resize fallback) and sets the SVG viewBox
 * width to that measured width clamped to [280, natural width], so one SVG
 * unit is about one CSS pixel and text never shrinks below 12px on normal
 * page columns. The SVG keeps width:100%; height:auto and receives a
 * max-width equal to the natural drawing width, so it is never upscaled past
 * 1:1. Captions are always HTML <p class="lab-viz-caption"> below the SVG
 * (never SVG text), so long captions wrap under the drawing. At narrow
 * widths, array/memory cells shrink to a readable minimum and then wrap onto
 * extra rows rather than shrinking the text.
 *
 * ---------------------------------------------------------------------------
 * Lab.ArrayView
 * ---------------------------------------------------------------------------
 *   new Lab.ArrayView(container, options?)
 *     options = {
 *       showIndices: true,   // draw index numbers beneath each cell
 *       wrap: false,         // wrap long arrays onto several rows (> ~16 cells)
 *       maxPerRow: 16,       // cells per row when wrap is true
 *       cell: 54, gap: 10    // cell size and gap in SVG user units
 *     }
 *   view.update(state)     // idempotent redraw; state is plain data
 *   view.destroy()         // remove the component's DOM from container
 *
 *   state = {
 *     values: [10, 20, 30, 40],          // any[]; rendered with String(value)
 *     roles: {1: 'candidate'},           // optional {index: roleName}
 *     pointers: [                        // optional labelled index pointers
 *       {index: 0, label: 'L', role: 'active', side: 'top'},
 *       {index: 3, label: 'H', role: 'inactive', side: 'bottom'}
 *     ],
 *     dimmed: [4, 7],                    // [lo,hi] range OR an index array
 *     badges: {2: '✓'},                  // optional {index: short string}
 *     caption: 'Indices are inclusive.'  // optional HTML caption below the SVG
 *   }
 *
 *   Pointer tags on the same cell and side are merged: labels become "L,M".
 *   `dimmed` is read as an inclusive [lo,hi] range when it is exactly two
 *   numbers; any other array is treated as a list of indices. An object
 *   `{lo, hi}` is also accepted. Dimmed cells use a dashed, faded outline.
 *
 * ---------------------------------------------------------------------------
 * Lab.MemoryView  (visual-reference archetype 1)
 * ---------------------------------------------------------------------------
 *   new Lab.MemoryView(container, options?)
 *     options = {cell: 64, gap: 14, addressFormat: 'decimal'} // 'decimal'|'hex'
 *   view.update({
 *     values: [10, 20, 30, 40],
 *     baseAddress: 1000, stride: 8,        // addresses = base + i*stride
 *     roles: {0: 'active'},
 *     pointers: [{index: 0, label: 'ptr', role: 'active', side: 'top'}],
 *     addressFormat: 'decimal',             // overrides options
 *     links: [{from: 0, to: 2, label: 'ref'}] // curved reference arrows
 *   })
 *
 *   Each cell shows its VALUE with the ADDRESS beneath it. `links` draw
 *   curved arrows above the row, with the optional label at the apex.
 *
 * ---------------------------------------------------------------------------
 * Lab.MatrixView  (visual-reference archetype 6 — DP tables)
 * ---------------------------------------------------------------------------
 *   new Lab.MatrixView(container, options?)
 *     options = {cellWidth: 52, cellHeight: 38, gap: 6}
 *   view.update({
 *     cells: [
 *       [0, 1, 2],
 *       [1, 2, 3],
 *       [2, null, 5]                         // null -> placeholder, unfilled
 *     ],
 *     roles: {'0,1': 'candidate', '2,2': 'success'},  // keyed "row,col"
 *     rowLabels: ['A', 'B', 'C'],
 *     colLabels: ['0', '1', '2'],
 *     placeholder: '–',
 *     arrows: [{from: [0, 0], to: [1, 1]}],  // curved dependency arrows
 *     caption: 'Cell (1,1) depends on (0,0).'
 *   })
 *
 * ---------------------------------------------------------------------------
 * Pure helpers (unit-tested in tests/array-viz.test.cjs)
 * ---------------------------------------------------------------------------
 *   Lab.memoryAddresses(n, base = 1000, stride = 8, format = 'decimal')
 *       -> string[]        e.g. ['1000','1008'] or ['0x3E8','0x3F0']
 *   Lab.arrayLayout(n, {cell=54, gap=10, wrap=false, maxPerRow=16, rowGap?})
 *       -> {n, cell, gap, rowGap, perRow, rows, positions:[{index,row,col,x,y}],
 *           width, height}
 *   Lab.arrayFit(n, {cell, gap, targetWidth, minCell=36, minGap=4,
 *                    wrap=true, maxPerRow=16})
 *       -> {cell, gap, perRow, rows, width, wrapped, shrunk}
 *   Lab.clampViewWidth(containerWidth, naturalWidth) -> number
 *   Lab.stackPointerTags([{x,width,row?,side?}], {gap=2})
 *       -> {lanes, maxTop, maxBottom, topCount, bottomCount}
 *   Lab.mergePointers(pointers)
 *       -> [{index, side, labels:[...], roles:[...], label:'L,M', role}]
 *   Lab.isDimmed(dimmed, index) -> boolean
 *
 * Roles: 'active' | 'candidate' | 'success' | 'error' | 'inactive' | 'extra'
 * | 'default'. Every cell group carries the class `role-<name>`; inactive is
 * dashed + faded, candidate dotted, error thick, extra dash-dot, so role
 * information never depends on colour alone.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ROLE_ORDER = ['active', 'candidate', 'success', 'error', 'inactive', 'extra', 'default'];
  const ROLE_SET = new Set(ROLE_ORDER);
  const ROLE_LABEL = {
    active: 'current / active',
    candidate: 'candidate / compared',
    success: 'success / result',
    error: 'invalid / error',
    inactive: 'inactive / discarded',
    extra: 'extra',
    default: 'neutral'
  };
  const ROLE_GLYPH = {
    active: '●',
    candidate: '◐',
    success: '✓',
    error: '✗',
    inactive: '–',
    extra: '◆',
    default: '○'
  };
  const DEFAULT_PLACEHOLDER = '–';
  const MIN_VIEW_WIDTH = 280;
  const EMPTY_VIEW_WIDTH = 320;
  const POINTER_TAG_HEIGHT = 20;
  const POINTER_TAG_LANE = 24;
  const POINTER_TAG_GAP = 6;
  const MIN_TEXT_SIZE = 12;

  let instanceSeq = 0;

  /* ------------------------------------------------------------------ *
   * Generic helpers
   * ------------------------------------------------------------------ */

  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function positive(value, fallback) {
    const n = num(value, fallback);
    return n > 0 ? n : fallback;
  }

  function nonNegative(value, fallback) {
    const n = num(value, fallback);
    return n >= 0 ? n : fallback;
  }

  function roleName(value) {
    return typeof value === 'string' && ROLE_SET.has(value) ? value : 'default';
  }

  function displayValue(value, placeholder) {
    if (value === null || value === undefined) return placeholder === undefined ? DEFAULT_PLACEHOLDER : placeholder;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return DEFAULT_PLACEHOLDER;
      return Object.is(value, -0) ? '0' : String(value);
    }
    return String(value);
  }

  function escapeText(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  function textWidth(text, fontSize) {
    return Math.max(8, String(text).length * (fontSize || 11) * 0.6);
  }

  function uniqueId(prefix) {
    instanceSeq += 1;
    return 'lab-' + String(prefix) + '-' + String(instanceSeq);
  }

  /**
   * Pure responsive width rule shared by every component: use the measured
   * container width at 1 user unit ~ 1 CSS px, but never exceed the natural
   * drawing width and never go below a readable minimum.
   */
  function clampViewWidth(containerWidth, naturalWidth) {
    const natural = Number(naturalWidth);
    const upper = Number.isFinite(natural) && natural > 0 ? natural : MIN_VIEW_WIDTH;
    const measured = Number(containerWidth);
    const base = Number.isFinite(measured) && measured > 0 ? measured : upper;
    return Math.min(upper, Math.max(MIN_VIEW_WIDTH, base));
  }

  function measureContainer(container) {
    if (!container) return 0;
    let width = Number(container.clientWidth) || 0;
    if (!width && typeof container.getBoundingClientRect === 'function') {
      const rect = container.getBoundingClientRect();
      width = rect && Number.isFinite(rect.width) ? rect.width : 0;
    }
    return Math.max(0, Math.round(width));
  }

  function setSvgMaxWidth(parts, width) {
    if (!parts || !parts.svg) return;
    parts.svg.style.maxWidth = Math.max(1, Math.round(width)) + 'px';
  }

  function bindResize(instance, container) {
    instance._lastState = null;
    instance._lastContainerWidth = -1;
    instance._resizeObserver = null;
    instance._windowResize = null;
    instance._resizeHandler = function () {
      if (instance._destroyed || !instance.parts) return;
      const width = measureContainer(instance.root || container);
      if (width === instance._lastContainerWidth) return;
      instance._lastContainerWidth = width;
      if (instance._lastState) instance.update(instance._lastState);
    };
    if (typeof ResizeObserver === 'function') {
      try {
        // Redraw on the next frame: a synchronous redraw inside the callback resizes the observed box and triggers the browser's "ResizeObserver loop" error.
        instance._resizeObserver = new ResizeObserver(function () {
          if (instance._resizeFrame) return;
          instance._resizeFrame = requestAnimationFrame(function () { instance._resizeFrame = 0; instance._resizeHandler(); });
        });
        instance._resizeObserver.observe(instance.root || container);
      } catch (err) {
        instance._resizeObserver = null;
      }
    }
    if (!instance._resizeObserver && typeof window !== 'undefined' && window.addEventListener) {
      instance._windowResize = instance._resizeHandler;
      window.addEventListener('resize', instance._windowResize);
    }
  }

  function unbindResize(instance) {
    instance._destroyed = true;
    if (instance._resizeObserver) {
      try { instance._resizeObserver.disconnect(); } catch (err) { /* ignore */ }
      instance._resizeObserver = null;
    }
    if (instance._windowResize && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', instance._windowResize);
    }
    instance._windowResize = null;
    instance._resizeHandler = null;
  }

  function clearEmptyPlaceholder(parts) {
    if (!parts) return;
    if (parts.emptyLayer) clear(parts.emptyLayer);
    const host = parts.content;
    if (!host) return;
    for (let i = host.children.length - 1; i >= 0; i -= 1) {
      const child = host.children[i];
      if (child && child.classList && child.classList.contains('lab-empty')) {
        host.removeChild(child);
      }
    }
  }

  /** Inclusive-range or index-list predicate. */
  function dimPredicate(dimmed) {
    if (Array.isArray(dimmed)) {
      if (dimmed.length === 0) return function () { return false; };
      if (dimmed.length === 2) {
        const a = Number(dimmed[0]);
        const b = Number(dimmed[1]);
        if (Number.isFinite(a) && Number.isFinite(b) && a <= b) {
          const lo = Math.max(0, Math.floor(a));
          const hi = Math.max(0, Math.floor(b));
          return function (index) { return index >= lo && index <= hi; };
        }
      }
      const set = new Set();
      for (const item of dimmed) {
        const n = Number(item);
        if (Number.isFinite(n)) set.add(Math.floor(n));
      }
      return function (index) { return set.has(index); };
    }
    if (dimmed && typeof dimmed === 'object') {
      const lo = Number(dimmed.lo);
      const hi = Number(dimmed.hi);
      if (Number.isFinite(lo) && Number.isFinite(hi)) {
        const a = Math.max(0, Math.floor(Math.min(lo, hi)));
        const b = Math.max(0, Math.floor(Math.max(lo, hi)));
        return function (index) { return index >= a && index <= b; };
      }
    }
    return function () { return false; };
  }

  /* ------------------------------------------------------------------ *
   * Pure layout helpers
   * ------------------------------------------------------------------ */

  /**
   * Memory addresses for n consecutive cells: base + i * stride.
   * Returns display strings; `format` is 'decimal' or 'hex'.
   */
  function memoryAddresses(n, base, stride, format) {
    const count = Math.max(0, Math.floor(num(n, 0)));
    const start = num(base, 1000);
    const step = num(stride, 8);
    const hex = format === 'hex';
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const address = Math.trunc(start + i * step);
      out.push(hex ? '0x' + address.toString(16).toUpperCase() : String(address));
    }
    return out;
  }

  /**
   * Deterministic positions for a row of cells, optionally wrapped.
   * Positions are relative to (0,0); the component adds padding.
   */
  function arrayLayout(n, opts) {
    const o = opts || {};
    const count = Math.max(0, Math.floor(num(n, 0)));
    const cell = positive(o.cell, 54);
    const gap = nonNegative(o.gap, 10);
    const wrap = !!o.wrap;
    const maxPerRow = Math.max(1, Math.floor(positive(o.maxPerRow, 16)));
    const perRow = count === 0 ? 0 : (wrap ? Math.min(count, maxPerRow) : count);
    const rows = perRow === 0 ? 0 : Math.ceil(count / perRow);
    const rowGap = nonNegative(o.rowGap, wrap ? cell + gap + 28 : cell + gap);
    const positions = [];
    for (let i = 0; i < count; i += 1) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      positions.push({
        index: i,
        row: row,
        col: col,
        x: col * (cell + gap),
        y: row * rowGap
      });
    }
    const width = perRow === 0 ? 0 : (perRow - 1) * (cell + gap) + cell;
    const height = rows === 0 ? 0 : (rows - 1) * rowGap + cell;
    return {
      n: count,
      cell: cell,
      gap: gap,
      rowGap: rowGap,
      perRow: perRow,
      rows: rows,
      positions: positions,
      width: width,
      height: height
    };
  }

  /**
   * Pure responsive array fitting. Keeps the requested cell/gap when they
   * fit, otherwise shrinks a single row down to minCell/minGap, and finally
   * wraps into extra rows. `wrap` still caps rows at maxPerRow when true.
   */
  function arrayFit(n, opts) {
    const o = opts || {};
    const count = Math.max(0, Math.floor(num(n, 0)));
    const cell0 = positive(o.cell, 54);
    const gap0 = nonNegative(o.gap, 10);
    const target = Number.isFinite(Number(o.targetWidth)) ? Math.max(1, Number(o.targetWidth)) : Infinity;
    const minCell = positive(o.minCell, 36);
    const minGap = nonNegative(o.minGap, 4);
    const maxPerRow = Math.max(1, Math.floor(positive(o.maxPerRow, 16)));
    const wrapOpt = o.wrap !== false;
    const empty = {cell: cell0, gap: gap0, perRow: 0, rows: 0, width: 0, wrapped: false, shrunk: false};
    if (!count) return empty;

    const oneRow = count * cell0 + (count - 1) * gap0;
    const basePerRow = wrapOpt ? Math.min(count, maxPerRow) : count;
    if (basePerRow === count && oneRow <= target) {
      return {cell: cell0, gap: gap0, perRow: count, rows: 1, width: oneRow, wrapped: false, shrunk: false};
    }
    if (wrapOpt && basePerRow < count) {
      const baseWidth = basePerRow * cell0 + (basePerRow - 1) * gap0;
      if (baseWidth <= target) {
        return {
          cell: cell0,
          gap: gap0,
          perRow: basePerRow,
          rows: Math.ceil(count / basePerRow),
          width: baseWidth,
          wrapped: true,
          shrunk: false
        };
      }
    }

    const canShrinkOneRow = !wrapOpt || count <= maxPerRow;
    if (canShrinkOneRow && oneRow > target) {
      const scale = target / oneRow;
      const cell = Math.max(minCell, cell0 * scale);
      const gap = Math.max(minGap, gap0 * scale);
      const shrunkWidth = count * cell + (count - 1) * gap;
      if (shrunkWidth <= target + 0.001) {
        return {cell: cell, gap: gap, perRow: count, rows: 1, width: shrunkWidth, wrapped: false, shrunk: true};
      }
    }

    let perRow = Math.max(1, Math.floor((target + gap0) / (cell0 + gap0)));
    if (wrapOpt) perRow = Math.min(perRow, maxPerRow);
    perRow = Math.min(perRow, count);
    const width = perRow * cell0 + (perRow - 1) * gap0;
    return {
      cell: cell0,
      gap: gap0,
      perRow: perRow,
      rows: Math.ceil(count / perRow),
      width: width,
      wrapped: perRow < count,
      shrunk: false
    };
  }

  /**
   * Group pointer tags that land on the same cell and side. The combined
   * label preserves input order: [{index:3,label:'L'},{index:3,label:'M'}]
   * -> [{index:3, side:'top', label:'L,M', ...}].
   */
  function mergePointers(pointers) {
    if (!Array.isArray(pointers)) return [];
    const groups = new Map();
    const out = [];
    for (const pointer of pointers) {
      if (!pointer || pointer.index === undefined || pointer.index === null) continue;
      const index = Number(pointer.index);
      if (!Number.isInteger(index) || index < 0) continue;
      const side = pointer.side === 'bottom' ? 'bottom' : 'top';
      const key = String(index) + '|' + side;
      let group = groups.get(key);
      if (!group) {
        group = {index: index, side: side, labels: [], roles: [], label: '', role: 'default'};
        groups.set(key, group);
        out.push(group);
      }
      if (pointer.label !== undefined && pointer.label !== null && String(pointer.label) !== '') {
        group.labels.push(String(pointer.label));
      }
      const role = roleName(pointer.role);
      if (role !== 'default') group.roles.push(role);
    }
    for (const group of out) {
      group.label = group.labels.length ? group.labels.join(',') : '';
      group.role = group.roles.length ? group.roles[group.roles.length - 1] : 'default';
    }
    return out;
  }

  /**
   * Assign vertical lanes to pointer tags that would overlap horizontally.
   * Input tags: [{x, width, row?, side?}]; output lanes aligned by input index
   * plus the maximum lane used on each side. This is the pure part of the
   * "L,M" tag stacking used above/below cells.
   */
  function stackPointerTags(tags, opts) {
    const o = opts || {};
    const gap = nonNegative(o.gap, 2);
    const list = Array.isArray(tags) ? tags : [];
    const lanes = new Array(list.length).fill(0);
    const groups = new Map();
    let maxTop = -1;
    let maxBottom = -1;
    list.forEach(function (tag, index) {
      if (!tag) return;
      const key = String(tag.row || 0) + '|' + (tag.side === 'bottom' ? 'bottom' : 'top');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({tag: tag, index: index});
    });
    groups.forEach(function (group) {
      group.sort(function (a, b) { return (a.tag.x - a.tag.width / 2) - (b.tag.x - b.tag.width / 2); });
      const lastRight = [];
      group.forEach(function (entry) {
        const left = entry.tag.x - entry.tag.width / 2;
        let lane = 0;
        while (lane < lastRight.length && left < lastRight[lane] + gap) lane += 1;
        const right = entry.tag.x + entry.tag.width / 2;
        if (lane === lastRight.length) lastRight.push(right);
        else lastRight[lane] = right;
        lanes[entry.index] = lane;
        if (entry.tag.side === 'bottom') maxBottom = Math.max(maxBottom, lane);
        else maxTop = Math.max(maxTop, lane);
      });
    });
    return {
      lanes: lanes,
      maxTop: maxTop,
      maxBottom: maxBottom,
      topCount: maxTop + 1,
      bottomCount: maxBottom + 1
    };
  }

  function pointerTagWidth(label) {
    return Math.max(24, textWidth(label, MIN_TEXT_SIZE) + 14);
  }

  function cellPointerLayout(pointers, perRow, cell, gap) {
    const columns = Math.max(1, Math.floor(Number(perRow) || 1));
    const descriptors = [];
    pointers.forEach(function (pointer) {
      const row = Math.floor(pointer.index / columns);
      const col = pointer.index % columns;
      descriptors.push({
        pointer: pointer,
        x: col * (cell + gap) + cell / 2,
        width: pointerTagWidth(pointer.label),
        row: row,
        side: pointer.side
      });
    });
    const stacked = stackPointerTags(descriptors);
    const laneByPointer = new Map();
    descriptors.forEach(function (descriptor, index) {
      laneByPointer.set(descriptor.pointer, stacked.lanes[index] || 0);
    });
    return {
      descriptors: descriptors,
      laneByPointer: laneByPointer,
      maxTop: stacked.maxTop,
      maxBottom: stacked.maxBottom,
      topCount: stacked.topCount,
      bottomCount: stacked.bottomCount
    };
  }

  /** Public convenience wrapper around the dimmed predicate. */
  function isDimmed(dimmed, index) {
    return dimPredicate(dimmed)(Number(index));
  }

  /* ------------------------------------------------------------------ *
   * DOM helpers (core.js provides the canonical versions; fallbacks keep
   * this file usable if loaded on its own).
   * ------------------------------------------------------------------ */

  function applyAttrs(node, attrs, isSvg) {
    if (!attrs) return;
    for (const name of Object.keys(attrs)) {
      const value = attrs[name];
      if (value === undefined || value === null) continue;
      if (name === 'text') {
        node.textContent = String(value);
        continue;
      }
      if (name === 'dataset') {
        for (const key of Object.keys(value)) {
          if (value[key] === undefined || value[key] === null) continue;
          if (isSvg) node.setAttribute('data-' + key, String(value[key]));
          else node.dataset[key] = String(value[key]);
        }
        continue;
      }
      if (name === 'on') {
        for (const type of Object.keys(value)) {
          if (typeof value[type] === 'function') node.addEventListener(type, value[type]);
        }
        continue;
      }
      if (name === 'style') {
        if (typeof value === 'string') node.setAttribute('style', value);
        else if (value && typeof value === 'object') {
          for (const key of Object.keys(value)) node.style[key] = value[key];
        }
        continue;
      }
      if (typeof value === 'boolean' && !/^(aria|data)-/.test(name)) {
        if (value) node.setAttribute(name === 'className' ? 'class' : name, '');
        continue;
      }
      node.setAttribute(name === 'className' ? 'class' : name, String(value));
    }
  }

  function appendChild(node, child) {
    if (child === undefined || child === null || child === false) return;
    if (Array.isArray(child)) {
      for (const item of child) appendChild(node, item);
      return;
    }
    if (typeof Node !== 'undefined' && child instanceof Node) {
      node.appendChild(child);
      return;
    }
    node.appendChild(document.createTextNode(String(child)));
  }

  function el(tag, attrs, ...children) {
    if (typeof Lab.el === 'function') return Lab.el(tag, attrs, ...children);
    const node = document.createElement(tag);
    applyAttrs(node, attrs, false);
    for (const child of children) appendChild(node, child);
    return node;
  }

  function svg(tag, attrs, ...children) {
    if (typeof Lab.svg === 'function') return Lab.svg(tag, attrs, ...children);
    const node = document.createElementNS(SVG_NS, tag);
    applyAttrs(node, attrs, true);
    for (const child of children) appendChild(node, child);
    return node;
  }

  function clear(node) {
    if (!node) return;
    if (typeof Lab.clear === 'function') {
      Lab.clear(node);
      return;
    }
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function createRoot(container, className) {
    if (!container || typeof container.appendChild !== 'function') {
      throw new TypeError('Lab visual component needs a container element');
    }
    const root = el('div', {class: 'lab-viz ' + className});
    container.appendChild(root);
    return root;
  }

  /** Build the SVG shell shared by the three components. */
  function createSvgShell(className, label) {
    const svgEl = svg('svg', {
      class: 'lab-svg ' + className,
      role: 'img',
      'aria-label': label,
      viewBox: '0 0 320 64',
      width: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      style: 'display:block;width:100%;height:auto',
      xmlns: SVG_NS
    });
    const titleEl = svg('title');
    titleEl.textContent = label;
    const descEl = svg('desc');
    descEl.textContent = label;
    svgEl.appendChild(titleEl);
    svgEl.appendChild(descEl);
    return {svg: svgEl, title: titleEl, desc: descEl};
  }

  function createShellParts(root, className, label) {
    const shell = createSvgShell(className, label);
    const content = svg('g', {class: 'lab-viz-content'});
    shell.svg.appendChild(content);
    const caption = el('p', {class: 'lab-viz-caption'});
    caption.style.display = 'none';
    const legendHost = el('div', {class: 'lab-legend-host'});
    root.appendChild(shell.svg);
    root.appendChild(caption);
    root.appendChild(legendHost);
    return {
      svg: shell.svg,
      title: shell.title,
      desc: shell.desc,
      content: content,
      caption: caption,
      legendHost: legendHost
    };
  }

  function setAccessibleText(parts, label, description) {
    parts.title.textContent = label;
    parts.desc.textContent = description || label;
    parts.svg.setAttribute('aria-label', label);
  }

  function setCaption(parts, caption) {
    const text = caption === undefined || caption === null ? '' : String(caption);
    parts.caption.textContent = text;
    parts.caption.style.display = text ? '' : 'none';
  }

  function renderLegend(host, roles) {
    clear(host);
    if (!host) return;
    if (!roles || !roles.length) {
      host.style.display = 'none';
      return;
    }
    host.style.display = '';
    const items = roles.map(function (role) {
      return {role: role, label: ROLE_LABEL[role] || role, glyph: ROLE_GLYPH[role] || '•'};
    });
    let legendEl;
    if (typeof Lab.legend === 'function') {
      legendEl = Lab.legend(items);
    } else {
      legendEl = el('ul', {class: 'lab-legend', 'aria-label': 'Legend'});
      for (const item of items) {
        const li = el('li', {class: 'lab-legend-item role-' + item.role},
          el('span', {class: 'lab-legend-swatch', 'aria-hidden': 'true', text: item.glyph}),
          el('span', {class: 'lab-legend-label', text: item.label})
        );
        legendEl.appendChild(li);
      }
    }
    legendEl.classList.add('lab-viz-legend');
    host.appendChild(legendEl);
  }

  function rolesFrom(roleMap, pointers, includeInactive) {
    const found = new Set();
    if (roleMap && typeof roleMap === 'object') {
      for (const key of Object.keys(roleMap)) {
        const role = roleName(roleMap[key]);
        if (role !== 'default') found.add(role);
      }
    }
    for (const pointer of pointers || []) {
      const role = roleName(pointer.role);
      if (role !== 'default') found.add(role);
    }
    if (includeInactive) found.add('inactive');
    return ROLE_ORDER.filter(function (role) { return role !== 'default' && found.has(role); });
  }

  function renderEmpty(parts, text, width) {
    const emptyWidth = Math.max(220, Math.round(Number(width) || EMPTY_VIEW_WIDTH));
    parts.svg.setAttribute('viewBox', '0 0 ' + emptyWidth + ' 64');
    const g = svg('g', {class: 'lab-empty'});
    g.appendChild(svg('rect', {
      class: 'lab-empty-box', x: 4, y: 8, width: emptyWidth - 8, height: 48, rx: 10
    }));
    g.appendChild(svg('text', {
      class: 'lab-empty-text',
      x: emptyWidth / 2,
      y: 33,
      'text-anchor': 'middle',
      'dominant-baseline': 'middle'
    }, escapeText(text)));
    const host = parts.emptyLayer || parts.content;
    host.appendChild(g);
    return text;
  }

  function pointerTag(cx, cellTop, cellSize, pointer, bottomGap, lane, tagHeight, laneHeight) {
    const label = pointer.label || '';
    const width = pointerTagWidth(label);
    const height = positive(tagHeight, POINTER_TAG_HEIGHT);
    const laneStep = positive(laneHeight, POINTER_TAG_LANE);
    const laneIndex = Math.max(0, Math.floor(Number(lane) || 0));
    const bottom = pointer.side === 'bottom';
    const gap = bottomGap === undefined ? POINTER_TAG_GAP : Math.max(POINTER_TAG_GAP, Number(bottomGap) || POINTER_TAG_GAP);
    const tagY = bottom
      ? cellTop + cellSize + gap + laneIndex * laneStep
      : cellTop - gap - height - laneIndex * laneStep;
    const group = svg('g', {
      class: 'lab-pointer-tag role-' + pointer.role,
      'data-side': pointer.side
    });
    group.appendChild(svg('rect', {
      class: 'lab-pointer-tag-box',
      x: cx - width / 2,
      y: tagY,
      width: width,
      height: height,
      rx: 6
    }));
    group.appendChild(svg('text', {
      class: 'lab-pointer-tag-text',
      x: cx,
      y: tagY + height / 2,
      'text-anchor': 'middle',
      'dominant-baseline': 'middle'
    }, label));
    const tipLength = laneIndex === 0 ? 6 : 3;
    const tip = bottom
      ? 'M ' + (cx - 4) + ' ' + tagY + ' L ' + cx + ' ' + (tagY - tipLength) + ' L ' + (cx + 4) + ' ' + tagY + ' Z'
      : 'M ' + (cx - 4) + ' ' + (tagY + height) + ' L ' + cx + ' ' + (tagY + height + tipLength) + ' L ' + (cx + 4) + ' ' + (tagY + height) + ' Z';
    group.appendChild(svg('path', {class: 'lab-pointer-tag-tip', d: tip}));
    return group;
  }

  function pointerSummary(pointers) {
    return (pointers || [])
      .filter(function (p) { return p && p.label; })
      .map(function (p) { return String(p.label) + '=' + String(p.index); })
      .join(', ');
  }

  function valueList(values, limit) {
    const max = limit === undefined ? 12 : limit;
    const shown = values.slice(0, max).map(function (v) { return displayValue(v); });
    if (values.length > max) shown.push('…');
    return shown.join(', ');
  }

  function labelSizeClass(text) {
    const length = String(text).length;
    if (length > 8) return ' is-xlong';
    if (length > 4) return ' is-long';
    return '';
  }

  function rectEdgePoint(cx, cy, halfWidth, halfHeight, ux, uy) {
    if (!ux && !uy) return {x: cx, y: cy};
    const tx = ux ? halfWidth / Math.abs(ux) : Infinity;
    const ty = uy ? halfHeight / Math.abs(uy) : Infinity;
    const t = Math.min(tx, ty);
    return {x: cx + ux * t, y: cy + uy * t};
  }

  /* ------------------------------------------------------------------ *
   * Lab.ArrayView
   * ------------------------------------------------------------------ */

  function ArrayView(container, options) {
    const o = options || {};
    this.options = {
      showIndices: o.showIndices !== false,
      wrap: !!o.wrap,
      maxPerRow: positive(o.maxPerRow, 16),
      cell: positive(o.cell, 54),
      gap: nonNegative(o.gap, 10)
    };
    this.root = createRoot(container, 'lab-array-view');
    this.parts = createShellParts(this.root, 'lab-array-svg', 'Empty array');
    this.container = container;
    bindResize(this, container);
    this.update({values: []});
  }

  ArrayView.prototype.update = function (state) {
    if (!this.parts) return;
    const s = state || {};
    this._lastState = s;
    const values = Array.isArray(s.values) ? s.values : [];
    const showIndices = this.options.showIndices;
    const padX = 16;

    clearEmptyPlaceholder(this.parts);
    clear(this.parts.content);
    renderLegend(this.parts.legendHost, []);
    setCaption(this.parts, s.caption);
    this._lastContainerWidth = measureContainer(this.root || this.container);

    if (!values.length) {
      const emptyWidth = Math.round(clampViewWidth(this._lastContainerWidth, EMPTY_VIEW_WIDTH));
      setSvgMaxWidth(this.parts, emptyWidth);
      renderEmpty(this.parts, 'Empty array', emptyWidth);
      setAccessibleText(this.parts, 'Empty array', s.caption ? 'Empty array. ' + s.caption : 'Empty array');
      return;
    }

    const baseLayout = arrayLayout(values.length, {
      cell: this.options.cell,
      gap: this.options.gap,
      wrap: this.options.wrap,
      maxPerRow: this.options.maxPerRow,
      rowGap: this.options.cell + this.options.gap
    });
    const naturalWidth = baseLayout.width + padX * 2;
    const viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, naturalWidth));
    const fit = arrayFit(values.length, {
      cell: this.options.cell,
      gap: this.options.gap,
      targetWidth: viewWidth - padX * 2,
      minCell: 34,
      minGap: 4,
      wrap: this.options.wrap,
      maxPerRow: this.options.maxPerRow
    });
    const cell = fit.cell;
    const gap = fit.gap;

    const pointers = mergePointers(s.pointers).filter(function (pointer) { return pointer.index < values.length; });
    const pointerLayout = cellPointerLayout(pointers, fit.perRow, cell, gap);
    const tagHeight = POINTER_TAG_HEIGHT;
    const laneStep = POINTER_TAG_LANE;
    const topCount = pointerLayout.topCount;
    const bottomCount = pointerLayout.bottomCount;
    const topPad = topCount
      ? POINTER_TAG_GAP + (topCount - 1) * laneStep + tagHeight + 4
      : 10;
    const bottomGapBase = showIndices ? 22 : 8;
    const bottomPad = bottomCount
      ? bottomGapBase + (bottomCount - 1) * laneStep + tagHeight + 6
      : (showIndices ? 20 : 10);
    const topSpace = topCount ? POINTER_TAG_GAP + (topCount - 1) * laneStep + tagHeight : 0;
    const bottomSpace = bottomCount
      ? bottomGapBase + (bottomCount - 1) * laneStep + tagHeight
      : (showIndices ? 18 : 0);
    const rowGap = cell + 16 + topSpace + bottomSpace;
    const layout = arrayLayout(values.length, {
      cell: cell,
      gap: gap,
      wrap: fit.rows > 1,
      maxPerRow: fit.perRow,
      rowGap: rowGap
    });
    const finalViewWidth = Math.max(viewWidth, Math.round(layout.width + padX * 2));
    setSvgMaxWidth(this.parts, finalViewWidth);
    const height = topPad + layout.height + bottomPad;
    this.parts.svg.setAttribute('viewBox', '0 0 ' + finalViewWidth + ' ' + height);

    const grid = svg('g', {
      class: 'lab-array-grid',
      transform: 'translate(' + padX + ',' + topPad + ')'
    });
    this.parts.content.appendChild(grid);

    const isDim = dimPredicate(s.dimmed);
    const roleMap = s.roles && typeof s.roles === 'object' ? s.roles : {};
    const badges = s.badges && typeof s.badges === 'object' ? s.badges : {};

    for (let i = 0; i < values.length; i += 1) {
      const position = layout.positions[i];
      if (!position) continue;
      const dimmed = isDim(i);
      const role = dimmed ? 'inactive' : roleName(roleMap[i]);
      const group = svg('g', {
        class: 'lab-array-cell role-' + role + (dimmed ? ' is-dimmed' : ''),
        transform: 'translate(' + position.x + ',' + position.y + ')',
        'data-index': String(i)
      });
      group.appendChild(svg('rect', {
        class: 'lab-array-box', x: 0, y: 0, width: cell, height: cell, rx: 10
      }));
      const valueText = displayValue(values[i]);
      group.appendChild(svg('text', {
        class: 'lab-array-value' + labelSizeClass(valueText),
        x: cell / 2,
        y: cell / 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'middle'
      }, valueText));
      if (Object.prototype.hasOwnProperty.call(badges, i) && badges[i] !== undefined && badges[i] !== null && String(badges[i]) !== '') {
        group.appendChild(svg('text', {
          class: 'lab-array-badge',
          x: cell - 6,
          y: 14,
          'text-anchor': 'end'
        }, String(badges[i])));
      }
      if (showIndices) {
        group.appendChild(svg('text', {
          class: 'lab-array-index',
          x: cell / 2,
          y: cell + 16,
          'text-anchor': 'middle'
        }, String(i)));
      }
      grid.appendChild(group);
    }

    for (const pointer of pointers) {
      const position = layout.positions[pointer.index];
      if (!position) continue;
      const lane = pointerLayout.laneByPointer.get(pointer) || 0;
      grid.appendChild(pointerTag(
        position.x + cell / 2,
        position.y,
        cell,
        pointer,
        pointer.side === 'bottom' ? bottomGapBase : POINTER_TAG_GAP,
        lane,
        tagHeight,
        laneStep
      ));
    }

    const inactive = values.reduce(function (count, _value, index) { return count + (isDim(index) ? 1 : 0); }, 0);
    const roles = rolesFrom(roleMap, pointers, inactive > 0);
    renderLegend(this.parts.legendHost, roles);

    let label = 'Array of ' + values.length + (values.length === 1 ? ' value' : ' values');
    if (values.length <= 12) label += ': ' + valueList(values, 12);
    const ptrText = pointerSummary(pointers);
    if (ptrText) label += '. Pointers: ' + ptrText;
    if (inactive) label += '. ' + inactive + (inactive === 1 ? ' inactive cell' : ' inactive cells');
    setAccessibleText(this.parts, label, s.caption ? label + '. ' + s.caption : label);
  };

  ArrayView.prototype.destroy = function () {
    unbindResize(this);
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.parts = null;
  };

  /* ------------------------------------------------------------------ *
   * Lab.MemoryView
   * ------------------------------------------------------------------ */

  function MemoryView(container, options) {
    const o = options || {};
    this.options = {
      cell: positive(o.cell, 64),
      gap: nonNegative(o.gap, 14),
      addressFormat: o.addressFormat === 'hex' ? 'hex' : 'decimal'
    };
    this.uid = uniqueId('memory');
    this.root = createRoot(container, 'lab-memory-view');
    this.parts = createShellParts(this.root, 'lab-memory-svg', 'Empty memory view');
    this.container = container;
    bindResize(this, container);
    this.update({values: []});
  }

  MemoryView.prototype.update = function (state) {
    if (!this.parts) return;
    const s = state || {};
    this._lastState = s;
    const values = Array.isArray(s.values) ? s.values : [];
    const padX = 20;

    clearEmptyPlaceholder(this.parts);
    clear(this.parts.content);
    renderLegend(this.parts.legendHost, []);
    setCaption(this.parts, s.caption);
    this._lastContainerWidth = measureContainer(this.root || this.container);

    if (!values.length) {
      const emptyWidth = Math.round(clampViewWidth(this._lastContainerWidth, EMPTY_VIEW_WIDTH));
      setSvgMaxWidth(this.parts, emptyWidth);
      renderEmpty(this.parts, 'Empty memory view', emptyWidth);
      setAccessibleText(this.parts, 'Empty memory view', s.caption ? 'Empty memory view. ' + s.caption : 'Empty memory view');
      return;
    }

    const addressFormat = s.addressFormat === 'hex' || s.addressFormat === 'decimal'
      ? s.addressFormat
      : this.options.addressFormat;
    const addresses = memoryAddresses(
      values.length,
      s.baseAddress === undefined ? 1000 : s.baseAddress,
      s.stride === undefined ? 8 : s.stride,
      addressFormat
    );
    const links = (Array.isArray(s.links) ? s.links : []).filter(function (link) {
      return link && Number.isInteger(Number(link.from)) && Number.isInteger(Number(link.to))
        && Number(link.from) >= 0 && Number(link.from) < values.length
        && Number(link.to) >= 0 && Number(link.to) < values.length;
    });
    const baseLayout = arrayLayout(values.length, {
      cell: this.options.cell,
      gap: this.options.gap,
      rowGap: this.options.cell + this.options.gap
    });
    const naturalWidth = baseLayout.width + padX * 2;
    const viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, naturalWidth));
    const fit = arrayFit(values.length, {
      cell: this.options.cell,
      gap: this.options.gap,
      targetWidth: viewWidth - padX * 2,
      minCell: 36,
      minGap: 6,
      wrap: true,
      maxPerRow: values.length
    });
    const cell = fit.cell;
    const gap = fit.gap;

    const pointers = mergePointers(s.pointers).filter(function (pointer) { return pointer.index < values.length; });
    const pointerLayout = cellPointerLayout(pointers, fit.perRow, cell, gap);
    const tagHeight = POINTER_TAG_HEIGHT;
    const laneStep = POINTER_TAG_LANE;
    const topCount = pointerLayout.topCount;
    const bottomCount = pointerLayout.bottomCount;
    const bottomGapBase = 30;
    const pointerTop = topCount ? POINTER_TAG_GAP + (topCount - 1) * laneStep + tagHeight + 4 : 0;
    const linkBase = topCount
      ? POINTER_TAG_GAP + (topCount - 1) * laneStep + tagHeight + 30
      : 28;
    const linkExtra = links.length ? linkBase + links.length * 14 + 12 : 0;
    const topPad = Math.max(10, pointerTop, linkExtra);
    const bottomPad = bottomCount
      ? bottomGapBase + (bottomCount - 1) * laneStep + tagHeight + 6
      : 28;
    const topSpace = topCount ? POINTER_TAG_GAP + (topCount - 1) * laneStep + tagHeight : 0;
    const bottomSpace = bottomCount
      ? bottomGapBase + (bottomCount - 1) * laneStep + tagHeight
      : 26;
    const rowGap = cell + 18 + topSpace + bottomSpace;
    const layout = arrayLayout(values.length, {
      cell: cell,
      gap: gap,
      wrap: fit.rows > 1,
      maxPerRow: fit.perRow,
      rowGap: rowGap
    });
    const finalViewWidth = Math.max(viewWidth, Math.round(layout.width + padX * 2));
    setSvgMaxWidth(this.parts, finalViewWidth);
    const height = topPad + layout.height + bottomPad;
    this.parts.svg.setAttribute('viewBox', '0 0 ' + finalViewWidth + ' ' + height);

    const grid = svg('g', {
      class: 'lab-memory-grid',
      transform: 'translate(' + padX + ',' + topPad + ')'
    });
    this.parts.content.appendChild(grid);

    if (links.length) {
      const definitions = svg('defs');
      const marker = svg('marker', {
        id: this.uid + '-arrow',
        class: 'lab-memory-marker',
        markerWidth: 10,
        markerHeight: 10,
        refX: 9,
        refY: 5,
        orient: 'auto',
        markerUnits: 'userSpaceOnUse'
      });
      marker.appendChild(svg('path', {d: 'M0,0 L10,5 L0,10 Z'}));
      definitions.appendChild(marker);
      this.parts.content.appendChild(definitions);
    }

    const isDim = dimPredicate(s.dimmed);
    const roleMap = s.roles && typeof s.roles === 'object' ? s.roles : {};

    for (let i = 0; i < values.length; i += 1) {
      const position = layout.positions[i];
      const dimmed = isDim(i);
      const role = dimmed ? 'inactive' : roleName(roleMap[i]);
      const group = svg('g', {
        class: 'lab-memory-cell role-' + role + (dimmed ? ' is-dimmed' : ''),
        transform: 'translate(' + position.x + ',' + position.y + ')',
        'data-index': String(i)
      });
      group.appendChild(svg('rect', {
        class: 'lab-memory-box', x: 0, y: 0, width: cell, height: cell, rx: 12
      }));
      const valueText = displayValue(values[i]);
      group.appendChild(svg('text', {
        class: 'lab-memory-value' + labelSizeClass(valueText),
        x: cell / 2,
        y: cell / 2 - 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'middle'
      }, valueText));
      group.appendChild(svg('text', {
        class: 'lab-memory-address',
        x: cell / 2,
        y: cell + 18,
        'text-anchor': 'middle'
      }, addresses[i]));
      grid.appendChild(group);
    }

    if (links.length) {
      const linkLayer = svg('g', {class: 'lab-memory-links'});
      grid.appendChild(linkLayer);
      links.forEach(function (link, lane) {
        const from = layout.positions[Number(link.from)];
        const to = layout.positions[Number(link.to)];
        if (!from || !to) return;
        const sx = from.x + cell / 2;
        const tx = to.x + cell / 2;
        const sy = from.y;
        const ty = to.y;
        const rowShift = Math.abs(ty - sy);
        const lift = linkBase + lane * 14 + rowShift;
        let path;
        let lx;
        let ly;
        if (sx === tx) {
          const radius = 18;
          path = 'M ' + (sx - radius) + ' ' + sy
            + ' C ' + (sx - radius - 24) + ' ' + (sy - lift - 20)
            + ' ' + (sx + radius + 24) + ' ' + (sy - lift - 20)
            + ' ' + (sx + radius) + ' ' + sy;
          lx = sx;
          ly = sy - lift - 18;
        } else {
          path = 'M ' + sx + ' ' + sy
            + ' C ' + sx + ' ' + (sy - lift)
            + ' ' + tx + ' ' + (ty - lift)
            + ' ' + tx + ' ' + ty;
          lx = (sx + tx) / 2;
          ly = Math.min(sy, ty) - linkBase * 0.72 - lane * 10;
        }
        linkLayer.appendChild(svg('path', {
          class: 'lab-memory-link',
          d: path,
          'marker-end': 'url(#' + this.uid + '-arrow)'
        }));
        if (link.label !== undefined && link.label !== null && String(link.label) !== '') {
          const text = String(link.label);
          const w = Math.max(18, textWidth(text, MIN_TEXT_SIZE) + 12);
          linkLayer.appendChild(svg('rect', {
            class: 'lab-memory-link-halo',
            x: lx - w / 2,
            y: ly - 10,
            width: w,
            height: 20,
            rx: 6
          }));
          linkLayer.appendChild(svg('text', {
            class: 'lab-memory-link-label',
            x: lx,
            y: ly,
            'text-anchor': 'middle',
            'dominant-baseline': 'middle'
          }, text));
        }
      }, this);
    }

    for (const pointer of pointers) {
      const position = layout.positions[pointer.index];
      if (!position) continue;
      const lane = pointerLayout.laneByPointer.get(pointer) || 0;
      grid.appendChild(pointerTag(
        position.x + cell / 2,
        position.y,
        cell,
        pointer,
        pointer.side === 'bottom' ? bottomGapBase : POINTER_TAG_GAP,
        lane,
        tagHeight,
        laneStep
      ));
    }

    const hasDimmed = values.some(function (_value, index) { return isDim(index); });
    const roles = rolesFrom(roleMap, pointers, hasDimmed);
    renderLegend(this.parts.legendHost, roles);

    let label = 'Memory of ' + values.length + (values.length === 1 ? ' cell' : ' cells')
      + ': values ' + valueList(values, 12)
      + '; addresses ' + addresses[0] + ' to ' + addresses[addresses.length - 1]
      + ' (stride ' + displayValue(s.stride === undefined ? 8 : s.stride) + ')';
    const ptrText = pointerSummary(pointers);
    if (ptrText) label += '. Pointers: ' + ptrText;
    if (links.length) {
      label += '. ' + links.length + (links.length === 1 ? ' reference arrow' : ' reference arrows');
    }
    setAccessibleText(this.parts, label, s.caption ? label + '. ' + s.caption : label);
  };

  MemoryView.prototype.destroy = function () {
    unbindResize(this);
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.parts = null;
  };

  /* ------------------------------------------------------------------ *
   * Lab.MatrixView
   * ------------------------------------------------------------------ */

  function MatrixView(container, options) {
    const o = options || {};
    this.options = {
      cellWidth: positive(o.cellWidth, 52),
      cellHeight: positive(o.cellHeight, 38),
      gap: nonNegative(o.gap, 6)
    };
    this.uid = uniqueId('matrix');
    this.root = createRoot(container, 'lab-matrix-view');
    this.parts = createShellParts(this.root, 'lab-matrix-svg', 'Empty table');
    this.container = container;
    bindResize(this, container);
    this.update({cells: []});
  }

  MatrixView.prototype.update = function (state) {
    if (!this.parts) return;
    const s = state || {};
    this._lastState = s;
    const rows = Array.isArray(s.cells) ? s.cells : [];
    const cols = rows.reduce(function (max, row) {
      return Math.max(max, Array.isArray(row) ? row.length : 0);
    }, 0);

    clearEmptyPlaceholder(this.parts);
    clear(this.parts.content);
    renderLegend(this.parts.legendHost, []);
    setCaption(this.parts, s.caption);
    this._lastContainerWidth = measureContainer(this.root || this.container);

    if (!rows.length || !cols) {
      const emptyWidth = Math.round(clampViewWidth(this._lastContainerWidth, EMPTY_VIEW_WIDTH));
      this.parts.svg.style.minWidth = '';
      this.root.style.overflowX = '';
      setSvgMaxWidth(this.parts, emptyWidth);
      renderEmpty(this.parts, 'Empty table', emptyWidth);
      setAccessibleText(this.parts, 'Empty table', s.caption ? 'Empty table. ' + s.caption : 'Empty table');
      return;
    }

    const pad = 14;
    const rowLabels = Array.isArray(s.rowLabels) && s.rowLabels.length ? s.rowLabels : null;
    const colLabels = Array.isArray(s.colLabels) && s.colLabels.length ? s.colLabels : null;
    const rowHeaderWidth = rowLabels
      ? Math.max.apply(null, rowLabels.map(function (value) { return textWidth(displayValue(value), MIN_TEXT_SIZE); })) + 14
      : 0;
    const colHeaderHeight = colLabels ? 22 : 0;
    const gap = this.options.gap;
    const cellH = this.options.cellHeight;
    const naturalWidth = pad * 2 + rowHeaderWidth
      + cols * this.options.cellWidth + (cols - 1) * gap;
    const viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, naturalWidth));
    const availableForCells = viewWidth - pad * 2 - rowHeaderWidth - (cols - 1) * gap;
    const cellW = Math.max(28, Math.min(this.options.cellWidth, availableForCells / cols));
    const contentWidth = pad * 2 + rowHeaderWidth + cols * cellW + (cols - 1) * gap;
    const needsScroll = contentWidth > viewWidth + 0.5;
    const finalWidth = needsScroll ? Math.round(contentWidth) : viewWidth;
    setSvgMaxWidth(this.parts, finalWidth);
    if (needsScroll) {
      this.parts.svg.style.minWidth = finalWidth + 'px';
      this.root.style.overflowX = 'auto';
    } else {
      this.parts.svg.style.minWidth = '';
      this.root.style.overflowX = '';
    }
    const gridX = pad + rowHeaderWidth;
    const gridY = pad + colHeaderHeight;
    const height = pad * 2 + colHeaderHeight + rows.length * cellH + (rows.length - 1) * gap;
    this.parts.svg.setAttribute('viewBox', '0 0 ' + finalWidth + ' ' + height);

    if (colLabels) {
      const headerLayer = svg('g', {class: 'lab-matrix-columns'});
      for (let c = 0; c < cols; c += 1) {
        const label = displayValue(colLabels[c], '');
        if (label === '') continue;
        headerLayer.appendChild(svg('text', {
          class: 'lab-matrix-header',
          x: gridX + c * (cellW + gap) + cellW / 2,
          y: pad + 15,
          'text-anchor': 'middle'
        }, label));
      }
      this.parts.content.appendChild(headerLayer);
    }

    if (rowLabels) {
      const headerLayer = svg('g', {class: 'lab-matrix-rows'});
      for (let r = 0; r < rows.length; r += 1) {
        const label = displayValue(rowLabels[r], '');
        if (label === '') continue;
        headerLayer.appendChild(svg('text', {
          class: 'lab-matrix-header',
          x: gridX - 10,
          y: gridY + r * (cellH + gap) + cellH / 2,
          'text-anchor': 'end',
          'dominant-baseline': 'middle'
        }, label));
      }
      this.parts.content.appendChild(headerLayer);
    }

    const cellLayer = svg('g', {class: 'lab-matrix-cells'});
    this.parts.content.appendChild(cellLayer);
    const roles = s.roles && typeof s.roles === 'object' ? s.roles : {};
    const placeholder = s.placeholder === undefined || s.placeholder === null
      ? DEFAULT_PLACEHOLDER
      : String(s.placeholder);

    for (let r = 0; r < rows.length; r += 1) {
      const row = Array.isArray(rows[r]) ? rows[r] : [];
      for (let c = 0; c < cols; c += 1) {
        const raw = c < row.length ? row[c] : null;
        const empty = raw === null || raw === undefined;
        const role = roleName(roles[r + ',' + c]);
        const group = svg('g', {
          class: 'lab-matrix-cell role-' + role + (empty ? ' is-empty' : ''),
          transform: 'translate(' + (gridX + c * (cellW + gap)) + ',' + (gridY + r * (cellH + gap)) + ')',
          'data-cell': r + ',' + c
        });
        group.appendChild(svg('rect', {
          class: 'lab-matrix-box', x: 0, y: 0, width: cellW, height: cellH, rx: 8
        }));
        const valueText = empty ? placeholder : displayValue(raw);
        group.appendChild(svg('text', {
          class: 'lab-matrix-value' + labelSizeClass(valueText),
          x: cellW / 2,
          y: cellH / 2,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        }, valueText));
        cellLayer.appendChild(group);
      }
    }

    const arrows = Array.isArray(s.arrows) ? s.arrows.filter(function (arrow) {
      if (!arrow || !Array.isArray(arrow.from) || !Array.isArray(arrow.to)) return false;
      if (arrow.from.length < 2 || arrow.to.length < 2) return false;
      const fromR = Math.floor(Number(arrow.from[0]));
      const fromC = Math.floor(Number(arrow.from[1]));
      const toR = Math.floor(Number(arrow.to[0]));
      const toC = Math.floor(Number(arrow.to[1]));
      return fromR >= 0 && fromR < rows.length && fromC >= 0 && fromC < cols
        && toR >= 0 && toR < rows.length && toC >= 0 && toC < cols;
    }) : [];
    if (arrows.length) {
      const definitions = svg('defs');
      const marker = svg('marker', {
        id: this.uid + '-arrow',
        class: 'lab-matrix-marker',
        markerWidth: 10,
        markerHeight: 10,
        refX: 9,
        refY: 5,
        orient: 'auto',
        markerUnits: 'userSpaceOnUse'
      });
      marker.appendChild(svg('path', {d: 'M0,0 L10,5 L0,10 Z'}));
      definitions.appendChild(marker);
      this.parts.content.appendChild(definitions);

      const arrowLayer = svg('g', {class: 'lab-matrix-arrows'});
      for (const arrow of arrows) {
        const from = this.cellCenter(arrow.from, gridX, gridY, cellW, gap);
        const to = this.cellCenter(arrow.to, gridX, gridY, cellW, gap);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const length = Math.hypot(dx, dy);
        if (length < 1) continue;
        const ux = dx / length;
        const uy = dy / length;
        const p1raw = rectEdgePoint(from.x, from.y, cellW / 2, cellH / 2, ux, uy);
        const p2raw = rectEdgePoint(to.x, to.y, cellW / 2, cellH / 2, -ux, -uy);
        const p1 = {x: p1raw.x + ux * 3, y: p1raw.y + uy * 3};
        const p2 = {x: p2raw.x - ux * 3, y: p2raw.y - uy * 3};
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        const bend = Math.min(26, length * 0.16);
        const qx = mx - uy * bend;
        const qy = my + ux * bend;
        arrowLayer.appendChild(svg('path', {
          class: 'lab-matrix-arrow',
          d: 'M ' + p1.x + ' ' + p1.y + ' Q ' + qx + ' ' + qy + ' ' + p2.x + ' ' + p2.y,
          'marker-end': 'url(#' + this.uid + '-arrow)'
        }));
      }
      this.parts.content.appendChild(arrowLayer);
    }

    const usedRoles = rolesFrom(roles, [], false);
    renderLegend(this.parts.legendHost, usedRoles);

    let label = 'Table with ' + rows.length + (rows.length === 1 ? ' row' : ' rows')
      + ' and ' + cols + (cols === 1 ? ' column' : ' columns');
    if (rowLabels) label += '; row labels ' + valueList(rowLabels, 6);
    if (colLabels) label += '; column labels ' + valueList(colLabels, 6);
    let activeCell = null;
    for (let r = 0; r < rows.length && !activeCell; r += 1) {
      const row = Array.isArray(rows[r]) ? rows[r] : [];
      for (let c = 0; c < cols; c += 1) {
        if (roleName(roles[r + ',' + c]) === 'candidate') {
          activeCell = {r: r, c: c, value: row[c]};
          break;
        }
      }
    }
    if (activeCell) {
      label += '. Active cell (' + activeCell.r + ',' + activeCell.c + ') = ' + displayValue(activeCell.value);
    }
    setAccessibleText(this.parts, label, s.caption ? label + '. ' + s.caption : label);
  };

  MatrixView.prototype.cellCenter = function (cell, gridX, gridY, cellWidth, cellGap) {
    const width = Number.isFinite(Number(cellWidth)) ? Number(cellWidth) : this.options.cellWidth;
    const gap = Number.isFinite(Number(cellGap)) ? Number(cellGap) : this.options.gap;
    const r = Math.max(0, Math.floor(Number(cell[0])));
    const c = Math.max(0, Math.floor(Number(cell[1])));
    return {
      x: gridX + c * (width + gap) + width / 2,
      y: gridY + r * (this.options.cellHeight + gap) + this.options.cellHeight / 2
    };
  };

  MatrixView.prototype.destroy = function () {
    unbindResize(this);
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.parts = null;
  };

  /* ------------------------------------------------------------------ *
   * Exports
   * ------------------------------------------------------------------ */

  Lab.memoryAddresses = memoryAddresses;
  Lab.arrayLayout = arrayLayout;
  Lab.arrayFit = arrayFit;
  Lab.clampViewWidth = clampViewWidth;
  Lab.mergePointers = mergePointers;
  Lab.stackPointerTags = stackPointerTags;
  Lab.isDimmed = isDimmed;
  Lab.ArrayView = ArrayView;
  Lab.MemoryView = MemoryView;
  Lab.MatrixView = MatrixView;

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
