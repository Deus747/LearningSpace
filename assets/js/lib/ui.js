/*!
 * Lab.ui: small widgets and formatting helpers shared by diagram modules. Styles: assets/css/ui.css.
 * Requires core.js (Lab.el). The numeric helpers are pure and load in Node.
 *
 * Numbers and matrices (pure)
 *   ui.fmt(x) -> string            compact text; float noise and -0 become "0"; at most 2 decimals.
 *   ui.fixed(x, digits) -> string  toFixed that never prints "-0.0".
 *   ui.tone(x) -> 'pos' | 'neg' | 'zero'
 *   ui.intensity(x, max) -> 0..1   |x| / max, clamped.
 *   ui.clone(matrix) | ui.flat(matrix) | ui.maxAbs(values, floor = 1)
 *
 * Widgets (DOM)
 *   ui.seg({label, items: [{value, label, title?}], value, onChange(value)}) -> {root, get(), set(value, notify?)}
 *       Segmented button group (aria-pressed). `set(v, true)` also calls onChange.
 *   ui.buildGrid(rows, cols, {className?, role?, label?, tag?(r, c)}) -> {root, cells}
 *       CSS grid of `.ui-cell` nodes; cells[r][c] is the element (tag 'span' by default, or 'button').
 *   ui.roving(root, cells)         arrow-key roving tabindex over a 2-D array of focusable cells.
 *   ui.setSigned(node, value, max, text?)   diverging cell: blue = positive, red + hatching = negative.
 *   ui.setInk(node, value, text?)           pixel cell: value 0..1 maps to ink intensity.
 *   ui.chip(label, initial?) -> {root, set(text)}      pill with a label and a bold value.
 *   ui.column(title, hint, body) -> element            titled column for a side-by-side layout.
 *   ui.op(text) -> element                              operator glyph between columns ("*", "=").
 *   ui.raf(fn) -> fn               coalesce calls into one requestAnimationFrame.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  /* ---------------------------------------------------------------- pure helpers */

  function fmt(value) {
    const x = Math.abs(value) < 1e-9 ? 0 : value;
    if (Number.isInteger(x)) return String(x);
    return String(Number(x.toFixed(2)));
  }

  function fixed(value, digits) {
    const text = value.toFixed(digits);
    return Number(text) === 0 ? (0).toFixed(digits) : text;
  }

  function tone(value) {
    if (value > 1e-9) return 'pos';
    if (value < -1e-9) return 'neg';
    return 'zero';
  }

  function intensity(value, max) {
    return max > 0 ? Math.min(1, Math.abs(value) / max) : 0;
  }

  function clone(m) { return m.map(function (row) { return row.slice(); }); }
  function flat(m) { return [].concat.apply([], m); }
  function maxAbs(values, floor) {
    return Math.max(floor === undefined ? 1 : floor, Math.max.apply(null, values.map(Math.abs)));
  }

  const ui = {fmt: fmt, fixed: fixed, tone: tone, intensity: intensity, clone: clone, flat: flat, maxAbs: maxAbs};
  Lab.ui = ui;

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
    return;
  }

  /* ---------------------------------------------------------------- widgets */

  const el = Lab.el;

  ui.seg = function seg(opts) {
    let value = opts.value;
    const buttons = new Map();
    const rootNode = el('div', {class: 'ui-seg', role: 'group', 'aria-label': opts.label});
    if (opts.label) rootNode.append(el('span', {class: 'ui-seg-label', text: opts.label}));
    opts.items.forEach(function (item) {
      const button = el('button', {
        type: 'button', text: item.label, title: item.title,
        'aria-pressed': String(item.value === value),
        on: {click: function () { control.set(item.value, true); }}
      });
      buttons.set(item.value, button);
      rootNode.append(button);
    });
    const control = {
      root: rootNode,
      get: function () { return value; },
      set: function (next, notify) {
        value = next;
        buttons.forEach(function (button, key) { button.setAttribute('aria-pressed', String(key === next)); });
        if (notify && opts.onChange) opts.onChange(next);
      }
    };
    return control;
  };

  ui.buildGrid = function buildGrid(rows, cols, o) {
    const rootNode = el('div', {class: 'ui-grid' + (o.className ? ' ' + o.className : ''), role: o.role, 'aria-label': o.label});
    rootNode.style.setProperty('--cols', String(cols));
    const cells = [];
    for (let r = 0; r < rows; r += 1) {
      const row = [];
      for (let c = 0; c < cols; c += 1) {
        const tag = o.tag ? o.tag(r, c) : 'span';
        const attrs = {class: 'ui-cell', dataset: {r: r, c: c}};
        if (tag === 'button') attrs.type = 'button';
        const node = el(tag, attrs);
        row.push(node);
        rootNode.append(node);
      }
      cells.push(row);
    }
    return {root: rootNode, cells: cells};
  };

  ui.roving = function roving(rootNode, cells) {
    const rows = cells.length;
    const cols = cells[0].length;
    const all = flat(cells);
    all.forEach(function (node, i) { node.tabIndex = i === 0 ? 0 : -1; });
    rootNode.addEventListener('focusin', function (event) {
      if (all.indexOf(event.target) >= 0) all.forEach(function (node) { node.tabIndex = node === event.target ? 0 : -1; });
    });
    rootNode.addEventListener('keydown', function (event) {
      const index = all.indexOf(event.target);
      if (index < 0) return;
      let r = Math.floor(index / cols);
      let c = index % cols;
      if (event.key === 'ArrowRight') c = Math.min(cols - 1, c + 1);
      else if (event.key === 'ArrowLeft') c = Math.max(0, c - 1);
      else if (event.key === 'ArrowDown') r = Math.min(rows - 1, r + 1);
      else if (event.key === 'ArrowUp') r = Math.max(0, r - 1);
      else if (event.key === 'Home') c = 0;
      else if (event.key === 'End') c = cols - 1;
      else return;
      event.preventDefault();
      cells[r][c].focus();
    });
  };

  ui.setSigned = function setSigned(node, value, max, text) {
    node.classList.remove('is-pos', 'is-neg', 'is-zero', 'is-pending');
    node.classList.add('is-' + tone(value));
    node.style.setProperty('--a', intensity(value, max).toFixed(3));
    node.textContent = text === undefined ? fmt(value) : text;
  };

  ui.setInk = function setInk(node, value, text) {
    node.classList.toggle('is-ink', value > 0);
    node.style.setProperty('--a', String(Math.min(1, Math.max(0, value))));
    if (text !== undefined) node.textContent = text;
  };

  ui.chip = function chip(label, initial) {
    const value = el('strong', {text: initial === undefined ? '' : initial});
    return {root: el('span', {class: 'ui-chip'}, el('span', {text: label}), ' ', value), set: function (text) { value.textContent = text; }};
  };

  ui.op = function op(text) { return el('span', {class: 'ui-op', text: text, 'aria-hidden': 'true'}); };

  ui.column = function column(title, hint, body) {
    return el('div', {class: 'ui-col'},
      el('h4', {class: 'ui-col-title'}, title, hint ? el('small', {text: ' ' + hint}) : null),
      body);
  };

  ui.raf = function rafWrap(fn) {
    let queued = false;
    return function () {
      if (queued) return;
      queued = true;
      root.requestAnimationFrame(function () { queued = false; fn(); });
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
