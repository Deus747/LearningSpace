/*!
 * Lab.diagram: the registration and context API for diagram modules.
 *
 *   Lab.diagram.define(id, {requires?: string[], mount(stage, ctx) -> {destroy?}})
 *       id        the module path used in ::: {.diagram module="<id>"}, e.g. "dl/cnn/filter-explorer".
 *                 The file must live at assets/js/diagrams/<id>.js.
 *       requires  toolkit libraries to load first (names from LIBS in runtime/boot.js).
 *       mount     build the diagram inside `stage` (an empty element with class "ls-stage lab").
 *
 *   ctx = {id, figure, stage, props, store(name, initial), onThemeChange(fn), Lab}
 *       props     string attributes given on the ::: {.diagram ...} div (anything but module/title/height/id).
 *       store     a named store shared by every diagram on the page:
 *                   const s = ctx.store('image', initialValue);
 *                   s.get(); s.set(next, source?); const off = s.subscribe((value, source) => ...);
 *                 The first caller's `initial` wins; later callers receive the same store.
 *       onThemeChange(fn)  call fn() when the colour scheme toggles (needed only for canvas drawing;
 *                 SVG/HTML using CSS variables updates automatically).
 *
 * Node-safe: loads without a DOM (stores and registry are pure).
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const registry = new Map();
  const stores = new Map();

  function define(id, spec) {
    if (typeof id !== 'string' || !id) throw new TypeError('Lab.diagram.define: an id is required');
    if (!spec || typeof spec.mount !== 'function') throw new TypeError('Lab.diagram.define("' + id + '"): spec.mount must be a function');
    if (spec.requires !== undefined && !Array.isArray(spec.requires)) throw new TypeError('Lab.diagram.define("' + id + '"): spec.requires must be an array');
    registry.set(id, spec);
    return spec;
  }

  function createStore(initial) {
    let value = initial;
    const subscribers = [];
    return {
      get: function () { return value; },
      set: function (next, source) {
        value = next;
        subscribers.slice().forEach(function (fn) { fn(value, source); });
      },
      subscribe: function (fn) {
        subscribers.push(fn);
        return function () {
          const i = subscribers.indexOf(fn);
          if (i >= 0) subscribers.splice(i, 1);
        };
      }
    };
  }

  function store(name, initial) {
    if (!stores.has(name)) stores.set(name, createStore(initial));
    return stores.get(name);
  }

  function context(figure, stage, id, props) {
    return {
      id: id,
      figure: figure,
      stage: stage,
      props: props || {},
      store: store,
      Lab: Lab,
      onThemeChange: function (fn) {
        if (typeof document === 'undefined' || typeof root.MutationObserver !== 'function') return function () {};
        const observer = new root.MutationObserver(fn);
        observer.observe(document.body, {attributes: true, attributeFilter: ['class']});
        return function () { observer.disconnect(); };
      }
    };
  }

  Lab.diagram = {
    define: define,
    get: function (id) { return registry.get(id); },
    store: store,
    createStore: createStore,
    context: context,
    ids: function () { return Array.from(registry.keys()); }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
