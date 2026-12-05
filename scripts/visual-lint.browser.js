(function () {
  'use strict';

  /*
   * Visual lint for rendered pages (browser side). Objective checks that complement looking at screenshots.
   *
   * Usage in the Eval tool (JavaScript):
   *   const src = await Bun.file('D:/projects/LearningSpace/scripts/visual-lint.browser.js').text();
   *   const report = await tab.evaluate(src);                 // whole page
   *   const figure = await tab.evaluate(`(${src.trim().replace(/;$/, '')})`);  // same; the script is one expression
   *   // for one figure: await tab.evaluate(`window.__lsVisualLint(document.querySelector('#fig-id'))`)
   * The script defines window.__lsVisualLint(root) and also returns the report for the whole document.
   *
   * Report: {summary: {kind: count}, issues: [{kind, where, detail}]}. Kinds:
   *   error-stage      a diagram that failed to load or mount
   *   empty-stage      a diagram stage with no drawn content or almost no height
   *   too-tall         a figure taller than 1200px (the reference figures are 650 to 1140px)
   *   tiny-text        rendered text below 9px (the reference page uses 9.6px for dense matrix cells and 10px for small labels)
   *   clipped          text cut off by overflow:hidden
   *   overflow         content wider than its figure, or a page-level horizontal scroll
   *   overlap          SVG labels whose boxes overlap by more than a third of the smaller one
   *   crowded          two same-role labels or values closer than 8px on one line, so they read as one (for example readout values)
   *   low-contrast     text with a contrast ratio below 3:1 against its background
   *   control-offscreen a button, input or select beyond the right edge of its figure stage (clipped control bar on a narrow screen)
   *   small-target     a visible control smaller than 24px in either direction (matrix cells `.ui-cell` are exempt: dense grids are intentional)
   *   unlabeled        a control with no accessible name
   *   no-status        an interactive figure without a role="status" live region
   *   no-legend        an interactive figure without a legend
   * A few findings can be false positives (decorative text, intentionally dim "inactive" cells): look at the element
   * before changing it. Zero findings does not mean the figure looks good; look at it too.
   */


  const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  const colorCache = new Map();

  /** Parse any CSS colour through the canvas, once per distinct string (a page uses a few dozen colours, not thousands). */
  function rgba(css) {
    const hit = colorCache.get(css);
    if (hit) return hit;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    const out = {r: d[0], g: d[1], b: d[2], a: d[3] / 255};
    colorCache.set(css, out);
    return out;
  }

  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }

  function ratio(a, b) {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function blend(top, under) {
    const a = top.a;
    return {r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1};
  }

  /** Effective background colour behind an element: composite the translucent layers up the tree. */
  function background(el) {
    const layers = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 0.99) break;
    }
    let out = {r: 255, g: 255, b: 255, a: 1};
    const bodyBg = rgba(getComputedStyle(document.body).backgroundColor);
    if (bodyBg.a > 0) out = blend(bodyBg, out);
    for (let i = layers.length - 1; i >= 0; i -= 1) out = blend(layers[i], out);
    return out;
  }

  /**
   * The fill drawn behind an SVG text element: the nearest earlier sibling shape with a paint (node circle, bar, cell).
   * Returns a colour, 'unknown' for a pattern or gradient (hatching: not sampled), or null when nothing is behind it.
   */
  function underlyingFill(text) {
    const shapes = /^(circle|rect|ellipse|polygon|path)$/;
    const tb = text.getBoundingClientRect();
    const cx = tb.left + tb.width / 2;
    const cy = tb.top + tb.height / 2;
    for (let s = text.previousElementSibling; s; s = s.previousElementSibling) {
      if (!shapes.test(s.tagName.toLowerCase())) continue;
      const st = getComputedStyle(s);
      if (!st.fill || st.fill === 'none') continue;
      // A previous sibling is only "under" the text when the text actually lies over it (axis labels share a parent with plot regions).
      const sb = s.getBoundingClientRect();
      if (cx < sb.left || cx > sb.right || cy < sb.top || cy > sb.bottom) continue;
      if (/^url\(/.test(st.fill)) return 'unknown';
      const c = rgba(st.fill);
      const op = parseFloat(st.fillOpacity);
      const eo = parseFloat(st.opacity);   // element opacity composes with fill-opacity (regions are often drawn with opacity: 0.2)
      const a = c.a * (Number.isNaN(op) ? 1 : op) * (Number.isNaN(eo) ? 1 : eo);
      if (a > 0.05) return {r: c.r, g: c.g, b: c.b, a: a};
    }
    return null;
  }

  function describe(el) {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.classList && el.classList.length) s += '.' + Array.from(el.classList).slice(0, 2).join('.');
    return s;
  }

  function visible(el) {
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0.05;
  }

  function hasOwnText(el) {
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true;
    return false;
  }

  function accessibleName(el) {
    if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')) return true;
    if (el.textContent && el.textContent.trim()) return true;
    if (el.id && document.querySelector('label[for="' + el.id + '"]')) return true;
    if (el.closest('label')) return true;
    return false;
  }

  function lint(root) {
    // A whole-page run is limited to the article, so site chrome (sidebar toggles, navbar) is not counted.
    const scope = root || document.querySelector('#quarto-document-content') || document;
    const issues = [];
    const add = (kind, el, detail) => issues.push({kind: kind, where: describe(el), detail: detail});

    const figures = scope.matches && scope.matches('figure.ls-figure') ? [scope] : Array.from(scope.querySelectorAll('figure.ls-figure'));
    figures.forEach((fig) => {
      const stage = fig.querySelector('.ls-stage') || fig;
      if (stage.classList.contains('is-error') || /could not be loaded/.test(stage.textContent)) add('error-stage', fig, stage.textContent.trim().slice(0, 120));
      else if (stage.classList.contains('is-loading')) add('empty-stage', fig, 'still loading (scroll it into view and wait)');
      else if (stage.getBoundingClientRect().height < 60 || stage.children.length === 0) add('empty-stage', fig, 'height ' + Math.round(stage.getBoundingClientRect().height) + 'px');
      const figureHeight = fig.getBoundingClientRect().height;
      if (figureHeight > 1200) add('too-tall', fig, Math.round(figureHeight) + 'px (reference figures are 650 to 1140px; split into two figures)');

      const interactive = stage.querySelector('button, input, select');
      if (interactive && !stage.querySelector('[role="status"]')) add('no-status', fig, 'no role="status" live region');
      if (interactive && !stage.querySelector('.lab-legend')) add('no-legend', fig, 'no .lab-legend');

      const fr = stage.getBoundingClientRect();
      stage.querySelectorAll('*').forEach((el) => {
        if (!visible(el) || el.closest('.ui-scroll, .lab-scroll')) return;
        const r = el.getBoundingClientRect();
        if (r.right > fr.right + 2 && r.width < 4000) add('overflow', el, 'extends ' + Math.round(r.right - fr.right) + 'px past the figure stage');
      });
    });

    scope.querySelectorAll('button, input, select, textarea, [role="button"]').forEach((el) => {
      if (!visible(el) || el.type === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (el.type !== 'range' && el.type !== 'checkbox' && el.type !== 'radio' && !el.classList.contains('ui-cell') && (r.height < 24 || r.width < 24)) add('small-target', el, Math.round(r.width) + 'x' + Math.round(r.height) + 'px');
      if (!accessibleName(el)) add('unlabeled', el, 'no accessible name');
      // A control beyond the right edge of its figure stage is out of sight (the stage scrolls, but nobody scrolls to find a Run button).
      const stageBox = el.closest('.ls-stage');
      if (stageBox && !el.closest('.ui-scroll, .lab-scroll') && r.right > stageBox.getBoundingClientRect().right + 2) add('control-offscreen', el, 'right edge ' + Math.round(r.right - stageBox.getBoundingClientRect().right) + 'px past the stage: "' + (el.textContent || el.getAttribute('aria-label') || el.type || '').trim().slice(0, 24) + '"');
    });

    const texts = [];
    const htmlBoxes = [];
    const range = document.createRange();
    /** Bounding boxes of an element's own text, trimmed of surrounding whitespace so that gaps are real. */
    function ownTextBoxes(el) {
      const out = [];
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const s = n.textContent;
        range.setStart(n, s.length - s.trimStart().length);
        range.setEnd(n, s.trimEnd().length);
        // One rectangle per rendered line: a wrapped text node has a union box that overlaps its neighbours without any glyph doing so.
        for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) out.push({el: el, r: r, text: s.trim()});
      }
      return out;
    }
    scope.querySelectorAll('figure.ls-figure *, .ls-block *, main *').forEach((el) => {
      if (el.tagName.startsWith('MJX-') || el.closest('mjx-container')) return;   // MathJax glyphs: thousands of nodes, never a layout problem of ours
      if (!visible(el)) return;
      const isSvgText = el.namespaceURI === 'http://www.w3.org/2000/svg' && el.tagName.toLowerCase() === 'text';
      if (!isSvgText && !hasOwnText(el)) return;
      if (isSvgText && !el.textContent.trim()) return;
      const st = getComputedStyle(el);
      let px = parseFloat(st.fontSize);
      if (isSvgText && el.getScreenCTM) { const m = el.getScreenCTM(); if (m) px *= Math.hypot(m.a, m.b) || 1; }
      if (px < 9 && !el.classList.contains('lab-legend-swatch')) add('tiny-text', el, px.toFixed(1) + 'px: "' + el.textContent.trim().slice(0, 30) + '"');
      const fg = rgba(isSvgText ? (st.fill && st.fill !== 'none' ? st.fill : st.color) : st.color);
      if (fg.a > 0.2 && !el.closest('[aria-hidden="true"]')) {
        let bg = background(el);
        let skip = false;
        if (isSvgText) {
          const under = underlyingFill(el);
          if (under === 'unknown') skip = true;
          else if (under) bg = blend(under, bg);
        }
        const c = ratio(blend(fg, bg), bg);
        if (!skip && c < 3) add('low-contrast', el, c.toFixed(2) + ':1 "' + el.textContent.trim().slice(0, 30) + '"');
      }
      if (!isSvgText && (st.overflow === 'hidden' || st.overflowX === 'hidden') && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) add('clipped', el, 'scrollWidth ' + el.scrollWidth + ' > clientWidth ' + el.clientWidth);
      if (isSvgText) texts.push(el);
      else if (el.closest('figure.ls-figure') && !el.closest('mjx-container') && !/^(sub|sup)$/i.test(el.tagName)) ownTextBoxes(el).forEach((b) => htmlBoxes.push(b));
    });

    // overlapping SVG labels, per SVG
    const bySvg = new Map();
    texts.forEach((t) => { const svg = t.ownerSVGElement; if (!bySvg.has(svg)) bySvg.set(svg, []); bySvg.get(svg).push(t); });
    bySvg.forEach((list) => {
      const boxes = list.slice(0, 400).map((t) => ({t: t, r: t.getBoundingClientRect()}));
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i].r, b = boxes[j].r;
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (w <= 0 || h <= 0) continue;
          const small = Math.min(a.width * a.height, b.width * b.height);
          if (small > 0 && (w * h) / small > 0.33) add('overlap', boxes[i].t, '"' + boxes[i].t.textContent.trim().slice(0, 16) + '" overlaps "' + boxes[j].t.textContent.trim().slice(0, 16) + '"');
        }
      }
    });

    // HTML labels and readouts inside figures: overlapping boxes, or boxes that touch on one line (values run together)
    const hb = htmlBoxes.slice(0, 700);
    const seenPairs = new Set();
    for (let i = 0; i < hb.length; i += 1) {
      for (let j = i + 1; j < hb.length; j += 1) {
        const a = hb[i], b = hb[j];
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        const smallH = Math.min(a.r.height, b.r.height);
        if (h <= 0.5 * smallH) continue;               // not on the same line
        const key = describe(a.el) + '|' + describe(b.el) + '|' + a.text + '|' + b.text;
        if (seenPairs.has(key)) continue;
        if (w > 0 && (w * h) / Math.min(a.r.width * a.r.height, b.r.width * b.r.height) > 0.5) {
          seenPairs.add(key);
          add('overlap', a.el, '"' + a.text.slice(0, 16) + '" overlaps "' + b.text.slice(0, 16) + '"');
        } else if (w <= 0 && -w < 8 && a.el.tagName === b.el.tagName && a.el.className === b.el.className && !(a.el.closest('td, th') && b.el.closest('td, th') && a.el.closest('td, th') !== b.el.closest('td, th'))) { // same-role neighbours (two labels, two values) closer than 8px on one line run together
          seenPairs.add(key);
          add('crowded', a.el, '"' + a.text.slice(0, 16) + '" touches "' + b.text.slice(0, 16) + '" (gap ' + (-w).toFixed(1) + 'px)');
        }
      }
    }

    if (!root && document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
      issues.push({kind: 'overflow', where: 'html', detail: 'page-level horizontal scroll: scrollWidth ' + document.documentElement.scrollWidth + ' > ' + document.documentElement.clientWidth});
    }

    const summary = {};
    issues.forEach((i) => { summary[i.kind] = (summary[i.kind] || 0) + 1; });
    return {figures: figures.length, summary: summary, issues: issues.slice(0, 80)};
  }

  window.__lsVisualLint = lint;
  return lint();
})()
