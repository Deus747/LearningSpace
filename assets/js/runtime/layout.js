/*!
 * Resizable side panels. Loaded on every page by filters/ls.lua; a no-op without a sidebar or TOC.
 *
 * The topic navigation (left) and the "on this page" TOC (right) each get a drag handle at their inner edge.
 * Widths are CSS custom properties on <html> (--ls-sidebar-w, --ls-toc-w, see base.css and shell.css) and are
 * remembered in localStorage (a layout preference only; nothing else is stored). Below 992px Quarto collapses
 * both panels and the handles are hidden.
 *
 * Interaction: drag with a pointer; focus a handle and use Left/Right (Shift for larger steps), Home/End for the
 * limits, Enter or double-click to restore the default. Handles are role="separator" with aria-value* attributes.
 *
 * Pure (Node-testable): Lab.layout.PANELS, clampWidth, limitsFor, parseStored, stepWidth.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};

  /** key: localStorage key; min/max/def in px; edge: which side of the panel the handle sits on. */
  const PANELS = {
    sidebar: {key: 'ls-sidebar-w', variable: '--ls-sidebar-w', min: 180, max: 420, def: 240, edge: 'end', label: 'Resize topic navigation'},
    toc: {key: 'ls-toc-w', variable: '--ls-toc-w', min: 140, max: 360, def: 176, edge: 'start', label: 'Resize page contents'}
  };

  /** The centre column keeps at least this width however the panels are dragged. */
  const MIN_CENTRE = 480;
  const GUTTERS = 2 * 28;
  const BREAKPOINT = 992;

  function clampWidth(kind, px) {
    const p = PANELS[kind];
    return Math.min(p.max, Math.max(p.min, Math.round(px)));
  }

  /** Static limits narrowed so that the other panel plus the centre column still fit in `viewport`. */
  function limitsFor(kind, viewport, otherWidth) {
    const p = PANELS[kind];
    const room = viewport - otherWidth - GUTTERS - MIN_CENTRE;
    return {min: p.min, max: Math.max(p.min, Math.min(p.max, room))};
  }

  /** A stored string becomes a width in px, or null when it is missing or not a finite number. */
  function parseStored(kind, value) {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? clampWidth(kind, n) : null;
  }

  /** Width after a key press, within [limits.min, limits.max]; null when the key does nothing. */
  function stepWidth(kind, current, key, shift, limits) {
    const p = PANELS[kind];
    const lim = limits || {min: p.min, max: p.max};
    const step = shift ? 48 : 16;
    // The handle of an end-edge panel (sidebar) grows to the right; a start-edge panel (TOC) grows to the left.
    const grow = p.edge === 'end' ? 'ArrowRight' : 'ArrowLeft';
    const shrink = p.edge === 'end' ? 'ArrowLeft' : 'ArrowRight';
    let next;
    if (key === grow) next = current + step;
    else if (key === shrink) next = current - step;
    else if (key === 'Home') next = lim.min;
    else if (key === 'End') next = lim.max;
    else if (key === 'Enter') next = p.def;
    else return null;
    return Math.min(lim.max, Math.max(lim.min, next));
  }

  /** Width while dragging: the pointer moved `dx` px from where the drag began at width `start`. */
  function dragWidth(kind, start, dx, limits) {
    const p = PANELS[kind];
    const lim = limits || {min: p.min, max: p.max};
    const next = p.edge === 'end' ? start + dx : start - dx;
    return Math.min(lim.max, Math.max(lim.min, Math.round(next)));
  }

  const layout = {PANELS: PANELS, MIN_CENTRE: MIN_CENTRE, BREAKPOINT: BREAKPOINT, clampWidth: clampWidth, limitsFor: limitsFor, parseStored: parseStored, stepWidth: stepWidth, dragWidth: dragWidth};
  Lab.layout = layout;

  if (typeof document !== 'undefined') {
    const doc = document;
    const html = doc.documentElement;
    const widths = {};

    const store = {
      read: function (kind) { try { return root.localStorage.getItem(PANELS[kind].key); } catch (e) { return null; } },
      write: function (kind, value) { try { root.localStorage.setItem(PANELS[kind].key, String(value)); } catch (e) { /* private mode */ } },
      remove: function (kind) { try { root.localStorage.removeItem(PANELS[kind].key); } catch (e) { /* private mode */ } }
    };

    const hosts = {sidebar: function () { return doc.getElementById('quarto-sidebar'); }, toc: function () { return doc.getElementById('quarto-margin-sidebar'); }};

    function wide() { return root.innerWidth >= BREAKPOINT; }

    function limits(kind) {
      const other = kind === 'sidebar' ? 'toc' : 'sidebar';
      const otherPresent = hosts[other]() ? widths[other] : 0;
      return limitsFor(kind, root.innerWidth, otherPresent);
    }

    function apply(kind, px) {
      widths[kind] = px;
      html.style.setProperty(PANELS[kind].variable, px + 'px');
    }

    function sync(handle, kind) {
      const lim = limits(kind);
      handle.setAttribute('aria-valuemin', String(lim.min));
      handle.setAttribute('aria-valuemax', String(lim.max));
      handle.setAttribute('aria-valuenow', String(widths[kind]));
    }

    function place() {
      const wideNow = wide();
      Object.keys(handles).forEach(function (kind) {
        const handle = handles[kind];
        const host = hosts[kind]();
        if (!host || !wideNow) { handle.hidden = true; return; }
        const rect = host.getBoundingClientRect();
        handle.hidden = false;
        handle.style.left = Math.round((PANELS[kind].edge === 'end' ? rect.right : rect.left) - 5) + 'px';
        sync(handle, kind);
      });
    }

    const handles = {};

    function createHandle(kind) {
      const p = PANELS[kind];
      const handle = doc.createElement('div');
      handle.className = 'ls-resizer';
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-label', p.label);
      handle.tabIndex = 0;
      handle.dataset.panel = kind;

      let drag = null;

      function commit(px, persist) {
        const next = Math.min(limits(kind).max, Math.max(limits(kind).min, px));
        apply(kind, next);
        if (persist) store.write(kind, next);
        place();
      }

      handle.addEventListener('pointerdown', function (event) {
        if (event.button !== undefined && event.button !== 0) return;
        drag = {x: event.clientX, width: widths[kind]};
        handle.classList.add('is-dragging');
        html.classList.add('ls-resizing');
        // Capture keeps the drag alive outside the handle; it can throw for a pointer the browser no longer tracks.
        try { handle.setPointerCapture(event.pointerId); } catch (e) { /* the drag still works while the pointer stays over the handle */ }
        event.preventDefault();
      });
      handle.addEventListener('pointermove', function (event) {
        if (!drag) return;
        commit(dragWidth(kind, drag.width, event.clientX - drag.x, limits(kind)), false);
      });
      function end() {
        if (!drag) return;
        drag = null;
        handle.classList.remove('is-dragging');
        html.classList.remove('ls-resizing');
        store.write(kind, widths[kind]);
      }
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
      handle.addEventListener('keydown', function (event) {
        const next = stepWidth(kind, widths[kind], event.key, event.shiftKey, limits(kind));
        if (next === null) return;
        event.preventDefault();
        if (event.key === 'Enter') store.remove(kind); else store.write(kind, next);
        commit(next, false);
      });
      handle.addEventListener('dblclick', function () {
        store.remove(kind);
        commit(p.def, false);
      });

      doc.body.appendChild(handle);
      handles[kind] = handle;
    }

    function init() {
      Object.keys(PANELS).forEach(function (kind) {
        if (!hosts[kind]()) return;
        const stored = parseStored(kind, store.read(kind));
        apply(kind, stored === null ? PANELS[kind].def : stored);
        createHandle(kind);
      });
      // A stored width that no longer fits this window is applied narrowed, without overwriting the preference.
      Object.keys(handles).forEach(function (kind) { apply(kind, Math.min(widths[kind], limits(kind).max)); });
      place();
      root.addEventListener('resize', function () {
        Object.keys(handles).forEach(function (kind) { apply(kind, Math.min(widths[kind], limits(kind).max)); });
        place();
      });
      if (typeof root.ResizeObserver === 'function') {
        // Place on the next frame: repositioning inside the callback changes observed boxes and triggers the browser's
        // "ResizeObserver loop completed with undelivered notifications" error.
        let frame = 0;
        const observer = new root.ResizeObserver(function () {
          if (frame) return;
          frame = root.requestAnimationFrame(function () { frame = 0; place(); });
        });
        Object.keys(handles).forEach(function (kind) { observer.observe(hosts[kind]()); });
      }
      root.setTimeout(place, 300);
    }

    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, {once: true});
    else init();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
