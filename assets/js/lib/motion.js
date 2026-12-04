/*!
 * LearningSpace motion helpers — `Lab.motion` namespace.
 *
 * A thin, defensive wrapper around the vendored Anime.js bundle
 * (assets/js/vendor/anime.umd.min.js, global `anime`). Animation here only ever
 * EXPLAINS a state change; it never carries information that the final frame
 * lacks, and no lesson logic may depend on it:
 *   - Anime missing (script blocked or failed)  -> every helper jumps to the end state.
 *   - prefers-reduced-motion: reduce            -> every helper jumps to the end state.
 *   - Lab.motion.disabled = true                -> same (used by tests).
 *
 * Browser and Node safe: nothing touches the DOM until a helper is called, and
 * the DOM helpers return early when there is no `document`.
 *
 * API
 *   Lab.motion.use(animeLib)        inject a library (Node tests); browser auto-detects `anime`.
 *   Lab.motion.enabled() -> bool    library present, not disabled, no reduced-motion request.
 *   Lab.motion.reduced() -> bool    the user asked for reduced motion.
 *   Lab.motion.lerp(a, b, t) -> number
 *   Lab.motion.tween({from = 0, to = 1, duration = 320, ease = 'outQuad', onUpdate, onComplete})
 *       -> {cancel()}   onUpdate(value) runs for each frame; when motion is off it runs once
 *                       with `to`, then onComplete, synchronously.
 *   Lab.motion.hide(elements)       set the "before" state of an entrance (opacity 0).
 *   Lab.motion.enter(elements, {duration = 420, each = 40, from = 'rise'|'scale'|'fade', ease})
 *       -> {cancel()}   staggered entrance to the natural style; cleans its inline styles.
 *       Pair with hide() to avoid a flash before the entrance starts.
 *   Lab.motion.pulse(elements, {scale = 1.18, duration = 360}) -> {cancel()}   brief emphasis.
 *   Lab.motion.draw(shapes, {duration = 700, each = 60}) -> {cancel()}   stroke draw-in for SVG
 *       <path>/<line>/<polyline>/<circle>/<rect> elements.
 *   Lab.motion.sequence(groups, {each = 45, gap = 140, duration = 420}) -> {cancel()}
 *       Reveal element groups one after another on a timeline (groups: Element[][]).
 *       Pair with hide() on every element of every group.
 *   Lab.motion.whenVisible(element, callback, {threshold = 0.3}) -> {cancel()}
 *       Run callback once the element scrolls into view (immediately without IntersectionObserver).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  let injected = null;

  function engine() {
    return injected || root.anime || null;
  }

  function reduced() {
    if (typeof root.matchMedia !== 'function') return false;
    try {
      return root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (error) {
      return false;
    }
  }

  function enabled() {
    return !motion.disabled && engine() !== null && !reduced();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  const NOOP = {cancel: function () {}};

  function toList(targets) {
    if (!targets) return [];
    if (typeof targets.length === 'number' && typeof targets !== 'string') return Array.from(targets);
    return [targets];
  }

  function tween(options) {
    const o = options || {};
    const from = o.from === undefined ? 0 : o.from;
    const to = o.to === undefined ? 1 : o.to;
    const finish = function () {
      if (typeof o.onUpdate === 'function') o.onUpdate(to);
      if (typeof o.onComplete === 'function') o.onComplete();
      return NOOP;
    };
    if (!enabled() || from === to) return finish();
    const state = {value: from};
    const animation = engine().animate(state, {
      value: to,
      duration: o.duration === undefined ? 320 : o.duration,
      ease: o.ease || 'outQuad',
      onUpdate: function () {
        if (typeof o.onUpdate === 'function') o.onUpdate(state.value);
      },
      onComplete: function () {
        if (typeof o.onUpdate === 'function') o.onUpdate(to);
        if (typeof o.onComplete === 'function') o.onComplete();
      }
    });
    return {cancel: function () { animation.cancel(); }};
  }

  function clearInline(elements) {
    for (const node of elements) {
      if (node && node.style) {
        node.style.removeProperty('opacity');
        node.style.removeProperty('transform');
      }
    }
  }

  function hide(targets) {
    if (!enabled() || typeof document === 'undefined') return;
    for (const node of toList(targets)) {
      if (node && node.style) node.style.opacity = '0';
    }
  }

  function enter(targets, options) {
    const elements = toList(targets);
    if (!elements.length) return NOOP;
    if (!enabled()) {
      clearInline(elements);
      return NOOP;
    }
    const o = options || {};
    const style = o.from || 'rise';
    const props = {
      opacity: [0, 1],
      duration: o.duration === undefined ? 420 : o.duration,
      delay: engine().stagger(o.each === undefined ? 40 : o.each),
      ease: o.ease || 'outQuad',
      onComplete: function () { clearInline(elements); }
    };
    if (style === 'rise') props.translateY = [10, 0];
    if (style === 'scale') props.scale = [0.6, 1];
    const animation = engine().animate(elements, props);
    return {cancel: function () { animation.cancel(); clearInline(elements); }};
  }

  function pulse(targets, options) {
    const elements = toList(targets);
    if (!elements.length || !enabled()) return NOOP;
    const o = options || {};
    const animation = engine().animate(elements, {
      scale: [o.scale === undefined ? 1.18 : o.scale, 1],
      duration: o.duration === undefined ? 360 : o.duration,
      ease: 'outBack',
      onComplete: function () { clearInline(elements); }
    });
    return {cancel: function () { animation.cancel(); clearInline(elements); }};
  }

  function draw(targets, options) {
    const shapes = toList(targets);
    if (!shapes.length || !enabled()) return NOOP;
    const o = options || {};
    const lib = engine();
    // Anime's drawable overwrites stroke-dasharray and pathLength. Put the author's values
    // back afterwards, or a dashed line (a non-colour cue) would turn solid for good.
    const saved = shapes.map(function (shape) {
      return [shape.getAttribute('stroke-dasharray'), shape.getAttribute('pathLength')];
    });
    const restore = function () {
      shapes.forEach(function (shape, i) {
        ['stroke-dasharray', 'pathLength'].forEach(function (name, k) {
          if (saved[i][k] === null) shape.removeAttribute(name);
          else shape.setAttribute(name, saved[i][k]);
        });
      });
    };
    try {
      const drawables = lib.svg.createDrawable(shapes);
      const animation = lib.animate(drawables, {
        draw: ['0 0', '0 1'],
        duration: o.duration === undefined ? 700 : o.duration,
        delay: lib.stagger(o.each === undefined ? 60 : o.each),
        ease: 'inOutQuad',
        onComplete: restore
      });
      return {cancel: function () { animation.cancel(); restore(); }};
    } catch (error) {
      restore();
      return NOOP; // a failed decoration must never break a lab
    }
  }

  function sequence(groups, options) {
    const o = options || {};
    const lib = engine();
    if (!enabled() || !groups.length) {
      groups.forEach(clearInline);
      return NOOP;
    }
    const timeline = lib.createTimeline({defaults: {ease: 'outQuad'}});
    const duration = o.duration === undefined ? 420 : o.duration;
    const each = o.each === undefined ? 45 : o.each;
    const gap = o.gap === undefined ? 140 : o.gap;
    let cursor = 0;
    groups.forEach(function (group) {
      const elements = toList(group);
      if (!elements.length) return;
      timeline.add(elements, {
        opacity: [0, 1],
        translateY: [8, 0],
        duration: duration,
        delay: lib.stagger(each),
        onComplete: function () { clearInline(elements); }
      }, cursor);
      cursor += duration + each * (elements.length - 1) + gap;
    });
    return {cancel: function () { timeline.cancel(); groups.forEach(clearInline); }};
  }

  function whenVisible(element, callback, options) {
    const o = options || {};
    if (typeof root.IntersectionObserver !== 'function') {
      callback();
      return NOOP;
    }
    let fired = false;
    const observer = new root.IntersectionObserver(function (entries) {
      for (const entry of entries) {
        if (entry.isIntersecting && !fired) {
          fired = true;
          observer.disconnect();
          callback();
        }
      }
    }, {threshold: o.threshold === undefined ? 0.3 : o.threshold});
    observer.observe(element);
    return {cancel: function () { observer.disconnect(); }};
  }

  const motion = {
    disabled: false,
    use: function (library) { injected = library; },
    enabled, reduced, lerp, tween, hide, enter, pulse, draw, sequence, whenVisible
  };

  Lab.motion = motion;
  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
