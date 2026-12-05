/* =============================================================================
 * LearningSpace — plots.js  (owner: RLVIZ agent)
 * Bar chart, line plot, optimization loss curve, matrix heatmap, sparkline.
 * Load AFTER core.js in the browser. Pure helpers load in Node without DOM.
 *
 * -----------------------------------------------------------------------------
 * API SUMMARY  (lesson authors: read this instead of the implementation)
 * -----------------------------------------------------------------------------
 * Lab.niceTicks(min, max, count = 5) -> ascending tick values (step 1/2/2.5/5·10^k)
 * Lab.linearScale([d0,d1], [r0,r1]) -> {scale(x), invert(y), domain, range}
 * Lab.sparklinePath([[x,y],...], width, height) -> SVG path string ('' if empty)
 * Lab.fitWidth(measured, natural, min=280) -> viewBox width clamped to 1 unit ≈ 1 px
 * Lab.abbreviateCategory(label, index, maxChars=6) -> narrow-axis label ("Arm 10" -> "10")
 *
 * Lab.BarChart(container, {width?, height?, legend?})
 *   state = {
 *     categories: ['Reward 1', ...],
 *     values: [-1, -0.9, 8.1],
 *     tones?: ['candidate', 'candidate', 'active'],   // default sign-based:
 *                                  // negative = candidate (amber), positive = active (blue)
 *     valueDigits?: 2,
 *     yMin?, yMax?,               // fixed axis range (stops rescaling while a slider moves)
 *     yTicks?: 5,
 *     caption?: '...',
 *     annotations?: ['note', {index: 2, text: 'best', role: 'success'}, ...],
 *     legend?: [{role, label, glyph?}]
 *   }
 *   Bars grow from a zero baseline; negative bars hang below it. Bar geometry is
 *   tweened over ~300 ms unless prefers-reduced-motion is set. On narrow charts
 *   category labels abbreviate ("Arm 10" -> "10") and value labels are omitted
 *   when bars are too thin (all values remain in the aria description).
 *
 * Lab.LinePlot(container, {width?, height?, legend?})
 *   state = {
 *     series: [{name, points:[[x,y],...], role?, dashed?, markers?: bool,
 *               band?: [[x,lo,hi],...]}],
 *     xLabel?, yLabel?, xDomain?: [a,b], yDomain?: [a,b],
 *     hlines?: [{y,label?,role?}], vlines?: [{x,label?,role?}],
 *     legend?: true (default) | [{role,label,glyph?}], caption?
 *   }
 *   Up to 6 series use roles active, candidate, success, error, extra, inactive
 *   and distinct dash patterns, so series never rely on colour alone.
 *
 * Lab.LossCurve(container, {width?, height?})
 *   state = {
 *     f?: (x) => y,              // or points: [[x,y],...]
 *     points?: [[x,y],...],
 *     xDomain?: [a,b], yDomain?: [a,b],
 *     iterates: [{x, y?, label?}],   // y defaults to f(x)
 *     activeIndex?: 0,
 *     tangent?: true, df?: (x)=>slope, // numeric derivative if df omitted
 *     caption?: '...'
 *   }
 *
 * Lab.Heatmap(container, {width?, height?})
 *   state = {values: [[...]], rowLabels?, colLabels?, digits?: 2,
 *            vmin?, vmax?, highlight?: [r,c], caption?}
 *   Numbers are printed in every cell (not colour-only); highlights use an
 *   amber double border plus a small ► marker.
 *
 * All components: update(state) redraws idempotently; destroy() removes DOM.
 * ========================================================================== */
