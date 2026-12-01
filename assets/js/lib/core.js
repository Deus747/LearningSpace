/*!
 * LearningSpace core helpers — `Lab` namespace.
 *
 * UMD-lite: loads as a plain <script> in the browser and via require() in Node.
 *
 * DOM helpers
 *   Lab.el(tag, attrs?, ...children) -> HTMLElement
 *       attrs: {class, id, text, dataset:{}, on:{event: fn}, 'aria-*': ..., ...}
 *       `html` is deliberately unsupported; pass text or child nodes instead.
 *   Lab.svg(tag, attrs?, ...children) -> SVGElement   (attrs set with setAttribute)
 *   Lab.clear(node)                                  (remove every child)
 *   Lab.ready(fn)                                    (run now or on DOMContentLoaded)
 *   Lab.mount(selectorOrId, fn)                       (ready + mount each element once,
 *                                                     marked with data-lab-mounted)
 *   Lab.legend([{role, label, glyph?}]) -> HTMLElement  (.lab-legend, aria-label=Legend)
 *   Lab.card({title, caption, body, id?, className?}) -> HTMLElement
 *       <figure class="lab-card"> with .lab-card-title, .lab-card-body, .lab-card-caption
 *   Lab.readout({label, value, tone, id?}) -> {root, set(value, tone?)}
 *       .lab-readout > .lab-readout-label + .lab-readout-value, plus tone-<role> class
 *   Lab.slider({id, label, min, max, step, value, ticks, format, onInput})
 *       -> {root, input, setValue(value, {silent}?), getValue()}
 *       .lab-slider head (label left, <output> right), range input with aria-valuetext,
 *       .lab-slider-ticks tick row beneath the track; ticks are numbers or {value,label}.
 *
 * Formatting / data helpers (pure)
 *   Lab.fmt(x, digits = 2) -> string      fixed digits, -0 normalised, non-finite -> '–'
 *   Lab.clamp(x, lo, hi) -> number
 *   Lab.range(n) | Lab.range(a, b, step = 1) -> number[]   b exclusive, supports negative step
 *   Lab.deepClone(x) -> copy of plain JSON-like data
 *
 * Stepper (pure model + DOM controller)
 *   Lab.makeStepperModel(frames) -> {index, total, frame, atStart, atEnd,
 *                                    goTo(i), next(), prev(), reset()}
 *   Lab.Stepper(container, {
 *     frames: Frame[] | (() => Frame[]),   // function re-evaluated on Reset
 *     render: (frame, index, total, api) => void,
 *     explain?: (frame, index, total) => string,
 *     autoplayMs?: number = 900,           // Normal speed default
 *     labels?: {prev, next, run, pause, reset}
 *   }) -> {index, total, goTo(i), next(), prev(), reset(), run(), pause(),
 *          setFrames(framesOrFn), isRunning(), destroy()}
 *   Buttons: Previous / Next / Run-Pause / Reset, "Step i / n" (1-based), speed
 *   select Slow(1500) / Normal(autoplayMs) / Fast(350), live .lab-status line.
 *   ArrowLeft/ArrowRight step when focus is inside the control bar.
 *   Empty frames disable every control and show "No frames available.".
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function isNode(value) {
    return value !== null && typeof value === 'object' && typeof value.nodeType === 'number';
  }

  function appendChild(node, child) {
    if (child === null || child === undefined || typeof child === 'boolean') return;
    if (Array.isArray(child)) {
      for (const item of child) appendChild(node, item);
      return;
    }
    if (isNode(child)) {
      node.appendChild(child);
      return;
    }
    node.appendChild(document.createTextNode(String(child)));
  }

  function applyAttrs(node, attrs, isSvg) {
    if (!attrs) return;
    for (const name of Object.keys(attrs)) {
      const value = attrs[name];
      if (value === undefined || value === null) continue;
      if (name === 'text') {
        node.textContent = String(value);
        continue;
      }
      if (name === 'html') continue; // intentionally unsupported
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
        else for (const key of Object.keys(value)) node.style[key] = value[key];
        continue;
      }
      if (name === 'value' && !isSvg && 'value' in node) {
        node.value = String(value);
        continue;
      }
      if (name === 'checked' && !isSvg && 'checked' in node) {
        node.checked = Boolean(value);
        continue;
      }
      if (typeof value === 'boolean' && !/^(aria|data)-/.test(name)) {
        if (value) node.setAttribute(name, '');
        continue;
      }
      node.setAttribute(name === 'className' ? 'class' : name, String(value));
    }
  }

  function isAttrsObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) && !isNode(value);
  }

  /** Create an HTML element; attrs support text, class, id, dataset, on, aria-* and more. */
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (isAttrsObject(attrs)) applyAttrs(node, attrs, false);
    else if (attrs !== undefined && attrs !== null) children.unshift(attrs);
    for (const child of children) appendChild(node, child);
    return node;
  }

  /** Create an SVG element in the SVG namespace; attrs are set as attributes. */
  function svg(tag, attrs, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (isAttrsObject(attrs)) applyAttrs(node, attrs, true);
    else if (attrs !== undefined && attrs !== null) children.unshift(attrs);
    for (const child of children) appendChild(node, child);
    return node;
  }

  /** Remove every child of a node. */
  function clear(node) {
    if (!node) return;
    if (typeof node.replaceChildren === 'function') {
      node.replaceChildren();
      return;
    }
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /** Run fn immediately when the DOM is ready, or after DOMContentLoaded. */
  function ready(fn) {
    if (typeof fn !== 'function' || typeof document === 'undefined') return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, {once: true});
    else fn();
  }

  /** Mount fn on every element matching a selector or id, once per element. */
  function mount(selectorOrId, fn) {
    if (typeof fn !== 'function' || typeof document === 'undefined') return;
    const mountOne = node => {
      if (node.hasAttribute('data-lab-mounted')) return;
      node.setAttribute('data-lab-mounted', '1');
      try {
        fn(node);
      } catch (err) {
        console.error('[Lab.mount] failed to mount', node, err);
      }
    };
    if (isNode(selectorOrId) && selectorOrId.nodeType === 1) {
      ready(() => mountOne(selectorOrId));
      return;
    }
    let selector = String(selectorOrId);
    if (!/^[.#\[]/.test(selector) && /^[A-Za-z_][\w-]*$/.test(selector)) selector = '#' + selector;
    ready(() => {
      let nodes;
      try {
        nodes = Array.prototype.slice.call(document.querySelectorAll(selector));
      } catch (err) {
        console.error('[Lab.mount] invalid selector:', selector, err);
        return;
      }
      for (const node of nodes) mountOne(node);
    });
  }

  /** Build a legend list from [{role, label, glyph?}] items. */
  function legend(items) {
    const list = el('ul', {class: 'lab-legend', 'aria-label': 'Legend'});
    for (const item of items || []) {
      const role = item && item.role ? String(item.role) : 'default';
      const label = item && item.label !== undefined ? String(item.label) : role;
      list.append(el('li', {class: 'lab-legend-item role-' + role},
        el('span', {class: 'lab-legend-swatch', 'aria-hidden': 'true', text: item && item.glyph ? String(item.glyph) : ''}),
        el('span', {class: 'lab-legend-label', text: label})
      ));
    }
    return list;
  }

  /** Format a number with fixed digits; non-finite values become an en dash and -0 becomes 0. */
  function fmt(x, digits) {
    if (x === null || x === undefined || x === '') return '–';
    const value = Number(x);
    if (!Number.isFinite(value)) return '–';
    const rawDigits = digits === undefined ? 2 : Number(digits);
    const places = Number.isFinite(rawDigits) ? Math.max(0, Math.min(20, Math.trunc(rawDigits))) : 2;
    let text = value.toFixed(places);
    if (/^-0(?:\.0+)?$/.test(text)) text = text.slice(1);
    return text;
  }

  /** Clamp x into the inclusive interval [lo, hi]. */
  function clamp(x, lo, hi) {
    return Math.min(Math.max(x, lo), hi);
  }

  /** Build [0, n) or the sequence from a (inclusive) to b (exclusive) with an optional step. */
  function range(a, b, step) {
    if (b === undefined) {
      b = a;
      a = 0;
    }
    if (step === undefined) step = 1;
    const start = Number(a);
    const end = Number(b);
    const stride = Number(step);
    const out = [];
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(stride) || stride === 0) return out;
    const count = Math.ceil((end - start) / stride);
    if (!(count > 0)) return out;
    for (let i = 0; i < count; i += 1) {
      const value = start + i * stride;
      if (stride > 0 ? value >= end : value <= end) break;
      out.push(value);
    }
    return out;
  }

  /** Deep-clone plain JSON-like data (arrays, plain objects and primitives). */
  function deepClone(x) {
    if (Array.isArray(x)) return x.map(deepClone);
    if (x && typeof x === 'object') {
      const out = {};
      for (const key of Object.keys(x)) out[key] = deepClone(x[key]);
      return out;
    }
    return x;
  }

  /** Pure frame machine used by Stepper; never mutates the frames array. */
  function makeStepperModel(frames) {
    const list = Array.isArray(frames) ? frames.slice() : [];
    let index = 0;
    const api = {
      get index() { return index; },
      get total() { return list.length; },
      get frame() { return list[index]; },
      get atStart() { return index === 0; },
      get atEnd() { return list.length === 0 || index === list.length - 1; },
      goTo(i) {
        const target = Number(i);
        if (list.length === 0) {
          index = 0;
          return api.frame;
        }
        if (!Number.isFinite(target)) return api.frame;
        index = clamp(Math.trunc(target), 0, list.length - 1);
        return api.frame;
      },
      next() {
        if (index < list.length - 1) index += 1;
        return api.frame;
      },
      prev() {
        if (index > 0) index -= 1;
        return api.frame;
      },
      reset() {
        index = 0;
        return api.frame;
      }
    };
    return api;
  }

  /** Generic step controller: renders an immutable frame sequence with controls and autoplay. */
  function Stepper(container, opts) {
    if (!container || typeof container.appendChild !== 'function') {
      throw new TypeError('Lab.Stepper: a container element is required');
    }
    const options = opts || {};
    const labels = Object.assign({
      prev: 'Previous step',
      next: 'Next step',
      run: 'Run',
      pause: 'Pause',
      reset: 'Reset'
    }, options.labels || {});
    const renderFrame = typeof options.render === 'function' ? options.render : function () {};
    const explain = typeof options.explain === 'function' ? options.explain : null;
    const requestedAutoplay = Number(options.autoplayMs);
    const normalMs = Number.isFinite(requestedAutoplay) && requestedAutoplay > 0 ? requestedAutoplay : 900;
    const speeds = {slow: 1500, normal: normalMs, fast: 350};
    const listeners = [];

    let framesSource = options.frames;
    let model = makeStepperModel(resolveFrames(framesSource));
    let running = false;
    let timer = null;
    let destroyed = false;

    function resolveFrames(source) {
      const value = typeof source === 'function' ? source() : source;
      return Array.isArray(value) ? value : [];
    }

    const prevBtn = el('button', {type: 'button', text: labels.prev});
    const nextBtn = el('button', {type: 'button', text: labels.next});
    const runBtn = el('button', {type: 'button', text: labels.run, 'aria-pressed': 'false'});
    const resetBtn = el('button', {type: 'button', text: labels.reset});
    const indicator = el('span', {class: 'lab-step-indicator'});
    const speedSelect = el('select', {},
      el('option', {value: 'slow', text: 'Slow'}),
      el('option', {value: 'normal', text: 'Normal', selected: true}),
      el('option', {value: 'fast', text: 'Fast'})
    );
    const speedWrap = el('label', {class: 'lab-speed'}, el('span', {text: 'Speed'}), speedSelect);
    const controls = el('div', {
      class: 'lab-controls lab-stepper',
      role: 'group',
      'aria-label': 'Step controls'
    }, prevBtn, nextBtn, runBtn, resetBtn, indicator, speedWrap);
    const statusEl = el('p', {class: 'lab-status', role: 'status', 'aria-live': 'polite'});

    container.appendChild(controls);
    container.appendChild(statusEl);

    function listen(target, type, handler) {
      target.addEventListener(type, handler);
      listeners.push([target, type, handler]);
    }

    function typeset() {
      if (typeof window === 'undefined') return;
      const mathJax = window.MathJax;
      if (!mathJax || typeof mathJax.typesetPromise !== 'function') return;
      try {
        const promise = mathJax.typesetPromise([container]);
        if (promise && typeof promise.catch === 'function') promise.catch(function () {});
      } catch (err) {
        /* MathJax is optional; never break the lab because typesetting failed. */
      }
    }

    function syncRun() {
      if (destroyed) return;
      runBtn.textContent = running ? labels.pause : labels.run;
      runBtn.setAttribute('aria-pressed', running ? 'true' : 'false');
    }

    function render() {
      if (destroyed) return;
      const total = model.total;
      const empty = total === 0;
      indicator.textContent = 'Step ' + (empty ? 0 : model.index + 1) + ' / ' + total;
      prevBtn.disabled = empty || model.atStart;
      nextBtn.disabled = empty || model.atEnd;
      runBtn.disabled = empty;
      resetBtn.disabled = empty;
      speedSelect.disabled = empty;
      syncRun();
      if (empty) {
        statusEl.textContent = 'No frames available.';
      } else {
        const frame = model.frame;
        let text = '';
        if (explain) text = explain(frame, model.index, total);
        else if (frame && frame.message !== undefined && frame.message !== null) text = frame.message;
        statusEl.textContent = text === undefined || text === null ? '' : String(text);
        renderFrame(frame, model.index, total, api);
      }
      typeset();
    }

    function delay() {
      return speeds[speedSelect.value] || normalMs;
    }

    function stopTimer() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    function pause() {
      running = false;
      stopTimer();
      syncRun();
      return api;
    }

    function tick() {
      if (destroyed || !running) return;
      if (model.atEnd) {
        pause();
        return;
      }
      model.next();
      render();
      if (model.atEnd) pause();
    }

    function run() {
      if (destroyed || model.total <= 1) return api;
      if (running) return api;
      if (model.atEnd) {
        model.reset();
        render();
      }
      running = true;
      syncRun();
      stopTimer();
      timer = setInterval(tick, delay());
      return api;
    }

    function stepBy(delta) {
      if (destroyed) return undefined;
      pause();
      if (delta > 0) model.next();
      else if (delta < 0) model.prev();
      render();
      return model.frame;
    }

    function goTo(i) {
      if (destroyed) return undefined;
      pause();
      model.goTo(i);
      render();
      return model.frame;
    }

    function reset() {
      if (destroyed) return undefined;
      pause();
      model = makeStepperModel(resolveFrames(framesSource));
      render();
      return model.frame;
    }

    function setFrames(framesOrFn) {
      if (destroyed) return api;
      framesSource = framesOrFn;
      pause();
      model = makeStepperModel(resolveFrames(framesSource));
      render();
      return api;
    }

    function onKeyDown(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const target = event.target;
      if (target && typeof target.closest === 'function' && target.closest('select, input, textarea')) return;
      event.preventDefault();
      stepBy(event.key === 'ArrowRight' ? 1 : -1);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      running = false;
      stopTimer();
      for (const entry of listeners) entry[0].removeEventListener(entry[1], entry[2]);
      listeners.length = 0;
      if (controls.parentNode) controls.parentNode.removeChild(controls);
      if (statusEl.parentNode) statusEl.parentNode.removeChild(statusEl);
    }

    const api = {
      get index() { return model.index; },
      get total() { return model.total; },
      goTo: goTo,
      next() { return stepBy(1); },
      prev() { return stepBy(-1); },
      reset: reset,
      run: run,
      pause: pause,
      setFrames: setFrames,
      isRunning() { return running; },
      destroy: destroy
    };

    listen(prevBtn, 'click', () => { stepBy(-1); });
    listen(nextBtn, 'click', () => { stepBy(1); });
    listen(runBtn, 'click', () => { if (running) pause(); else run(); });
    listen(resetBtn, 'click', () => { reset(); });
    listen(speedSelect, 'change', () => {
      if (!running) return;
      stopTimer();
      timer = setInterval(tick, delay());
    });
    listen(controls, 'keydown', onKeyDown);

    render();
    return api;
  }

  /** Card wrapper: <figure class="lab-card"> with title, body and caption areas. */
  function card(opts) {
    const options = opts || {};
    const className = ['lab-card', options.className ? String(options.className) : ''].filter(Boolean).join(' ');
    const figure = el('figure', {class: className, id: options.id});
    if (options.title !== undefined && options.title !== null && options.title !== '') {
      figure.append(el('figcaption', {class: 'lab-card-title', text: String(options.title)}));
    }
    figure.append(el('div', {class: 'lab-card-body'}, options.body));
    if (options.caption !== undefined && options.caption !== null && options.caption !== '') {
      figure.append(el('p', {class: 'lab-card-caption', text: String(options.caption)}));
    }
    return figure;
  }

  /** Big numeric readout with a label and a semantic tone class; set(value, tone?) updates it. */
  function readout(opts) {
    const options = opts || {};
    const labelEl = el('span', {class: 'lab-readout-label', text: options.label === undefined ? '' : String(options.label)});
    const valueEl = el('span', {class: 'lab-readout-value'});
    let toneRole = options.tone === undefined || options.tone === null ? 'default' : String(options.tone);
    const root = el('div', {
      class: 'lab-readout tone-' + toneRole,
      id: options.id
    }, labelEl, valueEl);

    function set(value, tone) {
      valueEl.textContent = value === undefined || value === null ? '' : String(value);
      if (tone !== undefined && tone !== null) {
        root.classList.remove('tone-' + toneRole);
        toneRole = String(tone);
        root.classList.add('tone-' + toneRole);
      }
    }

    set(options.value, undefined);
    return {root: root, set: set};
  }

  let sliderSeq = 0;

  function decimalPlaces(step) {
    if (!Number.isFinite(step) || step === 0) return 2;
    const text = String(step);
    const exponent = /e-(\d+)$/.exec(text);
    if (exponent) return Math.min(10, Number(exponent[1]));
    const dot = text.indexOf('.');
    return dot === -1 ? 0 : Math.min(10, text.length - dot - 1);
  }

  /** Labelled range slider with a live output, aria-valuetext and a tick row. */
  function slider(opts) {
    const options = opts || {};
    const id = options.id || 'lab-slider-' + (++sliderSeq);
    const min = options.min === undefined ? 0 : Number(options.min);
    const max = options.max === undefined ? 1 : Number(options.max);
    const step = options.step === undefined ? 0.01 : Number(options.step);
    const initial = options.value === undefined ? min : Number(options.value);
    const places = decimalPlaces(step);
    const format = typeof options.format === 'function' ? options.format : value => fmt(value, places);
    const labelText = options.label === undefined ? 'Value' : String(options.label);

    const labelEl = el('label', {class: 'lab-slider-label', for: id, text: labelText});
    const outputEl = el('output', {class: 'lab-slider-value', for: id});
    const head = el('div', {class: 'lab-slider-head'}, labelEl, outputEl);
    const input = el('input', {
      type: 'range',
      id: id,
      class: 'lab-slider-input',
      min: min,
      max: max,
      step: step,
      value: initial
    });
    const root = el('div', {class: 'lab-slider'}, head, input);

    if (Array.isArray(options.ticks) && options.ticks.length > 0) {
      const ticks = el('div', {class: 'lab-slider-ticks', 'aria-hidden': 'true'});
      for (const tick of options.ticks) {
        const label = tick !== null && typeof tick === 'object'
          ? (tick.label !== undefined ? tick.label : tick.value)
          : tick;
        ticks.append(el('span', {class: 'lab-slider-tick', text: String(label)}));
      }
      root.append(ticks);
    }

    function sync(event, emit) {
      const value = Number(input.value);
      const text = String(format(value));
      outputEl.textContent = text;
      input.setAttribute('aria-valuetext', text);
      if (emit && typeof options.onInput === 'function') options.onInput(value, event);
    }

    function setValue(value, settings) {
      input.value = String(value);
      sync(undefined, !(settings && settings.silent));
    }

    function getValue() {
      return Number(input.value);
    }

    input.addEventListener('input', event => sync(event, true));
    sync(undefined, false);
    return {root: root, input: input, setValue: setValue, getValue: getValue};
  }

  Lab.el = el;
  Lab.svg = svg;
  Lab.clear = clear;
  Lab.ready = ready;
  Lab.mount = mount;
  Lab.legend = legend;
  Lab.fmt = fmt;
  Lab.clamp = clamp;
  Lab.range = range;
  Lab.deepClone = deepClone;
  Lab.makeStepperModel = makeStepperModel;
  Lab.Stepper = Stepper;
  Lab.card = card;
  Lab.readout = readout;
  Lab.slider = slider;

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
