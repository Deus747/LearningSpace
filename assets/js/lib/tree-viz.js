/*!
 * LearningSpace visual library — trees, graphs and queue/stack views.
 *
 * UMD-lite module: pure helpers + DOM components on the global `Lab`
 * namespace. `core.js` is required in the browser for `Lab.svg`, `Lab.el`,
 * `Lab.clear` and `Lab.legend`; those helpers are looked up lazily, so this
 * file can also be required in Node for pure layout tests.
 *
 * For the rounded-card look of the visual reference, pass the component's
 * container as the `body` of `Lab.card({title, caption, body})`.
 *
 * Responsive behaviour: every component measures its own rendered width
 * (ResizeObserver, with a window-resize fallback) and sets the SVG viewBox
 * width to that measured width clamped to [280, natural width], so one SVG
 * unit is about one CSS pixel and labels/badges stay at least 12px on normal
 * page columns. SVG max-width equals the natural drawing width, so nothing is
 * upscaled past 1:1; width:100%; height:auto is preserved. Captions are always
 * HTML <p class="lab-viz-caption"> below the SVG, and the queue/stack heading
 * is an HTML label above it, so long text wraps instead of clipping.
 *
 * ---------------------------------------------------------------------------
 * Lab.TreeView  (visual-reference archetype 2)
 * ---------------------------------------------------------------------------
 *   new Lab.TreeView(container, {
 *     nodeRadius: 18, levelHeight: 70, minGap: 12,
 *     highlightRoot: true,   // auto-highlight the root when no roles are given
 *     width: undefined       // optional minimum layout width (centres the tree)
 *   })
 *   view.update(state)
 *   view.destroy()
 *
 *   Explicit tree state:
 *     {
 *       nodes: [
 *         {id: 'a', label: '8', parent: null},
 *         {id: 'b', label: '4', parent: 'a'},
 *         {id: 'c', label: '12', parent: 'a', role: 'candidate', badge: 'h=2'}
 *       ],
 *       edgeRoles: {'a-b': 'active'},   // keyed "parent-child"
 *       pointers: [{id: 'a', label: 'root'}],
 *       highlightPath: ['a', 'b'],
 *       caption: 'Complete binary tree'
 *     }
 *
 *   Heap shortcut (implicit complete binary tree from an array):
 *     {
 *       heap: [8, 4, 12, 2, 6, 10, 14],
 *       roles: {0: 'active', 3: 'inactive'},  // {heapIndex: role}
 *       swapPair: [1, 2],                     // both cells candidate
 *       caption: 'Inserting 7 ...'
 *     }
 *
 *   `nodes` may use either `parent` or `children: [ids]` (or both). IDs may be
 *   strings or numbers. Position changes animate through a CSS transform
 *   transition unless the user prefers reduced motion. With no roles at all,
 *   the root is highlighted `active` so the reference blue-root look appears.
 *
 *   Binary trees: give each node `side: 'left' | 'right'` (its side relative to its parent). When any node declares a
 *   side and no node has more than two children, nodes are placed by in-order rank, so a lone child keeps its side
 *   (needed for rotations, BST deletion and chains). Without any `side` the tidy layout centres parents over children.
 *
 * ---------------------------------------------------------------------------
 * Lab.GraphView
 * ---------------------------------------------------------------------------
 *   new Lab.GraphView(container, {
 *     width: 560, height: 360, nodeRadius: 20, margin: 44, directed: false
 *   })
 *   view.update({
 *     nodes: [
 *       {id: 'A', label: 'A', role: 'active', badge: 'd=0'},
 *       {id: 'B'}
 *     ],
 *     edges: [
 *       {from: 'A', to: 'B', weight: 4, role: 'candidate', directed: true}
 *     ],
 *     directed: true,
 *     pointers: [{id: 'A', label: 'start'}],
 *     caption: 'BFS frontier in amber'
 *   })
 *
 *   If EVERY node has numeric x/y, those coordinates are scaled into the
 *   viewBox and used as the fixed layout (partial x/y are ignored). Otherwise
 *   a deterministic computed layout is used (circle for <= 8 nodes,
 *   fixed-iteration force for more).
 *   Directed edges get arrowheads via per-instance marker definitions.
 *   Weights are drawn at edge midpoints over a background halo.
 *
 * ---------------------------------------------------------------------------
 * Lab.QueueStackView
 * ---------------------------------------------------------------------------
 *   new Lab.QueueStackView(container, {kind: 'queue', label: 'BFS frontier'})
 *   view.update({items: ['A', 'B', 'C'], roles: {1: 'active'}, caption?})
 *   Lab.queueView(container, opts)  // convenience factory for QueueStackView
 *
 *   kind 'queue' draws a horizontal row with front/back tags; kind 'stack'
 *   draws a vertical stack with a top tag. Empty input renders an "empty"
 *   placeholder instead of throwing. Items are in storage order: for a queue
 *   items[0] is the front and the last item is the back; for a stack items[0]
 *   is the bottom and the last item is the top. Queue/stack boxes are 52x44
 *   user units; queues wrap to extra rows when the measured column is narrower than
 *   the natural row, and the SVG never scales above 1:1. The optional label is
 *   rendered as an HTML heading above the SVG.
 *
 * ---------------------------------------------------------------------------
 * Pure helpers (unit-tested in tests/tree-viz.test.cjs)
 * ---------------------------------------------------------------------------
 *   Lab.heapToTree(heapArray) -> nodes[]
 *       [{id: i, label, parent, children}] with children 2i+1 / 2i+2.
 *   Lab.layoutTree(nodesOrRootedTree, {width?, levelHeight=70, nodeRadius=18,
 *                                      minGap=12})
 *       -> {positions: {id: {x, y}}, width, height, depth}
 *       In-order x assignment: leaves evenly spaced by 2r+minGap, parents
 *       centred over their children. Deterministic for empty, single-node,
 *       chain and forest inputs.
 *   Lab.layoutGraph(nodes, edges, {width=560, height=360, margin=44})
 *       -> {positions: {id: {x, y}}, width, height}
 *       Deterministic; every position lies inside the viewBox.
 *
 * Roles: 'active' | 'candidate' | 'success' | 'error' | 'inactive' | 'extra'
 * | 'default'. Node and edge groups carry `role-<name>`; inactive is dashed +
 * faded, candidate dotted, error thick and extra dash-dot, so colour is never
 * the only cue.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ROLE_ORDER = ['active', 'candidate', 'success', 'error', 'inactive', 'extra', 'default'];
  const ROLE_SET = new Set(ROLE_ORDER);
  const ROLE_LABEL = {
    active: 'current / active',
    candidate: 'candidate / frontier',
    success: 'success / found',
    error: 'invalid / error',
    inactive: 'inactive / visited',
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
  const MIN_VIEW_WIDTH = 280;
  const EMPTY_VIEW_WIDTH = 320;
  const MIN_NODE_RADIUS = 12;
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

  function clamp(value, lo, hi) {
    return Math.min(Math.max(value, lo), hi);
  }

  function roleName(value) {
    return typeof value === 'string' && ROLE_SET.has(value) ? value : 'default';
  }

  function displayValue(value, placeholder) {
    if (value === null || value === undefined) return placeholder === undefined ? '–' : placeholder;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return '–';
      return Object.is(value, -0) ? '0' : String(value);
    }
    return String(value);
  }

  function textWidth(text, fontSize) {
    return Math.max(8, String(text).length * (fontSize || 11) * 0.6);
  }

  function uniqueId(prefix) {
    instanceSeq += 1;
    return 'lab-' + String(prefix) + '-' + String(instanceSeq);
  }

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

  function nodePointerWidth(label) {
    return Math.max(24, textWidth(label, MIN_TEXT_SIZE) + 14);
  }

  /** Greedy horizontal lane assignment for node pointer tags. */
  function stackNodePointers(tags, gap) {
    const list = Array.isArray(tags) ? tags : [];
    const lanes = new Array(list.length).fill(0);
    const order = list.map(function (tag, index) { return {tag: tag, index: index}; })
      .sort(function (a, b) { return (a.tag.x - a.tag.width / 2) - (b.tag.x - b.tag.width / 2); });
    const lastRight = [];
    let maxLane = -1;
    order.forEach(function (entry) {
      const left = entry.tag.x - entry.tag.width / 2;
      let lane = 0;
      while (lane < lastRight.length && left < lastRight[lane] + (gap === undefined ? 2 : gap)) lane += 1;
      const right = entry.tag.x + entry.tag.width / 2;
      if (lane === lastRight.length) lastRight.push(right);
      else lastRight[lane] = right;
      lanes[entry.index] = lane;
      maxLane = Math.max(maxLane, lane);
    });
    return {lanes: lanes, maxLane: maxLane, count: maxLane + 1};
  }

  function labelSizeClass(text) {
    const length = String(text).length;
    if (length > 6) return ' is-xlong';
    if (length > 3) return ' is-long';
    return '';
  }

  function valueList(values, limit) {
    const max = limit === undefined ? 12 : limit;
    const shown = values.slice(0, max).map(function (value) { return displayValue(value); });
    if (values.length > max) shown.push('…');
    return shown.join(', ');
  }

  /* ------------------------------------------------------------------ *
   * DOM helpers (canonical versions live in core.js)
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

  function createShellParts(root, className, label) {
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
    const title = svg('title');
    title.textContent = label;
    const desc = svg('desc');
    desc.textContent = label;
    svgEl.appendChild(title);
    svgEl.appendChild(desc);
    const content = svg('g', {class: 'lab-viz-content'});
    svgEl.appendChild(content);
    const captionEl = el('p', {class: 'lab-viz-caption'});
    captionEl.style.display = 'none';
    const legendHost = el('div', {class: 'lab-legend-host'});
    root.appendChild(svgEl);
    root.appendChild(captionEl);
    root.appendChild(legendHost);
    return {
      svg: svgEl,
      title: title,
      desc: desc,
      content: content,
      caption: captionEl,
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
    if (!host) return;
    clear(host);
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

  function rolesFrom(roleMap, extraRoles) {
    const found = new Set();
    if (roleMap && typeof roleMap === 'object') {
      for (const key of Object.keys(roleMap)) {
        const role = roleName(roleMap[key]);
        if (role !== 'default') found.add(role);
      }
    }
    for (const role of extraRoles || []) {
      const normalized = roleName(role);
      if (normalized !== 'default') found.add(normalized);
    }
    return ROLE_ORDER.filter(function (role) { return role !== 'default' && found.has(role); });
  }

  function renderEmpty(parts, text, width) {
    const emptyWidth = Math.max(220, Math.round(Number(width) || EMPTY_VIEW_WIDTH));
    parts.svg.setAttribute('viewBox', '0 0 ' + emptyWidth + ' 64');
    const group = svg('g', {class: 'lab-empty'});
    group.appendChild(svg('rect', {
      class: 'lab-empty-box', x: 4, y: 8, width: emptyWidth - 8, height: 48, rx: 10
    }));
    group.appendChild(svg('text', {
      class: 'lab-empty-text',
      x: emptyWidth / 2,
      y: 33,
      'text-anchor': 'middle',
      'dominant-baseline': 'middle'
    }, String(text)));
    const host = parts.emptyLayer || parts.content;
    host.appendChild(group);
  }

  /** Floating tag above a tree/graph node, stacked in a vertical lane. */
  function nodePointerTag(cx, nodeTop, label, role, lane) {
    const width = nodePointerWidth(label);
    const height = POINTER_TAG_HEIGHT;
    const laneIndex = Math.max(0, Math.floor(Number(lane) || 0));
    const tagY = nodeTop - POINTER_TAG_GAP - height - laneIndex * POINTER_TAG_LANE;
    const group = svg('g', {class: 'lab-pointer-tag role-' + role, 'data-side': 'top'});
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
    group.appendChild(svg('path', {
      class: 'lab-pointer-tag-tip',
      d: 'M ' + (cx - 4) + ' ' + (tagY + height) + ' L ' + cx + ' ' + (tagY + height + (laneIndex === 0 ? 6 : 3)) + ' L ' + (cx + 4) + ' ' + (tagY + height) + ' Z'
    }));
    return group;
  }

  /* ------------------------------------------------------------------ *
   * Pure tree helpers
   * ------------------------------------------------------------------ */

  /**
   * Build an implicit complete binary tree from a heap array.
   * Children of index i are 2i+1 and 2i+2; the root has parent null.
   */
  function heapToTree(heap) {
    if (!Array.isArray(heap)) return [];
    const nodes = [];
    for (let i = 0; i < heap.length; i += 1) {
      const children = [];
      if (2 * i + 1 < heap.length) children.push(2 * i + 1);
      if (2 * i + 2 < heap.length) children.push(2 * i + 2);
      nodes.push({
        id: i,
        label: displayValue(heap[i]),
        parent: i === 0 ? null : Math.floor((i - 1) / 2),
        children: children
      });
    }
    return nodes;
  }

  /**
   * Normalise a node list into a single-parent forest. Explicit `children`
   * arrays win over `parent` fields for ordering; duplicate ids are ignored.
   */
  function buildStructure(inputNodes) {
    const source = Array.isArray(inputNodes) ? inputNodes : [];
    const list = [];
    const byId = new Map();
    for (const node of source) {
      if (!node || node.id === undefined || node.id === null) continue;
      const id = String(node.id);
      if (byId.has(id)) continue;
      byId.set(id, node);
      list.push(node);
    }
    const ids = list.map(function (node) { return String(node.id); });
    const children = new Map();
    const parentOf = new Map();
    ids.forEach(function (id) {
      children.set(id, []);
      parentOf.set(id, null);
    });

    // Explicit child lists first, so their order is preserved.
    for (const node of list) {
      const id = String(node.id);
      if (!Array.isArray(node.children)) continue;
      for (const raw of node.children) {
        const childId = String(raw);
        if (childId === id || !byId.has(childId)) continue;
        if (parentOf.get(childId) !== null) continue;
        parentOf.set(childId, id);
        children.get(id).push(childId);
      }
    }

    // Parent fields fill in whatever was not listed explicitly.
    for (const node of list) {
      const id = String(node.id);
      if (node.parent === undefined || node.parent === null) continue;
      const parentId = String(node.parent);
      if (parentId === id || !byId.has(parentId)) continue;
      if (parentOf.get(id) !== null) continue;
      parentOf.set(id, parentId);
      children.get(parentId).push(id);
    }

    const roots = ids.filter(function (id) { return parentOf.get(id) === null; });
    return {list: list, ids: ids, byId: byId, children: children, parentOf: parentOf, roots: roots};
  }

  /**
   * Reingold–Tilford-style tidy layout: leaves are evenly spaced, parents are
   * centred over the span of their children. Deterministic and collision-free
   * at every level for proper trees and degenerate chains.
   */
  function layoutTree(rootedTree, opts) {
    const o = opts || {};
    const inputNodes = Array.isArray(rootedTree)
      ? rootedTree
      : (rootedTree && Array.isArray(rootedTree.nodes) ? rootedTree.nodes : []);
    const structure = buildStructure(inputNodes);
    const nodeRadius = positive(o.nodeRadius, 18);
    const levelHeight = positive(o.levelHeight, 70);
    const minGap = nonNegative(o.minGap, 12);
    const positions = {};

    if (!structure.list.length) {
      return {positions: positions, width: 0, height: 0, depth: 0};
    }

    const slot = nodeRadius * 2 + minGap;
    let leafCursor = 0;
    const visited = new Set();
    const depthById = new Map();

    // Binary mode: a node's `side` ('left' | 'right', relative to its parent) is declared, so a lone child keeps its side.
    // Each node sits at its in-order rank; two nodes at the same depth are at least two ranks apart, so a pitch of half a
    // slot never overlaps them. Rank gives the same width as the tidy layout for balanced trees and keeps left/right shape.
    function sideOf(id) {
      const side = structure.byId.get(id).side;
      return side === 'left' || side === 'right' ? side : null;
    }
    const binary = structure.ids.some(function (id) { return sideOf(id) !== null; }) &&
      structure.ids.every(function (id) { return structure.children.get(id).length <= 2; });
    let rankCursor = 0;

    function placeBinary(id, depth) {
      if (visited.has(id)) return null;
      visited.add(id);
      depthById.set(id, depth);
      const kids = structure.children.get(id).filter(function (child) { return !visited.has(child); });
      let leftKid = null;
      let rightKid = null;
      if (kids.length === 2) {
        const swap = sideOf(kids[0]) === 'right' || sideOf(kids[1]) === 'left';
        leftKid = swap ? kids[1] : kids[0];
        rightKid = swap ? kids[0] : kids[1];
      } else if (kids.length === 1) {
        if (sideOf(kids[0]) === 'right') rightKid = kids[0];
        else leftKid = kids[0];
      }
      if (leftKid !== null) placeBinary(leftKid, depth + 1);
      const position = {x: nodeRadius + rankCursor * slot / 2, y: nodeRadius + depth * levelHeight};
      rankCursor += 1;
      positions[id] = position;
      if (rightKid !== null) placeBinary(rightKid, depth + 1);
      return position;
    }
    const placeNode = binary ? placeBinary : place;

    function place(id, depth) {
      if (visited.has(id)) return null;
      visited.add(id);
      depthById.set(id, depth);
      const kids = structure.children.get(id).filter(function (child) { return !visited.has(child); });
      let x;
      if (!kids.length) {
        x = nodeRadius + leafCursor * slot;
        leafCursor += 1;
      } else {
        let first = null;
        let last = null;
        for (const kid of kids) {
          const childPos = place(kid, depth + 1);
          if (!childPos) continue;
          if (first === null) first = childPos.x;
          last = childPos.x;
        }
        x = first === null ? nodeRadius + (leafCursor++) * slot : (first + last) / 2;
      }
      const position = {x: x, y: nodeRadius + depth * levelHeight};
      positions[id] = position;
      return position;
    }

    const roots = structure.roots.slice();
    if (!roots.length && structure.ids.length) roots.push(structure.ids[0]);
    for (const rootId of roots) placeNode(rootId, 0);
    for (const id of structure.ids) {
      if (!visited.has(id)) placeNode(id, 0);
    }

    let maxX = 0;
    let maxDepth = 0;
    for (const id of Object.keys(positions)) {
      maxX = Math.max(maxX, positions[id].x);
      maxDepth = Math.max(maxDepth, depthById.get(id) || 0);
    }

    let width = maxX + nodeRadius;
    const height = maxDepth * levelHeight + nodeRadius * 2;
    const requestedWidth = Number(o.width);
    if (Number.isFinite(requestedWidth) && requestedWidth > width) {
      const shift = (requestedWidth - width) / 2;
      for (const id of Object.keys(positions)) positions[id].x += shift;
      width = requestedWidth;
    }
    return {positions: positions, width: width, height: height, depth: maxDepth};
  }

  /* ------------------------------------------------------------------ *
   * Pure graph layout
   * ------------------------------------------------------------------ */

  function normaliseGraphNodes(nodes) {
    const list = [];
    const byId = new Map();
    if (!Array.isArray(nodes)) return {list: list, byId: byId};
    for (const node of nodes) {
      if (!node || node.id === undefined || node.id === null) continue;
      const id = String(node.id);
      if (byId.has(id)) continue;
      byId.set(id, node);
      list.push(node);
    }
    return {list: list, byId: byId};
  }

  function normaliseGraphEdges(edges, byId) {
    if (!Array.isArray(edges)) return [];
    const out = [];
    for (const edge of edges) {
      if (!edge || edge.from === undefined || edge.from === null || edge.to === undefined || edge.to === null) continue;
      const from = String(edge.from);
      const to = String(edge.to);
      if (!byId.has(from) || !byId.has(to)) continue;
      out.push({raw: edge, from: from, to: to});
    }
    return out;
  }

  /**
   * Deterministic graph layout. Fixed coordinates (all nodes with x/y) are
   * scaled into the viewBox; small graphs use a circle; larger graphs use a
   * bounded, fixed-iteration force simulation with a seed-free ring start.
   */
  function layoutGraph(nodes, edges, opts) {
    const o = opts || {};
    const width = positive(o.width, 560);
    const height = positive(o.height, 360);
    const margin = clamp(positive(o.margin, 44), 0, Math.min(width, height) / 3);
    const normalised = normaliseGraphNodes(nodes);
    const list = normalised.list;
    const positions = {};
    if (!list.length) return {positions: positions, width: width, height: height};

    const graphEdges = normaliseGraphEdges(edges, normalised.byId);
    const minX = margin;
    const maxX = width - margin;
    const minY = margin;
    const maxY = height - margin;
    const allHaveCoords = list.every(function (node) {
      return Number.isFinite(Number(node.x)) && Number.isFinite(Number(node.y));
    });

    if (allHaveCoords) {
      const xs = list.map(function (node) { return Number(node.x); });
      const ys = list.map(function (node) { return Number(node.y); });
      const dataMinX = Math.min.apply(null, xs);
      const dataMaxX = Math.max.apply(null, xs);
      const dataMinY = Math.min.apply(null, ys);
      const dataMaxY = Math.max.apply(null, ys);
      const spanX = dataMaxX - dataMinX;
      const spanY = dataMaxY - dataMinY;
      const availableW = Math.max(1, maxX - minX);
      const availableH = Math.max(1, maxY - minY);
      if (spanX === 0 && spanY === 0) {
        list.forEach(function (node) {
          positions[String(node.id)] = {x: width / 2, y: height / 2};
        });
      } else {
        const scaleX = spanX ? availableW / spanX : Infinity;
        const scaleY = spanY ? availableH / spanY : Infinity;
        const scale = Math.min(scaleX, scaleY);
        const drawW = spanX * scale;
        const drawH = spanY * scale;
        const offsetX = minX + (availableW - drawW) / 2;
        const offsetY = minY + (availableH - drawH) / 2;
        list.forEach(function (node) {
          const id = String(node.id);
          positions[id] = {
            x: clamp(offsetX + (Number(node.x) - dataMinX) * scale, minX, maxX),
            y: clamp(offsetY + (Number(node.y) - dataMinY) * scale, minY, maxY)
          };
        });
      }
    } else if (list.length <= 8) {
      const cx = width / 2;
      const cy = height / 2;
      const rx = Math.max(1, (maxX - minX) / 2);
      const ry = Math.max(1, (maxY - minY) / 2);
      if (list.length === 1) {
        positions[String(list[0].id)] = {x: cx, y: cy};
      } else {
        list.forEach(function (node, index) {
          const angle = -Math.PI / 2 + (2 * Math.PI * index) / list.length;
          positions[String(node.id)] = {
            x: cx + Math.cos(angle) * rx,
            y: cy + Math.sin(angle) * ry
          };
        });
      }
    } else {
      // Fixed-iteration force layout with a deterministic ring initialisation.
      const n = list.length;
      const indexById = new Map();
      list.forEach(function (node, index) { indexById.set(String(node.id), index); });
      const px = new Array(n);
      const py = new Array(n);
      const cx = width / 2;
      const cy = height / 2;
      const ring = Math.min(maxX - minX, maxY - minY) * 0.42;
      const goldenAngle = 2.399963229728653;
      for (let i = 0; i < n; i += 1) {
        const angle = -Math.PI / 2 + i * goldenAngle;
        const radius = ring * (0.55 + 0.45 * ((i * 0.6180339887498949) % 1));
        px[i] = clamp(cx + Math.cos(angle) * radius, minX, maxX);
        py[i] = clamp(cy + Math.sin(angle) * radius, minY, maxY);
      }
      const links = [];
      for (const edge of graphEdges) {
        const a = indexById.get(edge.from);
        const b = indexById.get(edge.to);
        if (a !== undefined && b !== undefined && a !== b) links.push([a, b]);
      }
      const area = Math.max(1, (maxX - minX) * (maxY - minY) / n);
      const k = Math.sqrt(area);
      const iterations = 90;

      for (let iteration = 0; iteration < iterations; iteration += 1) {
        const fx = new Array(n).fill(0);
        const fy = new Array(n).fill(0);
        for (let i = 0; i < n; i += 1) {
          for (let j = i + 1; j < n; j += 1) {
            let dx = px[j] - px[i];
            let dy = py[j] - py[i];
            let distance2 = dx * dx + dy * dy;
            if (distance2 < 0.01) {
              dx = 0.1 + ((i * 13 + j * 7) % 9) * 0.01;
              dy = 0.1 + ((i * 5 + j * 11) % 9) * 0.01;
              distance2 = dx * dx + dy * dy;
            }
            const distance = Math.sqrt(distance2);
            const repulsion = Math.min(60, (k * k) / distance2 * 0.6);
            const ux = dx / distance;
            const uy = dy / distance;
            fx[i] -= ux * repulsion;
            fy[i] -= uy * repulsion;
            fx[j] += ux * repulsion;
            fy[j] += uy * repulsion;
          }
        }
        for (const [a, b] of links) {
          const dx = px[b] - px[a];
          const dy = py[b] - py[a];
          const distance = Math.max(0.001, Math.hypot(dx, dy));
          const rest = k * 0.8;
          const pull = (distance - rest) * 0.02;
          const ux = dx / distance;
          const uy = dy / distance;
          fx[a] += ux * pull;
          fy[a] += uy * pull;
          fx[b] -= ux * pull;
          fy[b] -= uy * pull;
        }
        const temperature = Math.max(0.4, (1 - iteration / iterations) * Math.min(width, height) * 0.05);
        for (let i = 0; i < n; i += 1) {
          fx[i] += (cx - px[i]) * 0.012;
          fy[i] += (cy - py[i]) * 0.012;
          px[i] = clamp(px[i] + clamp(fx[i], -temperature, temperature), minX, maxX);
          py[i] = clamp(py[i] + clamp(fy[i], -temperature, temperature), minY, maxY);
        }
      }
      list.forEach(function (node, index) {
        positions[String(node.id)] = {x: px[index], y: py[index]};
      });
    }

    return {positions: positions, width: width, height: height};
  }

  /* ------------------------------------------------------------------ *
   * Tree state normalisation
   * ------------------------------------------------------------------ */

  function buildTreeState(state) {
    const s = state || {};
    let nodes = [];
    let isHeap = false;

    if (Array.isArray(s.heap)) {
      isHeap = true;
      nodes = heapToTree(s.heap);
      if (s.roles && typeof s.roles === 'object') {
        for (const node of nodes) {
          if (Object.prototype.hasOwnProperty.call(s.roles, node.id)) node.role = s.roles[node.id];
        }
      }
      if (Array.isArray(s.swapPair)) {
        for (const raw of s.swapPair) {
          const index = Math.floor(Number(raw));
          if (Number.isInteger(index) && index >= 0 && index < nodes.length) {
            nodes[index].role = 'candidate';
          }
        }
      }
    } else if (Array.isArray(s.nodes)) {
      nodes = s.nodes
        .filter(function (node) { return node && node.id !== undefined && node.id !== null; })
        .map(function (node) {
          return {
            id: node.id,
            label: node.label === undefined ? String(node.id) : node.label,
            parent: node.parent,
            children: Array.isArray(node.children) ? node.children.slice() : undefined,
            role: node.role,
            badge: node.badge,
            side: node.side
          };
        });
    }

    const structure = buildStructure(nodes);
    const normalisedNodes = structure.list.map(function (node) {
      const id = String(node.id);
      const parentId = structure.parentOf.get(id);
      const parentNode = parentId === null ? null : structure.byId.get(parentId);
      return {
        id: node.id,
        label: node.label === undefined ? String(node.id) : node.label,
        parent: parentNode ? parentNode.id : null,
        children: structure.children.get(id).map(function (childId) {
          return structure.byId.get(childId).id;
        }),
        role: node.role,
        badge: node.badge,
        side: node.side
      };
    });
    const roots = structure.roots.map(function (id) { return structure.byId.get(id).id; });
    if (!roots.length && normalisedNodes.length) roots.push(normalisedNodes[0].id);
    const hasRoles = normalisedNodes.some(function (node) {
      return node.role !== undefined && node.role !== null && node.role !== '' && node.role !== 'default';
    });
    return {
      nodes: normalisedNodes,
      roots: roots,
      structure: structure,
      isHeap: isHeap,
      hasRoles: hasRoles,
      heap: Array.isArray(s.heap) ? s.heap : null
    };
  }

  function buildMergedIdPointers(pointers) {
    if (!Array.isArray(pointers)) return [];
    const groups = new Map();
    const out = [];
    for (const pointer of pointers) {
      if (!pointer || pointer.id === undefined || pointer.id === null) continue;
      const key = String(pointer.id);
      let group = groups.get(key);
      if (!group) {
        group = {id: key, labels: [], roles: [], label: '', role: 'default'};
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

  /* ------------------------------------------------------------------ *
   * Lab.TreeView
   * ------------------------------------------------------------------ */

  function TreeView(container, options) {
    const o = options || {};
    this.options = {
      nodeRadius: positive(o.nodeRadius, 18),
      levelHeight: positive(o.levelHeight, 70),
      minGap: nonNegative(o.minGap, 12),
      highlightRoot: o.highlightRoot !== false,
      width: Number.isFinite(Number(o.width)) && Number(o.width) > 0 ? Number(o.width) : null
    };
    this.root = createRoot(container, 'lab-tree-view');
    this.parts = createShellParts(this.root, 'lab-tree-svg', 'Empty tree');
    this.container = container;
    this.nodeEls = new Map();

    // Build the persistent layer structure once so node groups can animate.
    this.edgeLayer = svg('g', {class: 'lab-tree-edges'});
    this.nodeLayer = svg('g', {class: 'lab-tree-nodes'});
    this.overlayLayer = svg('g', {class: 'lab-tree-overlays'});
    this.emptyLayer = svg('g', {class: 'lab-tree-empty'});
    this.parts.emptyLayer = this.emptyLayer;
    this.parts.content.appendChild(this.edgeLayer);
    this.parts.content.appendChild(this.nodeLayer);
    this.parts.content.appendChild(this.overlayLayer);
    this.parts.content.appendChild(this.emptyLayer);
    bindResize(this, container);
    this.update({nodes: []});
  }

  TreeView.prototype.update = function (state) {
    if (!this.parts) return;
    const s = state || {};
    this._lastState = s;
    const built = buildTreeState(s);
    const nodes = built.nodes;

    clearEmptyPlaceholder(this.parts);
    clear(this.edgeLayer);
    clear(this.overlayLayer);
    renderLegend(this.parts.legendHost, []);
    setCaption(this.parts, s.caption);
    this._lastContainerWidth = measureContainer(this.root || this.container);

    if (!nodes.length) {
      for (const [key, element] of this.nodeEls) {
        if (element.parentNode) element.parentNode.removeChild(element);
        this.nodeEls.delete(key);
      }
      const emptyText = built.isHeap ? 'Empty heap' : 'Empty tree';
      const emptyWidth = Math.round(clampViewWidth(this._lastContainerWidth, EMPTY_VIEW_WIDTH));
      this.parts.svg.style.minWidth = '';
      this.root.style.overflowX = '';
      setSvgMaxWidth(this.parts, emptyWidth);
      renderEmpty(this.parts, emptyText, emptyWidth);
      setAccessibleText(this.parts, emptyText, s.caption ? emptyText + '. ' + s.caption : emptyText);
      return;
    }

    const nodeById = new Map();
    nodes.forEach(function (node) { nodeById.set(String(node.id), node); });
    const roleById = new Map();
    nodes.forEach(function (node) { roleById.set(String(node.id), roleName(node.role)); });

    if (!built.hasRoles && this.options.highlightRoot && built.roots.length) {
      roleById.set(String(built.roots[0]), 'active');
    }

    const path = Array.isArray(s.highlightPath) ? s.highlightPath : [];
    const pathIds = [];
    for (const raw of path) {
      const key = String(raw);
      if (!nodeById.has(key) || pathIds.includes(key)) continue;
      pathIds.push(key);
      const current = roleById.get(key);
      if (current !== 'success' && current !== 'error') roleById.set(key, 'active');
    }

    const edgeRoles = new Map();
    if (s.edgeRoles && typeof s.edgeRoles === 'object') {
      for (const key of Object.keys(s.edgeRoles)) {
        edgeRoles.set(String(key), roleName(s.edgeRoles[key]));
      }
    }
    for (let i = 1; i < pathIds.length; i += 1) {
      const a = nodeById.get(pathIds[i - 1]);
      const b = nodeById.get(pathIds[i]);
      if (!a || !b) continue;
      if (String(a.parent) === String(b.id)) edgeRoles.set(String(b.id) + '-' + String(a.id), 'active');
      else if (String(b.parent) === String(a.id)) edgeRoles.set(String(a.id) + '-' + String(b.id), 'active');
    }

    const pad = 22;
    const naturalLayout = layoutTree(nodes, {
      levelHeight: this.options.levelHeight,
      nodeRadius: this.options.nodeRadius,
      minGap: this.options.minGap
    });
    const naturalWidth = Math.max(
      naturalLayout.width + pad * 2,
      this.options.width ? this.options.width + pad * 2 : 0
    );
    let viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, naturalWidth));
    const available = Math.max(80, viewWidth - pad * 2);
    let radius = this.options.nodeRadius;
    let minGap = this.options.minGap;
    let layout = naturalLayout;
    for (let attempt = 0; attempt < 5 && layout.width > available && (radius > MIN_NODE_RADIUS || minGap > 2); attempt += 1) {
      const ratio = Math.max(0.35, available / layout.width);
      radius = Math.max(MIN_NODE_RADIUS, radius * ratio);
      minGap = Math.max(2, minGap * ratio);
      layout = layoutTree(nodes, {
        levelHeight: this.options.levelHeight,
        nodeRadius: radius,
        minGap: minGap
      });
    }
    layout = layoutTree(nodes, {
      levelHeight: this.options.levelHeight,
      nodeRadius: radius,
      minGap: minGap,
      width: available
    });
    const contentWidth = Math.max(80, layout.width + pad * 2);
    const needsScroll = contentWidth > viewWidth + 0.5;
    if (needsScroll) viewWidth = Math.round(contentWidth);
    setSvgMaxWidth(this.parts, viewWidth);
    if (needsScroll) {
      this.parts.svg.style.minWidth = viewWidth + 'px';
      this.root.style.overflowX = 'auto';
    } else {
      this.parts.svg.style.minWidth = '';
      this.root.style.overflowX = '';
    }

    const pointerGroups = buildMergedIdPointers(s.pointers);
    const pointerTags = [];
    pointerGroups.forEach(function (pointer) {
      const position = layout.positions[pointer.id];
      if (!position || !pointer.label) return;
      pointerTags.push({
        pointer: pointer,
        x: position.x,
        width: nodePointerWidth(pointer.label)
      });
    });
    const pointerStack = stackNodePointers(pointerTags, 2);
    const pointerLanes = new Map();
    pointerTags.forEach(function (tag, index) {
      pointerLanes.set(tag.pointer, pointerStack.lanes[index] || 0);
    });
    const extraTop = 10 + (pointerStack.count
      ? POINTER_TAG_GAP + (pointerStack.count - 1) * POINTER_TAG_LANE + POINTER_TAG_HEIGHT
      : 0);
    const viewHeight = Math.max(80, layout.height + extraTop + pad);
    this.parts.svg.setAttribute('viewBox', (-pad) + ' ' + (-extraTop) + ' ' + viewWidth + ' ' + viewHeight);

    for (const node of nodes) {
      const nodeId = String(node.id);
      const position = layout.positions[nodeId];
      if (!position) continue;
      if (node.parent === undefined || node.parent === null) continue;
      const parentId = String(node.parent);
      const parentPosition = layout.positions[parentId];
      if (!parentPosition) continue;
      const edgeKey = parentId + '-' + nodeId;
      const edgeRole = edgeRoles.get(edgeKey) || edgeRoles.get(nodeId + '-' + parentId) || 'default';
      this.edgeLayer.appendChild(svg('line', {
        class: 'lab-tree-edge role-' + edgeRole,
        x1: parentPosition.x,
        y1: parentPosition.y,
        x2: position.x,
        y2: position.y
      }));
    }

    const seen = new Set();
    for (const node of nodes) {
      const nodeId = String(node.id);
      const position = layout.positions[nodeId];
      if (!position) continue;
      seen.add(nodeId);
      let group = this.nodeEls.get(nodeId);
      if (!group) {
        group = svg('g', {class: 'lab-tree-node'});
        const circle = svg('circle', {class: 'lab-tree-node-circle', r: radius});
        group.appendChild(circle);
        const label = svg('text', {
          class: 'lab-tree-node-label',
          x: 0,
          y: 0,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        });
        group.appendChild(label);
        const badge = svg('g', {class: 'lab-tree-badge'});
        const badgeBox = svg('rect', {class: 'lab-tree-badge-bg', x: 0, y: -10, width: 22, height: 20, rx: 8});
        const badgeText = svg('text', {
          class: 'lab-tree-badge-text',
          x: 0,
          y: 0,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        });
        badge.appendChild(badgeBox);
        badge.appendChild(badgeText);
        group.appendChild(badge);
        group._labCircle = circle;
        group._labLabel = label;
        group._labBadge = badge;
        group._labBadgeBox = badgeBox;
        group._labBadgeText = badgeText;
        this.nodeEls.set(nodeId, group);
        this.nodeLayer.appendChild(group);
      }

      group._labCircle.setAttribute('r', String(radius));
      const role = roleById.get(nodeId) || 'default';
      const isRoot = built.roots.some(function (root) { return String(root) === nodeId; });
      group.setAttribute('class', 'lab-tree-node role-' + role + (isRoot ? ' is-root' : ''));
      group.setAttribute('data-id', nodeId);
      group.setAttribute('transform', 'translate(' + position.x + ',' + position.y + ')');

      const labelText = displayValue(node.label);
      const labelEl = group._labLabel;
      labelEl.textContent = labelText;
      labelEl.setAttribute('class', 'lab-tree-node-label' + labelSizeClass(labelText));

      const hasBadge = node.badge !== undefined && node.badge !== null && String(node.badge) !== '';
      const badge = group._labBadge;
      badge.style.display = hasBadge ? '' : 'none';
      if (hasBadge) {
        const badgeTextValue = String(node.badge);
        const badgeWidth = Math.max(22, textWidth(badgeTextValue, MIN_TEXT_SIZE) + 12);
        const badgeX = radius * 0.82;
        const badgeY = -radius * 0.82;
        badge.setAttribute('transform', 'translate(' + badgeX + ',' + badgeY + ')');
        group._labBadgeBox.setAttribute('x', String(-badgeWidth / 2));
        group._labBadgeBox.setAttribute('width', String(badgeWidth));
        group._labBadgeText.textContent = badgeTextValue;
      }
    }

    for (const [key, element] of this.nodeEls) {
      if (seen.has(key)) continue;
      if (element.parentNode) element.parentNode.removeChild(element);
      this.nodeEls.delete(key);
    }

    for (const pointer of pointerGroups) {
      const position = layout.positions[pointer.id];
      if (!position || !pointer.label) continue;
      this.overlayLayer.appendChild(nodePointerTag(
        position.x,
        position.y - radius,
        pointer.label,
        pointer.role,
        pointerLanes.get(pointer) || 0
      ));
    }

    const allRoles = [];
    for (const role of roleById.values()) allRoles.push(role);
    for (const role of edgeRoles.values()) allRoles.push(role);
    renderLegend(this.parts.legendHost, rolesFrom(null, allRoles));

    let label = (built.isHeap ? 'Heap' : 'Tree') + ' with ' + nodes.length
      + (nodes.length === 1 ? ' node' : ' nodes');
    const rootNode = built.roots.length ? nodeById.get(String(built.roots[0])) : nodes[0];
    if (rootNode) label += '; root ' + displayValue(rootNode.label);
    if (built.isHeap && built.heap && built.heap.length <= 15) {
      label += '; heap array ' + valueList(built.heap, 15);
    }
    if (pathIds.length) {
      label += '; highlighted path ' + pathIds.map(function (id) {
        const node = nodeById.get(id);
        return node ? displayValue(node.label) : id;
      }).join(' → ');
    }
    const pointerText = pointerGroups
      .filter(function (pointer) { return pointer.label; })
      .map(function (pointer) { return pointer.label + '=' + pointer.id; })
      .join(', ');
    if (pointerText) label += '; pointers ' + pointerText;
    setAccessibleText(this.parts, label, s.caption ? label + '. ' + s.caption : label);
  };

  TreeView.prototype.destroy = function () {
    unbindResize(this);
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.nodeEls.clear();
    this.root = null;
    this.parts = null;
  };

  /* ------------------------------------------------------------------ *
   * Lab.GraphView
   * ------------------------------------------------------------------ */

  function GraphView(container, options) {
    const o = options || {};
    this.options = {
      width: positive(o.width, 560),
      height: positive(o.height, 360),
      nodeRadius: positive(o.nodeRadius, 20),
      margin: positive(o.margin, 44),
      directed: !!o.directed
    };
    this.uid = uniqueId('graph');
    this.root = createRoot(container, 'lab-graph-view');
    this.parts = createShellParts(this.root, 'lab-graph-svg', 'Empty graph');
    this.container = container;
    bindResize(this, container);
    this.update({nodes: [], edges: []});
  }

  GraphView.prototype.update = function (state) {
    if (!this.parts) return;
    const s = state || {};
    this._lastState = s;
    const nodes = Array.isArray(s.nodes)
      ? s.nodes.filter(function (node) { return node && node.id !== undefined && node.id !== null; })
      : [];
    const edges = Array.isArray(s.edges) ? s.edges : [];
    const radius = this.options.nodeRadius;

    clearEmptyPlaceholder(this.parts);
    clear(this.parts.content);
    renderLegend(this.parts.legendHost, []);
    setCaption(this.parts, s.caption);
    this._lastContainerWidth = measureContainer(this.root || this.container);

    if (!nodes.length) {
      const emptyWidth = Math.round(clampViewWidth(this._lastContainerWidth, EMPTY_VIEW_WIDTH));
      setSvgMaxWidth(this.parts, emptyWidth);
      renderEmpty(this.parts, 'Empty graph', emptyWidth);
      setAccessibleText(this.parts, 'Empty graph', s.caption ? 'Empty graph. ' + s.caption : 'Empty graph');
      return;
    }

    const viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, this.options.width));
    const layout = layoutGraph(nodes, edges, {
      width: viewWidth,
      height: this.options.height,
      margin: this.options.margin
    });
    setSvgMaxWidth(this.parts, layout.width);

    const nodeById = new Map();
    nodes.forEach(function (node) { nodeById.set(String(node.id), node); });
    const directedDefault = s.directed === undefined ? this.options.directed : !!s.directed;
    const validEdges = [];
    for (const edge of edges) {
      if (!edge || edge.from === undefined || edge.from === null || edge.to === undefined || edge.to === null) continue;
      const from = String(edge.from);
      const to = String(edge.to);
      if (!nodeById.has(from) || !nodeById.has(to)) continue;
      validEdges.push({edge: edge, from: from, to: to});
    }

    const hasSelfLoop = validEdges.some(function (item) { return item.from === item.to; });
    const pointerGroups = buildMergedIdPointers(s.pointers);
    const pointerTags = [];
    pointerGroups.forEach(function (pointer) {
      const position = layout.positions[pointer.id];
      if (!position || !pointer.label) return;
      pointerTags.push({pointer: pointer, x: position.x, width: nodePointerWidth(pointer.label)});
    });
    const pointerStack = stackNodePointers(pointerTags, 2);
    const pointerLanes = new Map();
    pointerTags.forEach(function (tag, index) {
      pointerLanes.set(tag.pointer, pointerStack.lanes[index] || 0);
    });
    const pointerTop = pointerStack.count
      ? 30 + (pointerStack.count - 1) * POINTER_TAG_LANE
      : 0;
    const topExtra = Math.max(hasSelfLoop ? 30 : 0, pointerTop);
    this.parts.svg.setAttribute('viewBox', '0 ' + (-topExtra) + ' ' + layout.width + ' ' + (layout.height + topExtra));

    const needsMarkers = validEdges.some(function (item) {
      return item.edge.directed === undefined ? directedDefault : !!item.edge.directed;
    });
    if (needsMarkers) {
      const definitions = svg('defs');
      const markerRoles = new Set(['default']);
      for (const item of validEdges) {
        const role = roleName(item.edge.role);
        if (role !== 'default') markerRoles.add(role);
      }
      for (const role of markerRoles) {
        const marker = svg('marker', {
          id: this.uid + '-' + role,
          class: 'lab-graph-marker role-' + role,
          markerWidth: 12,
          markerHeight: 12,
          refX: 11,
          refY: 6,
          orient: 'auto',
          markerUnits: 'userSpaceOnUse'
        });
        marker.appendChild(svg('path', {d: 'M0,0 L12,6 L0,12 Z'}));
        definitions.appendChild(marker);
      }
      this.parts.content.appendChild(definitions);
    }

    const edgeLayer = svg('g', {class: 'lab-graph-edges'});
    this.parts.content.appendChild(edgeLayer);

    for (const item of validEdges) {
      const edge = item.edge;
      const fromPos = layout.positions[item.from];
      const toPos = layout.positions[item.to];
      if (!fromPos || !toPos) continue;
      const role = roleName(edge.role);
      const directed = edge.directed === undefined ? directedDefault : !!edge.directed;
      const edgeClass = 'lab-graph-edge role-' + role;
      let weightX;
      let weightY;

      if (item.from === item.to) {
        const loop = 'M ' + (fromPos.x - 8) + ' ' + (fromPos.y - radius)
          + ' C ' + (fromPos.x - radius * 2) + ' ' + (fromPos.y - radius * 3.2)
          + ' ' + (fromPos.x + radius * 2) + ' ' + (fromPos.y - radius * 3.2)
          + ' ' + (fromPos.x + 8) + ' ' + (fromPos.y - radius);
        const pathAttrs = {class: edgeClass, d: loop, fill: 'none'};
        if (directed) pathAttrs['marker-end'] = 'url(#' + this.uid + '-' + role + ')';
        edgeLayer.appendChild(svg('path', pathAttrs));
        weightX = fromPos.x;
        weightY = fromPos.y - radius * 2.4;
      } else {
        const dx = toPos.x - fromPos.x;
        const dy = toPos.y - fromPos.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 1) continue;
        const ux = dx / distance;
        const uy = dy / distance;
        const startPad = Math.min(radius + 2, distance * 0.4);
        const endPad = Math.min(radius + (directed ? 5 : 2), distance * 0.4);
        const x1 = fromPos.x + ux * startPad;
        const y1 = fromPos.y + uy * startPad;
        const x2 = toPos.x - ux * endPad;
        const y2 = toPos.y - uy * endPad;
        const lineAttrs = {class: edgeClass, x1: x1, y1: y1, x2: x2, y2: y2};
        if (directed) lineAttrs['marker-end'] = 'url(#' + this.uid + '-' + role + ')';
        edgeLayer.appendChild(svg('line', lineAttrs));
        weightX = (x1 + x2) / 2;
        weightY = (y1 + y2) / 2;
      }

      if (edge.weight !== undefined && edge.weight !== null && String(edge.weight) !== '') {
        const weightText = String(edge.weight);
        const width = Math.max(18, textWidth(weightText, MIN_TEXT_SIZE) + 10);
        edgeLayer.appendChild(svg('rect', {
          class: 'lab-graph-weight-bg',
          x: weightX - width / 2,
          y: weightY - 10,
          width: width,
          height: 20,
          rx: 6
        }));
        edgeLayer.appendChild(svg('text', {
          class: 'lab-graph-weight',
          x: weightX,
          y: weightY,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        }, weightText));
      }
    }

    const nodeLayer = svg('g', {class: 'lab-graph-nodes'});
    this.parts.content.appendChild(nodeLayer);
    for (const node of nodes) {
      const nodeId = String(node.id);
      const position = layout.positions[nodeId];
      if (!position) continue;
      const role = roleName(node.role);
      const group = svg('g', {
        class: 'lab-graph-node role-' + role,
        transform: 'translate(' + position.x + ',' + position.y + ')',
        'data-id': nodeId
      });
      group.appendChild(svg('circle', {class: 'lab-graph-node-circle', r: radius}));
      const labelText = displayValue(node.label === undefined ? node.id : node.label);
      group.appendChild(svg('text', {
        class: 'lab-graph-node-label' + labelSizeClass(labelText),
        x: 0,
        y: 0,
        'text-anchor': 'middle',
        'dominant-baseline': 'middle'
      }, labelText));
      const hasBadge = node.badge !== undefined && node.badge !== null && String(node.badge) !== '';
      if (hasBadge) {
        const badgeTextValue = String(node.badge);
        const badgeWidth = Math.max(22, textWidth(badgeTextValue, MIN_TEXT_SIZE) + 12);
        const badge = svg('g', {
          class: 'lab-graph-badge',
          transform: 'translate(' + (radius * 0.82) + ',' + (-radius * 0.82) + ')'
        });
        badge.appendChild(svg('rect', {
          class: 'lab-graph-badge-bg',
          x: -badgeWidth / 2,
          y: -10,
          width: badgeWidth,
          height: 20,
          rx: 8
        }));
        badge.appendChild(svg('text', {
          class: 'lab-graph-badge-text',
          x: 0,
          y: 0,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        }, badgeTextValue));
        group.appendChild(badge);
      }
      nodeLayer.appendChild(group);
    }

    const overlayLayer = svg('g', {class: 'lab-graph-overlays'});
    this.parts.content.appendChild(overlayLayer);
    for (const pointer of pointerGroups) {
      const position = layout.positions[pointer.id];
      if (!position || !pointer.label) continue;
      overlayLayer.appendChild(nodePointerTag(
        position.x,
        position.y - radius,
        pointer.label,
        pointer.role,
        pointerLanes.get(pointer) || 0
      ));
    }

    const nodeRoles = new Set();
    for (const node of nodes) nodeRoles.add(roleName(node.role));
    for (const item of validEdges) nodeRoles.add(roleName(item.edge.role));
    renderLegend(this.parts.legendHost, rolesFrom(null, nodeRoles));

    let label = (directedDefault ? 'Directed' : 'Undirected') + ' graph with ' + nodes.length
      + (nodes.length === 1 ? ' node' : ' nodes') + ' and ' + validEdges.length
      + (validEdges.length === 1 ? ' edge' : ' edges');
    const labels = nodes.slice(0, 8).map(function (node) {
      return displayValue(node.label === undefined ? node.id : node.label);
    });
    if (labels.length) label += '; nodes ' + labels.join(', ') + (nodes.length > 8 ? ', …' : '');
    const pointerText = pointerGroups
      .filter(function (pointer) { return pointer.label; })
      .map(function (pointer) { return pointer.label + '=' + pointer.id; })
      .join(', ');
    if (pointerText) label += '; pointers ' + pointerText;
    setAccessibleText(this.parts, label, s.caption ? label + '. ' + s.caption : label);
  };

  GraphView.prototype.destroy = function () {
    unbindResize(this);
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.parts = null;
  };

  /* ------------------------------------------------------------------ *
   * Lab.QueueStackView
   * ------------------------------------------------------------------ */

  function QueueStackView(container, options) {
    const o = options || {};
    this.options = {
      kind: String(o.kind || 'queue').toLowerCase() === 'stack' ? 'stack' : 'queue',
      label: o.label === undefined || o.label === null ? '' : String(o.label)
    };
    this.root = createRoot(container, 'lab-queue-view lab-' + this.options.kind + '-view');
    this.parts = createShellParts(this.root, 'lab-queue-svg', 'Empty ' + this.options.kind);
    this.headingEl = el('div', {class: 'lab-queue-heading'});
    this.root.insertBefore(this.headingEl, this.parts.svg);
    this.container = container;
    bindResize(this, container);
    this.update({items: []});
  }

  QueueStackView.prototype.update = function (state) {
    if (!this.parts) return;
    const s = state || {};
    this._lastState = s;
    const items = Array.isArray(s.items) ? s.items : [];
    const roles = s.roles && typeof s.roles === 'object' ? s.roles : {};
    const kind = this.options.kind;
    const kindLabel = kind === 'stack' ? 'Stack' : 'Queue';
    const title = s.label === undefined || s.label === null ? this.options.label : String(s.label);

    clearEmptyPlaceholder(this.parts);
    clear(this.parts.content);
    renderLegend(this.parts.legendHost, []);
    setCaption(this.parts, s.caption);
    this.headingEl.textContent = title;
    this.headingEl.style.display = title ? '' : 'none';
    this._lastContainerWidth = measureContainer(this.root || this.container);

    if (!items.length) {
      const emptyWidth = Math.round(clampViewWidth(this._lastContainerWidth, EMPTY_VIEW_WIDTH));
      setSvgMaxWidth(this.parts, emptyWidth);
      renderEmpty(this.parts, 'Empty ' + kind, emptyWidth);
      setAccessibleText(this.parts, 'Empty ' + kind, s.caption ? 'Empty ' + kind + '. ' + s.caption : 'Empty ' + kind);
      return;
    }

    const pad = 14;

    if (kind === 'queue') {
      const boxW = 52;
      const boxH = 44;
      const gap = 8;
      const topPad = 8;
      const rowStride = boxH + 34;
      const oneRowWidth = pad * 2 + items.length * boxW + (items.length - 1) * gap;
      const naturalWidth = Math.max(180, oneRowWidth);
      const viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, naturalWidth));
      const perRow = Math.max(1, Math.floor((viewWidth - pad * 2 + gap) / (boxW + gap)));
      const rows = Math.ceil(items.length / perRow);
      const height = topPad + (rows - 1) * rowStride + boxH + 28;
      setSvgMaxWidth(this.parts, viewWidth);
      this.parts.svg.setAttribute('viewBox', '0 0 ' + viewWidth + ' ' + height);

      const itemPositions = [];
      for (let i = 0; i < items.length; i += 1) {
        const row = Math.floor(i / perRow);
        const col = i % perRow;
        const x = pad + col * (boxW + gap);
        const y = topPad + row * rowStride;
        itemPositions.push({x: x, y: y});
        const role = roleName(roles[i]);
        const group = svg('g', {
          class: 'lab-queue-item role-' + role,
          transform: 'translate(' + x + ',' + y + ')',
          'data-index': String(i)
        });
        group.appendChild(svg('rect', {
          class: 'lab-queue-box', x: 0, y: 0, width: boxW, height: boxH, rx: 10
        }));
        const value = displayValue(items[i]);
        group.appendChild(svg('text', {
          class: 'lab-queue-value' + labelSizeClass(value),
          x: boxW / 2,
          y: boxH / 2,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        }, value));
        this.parts.content.appendChild(group);
      }

      const first = itemPositions[0];
      const last = itemPositions[itemPositions.length - 1];
      if (items.length === 1) {
        this.parts.content.appendChild(svg('text', {
          class: 'lab-queue-tag',
          x: first.x + boxW / 2,
          y: first.y + boxH + 18,
          'text-anchor': 'middle'
        }, 'front/back'));
      } else {
        this.parts.content.appendChild(svg('text', {
          class: 'lab-queue-tag',
          x: first.x + boxW / 2,
          y: first.y + boxH + 18,
          'text-anchor': 'middle'
        }, 'front'));
        this.parts.content.appendChild(svg('text', {
          class: 'lab-queue-tag',
          x: last.x + boxW / 2,
          y: last.y + boxH + 18,
          'text-anchor': 'middle'
        }, 'back'));
      }
    } else {
      const boxW = 52;
      const boxH = 44;
      const gap = 6;
      const topPad = 8;
      const contentH = items.length * boxH + (items.length - 1) * gap;
      const naturalWidth = Math.max(180, pad * 2 + boxW + 92);
      const viewWidth = Math.round(clampViewWidth(this._lastContainerWidth, naturalWidth));
      const height = topPad + contentH + pad;
      setSvgMaxWidth(this.parts, viewWidth);
      this.parts.svg.setAttribute('viewBox', '0 0 ' + viewWidth + ' ' + height);

      for (let i = 0; i < items.length; i += 1) {
        const y = topPad + contentH - boxH - i * (boxH + gap);
        const role = roleName(roles[i]);
        const group = svg('g', {
          class: 'lab-queue-item role-' + role,
          transform: 'translate(' + pad + ',' + y + ')',
          'data-index': String(i)
        });
        group.appendChild(svg('rect', {
          class: 'lab-queue-box', x: 0, y: 0, width: boxW, height: boxH, rx: 10
        }));
        const value = displayValue(items[i]);
        group.appendChild(svg('text', {
          class: 'lab-queue-value' + labelSizeClass(value),
          x: boxW / 2,
          y: boxH / 2,
          'text-anchor': 'middle',
          'dominant-baseline': 'middle'
        }, value));
        this.parts.content.appendChild(group);
      }
      const tagX = pad + boxW + 12;
      const topY = topPad + boxH / 2;
      if (items.length === 1) {
        this.parts.content.appendChild(svg('text', {
          class: 'lab-queue-tag',
          x: tagX,
          y: topY,
          'dominant-baseline': 'middle'
        }, 'top / bottom'));
      } else {
        this.parts.content.appendChild(svg('text', {
          class: 'lab-queue-tag',
          x: tagX,
          y: topY,
          'dominant-baseline': 'middle'
        }, 'top'));
        this.parts.content.appendChild(svg('text', {
          class: 'lab-queue-tag',
          x: tagX,
          y: topPad + contentH - boxH / 2,
          'dominant-baseline': 'middle'
        }, 'bottom'));
      }
    }

    const allRoles = [];
    for (const key of Object.keys(roles)) allRoles.push(roles[key]);
    renderLegend(this.parts.legendHost, rolesFrom(null, allRoles));

    let label = kindLabel + ' with ' + items.length + (items.length === 1 ? ' item' : ' items')
      + ': ' + valueList(items, 12);
    if (kind === 'queue') {
      label += '; front ' + displayValue(items[0]) + '; back ' + displayValue(items[items.length - 1]);
    } else {
      label += '; top ' + displayValue(items[items.length - 1]);
    }
    setAccessibleText(this.parts, label, s.caption ? label + '. ' + s.caption : label);
  };

  QueueStackView.prototype.destroy = function () {
    unbindResize(this);
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.parts = null;
  };

  /* ------------------------------------------------------------------ *
   * Exports
   * ------------------------------------------------------------------ */

  Lab.heapToTree = heapToTree;
  Lab.layoutTree = layoutTree;
  Lab.layoutGraph = layoutGraph;
  Lab.TreeView = TreeView;
  Lab.GraphView = GraphView;
  Lab.QueueStackView = QueueStackView;
  Lab.queueView = function queueView(container, options) {
    return new QueueStackView(container, options);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