(function (root) {
  'use strict';
  const Lab = root.Lab = root.Lab || {};
  let PLOT_INSTANCE = 0;

  /* --------------------------------------------------------- pure helpers */
  function decimalsFor(step) {
    const s = String(Number(step.toPrecision(12)));
    if (s.indexOf('e') >= 0) {
      const m = /e([+-]?\d+)$/.exec(s);
      return Math.max(0, Math.min(12, -(Number(m[1]))));
    }
    const i = s.indexOf('.');
    return i < 0 ? 0 : s.length - i - 1;
  }

  function niceTicks(min, max, count) {
    let lo = Number(min), hi = Number(max);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [];
    if (lo > hi) { const t = lo; lo = hi; hi = t; }
    if (lo === hi) {
      const d = Math.abs(lo) > 0 ? Math.abs(lo) / 2 : 0.5;
      lo -= d; hi += d;
    }
    const target = Math.max(2, Math.floor(Number(count) || 5));
    const raw = (hi - lo) / (target - 1);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    let step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    step *= mag;
    if (!(step > 0) || !Number.isFinite(step)) return [lo, hi];
    const first = Math.ceil(lo / step - 1e-12) * step;
    const ticks = [];
    for (let i = 0; i < 1000; i += 1) {
      const v = first + i * step;
      if (v > hi + step * 1e-9) break;
      const rounded = Number(v.toPrecision(12));
      ticks.push(rounded === 0 ? 0 : rounded);
    }
    if (ticks.length < 2) {
      const a = Number(lo.toPrecision(12)), b = Number(hi.toPrecision(12));
      return [a === 0 ? 0 : a, b === 0 ? 0 : b];
    }
    return ticks;
  }

  function linearScale(domain, range) {
    const d0 = Number(domain[0]), d1 = Number(domain[1]);
    const r0 = Number(range[0]), r1 = Number(range[1]);
    const span = d1 - d0;
    const rspan = r1 - r0;
    function scale(x) {
      if (!Number.isFinite(Number(x))) return NaN;
      return span === 0 ? (r0 + r1) / 2 : r0 + ((Number(x) - d0) / span) * rspan;
    }
    function invert(y) {
      if (!Number.isFinite(Number(y))) return NaN;
      return rspan === 0 ? d0 : d0 + ((Number(y) - r0) / rspan) * span;
    }
    return {scale: scale, invert: invert, domain: [d0, d1], range: [r0, r1]};
  }

  function sparklinePath(points, w, h) {
    const width = Math.max(0, Number(w) || 0);
    const height = Math.max(0, Number(h) || 0);
    const pts = (Array.isArray(points) ? points : [])
      .map(function (p, idx) {
        return Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [idx, Number(p)];
      })
      .filter(function (p) { return Number.isFinite(p[0]) && Number.isFinite(p[1]); });
    if (!pts.length) return '';
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    });
    return pts.map(function (p, i) {
      const x = maxX === minX ? width / 2 : ((p[0] - minX) / (maxX - minX)) * width;
      const y = maxY === minY ? height / 2 : height - ((p[1] - minY) / (maxY - minY)) * height;
      return (i ? 'L' : 'M') + Number(x.toFixed(3)) + ' ' + Number(y.toFixed(3));
    }).join(' ');
  }

  /* ------------------------------------------------------------ DOM utils */
  function sv(tag) {
    if (typeof Lab.svg !== 'function') throw new Error('plots: Lab.svg is unavailable (load core.js first)');
    return Lab.svg.apply(null, arguments);
  }
  function clearNode(node) {
    if (typeof Lab.clear === 'function') Lab.clear(node);
    else while (node.firstChild) node.removeChild(node.firstChild);
  }
  function makeWrapper(container, className) {
    const div = document.createElement('div');
    div.className = 'lab-viz ' + className;
    if (container && typeof container.appendChild === 'function') container.appendChild(div);
    return div;
  }
  function setLegend(wrapper, items) {
    Array.prototype.slice.call(wrapper.children).forEach(function (child) {
      if (child.classList && child.classList.contains('lab-legend')) wrapper.removeChild(child);
    });
    if (!items || !items.length || typeof Lab.legend !== 'function') return;
    wrapper.appendChild(Lab.legend(items));
  }
  function setCaption(wrapper, caption) {
    Array.prototype.slice.call(wrapper.children).forEach(function (child) {
      if (child.classList && child.classList.contains('lab-viz-caption')) wrapper.removeChild(child);
    });
    if (!caption) return;
    const p = document.createElement('p');
    p.className = 'lab-viz-caption';
    p.textContent = String(caption);
    wrapper.appendChild(p);
  }
  function setAnnotations(wrapper, lines) {
    Array.prototype.slice.call(wrapper.children).forEach(function (child) {
      if (child.classList && child.classList.contains('lab-annotations')) wrapper.removeChild(child);
    });
    if (!lines || !lines.length) return;
    const ul = document.createElement('ul');
    ul.className = 'lab-annotations';
    lines.forEach(function (line) {
      const li = document.createElement('li');
      li.textContent = String(line);
      ul.appendChild(li);
    });
    wrapper.appendChild(ul);
  }
  function setTitleDesc(svg, title, desc) {
    clearNode(svg);
    const t = sv('title'); t.textContent = title;
    const d = sv('desc'); d.textContent = desc;
    svg.appendChild(t); svg.appendChild(d);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', title);
  }
  function fmtNumber(x, digits) {
    if (typeof Lab.fmt === 'function') return Lab.fmt(x, digits);
    const n = Number(x);
    return Number.isFinite(n) ? n.toFixed(digits) : '–';
  }
  function tickLabel(v, step) {
    return fmtNumber(v, decimalsFor(step));
  }
  function prefersReducedMotion() {
    try {
      return typeof window !== 'undefined' && window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { return false; }
  }
  function cancelTween(instance) {
    if (instance._raf != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(instance._raf);
    }
    instance._raf = null;
  }

  /** Fit a chart's viewBox width to its container: min..natural (1 unit ≈ 1 px). */
  function fitWidth(measured, natural, min) {
    const n = Math.max(1, Number(natural) || 640);
    const lo = Math.min(Math.max(1, Number(min) || 280), n);
    const m = Number(measured);
    if (!Number.isFinite(m) || m <= 0) return n;
    return Math.min(n, Math.max(lo, m));
  }

  /** Shorten a category label for narrow charts; trailing numbers survive ("Arm 10" -> "10"). */
  function abbreviateCategory(label, index, maxChars) {
    const raw = String(label == null ? '' : label).trim();
    if (!raw) return String(index + 1);
    const m = /^(.*?)(\d+)\s*$/.exec(raw);
    if (m && /[A-Za-z]/.test(m[1])) return m[2];
    const limit = Math.max(2, Math.floor(Number(maxChars) || 6));
    return raw.length <= limit ? raw : raw.slice(0, limit - 1) + '…';
  }

  function containerWidth(instance) {
    const root = instance && instance._root;
    if (root && typeof root.clientWidth === 'number' && root.clientWidth > 0) return root.clientWidth;
    const el = instance && instance.container;
    return el && typeof el.clientWidth === 'number' ? el.clientWidth : 0;
  }

  function attachResize(instance) {
    const handler = function () {
      if (!instance._state || !instance.container) return;
      const w = containerWidth(instance);
      if (w && w !== instance._containerWidth) instance.update(instance._state);
    };
    instance._resizeHandler = handler;
    if (typeof ResizeObserver !== 'undefined') {
      // Redraw on the next frame: a synchronous redraw inside the callback resizes the observed box and triggers the browser's "ResizeObserver loop" error.
      instance._resizeObserver = new ResizeObserver(function () {
        if (instance._resizeFrame) return;
        instance._resizeFrame = requestAnimationFrame(function () { instance._resizeFrame = 0; handler(); });
      });
      instance._resizeObserver.observe(instance.container);
    } else if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', handler);
    }
  }

  function detachResize(instance) {
    if (instance._resizeObserver) {
      instance._resizeObserver.disconnect();
      instance._resizeObserver = null;
    }
    if (instance._resizeHandler && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', instance._resizeHandler);
    }
    instance._resizeHandler = null;
  }

  /* ============================================================= BAR CHART */
  function BarChart(container, options) {
    if (!container) throw new Error('BarChart: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++PLOT_INSTANCE;
    this._root = makeWrapper(container, 'lab-bar-chart');
    this._svg = sv('svg', {class: 'lab-bar-svg', viewBox: '0 0 640 360',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._geom = null;
    this._raf = null;
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  BarChart.prototype.update = function (raw) {
    const state = raw || {};
    this._state = state;
    const natural = Math.max(280, Number(this.options.width || state.width) || 640);
    const measured = containerWidth(this);
    this._containerWidth = measured;
    const width = fitWidth(measured, natural, 280);
    const height = Math.max(200, Number(this.options.height || state.height) || 360);
    const categories = Array.isArray(state.categories) ? state.categories.map(String) : [];
    const values = (Array.isArray(state.values) ? state.values : []).map(Number);
    const n = Math.max(categories.length, values.length);
    while (categories.length < n) categories.push(String(categories.length + 1));
    while (values.length < n) values.push(0);
    const tones = Array.isArray(state.tones) && state.tones.length
      ? tonesFor(state.tones, n)
      : values.map(function (v) { return v < 0 ? 'candidate' : 'active'; });
    const digits = Math.max(0, Math.min(6, Math.floor(Number(state.valueDigits == null ? 2 : state.valueDigits))));
    const count = Math.max(2, Math.floor(Number(state.yTicks) || 5));
    const tickCount = width < 420 ? Math.min(count, 4) : count;

    const finite = values.filter(function (v) { return Number.isFinite(v); });
    let lo = state.yMin != null ? Number(state.yMin) : Math.min(0, finite.length ? Math.min.apply(null, finite) : 0);
    let hi = state.yMax != null ? Number(state.yMax) : Math.max(0, finite.length ? Math.max.apply(null, finite) : 1);
    if (!Number.isFinite(lo)) lo = 0;
    if (!Number.isFinite(hi)) hi = 1;
    if (state.yMin == null || state.yMax == null) {
      const nt = niceTicks(lo, hi, tickCount);
      if (state.yMin == null) lo = Math.min(lo, nt.length ? nt[0] : lo);
      if (state.yMax == null) hi = Math.max(hi, nt.length ? nt[nt.length - 1] : hi);
    }
    if (state.yMin == null) lo = Math.min(lo, 0);
    if (state.yMax == null) hi = Math.max(hi, 0);
    if (hi === lo) hi = lo + 1;
    const ticks = niceTicks(lo, hi, tickCount);
    const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : (hi - lo) / tickCount;

    const M = {l: width < 480 ? 52 : 58, r: width < 480 ? 14 : 18,
               t: width < 480 ? 24 : 30, b: width < 480 ? 52 : 58};
    const plotW = width - M.l - M.r;
    const plotH = height - M.t - M.b;
    const yScale = linearScale([lo, hi], [M.t + plotH, M.t]);
    const zeroY = Math.max(M.t, Math.min(M.t + plotH, yScale.scale(0)));

    const summaryBits = [];
    for (let i = 0; i < n; i += 1) {
      summaryBits.push(categories[i] + ' = ' + fmtNumber(values[i], digits));
    }
    const summary = 'Bar chart with ' + n + ' categories.' +
      (summaryBits.length ? ' ' + summaryBits.join('; ') + '.' : '');
    const desc = 'Bars grow from the zero baseline. Positive bars use the active role, negative bars the ' +
      'candidate role; signed values are printed beside the bars when space allows.';
    setTitleDesc(this._svg, summary, desc);
    this._svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    this._svg.style.maxWidth = width + 'px';

    const root = sv('g');
    const grid = sv('g', {class: 'lab-bar-grid'});
    ticks.forEach(function (t) {
      const y = yScale.scale(t);
      if (y < M.t - 0.01 || y > M.t + plotH + 0.01) return;
      grid.appendChild(sv('line', {x1: M.l, y1: y, x2: M.l + plotW, y2: y, class: 'lab-plot-gridline'}));
      grid.appendChild(sv('text', {x: M.l - 9, y: y + 4, class: 'lab-plot-tick', 'text-anchor': 'end'},
        tickLabel(t, step)));
    });
    root.appendChild(grid);

    if (0 >= lo && 0 <= hi) {
      root.appendChild(sv('line', {x1: M.l, y1: zeroY, x2: M.l + plotW, y2: zeroY, class: 'lab-plot-zero'}));
    }
    root.appendChild(sv('line', {x1: M.l, y1: M.t, x2: M.l, y2: M.t + plotH, class: 'lab-plot-axis'}));
    root.appendChild(sv('line', {x1: M.l, y1: M.t + plotH, x2: M.l + plotW, y2: M.t + plotH,
      class: 'lab-plot-axis'}));

    const band = n > 0 ? plotW / n : plotW;
    const barW = Math.min(52, band * 0.58);
    const abbreviate = width < 560 || band < 52;
    const categoryStride = band < 18 ? 2 : 1;
    const showValueLabels = band >= 36 && barW >= 28;
    const target = [];
    const barsGroup = sv('g', {class: 'lab-bar-bars'});
    const labelsGroup = sv('g', {class: 'lab-bar-labels'});
    const valueTexts = [];
    const annotationLines = [];

    for (let i = 0; i < n; i += 1) {
      const v = Number.isFinite(values[i]) ? values[i] : 0;
      const cx = M.l + band * i + band / 2;
      const x = cx - barW / 2;
      const vy = Math.max(M.t, Math.min(M.t + plotH, yScale.scale(v)));
      const y = Math.min(zeroY, vy);
      const h = Math.abs(zeroY - vy);
      target.push({x: x, y: y, w: barW, h: h, labelX: cx,
        labelY: v >= 0 ? Math.max(M.t + 10, y - 8) : Math.min(M.t + plotH - 2, y + h + 17)});
      const g = sv('g', {class: 'lab-bar-item role-' + tones[i]});
      g.appendChild(sv('rect', {x: x, y: y, width: barW, height: h, rx: 5, class: 'lab-bar-rect'}));
      barsGroup.appendChild(g);
      if (showValueLabels) {
        const label = sv('text', {x: cx, y: target[i].labelY, class: 'lab-bar-value', 'text-anchor': 'middle'},
          fmtNumber(v, digits));
        valueTexts.push(label);
        labelsGroup.appendChild(label);
      }
      const displayCategory = abbreviate ? abbreviateCategory(categories[i], i, 6) : categories[i];
      if (i % categoryStride === 0 || i === n - 1) {
        labelsGroup.appendChild(sv('text', {x: cx, y: M.t + plotH + 20, class: 'lab-bar-category',
          'text-anchor': 'middle'}, displayCategory));
      }
    }
    root.appendChild(barsGroup);
    root.appendChild(labelsGroup);

    const annotations = Array.isArray(state.annotations) ? state.annotations : [];
    annotations.forEach(function (a) {
      if (a && typeof a === 'object' && a.index != null) {
        const i = Math.floor(Number(a.index));
        if (i < 0 || i >= n) return;
        const cx = M.l + band * i + band / 2;
        const v = Number.isFinite(values[i]) ? values[i] : 0;
        const vy = Math.max(M.t, Math.min(M.t + plotH, yScale.scale(v)));
        const y = v >= 0 ? Math.max(M.t + 9, Math.min(vy, zeroY) - 24) : Math.min(M.t + plotH, vy + 30);
        const t = sv('text', {x: cx, y: y, class: 'lab-bar-annotation role-' + (a.role || 'candidate'),
          'text-anchor': 'middle'}, String(a.text || ''));
        root.appendChild(t);
      } else {
        annotationLines.push(a && typeof a === 'object' ? (a.text || '') : a);
      }
    });

    if (!n) {
      root.appendChild(sv('text', {x: M.l + plotW / 2, y: M.t + plotH / 2, class: 'lab-empty',
        'text-anchor': 'middle'}, 'No values to display'));
    }
    this._svg.appendChild(root);

    // Animate geometry from the previous frame (unless reduced motion).
    const previous = this._geom && this._geom.length === target.length ? this._geom : null;
    const apply = function (geom) {
      geom.forEach(function (p, i) {
        const rect = barsGroup.children[i] ? barsGroup.children[i].firstChild : null;
        if (rect) {
          rect.setAttribute('x', p.x);
          rect.setAttribute('y', p.y);
          rect.setAttribute('width', p.w);
          rect.setAttribute('height', p.h);
        }
        if (valueTexts[i]) {
          valueTexts[i].setAttribute('x', p.labelX);
          valueTexts[i].setAttribute('y', p.labelY);
        }
      });
    };
    cancelTween(this);
    if (previous && !prefersReducedMotion() && typeof requestAnimationFrame === 'function') {
      const start = previous.map(function (p) { return Object.assign({}, p); });
      const startedAt = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const duration = 300;
      const self = this;
      apply(start);
      const tick = function () {
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const t = Math.min(1, (now - startedAt) / duration);
        const e = 1 - Math.pow(1 - t, 3);
        const geom = target.map(function (p, i) {
          const s = start[i];
          return {
            x: s.x + (p.x - s.x) * e, y: s.y + (p.y - s.y) * e,
            w: s.w + (p.w - s.w) * e, h: s.h + (p.h - s.h) * e,
            labelX: s.labelX + (p.labelX - s.labelX) * e,
            labelY: s.labelY + (p.labelY - s.labelY) * e
          };
        });
        apply(geom);
        self._geom = geom;
        if (t < 1) self._raf = requestAnimationFrame(tick);
        else { self._raf = null; self._geom = target; }
      };
      this._geom = start;
      this._raf = requestAnimationFrame(tick);
    } else {
      apply(target);
      this._geom = target;
    }

    const autoLegend = [];
    const seen = {};
    tones.forEach(function (tone, i) {
      if (seen[tone]) return;
      seen[tone] = true;
      autoLegend.push({role: tone,
        label: values[i] < 0 ? 'negative value' : 'positive value'});
    });
    setLegend(this._root, state.legend || this.options.legend || autoLegend);
    setCaption(this._root, state.caption || this.options.caption || '');
    setAnnotations(this._root, annotationLines);
    return this;
  };
  function tonesFor(list, n) {
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(list[i % list.length] || 'active');
    return out;
  }
  BarChart.prototype.destroy = function () {
    cancelTween(this);
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._geom = null;
    this._state = null;
  };

  /* =============================================================== LINE PLOT */
  const SERIES_ROLES = ['active', 'candidate', 'success', 'error', 'extra', 'inactive'];
  const DASHES = ['none', '6 4', '2 3', '8 3 2 3', '12 4', '1 4'];
  const DASH_GLYPHS = ['──', '╌╌', '···', '━┅', '━━', '┈┈'];
  const MARKER_LABELS = ['circle', 'square', 'triangle', 'diamond', 'cross', 'ring'];

  function seriesRole(series, index) {
    return series.role || SERIES_ROLES[index % SERIES_ROLES.length];
  }
  function seriesDash(series, index) {
    if (series.dashed === true) return '6 4';
    if (series.dashed === false) return 'none';
    return DASHES[index % DASHES.length];
  }
  function drawMarker(group, shape, x, y, role) {
    const cls = 'lab-series-marker role-' + role;
    if (shape === 'square') {
      group.appendChild(sv('rect', {x: x - 3, y: y - 3, width: 6, height: 6, class: cls}));
    } else if (shape === 'triangle') {
      group.appendChild(sv('polygon', {points: (x) + ',' + (y - 4) + ' ' + (x + 4) + ',' + (y + 3) + ' ' + (x - 4) + ',' + (y + 3), class: cls}));
    } else if (shape === 'diamond') {
      group.appendChild(sv('polygon', {points: x + ',' + (y - 4) + ' ' + (x + 4) + ',' + y + ' ' + x + ',' + (y + 4) + ' ' + (x - 4) + ',' + y, class: cls}));
    } else if (shape === 'cross') {
      group.appendChild(sv('path', {d: 'M' + (x - 3) + ' ' + (y - 3) + 'L' + (x + 3) + ' ' + (y + 3) +
        'M' + (x + 3) + ' ' + (y - 3) + 'L' + (x - 3) + ' ' + (y + 3), class: cls}));
    } else if (shape === 'ring') {
      group.appendChild(sv('circle', {cx: x, cy: y, r: 3.5, class: cls + ' is-ring'}));
    } else {
      group.appendChild(sv('circle', {cx: x, cy: y, r: 3, class: cls}));
    }
  }

  function LinePlot(container, options) {
    if (!container) throw new Error('LinePlot: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++PLOT_INSTANCE;
    this._root = makeWrapper(container, 'lab-line-plot');
    this._svg = sv('svg', {class: 'lab-line-svg', viewBox: '0 0 640 360',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  LinePlot.prototype.update = function (raw) {
    const state = raw || {};
    this._state = state;
    const natural = Math.max(280, Number(this.options.width || state.width) || 640);
    const measured = containerWidth(this);
    this._containerWidth = measured;
    const width = fitWidth(measured, natural, 280);
    const height = Math.max(200, Number(this.options.height || state.height) || 360);
    const series = (Array.isArray(state.series) ? state.series : []).slice(0, 6).map(function (s, i) {
      s = s || {};
      const pts = (Array.isArray(s.points) ? s.points : []).map(function (p) {
        return [Number(p[0]), Number(p[1])];
      }).filter(function (p) { return Number.isFinite(p[0]) && Number.isFinite(p[1]); })
        .sort(function (a, b) { return a[0] - b[0]; });
      const band = (Array.isArray(s.band) ? s.band : []).map(function (b) {
        return [Number(b[0]), Number(b[1]), Number(b[2])];
      }).filter(function (b) {
        return Number.isFinite(b[0]) && Number.isFinite(b[1]) && Number.isFinite(b[2]);
      }).sort(function (a, b) { return a[0] - b[0]; });
      return {name: s.name ? String(s.name) : 'Series ' + (i + 1), points: pts, band: band,
        role: seriesRole(s, i), dash: seriesDash(s, i), markers: !!s.markers,
        markerShape: MARKER_LABELS[i % MARKER_LABELS.length]};
    });
    const hlines = (Array.isArray(state.hlines) ? state.hlines : []).filter(function (h) {
      return h && Number.isFinite(Number(h.y));
    });
    const vlines = (Array.isArray(state.vlines) ? state.vlines : []).filter(function (v) {
      return v && Number.isFinite(Number(v.x));
    });

    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    series.forEach(function (s) {
      s.points.forEach(function (p) {
        xMin = Math.min(xMin, p[0]); xMax = Math.max(xMax, p[0]);
        yMin = Math.min(yMin, p[1]); yMax = Math.max(yMax, p[1]);
      });
      s.band.forEach(function (b) {
        xMin = Math.min(xMin, b[0]); xMax = Math.max(xMax, b[0]);
        yMin = Math.min(yMin, b[1]); yMax = Math.max(yMax, b[2]);
      });
    });
    hlines.forEach(function (h) { yMin = Math.min(yMin, Number(h.y)); yMax = Math.max(yMax, Number(h.y)); });
    vlines.forEach(function (v) { xMin = Math.min(xMin, Number(v.x)); xMax = Math.max(xMax, Number(v.x)); });
    if (!Number.isFinite(xMin)) { xMin = 0; xMax = 1; }
    if (!Number.isFinite(yMin)) { yMin = 0; yMax = 1; }

    let x0, x1, y0, y1;
    if (Array.isArray(state.xDomain) && state.xDomain.length === 2) {
      x0 = Number(state.xDomain[0]); x1 = Number(state.xDomain[1]);
    } else {
      const pad = xMax === xMin ? 1 : (xMax - xMin) * 0.03;
      x0 = xMin - pad; x1 = xMax + pad;
    }
    if (Array.isArray(state.yDomain) && state.yDomain.length === 2) {
      y0 = Number(state.yDomain[0]); y1 = Number(state.yDomain[1]);
    } else {
      const pad = yMax === yMin ? 1 : (yMax - yMin) * 0.08;
      y0 = yMin - pad; y1 = yMax + pad;
    }
    if (!(x1 > x0)) { x0 -= 0.5; x1 += 0.5; }
    if (!(y1 > y0)) { y0 -= 0.5; y1 += 0.5; }

    const M = {l: width < 460 ? 52 : 60, r: width < 460 ? 14 : 22,
               t: width < 460 ? 22 : 24, b: width < 460 ? 52 : 58};
    const plotW = width - M.l - M.r;
    const plotH = height - M.t - M.b;
    const xScale = linearScale([x0, x1], [M.l, M.l + plotW]);
    const yScale = linearScale([y0, y1], [M.t + plotH, M.t]);
    const xTickCount = Math.max(2, Math.min(8, Math.floor(plotW / 78)));
    const xTicks = niceTicks(x0, x1, xTickCount);
    const yTickCount = width < 400 ? 4 : 5;
    const yTicks = niceTicks(y0, y1, yTickCount);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : (x1 - x0) / xTickCount;
    const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : (y1 - y0) / yTickCount;

    const names = series.map(function (s) { return s.name; }).join(', ');
    const summary = 'Line plot with ' + series.length + ' series' + (names ? ': ' + names : '') +
      '. X axis ' + (state.xLabel || 'x') + ', Y axis ' + (state.yLabel || 'y') + '.';
    const desc = 'Tick labels mark both axes. Series are distinguished by role colour, by dash pattern and, ' +
      'when enabled, by marker shape.';
    setTitleDesc(this._svg, summary, desc);
    this._svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    this._svg.style.maxWidth = width + 'px';

    const defs = sv('defs');
    const clipId = 'lab-line-clip-' + this._uid;
    const clip = sv('clipPath', {id: clipId});
    clip.appendChild(sv('rect', {x: M.l, y: M.t, width: plotW, height: plotH}));
    defs.appendChild(clip);
    this._svg.appendChild(defs);

    const root = sv('g');
    // Horizontal grid lines and y ticks.
    const grid = sv('g', {class: 'lab-line-grid'});
    yTicks.forEach(function (t) {
      const y = yScale.scale(t);
      if (y < M.t - 0.01 || y > M.t + plotH + 0.01) return;
      grid.appendChild(sv('line', {x1: M.l, y1: y, x2: M.l + plotW, y2: y, class: 'lab-plot-gridline'}));
      grid.appendChild(sv('text', {x: M.l - 9, y: y + 4, class: 'lab-plot-tick', 'text-anchor': 'end'},
        tickLabel(t, yStep)));
    });
    root.appendChild(grid);

    // Axes.
    root.appendChild(sv('line', {x1: M.l, y1: M.t, x2: M.l, y2: M.t + plotH, class: 'lab-plot-axis'}));
    root.appendChild(sv('line', {x1: M.l, y1: M.t + plotH, x2: M.l + plotW, y2: M.t + plotH, class: 'lab-plot-axis'}));
    xTicks.forEach(function (t) {
      const x = xScale.scale(t);
      if (x < M.l - 0.01 || x > M.l + plotW + 0.01) return;
      root.appendChild(sv('line', {x1: x, y1: M.t + plotH, x2: x, y2: M.t + plotH + 5, class: 'lab-plot-axis'}));
      root.appendChild(sv('text', {x: x, y: M.t + plotH + 19, class: 'lab-plot-tick', 'text-anchor': 'middle'},
        tickLabel(t, xStep)));
    });
    if (state.xLabel) {
      root.appendChild(sv('text', {x: M.l + plotW / 2, y: height - 12, class: 'lab-axis-label',
        'text-anchor': 'middle'}, String(state.xLabel)));
    }
    if (state.yLabel) {
      root.appendChild(sv('text', {x: 15, y: M.t + plotH / 2, class: 'lab-axis-label',
        'text-anchor': 'middle', transform: 'rotate(-90 15 ' + (M.t + plotH / 2) + ')'}, String(state.yLabel)));
    }

    // Reference lines.
    hlines.forEach(function (h) {
      const y = yScale.scale(Number(h.y));
      if (y < M.t || y > M.t + plotH) return;
      const role = h.role || 'inactive';
      root.appendChild(sv('line', {x1: M.l, y1: y, x2: M.l + plotW, y2: y, class: 'lab-ref-line role-' + role}));
      if (h.label) {
        root.appendChild(sv('text', {x: M.l + plotW - 4, y: y - 5, class: 'lab-ref-label role-' + role,
          'text-anchor': 'end'}, String(h.label)));
      }
    });
    vlines.forEach(function (v) {
      const x = xScale.scale(Number(v.x));
      if (x < M.l || x > M.l + plotW) return;
      const role = v.role || 'inactive';
      root.appendChild(sv('line', {x1: x, y1: M.t, x2: x, y2: M.t + plotH, class: 'lab-ref-line role-' + role}));
      if (v.label) {
        root.appendChild(sv('text', {x: x + 4, y: M.t + 12, class: 'lab-ref-label role-' + role,
          'text-anchor': 'start'}, String(v.label)));
      }
    });

    const seriesGroup = sv('g', {'clip-path': 'url(#' + clipId + ')'});
    // Confidence bands first.
    series.forEach(function (s) {
      if (!s.band.length) return;
      const top = s.band.map(function (b) { return xScale.scale(b[0]) + ' ' + yScale.scale(b[2]); });
      const bottom = s.band.slice().reverse().map(function (b) {
        return xScale.scale(b[0]) + ' ' + yScale.scale(b[1]);
      });
      const d = 'M ' + top.join(' L ') + ' L ' + bottom.join(' L ') + ' Z';
      seriesGroup.appendChild(sv('path', {d: d, class: 'lab-series-band role-' + s.role}));
    });
    // Lines and markers.
    series.forEach(function (s) {
      if (!s.points.length) return;
      const d = s.points.map(function (p, i) {
        return (i ? 'L' : 'M') + xScale.scale(p[0]) + ' ' + yScale.scale(p[1]);
      }).join(' ');
      const attrs = {d: d, class: 'lab-series-line role-' + s.role, fill: 'none'};
      if (s.dash !== 'none') attrs['stroke-dasharray'] = s.dash;
      seriesGroup.appendChild(sv('path', attrs));
      if (s.markers) {
        s.points.forEach(function (p) {
          drawMarker(seriesGroup, s.markerShape, xScale.scale(p[0]), yScale.scale(p[1]), s.role);
        });
      }
    });
    root.appendChild(seriesGroup);
    if (!series.length) {
      root.appendChild(sv('text', {x: M.l + plotW / 2, y: M.t + plotH / 2, class: 'lab-empty',
        'text-anchor': 'middle'}, 'No series to display'));
    }
    this._svg.appendChild(root);

    if (state.legend !== false) {
      const items = series.map(function (s, i) {
        const glyph = (s.markers ? s.markerShape.charAt(0).toUpperCase() : '') +
          DASH_GLYPHS[i % DASH_GLYPHS.length];
        return {role: s.role, label: s.name, glyph: glyph};
      });
      const supplied = Array.isArray(state.legend) ? state.legend
        : (Array.isArray(this.options.legend) ? this.options.legend : null);
      setLegend(this._root, supplied || items);
    } else {
      setLegend(this._root, null);
    }
    setCaption(this._root, state.caption || this.options.caption || '');
    return this;
  };
  LinePlot.prototype.destroy = function () {
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._state = null;
  };

  /* ============================================================ LOSS CURVE */
  function LossCurve(container, options) {
    if (!container) throw new Error('LossCurve: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++PLOT_INSTANCE;
    this._root = makeWrapper(container, 'lab-loss-curve');
    this._svg = sv('svg', {class: 'lab-loss-svg', viewBox: '0 0 640 360',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  LossCurve.prototype.update = function (raw) {
    const state = raw || {};
    this._state = state;
    const natural = Math.max(280, Number(this.options.width || state.width) || 640);
    const measured = containerWidth(this);
    this._containerWidth = measured;
    const width = fitWidth(measured, natural, 280);
    const height = Math.max(200, Number(this.options.height || state.height) || 360);
    const f = typeof state.f === 'function' ? state.f : null;
    const rawPoints = Array.isArray(state.points) ? state.points.map(function (p) {
      return [Number(p[0]), Number(p[1])];
    }).filter(function (p) { return Number.isFinite(p[0]) && Number.isFinite(p[1]); })
      .sort(function (a, b) { return a[0] - b[0]; }) : null;
    const iterates = (Array.isArray(state.iterates) ? state.iterates : []).map(function (it, i) {
      const x = Number(it && it.x);
      let y = Number(it && it.y);
      if (!Number.isFinite(y) && f && Number.isFinite(x)) {
        try { y = Number(f(x)); } catch (e) { y = NaN; }
      }
      return {x: x, y: y, label: it && it.label != null ? String(it.label) : '', index: i};
    }).filter(function (it) { return Number.isFinite(it.x) && Number.isFinite(it.y); });

    let x0, x1;
    if (Array.isArray(state.xDomain) && state.xDomain.length === 2) {
      x0 = Number(state.xDomain[0]); x1 = Number(state.xDomain[1]);
    } else {
      const xs = [];
      if (rawPoints) rawPoints.forEach(function (p) { xs.push(p[0]); });
      iterates.forEach(function (it) { xs.push(it.x); });
      if (!xs.length) { x0 = -3; x1 = 3; }
      else {
        x0 = Math.min.apply(null, xs); x1 = Math.max.apply(null, xs);
        if (x0 === x1) { x0 -= 1; x1 += 1; }
        else { const pad = (x1 - x0) * 0.06; x0 -= pad; x1 += pad; }
      }
    }
    if (!(x1 > x0)) { x0 -= 1; x1 += 1; }

    let curve = [];
    if (f) {
      const N = 260;
      for (let i = 0; i <= N; i += 1) {
        const x = x0 + ((x1 - x0) * i) / N;
        let y;
        try { y = Number(f(x)); } catch (e) { y = NaN; }
        if (Number.isFinite(y)) curve.push([x, y]);
      }
    } else if (rawPoints) {
      curve = rawPoints;
    }

    let yMin = Infinity, yMax = -Infinity;
    curve.forEach(function (p) { yMin = Math.min(yMin, p[1]); yMax = Math.max(yMax, p[1]); });
    iterates.forEach(function (it) { yMin = Math.min(yMin, it.y); yMax = Math.max(yMax, it.y); });
    let y0, y1;
    if (Array.isArray(state.yDomain) && state.yDomain.length === 2) {
      y0 = Number(state.yDomain[0]); y1 = Number(state.yDomain[1]);
    } else if (Number.isFinite(yMin)) {
      const pad = yMax === yMin ? 1 : (yMax - yMin) * 0.12;
      y0 = yMin - pad; y1 = yMax + pad;
    } else { y0 = 0; y1 = 1; }
    if (!(y1 > y0)) { y0 -= 0.5; y1 += 0.5; }

    const M = {l: width < 460 ? 50 : 60, r: width < 460 ? 16 : 24,
               t: width < 460 ? 22 : 26, b: width < 460 ? 50 : 56};
    const plotW = width - M.l - M.r;
    const plotH = height - M.t - M.b;
    const xScale = linearScale([x0, x1], [M.l, M.l + plotW]);
    const yScale = linearScale([y0, y1], [M.t + plotH, M.t]);
    const xTicks = niceTicks(x0, x1, Math.max(2, Math.min(8, Math.floor(plotW / 78))));
    const yTickCount = width < 400 ? 4 : 5;
    const yTicks = niceTicks(y0, y1, yTickCount);
    const xStep = xTicks.length > 1 ? Math.abs(xTicks[1] - xTicks[0]) : (x1 - x0) / 4;
    const yStep = yTicks.length > 1 ? Math.abs(yTicks[1] - yTicks[0]) : (y1 - y0) / yTickCount;
    const requestedActive = state.activeIndex == null ? -1 : Number(state.activeIndex);
    const activeIndex = Number.isInteger(requestedActive)
      ? iterates.findIndex(function (it) { return it.index === requestedActive; }) : -1;
    const active = activeIndex >= 0 ? iterates[activeIndex] : null;

    const summary = 'Loss curve over x from ' + fmtNumber(x0, 2) + ' to ' + fmtNumber(x1, 2) +
      ' with ' + iterates.length + ' iterates' +
      (active ? '; current iterate x = ' + fmtNumber(active.x, 3) + ', f(x) = ' + fmtNumber(active.y, 3) : '') + '.';
    const desc = 'The blue curve is the loss surface. Amber dots are iterates connected by small arrows; ' +
      'the current iterate has a ring. A dashed tangent line appears when enabled.';
    setTitleDesc(this._svg, summary, desc);
    this._svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    this._svg.style.maxWidth = width + 'px';

    const defs = sv('defs');
    const clipId = 'lab-loss-clip-' + this._uid;
    const clip = sv('clipPath', {id: clipId});
    clip.appendChild(sv('rect', {x: M.l, y: M.t, width: plotW, height: plotH}));
    defs.appendChild(clip);
    const markerId = 'lab-loss-arrow-' + this._uid;
    const marker = sv('marker', {id: markerId, viewBox: '0 0 10 10', refX: '8', refY: '5',
      markerWidth: '6', markerHeight: '6', orient: 'auto'});
    marker.appendChild(sv('path', {d: 'M 0 0 L 10 5 L 0 10 z', class: 'lab-loss-arrowhead role-candidate'}));
    defs.appendChild(marker);
    this._svg.appendChild(defs);

    const root = sv('g');
    yTicks.forEach(function (t) {
      const y = yScale.scale(t);
      if (y < M.t - 0.01 || y > M.t + plotH + 0.01) return;
      root.appendChild(sv('line', {x1: M.l - 4, y1: y, x2: M.l, y2: y, class: 'lab-plot-axis'}));
      root.appendChild(sv('text', {x: M.l - 9, y: y + 4, class: 'lab-plot-tick', 'text-anchor': 'end'},
        tickLabel(t, yStep)));
    });
    root.appendChild(sv('line', {x1: M.l, y1: M.t, x2: M.l, y2: M.t + plotH, class: 'lab-plot-axis'}));
    root.appendChild(sv('line', {x1: M.l, y1: M.t + plotH, x2: M.l + plotW, y2: M.t + plotH, class: 'lab-plot-axis'}));
    xTicks.forEach(function (t) {
      const x = xScale.scale(t);
      if (x < M.l - 0.01 || x > M.l + plotW + 0.01) return;
      root.appendChild(sv('line', {x1: x, y1: M.t + plotH, x2: x, y2: M.t + plotH + 5, class: 'lab-plot-axis'}));
      root.appendChild(sv('text', {x: x, y: M.t + plotH + 19, class: 'lab-plot-tick', 'text-anchor': 'middle'},
        tickLabel(t, xStep)));
    });
    root.appendChild(sv('text', {x: M.l + plotW / 2, y: height - 12, class: 'lab-axis-label',
      'text-anchor': 'middle'}, state.xLabel ? String(state.xLabel) : 'x'));
    root.appendChild(sv('text', {x: 15, y: M.t + plotH / 2, class: 'lab-axis-label',
      'text-anchor': 'middle', transform: 'rotate(-90 15 ' + (M.t + plotH / 2) + ')'},
      state.yLabel ? String(state.yLabel) : 'f(x)'));

    const clipped = sv('g', {'clip-path': 'url(#' + clipId + ')'});
    if (curve.length) {
      const d = curve.map(function (p, i) {
        return (i ? 'L' : 'M') + xScale.scale(p[0]) + ' ' + yScale.scale(p[1]);
      }).join(' ');
      clipped.appendChild(sv('path', {d: d, class: 'lab-loss-curve role-active'}));
    }

    const pts = iterates.map(function (it) {
      return {x: xScale.scale(it.x), y: yScale.scale(it.y), it: it};
    });
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      clipped.appendChild(sv('line', {x1: a.x + ux * 7, y1: a.y + uy * 7,
        x2: b.x - ux * 8, y2: b.y - uy * 8, class: 'lab-iterate-segment',
        'marker-end': 'url(#' + markerId + ')'}));
    }

    let tangentLine = null;
    if (state.tangent && active && (f || rawPoints)) {
      const h = Math.max(1e-9, (x1 - x0) * 1e-5);
      let slope = NaN;
      if (typeof state.df === 'function') {
        try { slope = Number(state.df(active.x)); } catch (e) { slope = NaN; }
      } else if (f) {
        try { slope = Number(f(active.x + h) - f(active.x - h)) / (2 * h); } catch (e) { slope = NaN; }
      }
      if (Number.isFinite(slope)) {
        const d = (x1 - x0) * 0.2;
        const xa = Math.max(x0, active.x - d), xb = Math.min(x1, active.x + d);
        const ya = active.y + slope * (xa - active.x);
        const yb = active.y + slope * (xb - active.x);
        tangentLine = {slope: slope};
        clipped.appendChild(sv('line', {x1: xScale.scale(xa), y1: yScale.scale(ya),
          x2: xScale.scale(xb), y2: yScale.scale(yb), class: 'lab-tangent'}));
      }
    }
    root.appendChild(clipped);

    pts.forEach(function (p, i) {
      const isActive = i === activeIndex;
      const g = sv('g', {class: 'lab-iterate role-candidate' + (isActive ? ' is-active' : '')});
      g.appendChild(sv('circle', {cx: p.x, cy: p.y, r: isActive ? 7 : 4.5, class: 'lab-iterate-dot'}));
      if (isActive) g.appendChild(sv('circle', {cx: p.x, cy: p.y, r: 12, class: 'lab-iterate-ring'}));
      root.appendChild(g);
      if (p.it.label) {
        root.appendChild(sv('text', {x: p.x + 9, y: p.y - 9,
          class: 'lab-iterate-label role-candidate' + (isActive ? ' is-active' : '')},
          p.it.label));
      }
    });

    if (!curve.length && !pts.length) {
      root.appendChild(sv('text', {x: M.l + plotW / 2, y: M.t + plotH / 2, class: 'lab-empty',
        'text-anchor': 'middle'}, 'Provide f(x) or points to plot'));
    }
    this._svg.appendChild(root);

    const legend = [{role: 'active', label: 'loss f(x)'},
      {role: 'candidate', label: 'iterates'}];
    if (tangentLine) legend.push({role: 'extra', label: 'tangent, slope ' + fmtNumber(tangentLine.slope, 2)});
    setLegend(this._root, state.legend || this.options.legend || legend);
    setCaption(this._root, state.caption || this.options.caption || '');
    return this;
  };
  LossCurve.prototype.destroy = function () {
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._state = null;
  };

  /* ================================================================ HEATMAP */
  function heatTint(v, vmin, vmax) {
    if (typeof Lab.valueToTint === 'function') return Lab.valueToTint(v, vmin, vmax);
    const n = Number(v);
    if (!Number.isFinite(n) || n === 0) return {role: 'default', alpha: 0};
    const ref = Math.max(Math.abs(Number(vmin) || 0), Math.abs(Number(vmax) || 0), Math.abs(n), 1e-12);
    const alpha = Math.min(0.65, Math.max(0.08, 0.55 * Math.abs(n) / ref));
    return {role: n > 0 ? 'success' : 'error', alpha: Math.round(alpha * 1000) / 1000};
  }

  function Heatmap(container, options) {
    if (!container) throw new Error('Heatmap: container is required');
    this.container = container;
    this.options = options || {};
    this._uid = ++PLOT_INSTANCE;
    this._root = makeWrapper(container, 'lab-heatmap');
    this._svg = sv('svg', {class: 'lab-heatmap-svg', viewBox: '0 0 640 320',
      preserveAspectRatio: 'xMidYMid meet'});
    this._root.appendChild(this._svg);
    this._state = null;
    this._containerWidth = 0;
    attachResize(this);
  }

  Heatmap.prototype.update = function (raw) {
    const state = raw || {};
    this._state = state;
    const values = (Array.isArray(state.values) ? state.values : []).map(function (row) {
      return Array.isArray(row) ? row : [];
    });
    const rows = values.length;
    const cols = values.reduce(function (m, row) { return Math.max(m, row.length); }, 0);
    const natural = Math.max(280, Number(this.options.width || state.width) || 640);
    const measured = containerWidth(this);
    this._containerWidth = measured;
    const width = fitWidth(measured, natural, 280);
    const height = Math.max(160, Number(this.options.height || state.height) ||
      Math.max(180, 112 + rows * 46));
    const digits = Math.max(0, Math.min(6, Math.floor(Number(state.digits == null ? 2 : state.digits))));
    const rowLabels = Array.isArray(state.rowLabels) ? state.rowLabels : [];
    const colLabels = Array.isArray(state.colLabels) ? state.colLabels : [];
    let vmin = state.vmin != null ? Number(state.vmin) : Infinity;
    let vmax = state.vmax != null ? Number(state.vmax) : -Infinity;
    values.forEach(function (row) {
      row.forEach(function (v) {
        if (v === null || v === undefined || v === '') return;
        const n = Number(v);
        if (Number.isFinite(n)) { vmin = Math.min(vmin, n); vmax = Math.max(vmax, n); }
      });
    });
    if (!Number.isFinite(vmin)) vmin = 0;
    if (!Number.isFinite(vmax)) vmax = 1;
    if (vmax < vmin) { const t = vmin; vmin = vmax; vmax = t; }

    const summary = 'Value table with ' + rows + ' rows and ' + cols + ' columns; values range from ' +
      fmtNumber(vmin, digits) + ' to ' + fmtNumber(vmax, digits) + '.' +
      (Array.isArray(state.highlight) ? ' Highlighted cell row ' + state.highlight[0] +
        ', column ' + state.highlight[1] + '.' : '');
    const desc = 'Every cell prints its numeric value. Positive values are tinted green and negative values ' +
      'red, with the strength of the tint increasing with magnitude; a highlight adds an amber border and marker.';
    setTitleDesc(this._svg, summary, desc);
    this._svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    this._svg.style.maxWidth = width + 'px';

    const M = {l: width < 420 ? 64 : 84, r: width < 420 ? 14 : 20,
               t: width < 420 ? 42 : 46, b: 22};
    const plotW = width - M.l - M.r;
    const plotH = height - M.t - M.b;
    const cellW = cols > 0 ? plotW / cols : plotW;
    const cellH = rows > 0 ? plotH / rows : plotH;
    const cellDigits = cellW < 34 ? Math.min(digits, 1) : digits;
    const root = sv('g');
    const hl = Array.isArray(state.highlight) && state.highlight.length >= 2
      ? [Math.floor(Number(state.highlight[0])), Math.floor(Number(state.highlight[1]))] : null;

    for (let c = 0; c < cols; c += 1) {
      const label = colLabels[c] != null ? String(colLabels[c]) : String(c);
      root.appendChild(sv('text', {x: M.l + c * cellW + cellW / 2, y: M.t - 14,
        class: 'lab-heat-col-label', 'text-anchor': 'middle'}, label));
    }
    for (let r = 0; r < rows; r += 1) {
      const label = rowLabels[r] != null ? String(rowLabels[r]) : String(r);
      root.appendChild(sv('text', {x: M.l - 10, y: M.t + r * cellH + cellH / 2 + 4,
        class: 'lab-heat-row-label', 'text-anchor': 'end'}, label));
      for (let c = 0; c < cols; c += 1) {
        const x = M.l + c * cellW;
        const y = M.t + r * cellH;
        const rawV = values[r] && c < values[r].length ? values[r][c] : null;
        const present = rawV !== null && rawV !== undefined && rawV !== '';
        const v = present ? Number(rawV) : NaN;
        const finite = present && Number.isFinite(v);
        const tint = finite ? heatTint(v, vmin, vmax) : {role: 'default', alpha: 0};
        root.appendChild(sv('rect', {x: x + 1, y: y + 1, width: Math.max(0, cellW - 2),
          height: Math.max(0, cellH - 2), rx: 7, class: 'lab-heat-cell role-' + tint.role}));
        if (finite && v !== 0) {
          root.appendChild(sv('rect', {x: x + 1, y: y + 1, width: Math.max(0, cellW - 2),
            height: Math.max(0, cellH - 2), rx: 7, class: 'lab-heat-tint role-' + tint.role,
            opacity: tint.alpha}));
        }
        const label = finite ? fmtNumber(v, cellDigits) : '–';
        root.appendChild(sv('text', {x: x + cellW / 2, y: y + cellH / 2 + 5,
          class: 'lab-heat-value' + (finite ? '' : ' is-empty'),
          'font-size': String(Math.max(12, Math.min(17, cellH * 0.34)))}, label));
        if (hl && hl[0] === r && hl[1] === c) {
          root.appendChild(sv('rect', {x: x + 2, y: y + 2, width: Math.max(0, cellW - 4),
            height: Math.max(0, cellH - 4), rx: 7, class: 'lab-heat-highlight'}));
          root.appendChild(sv('text', {x: x + 8, y: y + 14, class: 'lab-heat-highlight-glyph'}, '▶'));
        }
        const tip = sv('title');
        tip.textContent = (rowLabels[r] != null ? rowLabels[r] : 'row ' + r) + ', ' +
          (colLabels[c] != null ? colLabels[c] : 'column ' + c) + ': ' +
          (finite ? fmtNumber(v, digits) : label);
        root.appendChild(tip);
      }
    }
    if (!rows || !cols) {
      root.appendChild(sv('text', {x: width / 2, y: height / 2, class: 'lab-empty',
        'text-anchor': 'middle'}, 'No matrix values to display'));
    }
    this._svg.appendChild(root);

    const rolesSeen = {};
    values.forEach(function (row) {
      row.forEach(function (v) {
        const t = heatTint(Number(v), vmin, vmax);
        if (t.role !== 'default') rolesSeen[t.role] = true;
      });
    });
    const legend = Object.keys(rolesSeen).map(function (role) {
      return {role: role, label: role === 'success' ? 'positive value' : 'negative value'};
    });
    if (!legend.length) legend.push({role: 'default', label: 'zero / empty cell', glyph: '–'});
    setLegend(this._root, state.legend || this.options.legend || legend);
    setCaption(this._root, state.caption || this.options.caption || '');
    return this;
  };
  Heatmap.prototype.destroy = function () {
    detachResize(this);
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
    this._svg = null;
    this._state = null;
  };

  Lab.LinePlot = LinePlot;
  Lab.LossCurve = LossCurve;
  Lab.Heatmap = Heatmap;

  Lab.niceTicks = niceTicks;
  Lab.linearScale = linearScale;
  Lab.sparklinePath = sparklinePath;
  Lab.fitWidth = fitWidth;
  Lab.abbreviateCategory = abbreviateCategory;
  Lab.BarChart = BarChart;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
