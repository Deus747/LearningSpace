/*!
 * Learning Lab runtime. Injected on every page by filters/ls.lua (after window.__LS_ROOT is set).
 *
 * Responsibilities
 *   1. Know every toolkit library and its dependencies (LIBS) and load them on demand, in order.
 *   2. Find <figure data-diagram="track/name"> frames, and when one nears the viewport load
 *      assets/js/diagrams/<track>/<name>.js, load the libraries it declares in `requires` (one after
 *      another, in the declared order) and the stylesheets it declares in `styles`, then call mount(stage, ctx).
 *      A `requires` name that is not in LIBS resolves to assets/js/lib/<name>.js, so a new library needs no
 *      registration; list the libraries it depends on before it. A `styles` name "a/b" is assets/css/diagrams/a/b.css.
 *   3. Load the quiz library when a page contains quizzes or flashcards.
 *
 * A diagram module is a classic script that calls Lab.diagram.define(id, spec); see docs/DIAGRAMS.md.
 * Nothing here is required for the page text to be readable: without JavaScript the <noscript>
 * fallback inside each figure is shown.
 */
(function (root) {
  'use strict';

  const Lab = root.Lab = root.Lab || {};
  const prefix = (root.__LS_ROOT || '') + 'assets/js/';

  /** Toolkit libraries with dependencies of their own: name -> {src relative to assets/js/, needs: [names]}. */
  const LIBS = {
    core: {src: 'lib/core.js'},
    rng: {src: 'lib/rng.js', needs: ['core']},
    diagram: {src: 'lib/diagram.js', needs: ['core']},
    ui: {src: 'lib/ui.js', needs: ['core']},
    quiz: {src: 'lib/quiz.js', needs: ['core', 'rng']},
    plots: {src: 'lib/plots.js', needs: ['core']},
    'array-viz': {src: 'lib/array-viz.js', needs: ['core']},
    'tree-viz': {src: 'lib/tree-viz.js', needs: ['core']},
    'grid-viz': {src: 'lib/grid-viz.js', needs: ['core']},
    anime: {src: 'vendor/anime.umd.min.js'},
    motion: {src: 'lib/motion.js', needs: ['anime']},
    cnn: {src: 'lib/cnn.js', needs: ['rng']}
  };

  const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const STYLE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

  /** Registered library, or the by-name default assets/js/lib/<name>.js (no dependencies); null for an invalid name. */
  function libEntry(name) {
    if (Object.prototype.hasOwnProperty.call(LIBS, name)) return LIBS[name];
    return NAME.test(String(name)) ? {src: 'lib/' + name + '.js'} : null;
  }

  /** Stylesheet URL for a diagram `styles` entry, or null when the name is not a plain path of lowercase words. */
  function styleUrl(name) {
    return STYLE.test(String(name)) ? (root.__LS_ROOT || '') + 'assets/css/diagrams/' + name + '.css' : null;
  }

  const cache = new Map();

  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error('could not load ' + url)); };
      document.head.appendChild(script);
    });
  }

  const styles = new Map();

  function loadStyle(name) {
    if (styles.has(name)) return styles.get(name);
    const href = styleUrl(name);
    if (!href) return Promise.reject(new Error('invalid style name "' + name + '"'));
    const promise = new Promise(function (resolve, reject) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = function () { resolve(); };
      link.onerror = function () { reject(new Error('could not load ' + href)); };
      document.head.appendChild(link);
    });
    styles.set(name, promise);
    return promise;
  }

  /** Load names strictly in order: a library may rely on globals defined by those listed before it. */
  function loadInOrder(names, loader) {
    return names.reduce(function (chain, name) { return chain.then(function () { return loader(name); }); }, Promise.resolve());
  }

  function load(name) {
    if (cache.has(name)) return cache.get(name);
    const lib = libEntry(name);
    if (!lib) return Promise.reject(new Error('invalid library name "' + name + '"'));
    const promise = Promise.all((lib.needs || []).map(load)).then(function () { return loadScript(prefix + lib.src); });
    cache.set(name, promise);
    return promise;
  }

  function mountFigure(figure) {
    const id = figure.getAttribute('data-diagram');
    const stage = figure.querySelector('.ls-stage');
    let props = {};
    try { props = JSON.parse(figure.getAttribute('data-props') || '{}'); } catch (error) { /* keep {} */ }

    return load('diagram')
      .then(function () { return loadScript(prefix + 'diagrams/' + id + '.js'); })
      .then(function () {
        const spec = Lab.diagram.get(id);
        if (!spec) throw new Error('module "' + id + '" did not call Lab.diagram.define("' + id + '", ...)');
        return Promise.all([loadInOrder(spec.requires || [], load), Promise.all((spec.styles || []).map(loadStyle))]).then(function () { return spec; });
      })
      .then(function (spec) {
        stage.classList.remove('is-loading');
        figure.__lsDiagram = spec.mount(stage, Lab.diagram.context(figure, stage, id, props)) || null;
      })
      .catch(function (error) {
        stage.classList.remove('is-loading');
        stage.classList.add('is-error');
        stage.textContent = 'This diagram could not be loaded (' + error.message + ').';
        if (root.console) root.console.error('[ls] ' + id, error);
      });
  }

  function init() {
    const figures = Array.prototype.slice.call(document.querySelectorAll('figure[data-diagram]'));
    if (figures.length) {
      if (typeof root.IntersectionObserver === 'function') {
        const observer = new root.IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            mountFigure(entry.target);
          });
        }, {rootMargin: '700px 0px'});
        figures.forEach(function (figure) { observer.observe(figure); });
      } else {
        figures.forEach(mountFigure);
      }
    }
    if (document.querySelector('.lab-quiz, .lab-flashcards')) load('quiz');
  }

  Lab.runtime = {LIBS: LIBS, libEntry: libEntry, styleUrl: styleUrl, load: load, loadStyle: loadStyle, loadScript: loadScript, prefix: prefix, mountFigure: mountFigure};

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = Lab;
  } else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
